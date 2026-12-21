import { assertCaseEditable, lockCase } from '../delivery/write-lock';
import { canonicalArticle } from './article-content';
import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma, BttyCase } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { articleSchema, createCaseSchema, fingerprint, normalizeMaterials, parse, patchCaseSchema, patchMasterSchema, restoreSchema } from './contracts';

type Tx = Prisma.TransactionClient;
@Injectable()
export class BttyCasesService {
  constructor(private readonly db: PrismaService) {}
  inTransaction(tx:Tx) { return new BttyCasesService(tx as PrismaService); }
  private transaction<T>(work:(tx:Tx)=>Promise<T>):Promise<T> {
    return typeof (this.db as any).$transaction==='function' ? this.db.$transaction(work) : work(this.db as Tx);
  }
  private card(c: BttyCase) {
    return { title: c.title, workDate: c.workDate?.toISOString().slice(0, 10) || null, address: c.address,
      sourceDescription: c.sourceDescription, sourceMaterials: c.sourceMaterials };
  }
  private async media(tx: Tx, org: string, materials: any[]) {
    const ids = [...new Set(materials.filter(x => x.kind === 'media').map(x => x.mediaId))] as string[];
    if (!ids.length) return;
    const found = await tx.media.count({ where: { id: { in: ids }, organizationId: org, deletedAt: null, status: 'ready' } });
    if (found !== ids.length) throw new UnprocessableEntityException({ code: 'BTTY_SOURCE_MEDIA_UNAVAILABLE' });
  }
  private async caseLock(tx: Tx, org: string, id: string) {
    await lockCase(tx,org,id);
    return tx.bttyCase.findUniqueOrThrow({ where: { id, organizationId: org } });
  }
  async get(org: string, id: string) {
    const row = await this.db.bttyCase.findUnique({ where: { id, organizationId: org } });
    if (!row) throw new NotFoundException();
    return { ...row, workDate: row.workDate?.toISOString().slice(0, 10) || null };
  }
  async list(org: string, limit: number, offset: number) {
    const rows = await this.db.bttyCase.findMany({ where: { organizationId: org }, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: limit, skip: offset });
    return rows.map(row => ({ ...row, workDate: row.workDate?.toISOString().slice(0, 10) || null }));
  }
  async create(org: string, actor: string, key: string, input: unknown) {
    const data = parse(createCaseSchema, input);
    const card = { title: data.title, workDate: data.workDate || null, address: data.address || null,
      sourceDescription: data.sourceDescription || null, sourceMaterials: normalizeMaterials(data.sourceMaterials || []) };
    const article = canonicalArticle(data.master || parse(articleSchema, {}));
    const creationHash = fingerprint({ card, article });
    const replay = async () => {
      const existing = await this.db.bttyCase.findUnique({ where: { organizationId_sourceSystem_externalCaseId: { organizationId: org, sourceSystem: 'manual', externalCaseId: key } } });
      if (!existing) return null;
      if (existing.creationHash !== creationHash) throw new ConflictException({ code: 'BTTY_IDEMPOTENCY_CONFLICT' });
      return this.get(org, existing.id);
    };
    const existing = await replay(); if (existing) return existing;
    try {
      const row = await this.transaction(async tx => {
        await this.media(tx, org, card.sourceMaterials);
        const c = await tx.bttyCase.create({ data: { ...card, workDate: card.workDate ? new Date(card.workDate + 'T00:00:00Z') : null,
          organizationId: org, externalCaseId: key, creationHash, createdById: actor } });
        await tx.bttyCaseRevision.create({ data: { organizationId: org, caseId: c.id, number: 1, snapshot: card as any, contentHash: fingerprint(card), actorId: actor } });
        const p = await tx.bttyPublication.create({ data: { organizationId: org, caseId: c.id, kind: 'MASTER', variantKey: 'master' } });
        await tx.bttyRevision.create({ data: { ...article, organizationId: org, caseId: c.id, publicationId: p.id, number: 1,
          contentHash: fingerprint(article), actorId: actor } });
        return c;
      });
      return this.get(org, row.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await replay(); if (existing) return existing;
      }
      throw error;
    }
  }
  async update(org: string, actor: string, id: string, input: unknown, restore = false) {
    const data: any = parse(restore ? restoreSchema : patchCaseSchema, input);
    await this.transaction(async tx => {
      const c = await this.caseLock(tx, org, id);
      await assertCaseEditable(tx,org,id);
      if (c.version !== data.expectedVersion) throw new ConflictException({ code: 'BTTY_VERSION_CONFLICT' });
      let card: any;
      if (restore) {
        const revision = await tx.bttyCaseRevision.findUnique({ where: { organizationId_caseId_number: { organizationId: org, caseId: id, number: data.revisionNumber } } });
        if (!revision) throw new NotFoundException();
        card = revision.snapshot;
      } else {
        card = this.card(c);
        for (const field of ['title', 'workDate', 'address', 'sourceDescription']) if (data[field] !== undefined) card[field] = data[field];
        if (data.sourceMaterials !== undefined) card.sourceMaterials = normalizeMaterials(data.sourceMaterials);
      }
      if (!restore && fingerprint(card) === fingerprint(this.card(c))) return;
      if (restore || data.sourceMaterials !== undefined) await this.media(tx, org, card.sourceMaterials);
      await tx.bttyCase.update({ where: { id, organizationId: org }, data: { ...card,
        workDate: card.workDate ? new Date(card.workDate + 'T00:00:00Z') : null, version: { increment: 1 } } });
      await tx.bttyCaseRevision.create({ data: { organizationId: org, caseId: id, number: c.version + 1,
        snapshot: card, contentHash: fingerprint(card), actorId: actor, origin: restore ? 'RESTORE' : 'MANUAL', restoredFromNumber: restore ? data.revisionNumber : null } });
    });
    return this.get(org, id);
  }
  async master(org: string, id: string) {
    await this.get(org, id);
    const publication = await this.db.bttyPublication.findUniqueOrThrow({ where: { organizationId_caseId_variantKey: { organizationId: org, caseId: id, variantKey: 'master' } } });
    const revision = await this.db.bttyRevision.findUniqueOrThrow({ where: { organizationId_publicationId_number: { organizationId: org, publicationId: publication.id, number: publication.version } } });
    return { ...publication, revision };
  }
  async updateMaster(org: string, actor: string, id: string, input: unknown, restore = false) {
    const data: any = parse(restore ? restoreSchema : patchMasterSchema, input);
    await this.transaction(async tx => {
      // Same case lock as card writes: serializes master changes, restores and
      // future sync commits without holding a lock across any external call.
      await this.caseLock(tx, org, id);
      await assertCaseEditable(tx,org,id);
      const p = await tx.bttyPublication.findUniqueOrThrow({ where: { organizationId_caseId_variantKey: { organizationId: org, caseId: id, variantKey: 'master' } } });
      if (p.version !== data.expectedVersion) throw new ConflictException({ code: 'BTTY_VERSION_CONFLICT' });
      const previous = await tx.bttyRevision.findUniqueOrThrow({ where: { organizationId_publicationId_number: { organizationId: org, publicationId: p.id, number: p.version } } });
      const source = restore ? await tx.bttyRevision.findUnique({ where: { organizationId_publicationId_number: { organizationId: org, publicationId: p.id, number: data.revisionNumber } } }) : previous;
      if (!source) throw new NotFoundException();
      const article = canonicalArticle({ title: restore ? source.title : data.title ?? previous.title,
        body: restore ? source.body : data.body ?? previous.body, format: restore ? source.format as any : data.format ?? previous.format });
      const sourceContent:any=source.content || {};
      const rich:any={};
      if (restore ? sourceContent.media!==undefined : data.media!==undefined || sourceContent.media!==undefined) rich.media=restore?sourceContent.media:data.media??sourceContent.media;
      const media=rich.media || [];
      const ids=media.map((m:any)=>m.assetVersionId);
      if (ids.length && await tx.bttyAssetVersion.count({where:{organizationId:org,caseId:id,id:{in:ids}}})!==ids.length)
        throw new UnprocessableEntityException({code:'BTTY_ASSET_UNAVAILABLE'});
      const hash = fingerprint({...article,...rich});
      if (!restore && hash === previous.contentHash) return;
      const nextNumber = (await tx.bttyRevision.aggregate({ where: { organizationId: org, publicationId: p.id }, _max: { number: true } }))._max.number! + 1;
      const saved = await tx.bttyRevision.create({ data: { ...article, content:rich, organizationId: org, caseId: id, publicationId: p.id, number: nextNumber,
        contentHash: hash, actorId: actor, origin: restore ? 'RESTORE' : 'MANUAL', restoredFromRevisionId: restore ? source.id : null } });
      if(media.length)await tx.bttyRevisionAsset.createMany({data:media.map((m:any,position:number)=>({organizationId:org,caseId:id,revisionId:saved.id,assetVersionId:m.assetVersionId,position,cover:m.cover}))});
      await tx.bttyPublication.update({ where: { id: p.id, organizationId: org }, data: { version: nextNumber, editorialStatus: 'DRAFT' } });
      // D database trigger atomically marks derivatives stale for every master writer.
    });
    return this.master(org, id);
  }
  async history(org: string, id: string, limit: number, offset: number, master = false) {
    await this.get(org, id);
    if (!master) return this.db.bttyCaseRevision.findMany({ where: { organizationId: org, caseId: id }, orderBy: { number: 'desc' }, take: limit, skip: offset });
    const publication = await this.db.bttyPublication.findUniqueOrThrow({ where: { organizationId_caseId_variantKey: { organizationId: org, caseId: id, variantKey: 'master' } } });
    return this.db.bttyRevision.findMany({ where: { organizationId: org, publicationId: publication.id }, orderBy: { number: 'desc' }, take: limit, skip: offset });
  }
}
