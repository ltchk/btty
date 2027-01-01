import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { z } from 'zod';
import { parse } from '../cases/contracts';
import { materialCard } from './material-card';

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
  SELECT p.*, coalesce(c.title,i.title) AS "caseTitle", c.address, c."workDate", r.title AS "revisionTitle",
    r.id AS "revisionId",
    coalesce((i.type='SOCIAL' OR p.kind='MASTER' OR (p."lastCheckedMasterRevisionId"=mr.id AND p."syncStatus" IN ('CURRENT','SYNCED'))),false) AS fresh,
    d.status AS "deliveryStatus", d."scheduledAt", d.mode AS "deliveryMode", d.id AS "commandId"
  FROM btty_publications p JOIN btty_content_items i ON i.id=p."contentItemId" AND i."organizationId"=p."organizationId"
  LEFT JOIN btty_cases c ON c.id=p."caseId" AND c."organizationId"=p."organizationId"
  JOIN btty_revisions r ON r."publicationId"=p.id AND r."organizationId"=p."organizationId" AND r.number=p.version
  LEFT JOIN btty_publications m ON m."caseId"=p."caseId" AND m."organizationId"=p."organizationId" AND m.kind='MASTER'
  LEFT JOIN btty_revisions mr ON mr."publicationId"=m.id AND mr."organizationId"=m."organizationId" AND mr.number=m.version
  LEFT JOIN LATERAL (SELECT status,"scheduledAt",mode,id FROM btty_dispatch_commands WHERE "publicationId"=p.id AND "organizationId"=p."organizationId" ORDER BY "createdAt" DESC,id DESC LIMIT 1) d ON true
  WHERE p."organizationId"=${org} AND NOT p.archived AND p.kind<>'COMMON'
    AND (p.kind<>'STANDALONE' OR p."platformKey" IS NOT NULL)`;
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
  type: string;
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
    testPublished: number; telegramPublished: number; manualPublished: number; errors: number;
    failed: number; unknown: number; draftCases: number;
  }[]>(Prisma.sql`WITH pubs AS (${projection(org)}) SELECT
    count(*) FILTER(WHERE "editorialStatus"='DRAFT')::int AS drafts,
    count(*) FILTER(WHERE NOT fresh)::int AS stale,
    count(*) FILTER(WHERE "editorialStatus"='IN_REVIEW')::int AS review,
    count(*) FILTER(WHERE "deliveryStatus"='READY')::int AS scheduled,
    count(*) FILTER(WHERE "deliveryStatus"='SENT' AND "deliveryMode"='FAKE')::int AS "testPublished",
    count(*) FILTER(WHERE "deliveryStatus"='SENT' AND "deliveryMode"='TELEGRAM')::int AS "telegramPublished",
    count(*) FILTER(WHERE "deliveryStatus"='MANUAL_RECORDED')::int AS "manualPublished",
    count(*) FILTER(WHERE "deliveryStatus" IN ('FAILED_SAFE','UNKNOWN','BLOCKED'))::int AS errors,
    count(*) FILTER(WHERE "deliveryStatus" IN ('FAILED_SAFE','BLOCKED'))::int AS failed,
    count(*) FILTER(WHERE "deliveryStatus"='UNKNOWN')::int AS unknown,
    (SELECT count(*)::int FROM btty_content_items i WHERE i."organizationId"=${org}
      AND NOT EXISTS(SELECT 1 FROM pubs p WHERE p."contentItemId"=i.id AND p."editorialStatus"='IN_REVIEW')
      AND (NOT EXISTS(SELECT 1 FROM pubs p WHERE p."contentItemId"=i.id) OR EXISTS(SELECT 1 FROM pubs p WHERE p."contentItemId"=i.id AND p."editorialStatus"='DRAFT'))) AS "draftCases" FROM pubs`);
  const cases = await tx.bttyContentItem.count({ where: { organizationId: org } });
  return { cases, ...counts };
}

// Full local runtime can briefly page under load. Keep projection snapshots
// consistent, with a bounded read budget below the client's 30s deadline.
// Approval, dispatch and all writers retain their existing transaction limits.
const workspaceReadOptions = { isolationLevel: 'RepeatableRead', timeout: 15000 } as const;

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
      workspaceReadOptions
    );
  }
  async home(org: string) {
    return this.db.$transaction(async (tx) => {
      const counts = await workspaceCounts(tx, org);
      const rows = await this.materialRows(tx,org,{},true);
      const photos = await tx.bttyRevisionAsset.findMany({
        where: {
          organizationId: org,
          revisionId: { in: rows.map((row) => row.revisionId).filter(Boolean) },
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
        materials: rows.map(row => materialCard(row, photoIds.get(row.revisionId))),
      };
    }, workspaceReadOptions);
  }

  private async materialRows(tx: Prisma.TransactionClient,org: string,input: any,home=false) {
    const q=parse(catalogSchema,input),pattern='%'+q.q.replace(/[\\%_]/g,'\\$&')+'%';
    const order=q.sort==='title'?Prisma.sql`title`:Prisma.sql`"updatedAt"`;
    const direction=q.direction==='asc'?Prisma.sql`ASC`:Prisma.sql`DESC`;
    return tx.$queryRaw<(HomeRow & {total:number})[]>(Prisma.sql`
      WITH pubs AS (${projection(org)}), cards AS (
        SELECT i.id,i.type,i.title,i."updatedAt",c.id AS "caseId",
          coalesce(bool_or(p."editorialStatus"='IN_REVIEW'),false) AS review,
          (count(p.id)=0 OR bool_or(p."editorialStatus"='DRAFT')) AS draft,
          coalesce(bool_or(NOT p.fresh),false) AS stale,
          coalesce(bool_or(p."deliveryStatus" IN ('FAILED_SAFE','BLOCKED')),false) AS failed,
          coalesce(bool_or(p."deliveryStatus"='UNKNOWN'),false) AS unknown,
          coalesce(bool_or(p."deliveryStatus"='READY'),false) AS scheduled,
          coalesce(bool_or(p."deliveryStatus" IN ('SENT','MANUAL_RECORDED')),false) AS published,
          array_agg(DISTINCT p."platformKey" ORDER BY p."platformKey") FILTER(WHERE p."platformKey" IS NOT NULL AND p.kind<>'MASTER') AS platforms
        FROM btty_content_items i LEFT JOIN pubs p ON p."contentItemId"=i.id
        LEFT JOIN btty_cases c ON c."contentItemId"=i.id AND c."organizationId"=i."organizationId"
        WHERE i."organizationId"=${org} GROUP BY i.id,c.id
      ), selected AS (
        SELECT cards.*,coalesce(nullif(r.title,''),nullif(cards.title,''),'Без названия') AS "displayTitle",
          coalesce(left(r.body,4000),'') AS body,coalesce(r.format,'text') AS format,r.id AS "revisionId"
        FROM cards LEFT JOIN LATERAL (
          SELECT r.* FROM btty_publications p JOIN btty_revisions r ON r."publicationId"=p.id AND r.number=p.version AND r."organizationId"=p."organizationId"
          WHERE p."organizationId"=${org} AND p."contentItemId"=cards.id AND NOT p.archived
          ORDER BY CASE p.kind WHEN 'MASTER' THEN 0 WHEN 'COMMON' THEN 1 ELSE 2 END,p.id LIMIT 1
        ) r ON true
      ), matches AS (
        SELECT *,count(*) OVER()::int AS total,row_number() OVER(PARTITION BY review ORDER BY "updatedAt" DESC,id) AS rank FROM selected
        WHERE (${home} = false OR draft OR review) AND ("displayTitle" ILIKE ${pattern} OR body ILIKE ${pattern})
          AND ${q.filter==='all'?Prisma.sql`true`:q.filter==='attention'?Prisma.sql`(stale OR failed OR unknown)`:q.filter==='errors'?Prisma.sql`(failed OR unknown)`:({draft:Prisma.sql`draft`,review:Prisma.sql`review`,scheduled:Prisma.sql`scheduled`,published:Prisma.sql`published`}[q.filter]||Prisma.sql`true`)}
      ) SELECT id,type,"caseId","displayTitle" AS title,body,format,"revisionId","updatedAt",platforms,review,stale,failed,unknown,total FROM matches
      WHERE ${home?Prisma.sql`rank<=6`:Prisma.sql`true`} ORDER BY ${order} ${direction},id LIMIT ${home?12:q.limit} OFFSET ${home?0:q.offset}`);
  }
  async posts(org: string, input: unknown) {
    const q = parse(z.object({
      trash: z.enum(['true','false']).optional(),
      results: z.enum(['true']).optional(),
      from: z.string().datetime().optional(),
      to: z.string().datetime().optional(),
      offset: z.coerce.number().int().min(0).max(10000).default(0),
    }).strict().refine(v => {
      if (!v.from && !v.to) return true;
      if (!v.from || !v.to) return false;
      const duration = Date.parse(v.to) - Date.parse(v.from);
      return duration > 0 && duration <= 43 * 86400000;
    }), input);
    const range = q.from && q.to
      ? Prisma.sql`AND e.date >= ${new Date(q.from)} AND e.date < ${new Date(q.to)}`
      : Prisma.empty;
    // Keep confirmed posts on their original revisions, even after a later edit.
    // Test deliveries have no external publication to display.
    return this.db.$transaction(async tx => {
      const rows = await tx.$queryRaw<{
        id:string; contentItemId:string; caseId:string|null; revisionId:string; date:Date;
        status:string; title:string; body:string; format:string; formatKey:string; channelName:string|null;
        completedAt:Date|null;
        integrationId:string|null; platformKey:string|null; author:string; rubric:string|null;
        remoteUrl:string|null; errorCode:string|null;publicationId:string;version:number;removalId:string|null;
        materialVersion:number;individualSchedule:boolean;partialCount:number|null;
        telegramSettings?:{disable_sound?:boolean;send_in_circle?:boolean;telegramMode?:string;bttyVideoCovers?:Record<string,string>};
      }[]>(Prisma.sql`
        WITH entries AS (
          SELECT c.id, c."publicationId", c.version, c."contentItemId", c."caseId", c."revisionId", c."scheduledAt" AS date,
            CASE WHEN c.status='SENT' AND a."externalId" IS NULL THEN 'UNKNOWN' ELSE c.status::text END AS status,
            c."platformKey", p."formatKey", p."integrationId", b.snapshot->'telegram'->>'title' AS "channelName",
            a."remoteUrl", c."errorCode", c."requestedById" AS actor,
            CASE WHEN c.status='UNKNOWN' AND a."externalId" IS NOT NULL THEN
              (SELECT jsonb_array_length(ev.details->'messageIds') FROM btty_action_events ev
                WHERE ev."organizationId"=c."organizationId" AND ev."publicationId"=c."publicationId"
                AND ev.action='DISPATCH_UNKNOWN' AND ev.details->>'attemptId'=a.id LIMIT 1)
            END AS "partialCount", a."completedAt"
          FROM btty_dispatch_commands c
          JOIN btty_publications p ON p."organizationId"=c."organizationId" AND p.id=c."publicationId"
          JOIN btty_approvals b ON b."organizationId"=c."organizationId" AND b.id=c."approvalId"
          LEFT JOIN btty_dispatch_attempts a ON a."organizationId"=c."organizationId" AND a."commandId"=c.id
            AND a."resultSource"='TELEGRAM_API' AND a.status IN ('SENT','UNKNOWN','FAILED_SAFE','BLOCKED')
            AND a.number=(SELECT max(latest.number) FROM btty_dispatch_attempts latest
              WHERE latest."organizationId"=c."organizationId" AND latest."commandId"=c.id)
          WHERE c."organizationId"=${org} AND c.mode='TELEGRAM' AND c.status<>'CANCELLED'
          UNION ALL
          SELECT p.id, p.id, p.version, p."contentItemId", p."caseId", r.id,
            coalesce(p."plannedAt",CASE WHEN plan.value->>'when'='SCHEDULE'
              AND plan.value->>'at' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2})?(Z|[+-][0-9]{2}:[0-9]{2})$'
              AND pg_input_is_valid(plan.value->>'at','timestamp with time zone')
              THEN (plan.value->>'at')::timestamptz END,i."updatedAt"),
            p."editorialStatus"::text, p."platformKey", p."formatKey", channel.id, channel.name,
            NULL, NULL, i."createdById", NULL, NULL
          FROM btty_publications p
          JOIN btty_content_items i ON i."organizationId"=p."organizationId" AND i.id=p."contentItemId"
          JOIN btty_revisions r ON r."organizationId"=p."organizationId" AND r."publicationId"=p.id AND r.number=p.version
          LEFT JOIN btty_publications shared ON shared."organizationId"=p."organizationId"
            AND shared."contentItemId"=p."contentItemId" AND shared.kind='COMMON'
          LEFT JOIN btty_revisions shared_head ON shared_head."organizationId"=shared."organizationId"
            AND shared_head."publicationId"=shared.id AND shared_head.number=shared.version
          CROSS JOIN LATERAL (SELECT coalesce(
            shared_head.content->'settings'->'bttyCardSchedules'->p."variantKey",
            shared_head.content->'settings'->'bttySchedule') AS value) plan
          LEFT JOIN "Integration" channel ON channel."organizationId"=p."organizationId" AND channel.id=p."integrationId"
            AND channel."deletedAt" IS NULL
          WHERE p."organizationId"=${org} AND NOT p.archived AND p.kind<>'DERIVED'
            AND (p.kind<>'COMMON' OR NOT EXISTS (
              SELECT 1 FROM btty_publications child WHERE child."organizationId"=p."organizationId"
                AND child."contentItemId"=p."contentItemId" AND child.kind='STANDALONE' AND NOT child.archived))
            AND NOT EXISTS (SELECT 1 FROM btty_dispatch_commands c WHERE c."organizationId"=p."organizationId"
              AND c."revisionId"=r.id AND c.mode='TELEGRAM' AND c.status<>'CANCELLED')
        )
        SELECT e.*, visibility.id AS "removalId", r.title, left(r.body, ${q.results ? 1000 : 64000}::int) AS body, r.format,
          CASE WHEN e."platformKey"='telegram' THEN jsonb_strip_nulls(jsonb_build_object(
            'pin',r.content->'settings'->'pin',
            'disable_sound',r.content->'settings'->'disable_sound',
            'bttyTelegram',r.content->'settings'->'bttyTelegram',
            'bttyLinkPreview',r.content->'settings'->'bttyLinkPreview',
            'send_in_circle',r.content->'settings'->'send_in_circle',
            'telegramMode',r.content->'settings'->'telegramMode',
            'bttyVideoCovers',r.content->'settings'->'bttyVideoCovers')) END AS "telegramSettings",
          CASE WHEN e.status='SENT' THEN (SELECT ev.details->'telegramActions' FROM btty_action_events ev
            WHERE ev."organizationId"=${org} AND ev."publicationId"=e."publicationId"
            AND ev.action='DISPATCH_SENT' AND ev.details->>'commandId'=e.id LIMIT 1) END AS "telegramActions",
          item.version AS "materialVersion",
          (common.content->'settings'->'bttyCardSchedules'->target."variantKey" IS NOT NULL) AS "individualSchedule",
          concat_ws(' ',u.name,u."lastName") AS author,
          common.content->'settings'->'bttyRubric'->>'name' AS rubric
        FROM entries e JOIN btty_revisions r ON r."organizationId"=${org} AND r.id=e."revisionId"
        JOIN btty_content_items item ON item."organizationId"=${org} AND item.id=e."contentItemId"
        JOIN btty_publications target ON target."organizationId"=${org} AND target.id=e."publicationId"
        LEFT JOIN "UserOrganization" membership ON membership."organizationId"=${org} AND membership."userId"=e.actor
        LEFT JOIN "User" u ON u.id=membership."userId"
        LEFT JOIN btty_publications cp ON cp."organizationId"=${org} AND cp."contentItemId"=e."contentItemId" AND cp.kind='COMMON'
        LEFT JOIN btty_revisions common ON common."organizationId"=${org} AND common."publicationId"=cp.id AND common.number=cp.version
        LEFT JOIN LATERAL (
          SELECT a.id, a.action FROM btty_action_events a
          WHERE a."organizationId"=${org} AND a."publicationId"=e."publicationId"
            AND a.action IN ('CARD_REMOVED','CARD_RESTORED')
            AND a.details->>'cardId'=e.id AND a.details->>'revisionId'=e."revisionId"
          ORDER BY a."createdAt" DESC,a.id DESC LIMIT 1
        ) visibility ON visibility.action='CARD_REMOVED'
        WHERE ${q.trash==='true' ? Prisma.sql`visibility.id IS NOT NULL` : Prisma.sql`visibility.id IS NULL`}
        ${range}
        ${q.results ? Prisma.sql`AND e.status IN ('SENT','FAILED_SAFE','UNKNOWN','BLOCKED')` : Prisma.empty}
        ORDER BY ${q.results ? Prisma.sql`coalesce(e."completedAt",e.date)` : Prisma.sql`e.date`} DESC,e.id LIMIT 200 OFFSET ${q.offset}`);
      const assets = q.results ? [] : await tx.bttyRevisionAsset.findMany({
        where:{organizationId:org,revisionId:{in:rows.map(r=>r.revisionId)}},
        orderBy:{position:'asc'},select:{revisionId:true, assetVersionId:true,assetVersion:{select:{
          mime:true,byteSize:true,media:{select:{originalName:true,type:true}},
        }}},
      });
      const actions=await tx.bttyActionEvent.findMany({
        where:{organizationId:org,publicationId:{in:rows.map(r=>r.publicationId)},
          action:{in:['CARD_REMOVED','CARD_RUBRIC','CARD_SHARE','TELEGRAM_DELETE_REQUEST','TELEGRAM_DELETE_FAILED','TELEGRAM_DELETED']}},
        orderBy:[{createdAt:'desc'},{id:'desc'}],select:{action:true,details:true,id:true},
      });
      return { rows:rows.map(row=>{
        const events=actions.filter(a=>(a.details as any).cardId===row.id && (a.details as any).revisionId===row.revisionId);
        const rubric=events.find(a=>a.action==='CARD_RUBRIC');
        const share=events.find(a=>a.action==='CARD_SHARE'||a.action==='CARD_REMOVED');
        const removal=events.find(a=>a.action.startsWith('TELEGRAM_DELETE'));
        const deleted=removal?.action==='TELEGRAM_DELETED';
        return {...row, status:deleted?'DELETED':row.status,remoteUrl:deleted?null:row.remoteUrl,
          removalPending:removal?.action==='TELEGRAM_DELETE_REQUEST',
          shareId:(share?.details as any)?.enabled?share.id:null,
          rubric:rubric?(rubric.details as any).rubric?.name||null:row.rubric,
          media:assets.filter(a=>a.revisionId===row.revisionId).map(a=>({
            id:a.assetVersionId,mime:a.assetVersion.mime,
            ...(a.assetVersion.media.originalName ? {
              [a.assetVersion.media.type==='document' ? 'document' : 'fileInfo']:
                {name:a.assetVersion.media.originalName,byteSize:a.assetVersion.byteSize},
            } : {}),
          })),
        };
      }) };
    },workspaceReadOptions);
  }
  async materials(org: string,input: unknown) {
    const q=parse(catalogSchema,input);
    return this.db.$transaction(async tx=>{
      const rows=await this.materialRows(tx,org,q);
      const photos=await tx.bttyRevisionAsset.findMany({where:{organizationId:org,revisionId:{in:rows.map(r=>r.revisionId).filter(Boolean)},assetVersion:{organizationId:org,mime:{startsWith:'image/'}}},orderBy:[{cover:'desc'},{position:'asc'}],select:{revisionId:true,assetVersionId:true}});
      const total=rows[0]?.total||(q.offset?(await this.materialRows(tx,org,{...q,offset:0,limit:1}))[0]?.total:0)||0;
      return {rows:rows.map(r=>materialCard(r,photos.filter(p=>p.revisionId===r.revisionId).map(p=>p.assetVersionId))),total};
    },workspaceReadOptions);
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
      workspaceReadOptions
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
      workspaceReadOptions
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
      workspaceReadOptions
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
                contentItemId: true,
                contentItem: { select: { title: true, type: true } },
                integration: { select: {id:true,name:true,providerIdentifier:true,picture:true} },
                platformKey: true,
                formatKey: true,
                case: { select: { title: true } },
              },
            },
          },
        }),
      }),
      workspaceReadOptions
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
