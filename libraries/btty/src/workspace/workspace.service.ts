import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { z } from 'zod';
import { parse } from '../cases/contracts';

export const catalogSchema = z
  .object({
    q: z.string().trim().max(200).default(''),
    filter: z
      .enum([
        'all',
        'attention',
        'draft',
        'review',
        'scheduled',
        'published',
        'errors',
      ])
      .default('all'),
    sort: z.enum(['updated', 'title', 'workDate']).default('updated'),
    direction: z.enum(['asc', 'desc']).default('desc'),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).max(10000).default(0),
  })
  .strict();
const projection = (org: string) => Prisma.sql`
  SELECT p.*, c.title AS "caseTitle", c.address, c."workDate", r.title AS "revisionTitle",
    r.id AS "revisionId",
    coalesce((p.kind='MASTER' OR (p."lastCheckedMasterRevisionId"=mr.id AND p."syncStatus" IN ('CURRENT','SYNCED'))),false) AS fresh,
    d.status AS "deliveryStatus", d."scheduledAt", d.mode AS "deliveryMode", d.id AS "commandId"
  FROM btty_publications p JOIN btty_cases c ON c.id=p."caseId" AND c."organizationId"=p."organizationId"
  JOIN btty_revisions r ON r."publicationId"=p.id AND r."organizationId"=p."organizationId" AND r.number=p.version
  JOIN btty_publications m ON m."caseId"=p."caseId" AND m."organizationId"=p."organizationId" AND m.kind='MASTER'
  JOIN btty_revisions mr ON mr."publicationId"=m.id AND mr."organizationId"=m."organizationId" AND mr.number=m.version
  LEFT JOIN LATERAL (SELECT status,"scheduledAt",mode,id FROM btty_dispatch_commands WHERE "publicationId"=p.id AND "organizationId"=p."organizationId" ORDER BY "createdAt" DESC,id DESC LIMIT 1) d ON true
  WHERE p."organizationId"=${org}`;
const attention = Prisma.sql`(NOT fresh OR "editorialStatus"='CHANGES_REQUESTED' OR "deliveryStatus" IN ('FAILED_SAFE','UNKNOWN','BLOCKED'))`;
const filter = (value: string) =>
  ({
    all: Prisma.sql`true`,
    attention,
    draft: Prisma.sql`"editorialStatus"='DRAFT'`,
    review: Prisma.sql`"editorialStatus"='IN_REVIEW'`,
    scheduled: Prisma.sql`"deliveryStatus"='READY'`,
    published: Prisma.sql`"deliveryStatus" IN ('SENT','MANUAL_RECORDED')`,
    errors: Prisma.sql`"deliveryStatus" IN ('FAILED_SAFE','UNKNOWN','BLOCKED')`,
  }[value]!);

type HomeRow = {
  id: string;
  title: string;
  body: string;
  format: string;
  revisionId: string;
  updatedAt: Date;
  platforms: string[] | null;
  review: boolean;
  stale: boolean;
  failed: boolean;
  unknown: boolean;
};

async function workspaceCounts(tx: Prisma.TransactionClient, org: string) {
  const [counts] = await tx.$queryRaw<{
    drafts: number; stale: number; review: number; scheduled: number;
    testPublished: number; manualPublished: number; errors: number;
    failed: number; unknown: number; draftCases: number;
  }[]>(Prisma.sql`WITH pubs AS (${projection(org)}) SELECT
    count(*) FILTER(WHERE "editorialStatus"='DRAFT')::int AS drafts,
    count(*) FILTER(WHERE NOT fresh)::int AS stale,
    count(*) FILTER(WHERE "editorialStatus"='IN_REVIEW')::int AS review,
    count(*) FILTER(WHERE "deliveryStatus"='READY')::int AS scheduled,
    count(*) FILTER(WHERE "deliveryStatus"='SENT' AND "deliveryMode"='FAKE')::int AS "testPublished",
    count(*) FILTER(WHERE "deliveryStatus"='MANUAL_RECORDED')::int AS "manualPublished",
    count(*) FILTER(WHERE "deliveryStatus" IN ('FAILED_SAFE','UNKNOWN','BLOCKED'))::int AS errors,
    count(*) FILTER(WHERE "deliveryStatus" IN ('FAILED_SAFE','BLOCKED'))::int AS failed,
    count(*) FILTER(WHERE "deliveryStatus"='UNKNOWN')::int AS unknown,
    (SELECT count(*)::int FROM (
      SELECT "caseId" FROM pubs GROUP BY "caseId"
      HAVING bool_or("editorialStatus"='DRAFT') AND NOT bool_or("editorialStatus"='IN_REVIEW')
    ) draft_cases) AS "draftCases" FROM pubs`);
  const cases = await tx.bttyCase.count({ where: { organizationId: org } });
  return { cases, ...counts };
}

@Injectable()
export class BttyWorkspaceService {
  constructor(private readonly db: PrismaService) {}
  async overview(org: string) {
    return this.db.$transaction(
      async (tx) => {
        const { failed, unknown, draftCases, ...counts } = await workspaceCounts(tx, org);
        const recent = await tx.$queryRaw<any[]>(
          Prisma.sql`SELECT c.id,c.title,c.address,c."workDate",greatest(c."updatedAt",max(p."updatedAt")) AS "updatedAt" FROM btty_cases c LEFT JOIN btty_publications p ON p."caseId"=c.id AND p."organizationId"=c."organizationId" WHERE c."organizationId"=${org} GROUP BY c.id ORDER BY greatest(c."updatedAt",max(p."updatedAt")) DESC,c.id ASC LIMIT 6`
        );
        return { counts, recent };
      },
      { isolationLevel: 'RepeatableRead' }
    );
  }
  async home(org: string) {
    return this.db.$transaction(async (tx) => {
      const counts = await workspaceCounts(tx, org);
      const rows = await tx.$queryRaw<HomeRow[]>(Prisma.sql`
        WITH pubs AS (${projection(org)}), cards AS (
          SELECT "caseId", max("updatedAt") AS activity,
            bool_or("editorialStatus"='IN_REVIEW') AS review,
            bool_or("editorialStatus"='DRAFT') AS draft,
            bool_or(NOT fresh) AS stale,
            bool_or(coalesce("deliveryStatus" IN ('FAILED_SAFE','BLOCKED'), false)) AS failed,
            bool_or(coalesce("deliveryStatus"='UNKNOWN', false)) AS unknown,
            array_agg(DISTINCT "platformKey" ORDER BY "platformKey")
              FILTER (WHERE "platformKey" IS NOT NULL AND kind='DERIVED') AS platforms
          FROM pubs GROUP BY "caseId"
        ), ranked AS (
          SELECT cards.*, greatest(cards.activity,c."updatedAt") AS "updatedAt",
            row_number() OVER (PARTITION BY cards.review ORDER BY greatest(cards.activity,c."updatedAt") DESC,c.id) AS rank
          FROM cards JOIN btty_cases c ON c.id=cards."caseId" AND c."organizationId"=${org}
          WHERE cards.draft OR cards.review
        )
        SELECT ranked."caseId" AS id,coalesce(nullif(btrim(r.title),''),m."caseTitle") AS title,
          left(r.body,4000) AS body,r.format,r.id AS "revisionId",ranked."updatedAt",
          ranked.platforms,ranked.review,ranked.stale,ranked.failed,ranked.unknown
        FROM ranked JOIN pubs m ON m."caseId"=ranked."caseId" AND m.kind='MASTER'
        JOIN btty_revisions r ON r.id=m."revisionId" AND r."organizationId"=${org}
        WHERE ranked.rank <= 6 ORDER BY ranked."updatedAt" DESC,ranked."caseId"`);
      const photos = await tx.bttyRevisionAsset.findMany({
        where: {
          organizationId: org,
          revisionId: { in: rows.map((row) => row.revisionId) },
          assetVersion: { organizationId: org, mime: { startsWith: 'image/' } },
        },
        orderBy: [{ cover: 'desc' }, { position: 'asc' }],
        select: { revisionId: true, assetVersionId: true },
      });
      const photoIds = new Map<string, Set<string>>();
      for (const photo of photos) {
        const ids = photoIds.get(photo.revisionId) || new Set<string>();
        ids.add(photo.assetVersionId);
        photoIds.set(photo.revisionId, ids);
      }
      const channels = await tx.integration.findMany({
        where: { organizationId: org, deletedAt: null },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, customName: true, providerIdentifier: true, picture: true },
      });
      return {
        counts, channels,
        materials: rows.map(({ revisionId, platforms, ...row }) => {
          const ids = photoIds.get(revisionId);
          return {
            ...row, platforms: platforms || [],
            photoCount: ids?.size || 0, photos: ids ? [...ids].slice(0, 3) : [],
          };
        }),
      };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async createProject(actor: string, id: string, name: string) {
    try {
      return await this.db.organization.create({
        data: { id, name, users: { create: { userId: actor, role: 'SUPERADMIN' } } },
        select: { id: true, name: true },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const existing = await this.db.organization.findFirst({
        where: { id, name, deletedAt: null, users: { some: { userId: actor, role: 'SUPERADMIN', disabled: false } } },
        select: { id: true, name: true },
      });
      if (!existing) throw new ConflictException({ code: 'BTTY_IDEMPOTENCY_CONFLICT' });
      return existing;
    }
  }
  async cases(org: string, input: unknown) {
    const q = parse(catalogSchema, input),
      pattern = '%' + q.q.replace(/[\\%_]/g, '\\$&') + '%';
    const order = {
      updated: Prisma.sql`greatest(c."updatedAt",s."lastActivityAt")`,
      title: Prisma.sql`c.title`,
      workDate: Prisma.sql`c."workDate"`,
    }[q.sort];
    const direction =
      q.direction === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const cte = Prisma.sql`WITH pubs AS (${projection(
      org
    )}), stats AS (SELECT "caseId",count(*)::int AS publications,max("updatedAt") AS "lastActivityAt",count(*) FILTER(WHERE ${attention})::int AS attention, bool_or(${filter(
      q.filter
    )}) AS matches FROM pubs GROUP BY "caseId")`;
    const where = Prisma.sql`c."organizationId"=${org} AND (c.title ILIKE ${pattern} OR coalesce(c.address,'') ILIKE ${pattern}) AND s.matches`;
    return this.db.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<any[]>(
          Prisma.sql`${cte} SELECT c.*,s.publications,s.attention,greatest(c."updatedAt",s."lastActivityAt") AS "lastActivityAt" FROM btty_cases c JOIN stats s ON s."caseId"=c.id WHERE ${where} ORDER BY ${order} ${direction} NULLS LAST,c.id ASC LIMIT ${q.limit} OFFSET ${q.offset}`
        );
        const [count] = await tx.$queryRaw<any[]>(
          Prisma.sql`${cte} SELECT count(*)::int AS total FROM btty_cases c JOIN stats s ON s."caseId"=c.id WHERE ${where}`
        );
        return { rows, total: count.total, limit: q.limit, offset: q.offset };
      },
      { isolationLevel: 'RepeatableRead' }
    );
  }
  async publications(org: string, input: unknown) {
    const q = parse(catalogSchema, input),
      pattern = '%' + q.q.replace(/[\\%_]/g, '\\$&') + '%';
    return this.db.$transaction(
      async (tx) => {
        const where = Prisma.sql`${filter(
          q.filter
        )} AND ("caseTitle" ILIKE ${pattern} OR "revisionTitle" ILIKE ${pattern})`;
        const rows = await tx.$queryRaw<any[]>(
          Prisma.sql`WITH pubs AS (${projection(
            org
          )}) SELECT * FROM pubs WHERE ${where} ORDER BY "updatedAt" DESC,id ASC LIMIT ${
            q.limit
          } OFFSET ${q.offset}`
        );
        const [count] = await tx.$queryRaw<any[]>(
          Prisma.sql`WITH pubs AS (${projection(
            org
          )}) SELECT count(*)::int AS total FROM pubs WHERE ${where}`
        );
        return { rows, total: count.total };
      },
      { isolationLevel: 'RepeatableRead' }
    );
  }
  async workbench(org: string, id: string) {
    return this.db.$transaction(
      async (tx) => {
        const card = await tx.bttyCase.findFirst({
          where: { id, organizationId: org },
        });
        if (!card) throw new NotFoundException();
        const publications = await tx.$queryRaw<any[]>(
          Prisma.sql`WITH pubs AS (${projection(
            org
          )}) SELECT pubs.*,r.content AS "revisionContent" FROM pubs JOIN btty_revisions r ON r.id=pubs."revisionId" AND r."organizationId"=pubs."organizationId" WHERE pubs."caseId"=${id} ORDER BY pubs.kind DESC,pubs."createdAt",pubs.id`
        );
        return { card, publications };
      },
      { isolationLevel: 'RepeatableRead' }
    );
  }
  async revision(org: string, caseId: string, id: string) {
    const revision = await this.db.bttyRevision.findFirst({
      where: { id, organizationId: org, caseId },
      include: {
        sourceMasterRevision: {
          select: { id: true, number: true, title: true },
        },
        publication: {
          select: {
            kind: true,
            platformKey: true,
            formatKey: true,
            case: { select: { title: true } },
          },
        },
        assets: {
          orderBy: { position: 'asc' },
          select: {
            assetVersionId: true,
            position: true,
            cover: true,
            assetVersion: {
              select: { mime: true, sha256: true, byteSize: true },
            },
          },
        },
      },
    });
    if (!revision) throw new NotFoundException();
    return revision;
  }
  async calendar(org: string, input: unknown) {
    const q = parse(
      z
        .object({
          from: z.string().datetime({ offset: true }).optional(),
          to: z.string().datetime({ offset: true }).optional(),
          filter: z
            .enum(['scheduled', 'all', 'errors', 'published'])
            .default('scheduled'),
          limit: z.coerce.number().int().min(1).max(100).default(30),
          offset: z.coerce.number().int().min(0).max(10000).default(0),
        })
        .strict()
        .refine(
          (v) =>
            (!v.from && !v.to) ||
            (!!v.from && !!v.to && new Date(v.from) < new Date(v.to))
        ),
      input
    );
    const statuses: any =
      q.filter === 'scheduled'
        ? ['READY']
        : q.filter === 'errors'
        ? ['FAILED_SAFE', 'UNKNOWN', 'BLOCKED']
        : q.filter === 'published'
        ? ['SENT', 'MANUAL_RECORDED']
        : null;
    const where: Prisma.BttyDispatchCommandWhereInput = {
      organizationId: org,
      ...(statuses ? { status: { in: statuses } } : {}),
      ...(q.from
        ? { scheduledAt: { gte: new Date(q.from), lt: new Date(q.to!) } }
        : {}),
    };
    return this.db.$transaction(
      async (tx) => ({
        total: await tx.bttyDispatchCommand.count({ where }),
        rows: await tx.bttyDispatchCommand.findMany({
          where,
          orderBy: [{ scheduledAt: 'asc' }, { id: 'asc' }],
          take: q.limit,
          skip: q.offset,
          include: {
            revision: { select: { title: true, number: true } },
            publication: {
              select: {
                kind: true,
                platformKey: true,
                formatKey: true,
                case: { select: { title: true } },
              },
            },
          },
        }),
      }),
      { isolationLevel: 'RepeatableRead' }
    );
  }
  async assetUsage(org: string, caseId: string) {
    if (
      !(await this.db.bttyCase.count({
        where: { organizationId: org, id: caseId },
      }))
    )
      throw new NotFoundException();
    return this.db.bttyRevisionAsset.findMany({
      where: { organizationId: org, caseId },
      select: {
        assetVersionId: true,
        position: true,
        cover: true,
        revision: {
          select: {
            number: true,
            publicationId: true,
            title: true,
            origin: true,
          },
        },
      },
      orderBy: { revisionId: 'asc' },
      take: 1000,
    });
  }
}
