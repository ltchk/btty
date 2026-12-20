import { assertCaseEditable } from '../delivery/write-lock';
import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { canonicalArticle } from '../cases/article-content';
import { fingerprint, normalizeMaterials, parse, restoreSchema } from '../cases/contracts';
import { contentSchema, derivedSchema, editSchema, expectedSchema, importSchema, proposalSchema, syncStartSchema } from './contracts';
import { rulesFor } from './platforms';
type Tx = Prisma.TransactionClient;
export const versionConflict = () => new ConflictException({ code: 'BTTY_VERSION_CONFLICT' });

@Injectable()
export class BttyEditorialService {
  constructor(private readonly db: PrismaService) {}
  async lock(tx: Tx, org: string, caseId: string) {
    const rows = await tx.$queryRaw`SELECT id FROM btty_cases WHERE id=${caseId} AND "organizationId"=${org} FOR UPDATE`;
    if (!(rows as any[]).length) throw new NotFoundException();
  }
  async publication(tx: Tx, org: string, caseId: string, id: string) {
    const p = await tx.bttyPublication.findFirst({ where: { id, organizationId: org, caseId, kind: 'DERIVED' } });
    if (!p) throw new NotFoundException(); return p;
  }
  async head(tx: Tx, org: string, publicationId: string, number: number) {
    return tx.bttyRevision.findUniqueOrThrow({ where: { organizationId_publicationId_number: { organizationId: org, publicationId, number } } });
  }
  async master(tx: Tx, org: string, caseId: string) {
    const p = await tx.bttyPublication.findUniqueOrThrow({ where: { organizationId_caseId_variantKey: { organizationId: org, caseId, variantKey: 'master' } } });
    return this.head(tx, org, p.id, p.version);
  }
  async source(tx: Tx, org: string, caseId: string, id: string) {
    const revision = await tx.bttyRevision.findFirst({ where: { id, organizationId: org, caseId, publication: { kind: 'MASTER' } } });
    if (!revision) throw new UnprocessableEntityException({ code: 'BTTY_MASTER_REVISION_UNAVAILABLE' }); return revision;
  }
  async canonical(tx: Tx, org: string, caseId: string, input: unknown) {
    const c = parse(contentSchema, input);
    const ids = c.media.map(m => m.assetVersionId);
    if (ids.length && await tx.bttyAssetVersion.count({ where: { organizationId: org, caseId, id: { in: ids } } }) !== ids.length)
      throw new UnprocessableEntityException({ code: 'BTTY_ASSET_UNAVAILABLE' });
    return { ...c, ...canonicalArticle(c) };
  }
  content(r: any): any { return { title: r.title, body: r.body, format: r.format, summary: '', hashtags: [], links: [], settings: {}, media: [], ...r.content }; }
  async append(tx: Tx, org: string, actor: string, p: any, content: any, extra: any) {
    await assertCaseEditable(tx,org,p.caseId);
    const number = ((await tx.bttyRevision.aggregate({ where: { organizationId: org, publicationId: p.id }, _max: { number: true } }))._max.number || 0) + 1;
    const previous = number > 1 ? await tx.bttyRevision.findUnique({ where: { organizationId_publicationId_number: { organizationId: org, publicationId: p.id, number: p.version } } }) : null;
    extra = { ...extra, provenance: { ...extra.provenance, previousWorkingRevisionId: previous?.id || null,
      changedFields: Object.keys(content).filter(k => !previous || fingerprint(content[k]) !== fingerprint(this.content(previous)[k])) } };
    const { title, body, format, ...rich } = content;
    const revision = await tx.bttyRevision.create({ data: { organizationId: org, caseId: p.caseId, publicationId: p.id, number,
      title, body, format, content: rich, contentHash: fingerprint(content), actorId: actor, ...extra } });
    if (rich.media?.length) await tx.bttyRevisionAsset.createMany({ data: rich.media.map((m: any, position: number) => ({
      organizationId: org, caseId: p.caseId, revisionId: revision.id, assetVersionId: m.assetVersionId, position, cover: m.cover,
    })) });
    return revision;
  }
  async get(org: string, caseId: string, id: string) {
    // Consistent head/master/freshness snapshot while concurrent saves serialize on case.
    return this.db.$transaction(async tx => {
      await this.lock(tx, org, caseId);
      const p = await this.publication(tx, org, caseId, id), revision = await this.head(tx, org, p.id, p.version), master = await this.master(tx, org, caseId);
      return { ...p, revision: { ...revision, fullContent: this.content(revision) }, currentMasterRevisionId: master.id,
        fresh: p.lastCheckedMasterRevisionId === master.id && ['CURRENT', 'SYNCED'].includes(p.syncStatus) };
    });
  }
  async list(org: string, caseId: string) {
    if (!await this.db.bttyCase.count({ where: { organizationId: org, id: caseId } })) throw new NotFoundException();
    return this.db.bttyPublication.findMany({ where: { organizationId: org, caseId, kind: 'DERIVED' }, orderBy: { createdAt: 'asc' }, take: 100 });
  }
  async create(org: string, actor: string, caseId: string, input: unknown) {
    const data = parse(derivedSchema, input);
    const id = await this.db.$transaction(async tx => {
      await this.lock(tx, org, caseId);
      const content = await this.canonical(tx, org, caseId, data.content);
      await this.source(tx, org, caseId, data.sourceMasterRevisionId);
      const hash = fingerprint({ ...data, content });
      const existing = await tx.bttyPublication.findUnique({ where: { organizationId_caseId_variantKey: { organizationId: org, caseId, variantKey: data.variantKey } } });
      if (existing) { if (existing.kind !== 'DERIVED' || existing.creationHash !== hash) throw new ConflictException({ code: 'BTTY_IDEMPOTENCY_CONFLICT' }); return existing.id; }
      const master = await this.master(tx, org, caseId);
      const p = await tx.bttyPublication.create({ data: { organizationId: org, caseId, kind: 'DERIVED', variantKey: data.variantKey,
        platformKey: data.platformKey, formatKey: data.formatKey, creationHash: hash, plannedAt: data.plannedAt ? new Date(data.plannedAt) : null,
        lastCheckedMasterRevisionId: data.sourceMasterRevisionId, syncStatus: master.id === data.sourceMasterRevisionId ? 'CURRENT' : 'NEEDS_SYNC' } });
      await this.append(tx, org, actor, p, content, { sourceMasterRevisionId: data.sourceMasterRevisionId, origin: 'MANUAL', provenance: { action: 'create', plannedAt: data.plannedAt ? new Date(data.plannedAt).toISOString() : null } });
      return p.id;
    });
    return this.get(org, caseId, id);
  }
  async edit(org: string, actor: string, caseId: string, id: string, input: unknown, restore = false) {
    const data: any = parse(restore ? restoreSchema : editSchema, input);
    await this.db.$transaction(async tx => {
      await this.lock(tx, org, caseId); const p = await this.publication(tx, org, caseId, id);
      if (p.version !== data.expectedVersion) throw versionConflict();
      const previous = await this.head(tx, org, p.id, p.version);
      const source = restore ? await tx.bttyRevision.findUnique({ where: { organizationId_publicationId_number: { organizationId: org, publicationId: id, number: data.revisionNumber } } }) : previous;
      if (!source) throw new NotFoundException();
      const content = await this.canonical(tx, org, caseId, restore ? this.content(source) : data.content);
      const old = this.content(previous), fields = (Object.keys(content) as Array<keyof typeof content>).filter(k => fingerprint(content[k]) !== fingerprint(old[k]));
      const desiredPlan = restore ? (source.provenance as any)?.plannedAt || null
        : data.plannedAt !== undefined ? (data.plannedAt ? new Date(data.plannedAt).toISOString() : null) : p.plannedAt?.toISOString() || null;
      const scheduleChanged = (p.plannedAt?.toISOString() || null) !== desiredPlan;
      if (!restore && !fields.length && !scheduleChanged) return;
      const revision = await this.append(tx, org, actor, p, content, { sourceMasterRevisionId: source.sourceMasterRevisionId,
        origin: restore ? 'RESTORE' : 'MANUAL', restoredFromRevisionId: restore ? source.id : null,
        provenance: { previousRevisionId: previous.id, changedFields: fields, scheduleChanged, plannedAt: desiredPlan, previousPlannedAt: p.plannedAt?.toISOString() || null },
        manualChanges: { protected: true, fields: [...new Set([...(previous.manualChanges as any)?.fields || [], ...fields])], restored: restore } });
      const master = await this.master(tx, org, caseId);
      // A manual save cannot certify changes to the master it has not checked.
      const checked = restore ? source.sourceMasterRevisionId : p.lastCheckedMasterRevisionId;
      await tx.bttyPublication.update({ where: { id }, data: { version: revision.number, editorialStatus: 'DRAFT', syncGeneration: { increment: 1 },
        lastCheckedMasterRevisionId: checked, syncStatus: checked === master.id && (restore || ['CURRENT','SYNCED'].includes(p.syncStatus)) ? 'CURRENT' : 'NEEDS_SYNC',
        plannedAt: desiredPlan ? new Date(desiredPlan) : null } });
    }); return this.get(org, caseId, id);
  }
  async history(org: string, caseId: string, id: string, limit: number, offset: number) {
    await this.publication(this.db, org, caseId, id);
    return this.db.bttyRevision.findMany({ where: { organizationId: org, publicationId: id }, orderBy: { number: 'desc' }, take: limit, skip: offset });
  }
  async startSync(org: string, actor: string, caseId: string, id: string, input: unknown) {
    const data = parse(syncStartSchema, input);
    return this.db.$transaction(async tx => {
      await this.lock(tx, org, caseId); await assertCaseEditable(tx,org,caseId); const p = await this.publication(tx, org, caseId, id);
      if (p.version !== data.expectedVersion) throw versionConflict();
      const current = await this.head(tx, org, id, p.version), target = await this.master(tx, org, caseId);
      if(data.expectedMasterRevisionId && target.id!==data.expectedMasterRevisionId)throw versionConflict();
      const previous = current.sourceMasterRevisionId ? await this.source(tx, org, caseId, current.sourceMasterRevisionId) : null;
      const rules = rulesFor(p.platformKey!, p.formatKey!);
      const inputHash = fingerprint({ current: current.id, target: target.id, generation: p.syncGeneration, rules });
      const old = await tx.bttySyncJob.findUnique({ where: { organizationId_publicationId_inputHash: { organizationId: org, publicationId: id, inputHash } } });
      if (old) return old;
      // Durable context is bounded; full paginated history remains available separately.
      const history = await tx.bttyRevision.findMany({ where: { organizationId: org, publicationId: id }, orderBy: { number: 'desc' }, take: 20 });
      const context = { previousMaster: previous, targetMaster: target, current: { ...current, fullContent: this.content(current) }, history,
        historyTruncated: history.length === 20, manualChanges: current.manualChanges, rules, generation: p.syncGeneration };
      const job = await tx.bttySyncJob.create({ data: { organizationId: org, caseId, publicationId: id, inputHash,
        context: JSON.parse(JSON.stringify(context)), actorId: actor } });
      await tx.bttyPublication.update({ where: { id }, data: { syncStatus: 'SYNCING' } }); return job;
    });
  }
  async jobs(org: string, caseId: string, id: string, limit: number, offset: number) {
    await this.publication(this.db, org, caseId, id);
    return this.db.bttySyncJob.findMany({ where: { organizationId: org, publicationId: id }, orderBy: { createdAt: 'desc' }, take: limit, skip: offset,
      select: { id: true, organizationId: true, caseId: true, publicationId: true, inputHash: true, status: true, result: true, actorId: true, createdAt: true, completedAt: true } });
  }
  async job(org: string, caseId: string, id: string, jobId: string) {
    await this.publication(this.db, org, caseId, id);
    const job = await this.db.bttySyncJob.findFirst({ where: { id: jobId, organizationId: org, caseId, publicationId: id } });
    if (!job) throw new NotFoundException(); return job;
  }
  async finishSync(org: string, actor: string, caseId: string, id: string, jobId: string, input: unknown) {
    const data = parse(proposalSchema, input);
    return this.db.$transaction(async tx => {
      await this.lock(tx, org, caseId); await assertCaseEditable(tx,org,caseId); const p = await this.publication(tx, org, caseId, id);
      const job = await tx.bttySyncJob.findFirst({ where: { id: jobId, organizationId: org, caseId, publicationId: id } });
      if (!job) throw new NotFoundException();
      const hash = fingerprint(data);
      if (job.status !== 'PENDING') { if (job.resultHash !== hash) throw new ConflictException({ code: 'BTTY_SYNC_RESULT_CONFLICT' }); return job; }
      const c: any = job.context, current = await this.head(tx, org, id, p.version), master = await this.master(tx, org, caseId);
      const stale = current.id !== c.current.id || master.id !== c.targetMaster.id || p.syncGeneration !== c.generation
        || fingerprint(c.rules) !== fingerprint(rulesFor(p.platformKey!, p.formatKey!));
      let status: string = stale ? 'STALE' : data.outcome.toUpperCase();
      let revisionId: string | null = null;
      if (!stale) {
        let syncStatus: any = data.outcome === 'conflict' ? 'CONFLICT' : data.outcome === 'error' ? 'ERROR' : 'SYNCED';
        if (data.outcome === 'changed') {
          const content = await this.canonical(tx, org, caseId, data.content);
          const manual = (current.manualChanges as any)?.protected === true;
          if (fingerprint(content) === current.contentHash) {
            // Identical proposal is an attestation, not a gratuitous revision.
            status = 'NO_CHANGE';
          } else {
            const incoming = manual;
            const r = await this.append(tx, org, actor, p, content, { origin: 'SYNC', sourceMasterRevisionId: master.id,
              disposition: incoming ? 'INCOMING' : 'WORKING', provenance: { jobId, plannedAt: p.plannedAt?.toISOString() || null, previousRevisionId: current.id, explanation: data.explanation,
                changedFields: (Object.keys(content) as Array<keyof typeof content>).filter(k => fingerprint(content[k]) !== fingerprint(this.content(current)[k])) } });
            revisionId = r.id;
            if (incoming) { status = 'CONFLICT'; syncStatus = 'CONFLICT'; }
            else await tx.bttyPublication.update({ where: { id }, data: { version: r.number, editorialStatus: 'DRAFT' } });
          }
        }
        await tx.bttyPublication.update({ where: { id }, data: { syncStatus,
          ...(['SYNCED'].includes(syncStatus) ? { lastCheckedMasterRevisionId: master.id } : {}) } });
      }
      // Stale outcomes are retained but must never modify the publication or its freshness.
      return tx.bttySyncJob.update({ where: { id: job.id }, data: { status, resultHash: hash,
        result: { outcome: data.outcome, explanation: data.explanation, revisionId }, completedAt: new Date() } });
    });
  }
  async import(org: string, actor: string, input: unknown) {
    const data = parse(importSchema, input), payloadHash = fingerprint(data);
    return this.db.$transaction(async tx => {
      // Same source identity is serialized even before a case exists.
      const identity = JSON.stringify([org, data.sourceSystem, data.externalCaseId]);
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${identity},0))::text AS locked`;
      const receiptKey = { organizationId: org, sourceSystem: data.sourceSystem, externalCaseId: data.externalCaseId, sourceVersion: data.sourceVersion };
      const replay = await tx.bttyImportReceipt.findUnique({ where: { organizationId_sourceSystem_externalCaseId_sourceVersion: receiptKey } });
      if (replay) { if (replay.payloadHash !== payloadHash) throw new ConflictException({ code: 'BTTY_IDEMPOTENCY_CONFLICT' }); return replay; }
      let c = await tx.bttyCase.findUnique({ where: { organizationId_sourceSystem_externalCaseId: { organizationId: org, sourceSystem: data.sourceSystem, externalCaseId: data.externalCaseId } } });
      const initial = !c;
      const article = canonicalArticle(data.case.master || { title: '', body: '', format: 'html' });
      const provenance = { sourceSystem: data.sourceSystem, sourceVersion: data.sourceVersion, externalCaseId: data.externalCaseId };
      let master: any;
      if (!c) {
        const card = { title: data.case.title, workDate: data.case.workDate || null, address: data.case.address || null,
          sourceDescription: data.case.sourceDescription || null, sourceMaterials: normalizeMaterials(data.case.sourceMaterials || []) };
        const mediaIds = card.sourceMaterials.filter((m: any) => m.kind === 'media').map((m: any) => m.mediaId);
        if (mediaIds.length && await tx.media.count({ where: { organizationId: org, id: { in: mediaIds }, deletedAt: null, status: 'ready' } }) !== new Set(mediaIds).size)
          throw new UnprocessableEntityException({ code: 'BTTY_SOURCE_MEDIA_UNAVAILABLE' });
        c = await tx.bttyCase.create({ data: { ...card, workDate: card.workDate ? new Date(card.workDate + 'T00:00:00Z') : null, ...receiptKey,
          sourceVersion: undefined, creationHash: payloadHash, createdById: actor } as any });
        await tx.bttyCaseRevision.create({ data: { organizationId: org, caseId: c.id, number: 1, snapshot: card, contentHash: fingerprint(card), actorId: actor, origin: 'IMPORT' } });
        const p = await tx.bttyPublication.create({ data: { organizationId: org, caseId: c.id, kind: 'MASTER', variantKey: 'master' } });
        master = await this.append(tx, org, actor, p, article, { origin: 'IMPORT', provenance });
      } else {
        await this.lock(tx, org, c.id);
        const current = await this.master(tx, org, c.id);
        const p = await tx.bttyPublication.findUniqueOrThrow({ where: { id: current.publicationId } });
        master = fingerprint(article) === current.contentHash ? current
          : await this.append(tx, org, actor, p, article, { origin: 'IMPORT', disposition: 'INCOMING', provenance });
      }
      const revisions: string[] = [];
      for (const item of data.publications) {
        const content = await this.canonical(tx, org, c.id, item.content);
        // External ID is the stable import identity; formats/variants cannot silently retarget it.
        const variantKey = `import:${data.sourceSystem}:${item.externalId}`;
        let p = await tx.bttyPublication.findUnique({ where: { organizationId_caseId_variantKey: { organizationId: org, caseId: c.id, variantKey } } });
        if (p && (p.platformKey !== item.platformKey || p.formatKey !== item.formatKey)) throw new ConflictException({ code: 'BTTY_IMPORT_IDENTITY_CONFLICT' });
        const incoming = !!p || !initial;
        if (!p) p = await tx.bttyPublication.create({ data: { organizationId: org, caseId: c.id, kind: 'DERIVED', variantKey,
          platformKey: item.platformKey, formatKey: item.formatKey, syncStatus: 'NEEDS_REVIEW',
          lastCheckedMasterRevisionId: null, plannedAt: item.plannedAt ? new Date(item.plannedAt) : null } });
        // A newly discovered variant gets its first head, but cannot certify freshness against an incoming master.
        const hasHead = await tx.bttyRevision.count({ where: { publicationId: p.id, organizationId: org } });
        const r = await this.append(tx, org, actor, p, content, { origin: 'IMPORT', disposition: hasHead ? 'INCOMING' : 'WORKING',
          sourceMasterRevisionId: master.id, provenance: { ...provenance, externalId: item.externalId, variantKey: item.variantKey, plannedAt: item.plannedAt ? new Date(item.plannedAt).toISOString() : null } });
        revisions.push(r.id);
        if (incoming) await tx.bttyPublication.update({ where: { id: p.id }, data: { syncStatus: 'NEEDS_REVIEW', syncGeneration: { increment: 1 } } });
      }
      return tx.bttyImportReceipt.create({ data: { ...receiptKey, payloadHash, actorId: actor, result: { caseId: c.id, masterRevisionId: master.id, revisions, incoming: !initial } } });
    }, { timeout: 30000 });
  }
  async bind(org: string, actor: string, caseId: string, id: string, input: any) {
    const data = parse(expectedSchema.extend({ postId: (await import('zod')).z.string().min(1).max(128) }).strict(), input);
    return this.db.$transaction(async tx => {
      await this.lock(tx, org, caseId); const p = await this.publication(tx, org, caseId, id);
      if (p.version !== data.expectedVersion) throw versionConflict();
      // Lock native post; this creates a reference only, never queues/materializes/changes it.
      await tx.$queryRaw`SELECT id FROM "Post" WHERE id=${data.postId} AND "organizationId"=${org} FOR UPDATE`;
      const post = await tx.post.findFirst({ where: { id: data.postId, organizationId: org, state: 'DRAFT', deletedAt: null, parentPostId: null }, include: { integration: true } });
      const providers: Record<string, string[]> = { telegram: ['telegram'], vk: ['vk'], instagram: ['instagram','instagram-standalone'], tiktok: ['tiktok'] };
      if (!post || !providers[p.platformKey!]?.includes(post.integration.providerIdentifier)) throw new UnprocessableEntityException({ code: 'BTTY_POST_LINK_UNAVAILABLE' });
      const revision = await this.head(tx, org, id, p.version);
      const existing = await tx.bttyPostLink.findFirst({ where: { OR: [{ organizationId: org, publicationId: id }, { postId: post.id }] } });
      if (existing) { if (existing.publicationId === id && existing.postId === post.id && existing.revisionId === revision.id) return existing; throw new ConflictException({ code: 'BTTY_POST_ALREADY_LINKED' }); }
      return tx.bttyPostLink.create({ data: { organizationId: org, caseId, publicationId: id, revisionId: revision.id, postId: post.id,
        snapshotHash: fingerprint({ content: post.content, image: post.image, settings: post.settings }), actorId: actor } });
    });
  }
  async link(org: string, caseId: string, id: string) {
    const p = await this.publication(this.db, org, caseId, id);
    const link = await this.db.bttyPostLink.findUnique({ where: { organizationId_publicationId: { organizationId: org, publicationId: id } }, include: { post: { select: { content: true, image: true, settings: true, state: true } } } });
    if (!link) return null;
    return { id: link.id, postId: link.postId, revisionId: link.revisionId, linkedAt: link.createdAt,
      diverged: fingerprint({ content: link.post.content, image: link.post.image, settings: link.post.settings }) !== link.snapshotHash || p.version !== (await this.db.bttyRevision.findUniqueOrThrow({ where: { id: link.revisionId } })).number,
      state: link.post.state, publicationDisabled: true };
  }
}
