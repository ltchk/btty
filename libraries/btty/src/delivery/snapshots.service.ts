import { hasUnfrozenMedia } from './frozen-media';
import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { BttyAssetsService } from '../editorial/assets.service';
import { fingerprint } from '../cases/contracts';
import { targetSchema } from './contracts';
import { lockCase } from './write-lock';
export type Tx=Prisma.TransactionClient;
export const conflict=(code:string)=>new ConflictException({code});
@Injectable()
export class BttySnapshotsService {
  constructor(readonly db:PrismaService,private readonly assets:BttyAssetsService) {}
  async human(tx:Tx,org:string,actor:string,lock=false) {
    if (lock) await tx.$queryRaw`SELECT "userId" FROM "UserOrganization" WHERE "userId"=${actor} AND "organizationId"=${org} FOR SHARE`;
    const member=await tx.userOrganization.findUnique({where:{userId_organizationId:{userId:actor,organizationId:org}}});
    if (!member || member.disabled || !['ADMIN','SUPERADMIN'].includes(member.role)) throw new ForbiddenException({code:'BTTY_HUMAN_AUTHORITY_REQUIRED'});
  }
  async publication(tx:Tx,org:string,id:string) {
    const p=await tx.bttyPublication.findFirst({where:{id,organizationId:org}});
    if (!p) throw new NotFoundException();return p;
  }
  async selected(tx:Tx,org:string,selection:any) {
    let rows:any[];
    if (selection.kind==='ALL_CURRENT_CASE') {
      await lockCase(tx,org,selection.caseId);
      rows=await tx.bttyPublication.findMany({where:{organizationId:org,caseId:selection.caseId},orderBy:{id:'asc'}});
    } else {
      const ids=[...new Set(selection.publicationIds)] as string[];
      if (ids.length!==selection.publicationIds.length) throw new UnprocessableEntityException({code:'BTTY_DUPLICATE_SELECTION'});
      rows=await tx.bttyPublication.findMany({where:{organizationId:org,id:{in:ids}},orderBy:{id:'asc'}});
      if (rows.length!==ids.length) throw new NotFoundException();
      for (const id of [...new Set(rows.map(p=>p.caseId))].sort()) await lockCase(tx,org,id);
      rows=await tx.bttyPublication.findMany({where:{organizationId:org,id:{in:ids}},orderBy:{id:'asc'}});
    }
    if (rows.length>100) throw new UnprocessableEntityException({code:'BTTY_BATCH_TOO_LARGE'});
    return rows;
  }
  async snapshot(tx:Tx,org:string,p:any,verifyBytes=false) {
    const r=await tx.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:org,publicationId:p.id,number:p.version}}});
    const content=p.kind==='MASTER' ? {title:r.title,body:r.body,format:r.format,...r.content as any}
      : {title:r.title,body:r.body,format:r.format,summary:'',hashtags:[],links:[],settings:{},media:[],...r.content as any};
    if (fingerprint(content)!==r.contentHash) throw conflict('BTTY_REVISION_HASH_MISMATCH');
    const media=(content as any).media || [];
    const joins=await tx.bttyRevisionAsset.findMany({where:{organizationId:org,caseId:p.caseId,revisionId:r.id},orderBy:{position:'asc'},include:{assetVersion:true}});
    if (fingerprint(media)!==fingerprint(joins.map(x=>({assetVersionId:x.assetVersionId,cover:x.cover})))) throw conflict('BTTY_MEDIA_REFERENCE_MISMATCH');
    if (verifyBytes) {
      if (hasUnfrozenMedia(r.body,joins.filter(x=>x.assetVersion.mime.startsWith('image/')).map(x=>x.assetVersionId))) throw new UnprocessableEntityException({code:'BTTY_EMBEDDED_MEDIA_UNFROZEN'});
      for (const [k,v] of Object.entries((content as any).settings || {})) if (/cover|thumb|image|video|media/i.test(k) && typeof v==='string' && /^https?:/i.test(v)) throw new UnprocessableEntityException({code:'BTTY_EMBEDDED_MEDIA_UNFROZEN'});
      await this.assets.verify(org,p.caseId,media.map((m:any)=>m.assetVersionId));
    }
    const target=targetSchema.safeParse(p.deliveryConfig);
    const master=await tx.bttyPublication.findUniqueOrThrow({where:{organizationId_caseId_variantKey:{organizationId:org,caseId:p.caseId,variantKey:'master'}}});
    const masterRevision=await tx.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:org,publicationId:master.id,number:master.version}}});
    const fresh=p.kind==='MASTER' || p.lastCheckedMasterRevisionId===masterRevision.id && ['CURRENT','SYNCED'].includes(p.syncStatus);
    const snapshot={organizationId:org,caseId:p.caseId,publicationId:p.id,revisionId:r.id,contentHash:r.contentHash,
      platform:p.kind==='MASTER'?'wordpress':p.platformKey,format:p.kind==='MASTER'?'article':p.formatKey,
      plannedAt:p.plannedAt?.toISOString()||null,target:target.success?target.data:null,
      media:joins.map(x=>({assetVersionId:x.assetVersionId,position:x.position,cover:x.cover,sha256:x.assetVersion.sha256,byteSize:x.assetVersion.byteSize,mime:x.assetVersion.mime}))};
    return {snapshot,hash:fingerprint(snapshot),fresh,masterRevisionId:masterRevision.id,revision:r};
  }
  async gate(tx:Tx,org:string,p:any,approvalId:string,expectedHash:string,verifyBytes:boolean) {
    const s=await this.snapshot(tx,org,p,verifyBytes);
    if (!s.fresh) throw conflict('BTTY_PUBLICATION_STALE');
    if (!s.snapshot.target) throw conflict('BTTY_RECIPIENT_REQUIRED');
    if (p.editorialStatus!=='APPROVED' || p.activeApprovalId!==approvalId) throw conflict('BTTY_APPROVAL_REQUIRED');
    const approval=await tx.bttyApproval.findFirst({where:{id:approvalId,organizationId:org,publicationId:p.id}});
    if (!approval || approval.revisionId!==s.revision.id || approval.snapshotHash!==s.hash || expectedHash!==s.hash) throw conflict('BTTY_APPROVAL_INVALIDATED');
    await this.human(tx,org,approval.actorId,true);
    return s;
  }
  event(tx:Tx,org:string,actor:string,action:string,details:any,p?:any,request?:{key:string,hash:string}) {
    return tx.bttyActionEvent.create({data:{organizationId:org,caseId:p?.caseId,publicationId:p?.id,action,actorId:actor,details:JSON.parse(JSON.stringify(details)),requestKey:request?.key,requestHash:request?.hash}});
  }
  async receipt(tx:Tx,org:string,key:string,hash:string) {
    const identity=JSON.stringify(['btty-human-action',org,key]);
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${identity},0))::text AS locked`;
    const e=await tx.bttyActionEvent.findUnique({where:{organizationId_requestKey:{organizationId:org,requestKey:key}}});
    if (e && e.requestHash!==hash) throw conflict('BTTY_IDEMPOTENCY_CONFLICT');
    return e;
  }
}
