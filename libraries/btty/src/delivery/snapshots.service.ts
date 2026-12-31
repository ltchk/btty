import { hasUnfrozenMedia } from './frozen-media';
import { ConflictException, ForbiddenException, Injectable, NotFoundException, Optional, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { BttyAssetsService } from '../editorial/assets.service';
import { fingerprint } from '../cases/contracts';
import { targetSchema } from './contracts';
import { lockCase,lockContent } from './write-lock';
import { BttyPublishingEligibility } from './eligibility.service';
import { snapshotEnvelope, snapshotVersion } from '../content/snapshot-envelope';
import { BttyTelegramPublisher } from './telegram.publisher';
import {telegramAsFiles,telegramAttachmentName,telegramFileName,telegramLimits,telegramSettingsIssue} from '@gitroom/helpers/utils/telegram-plan';
export type Tx=Prisma.TransactionClient;
export const conflict=(code:string)=>new ConflictException({code});
@Injectable()
export class BttySnapshotsService {
  constructor(readonly db:PrismaService,private readonly assets:BttyAssetsService,readonly eligibility:BttyPublishingEligibility,
    @Optional() readonly telegram?: BttyTelegramPublisher) {}
  async human(tx:Tx,org:string,actor:string,lock=false) {
    await tx.$queryRaw`SELECT "userId" FROM "UserOrganization" WHERE "userId"=${actor} AND "organizationId"=${org} FOR SHARE`;
    const member=await tx.userOrganization.findUnique({where:{userId_organizationId:{userId:actor,organizationId:org}},include:{organization:{select:{deletedAt:true}}}});
    if (!member || member.disabled || member.organization.deletedAt || !['ADMIN','SUPERADMIN'].includes(member.role)) throw new ForbiddenException({code:'BTTY_HUMAN_AUTHORITY_REQUIRED'});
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
    } else if(selection.kind==='ALL_CURRENT_CONTENT'){
      await lockContent(tx,org,selection.contentItemId);
      rows=await tx.bttyPublication.findMany({where:{organizationId:org,contentItemId:selection.contentItemId},orderBy:{id:'asc'}});
    } else {
      const ids=[...new Set(selection.publicationIds)] as string[];
      if (ids.length!==selection.publicationIds.length) throw new UnprocessableEntityException({code:'BTTY_DUPLICATE_SELECTION'});
      rows=await tx.bttyPublication.findMany({where:{organizationId:org,id:{in:ids}},orderBy:{id:'asc'}});
      if (rows.length!==ids.length) throw new NotFoundException();
      for (const id of [...new Set(rows.map(p=>p.contentItemId))].sort()) await lockContent(tx,org,id);
      rows=await tx.bttyPublication.findMany({where:{organizationId:org,id:{in:ids}},orderBy:{id:'asc'}});
    }
    if (rows.filter(p=>p.kind!=='COMMON'&&!p.archived).length>100) throw new UnprocessableEntityException({code:'BTTY_BATCH_TOO_LARGE'});
    return rows;
  }
  async snapshot(tx:Tx,org:string,p:any,verifyBytes=false,envelopeVersion?:1|2) {
    if(p.archived)throw conflict('BTTY_PUBLICATION_ARCHIVED');
    if (p.kind==='COMMON') throw conflict('BTTY_COMMON_NOT_DELIVERABLE');
    const social=p.kind==='STANDALONE';
    const owner=social ? await tx.bttyContentItem.findFirst({where:{id:p.contentItemId,organizationId:org,type:'SOCIAL'}})
      : {id:p.contentItemId||p.caseId,type:'ARTICLE' as const};
    if (!owner || social && p.caseId!==null) throw conflict('BTTY_CONTENT_OWNER_MISMATCH');
    const r=await tx.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:org,publicationId:p.id,number:p.version}}});
    const visibility=await tx.bttyActionEvent.findFirst({
      where:{organizationId:org,publicationId:p.id,action:{in:['CARD_REMOVED','CARD_RESTORED']},
        AND:[{details:{path:['cardId'],equals:p.id}},{details:{path:['revisionId'],equals:r.id}}]},
      orderBy:[{createdAt:'desc'},{id:'desc'}],select:{action:true},
    });
    if (visibility?.action==='CARD_REMOVED') {
      throw conflict('BTTY_PUBLICATION_ARCHIVED');
    }
    const content=p.kind==='MASTER' ? {title:r.title,body:r.body,format:r.format,...r.content as any}
      : {title:r.title,body:r.body,format:r.format,summary:'',hashtags:[],links:[],settings:{},media:[],...r.content as any};
    if (fingerprint(content)!==r.contentHash) throw conflict('BTTY_REVISION_HASH_MISMATCH');
    const media=(content as any).media || [];
    const joins=await tx.bttyRevisionAsset.findMany({where:{organizationId:org,...(social?{contentItemId:p.contentItemId}:{caseId:p.caseId}),revisionId:r.id},orderBy:{position:'asc'},include:{assetVersion:{include:{media:{select:{originalName:true,type:true}}}}}});
    if (fingerprint(media)!==fingerprint(joins.map(x=>({assetVersionId:x.assetVersionId,cover:x.cover})))) throw conflict('BTTY_MEDIA_REFERENCE_MISMATCH');
    if (verifyBytes) {
      const images=joins.filter(x=>x.assetVersion.mime.startsWith('image/')).map(x=>x.assetVersionId);
      const videos=social&&p.platformKey==='wordpress'
        ? joins.filter(x=>x.assetVersion.mime==='video/mp4').map(x=>x.assetVersionId) : [];
      const pdfs=social&&p.platformKey==='wordpress'
        ? joins.filter(x=>x.assetVersion.mime==='application/pdf').map(x=>x.assetVersionId) : [];
      if (hasUnfrozenMedia(r.body,images,videos,pdfs)) throw new UnprocessableEntityException({code:'BTTY_EMBEDDED_MEDIA_UNFROZEN'});
      for (const [k,v] of Object.entries((content as any).settings || {})) if (/cover|thumb|image|video|media/i.test(k) && typeof v==='string' && /^https?:/i.test(v)) throw new UnprocessableEntityException({code:'BTTY_EMBEDDED_MEDIA_UNFROZEN'});
      if(social) await this.assets.verifyContent(org,p.contentItemId,media.map((m:any)=>m.assetVersionId));
      else await this.assets.verify(org,p.caseId,media.map((m:any)=>m.assetVersionId));
    }
    const target=targetSchema.safeParse(p.deliveryConfig);
    const live = target.success && target.data.mode === 'TELEGRAM';
    if (live && !this.telegram) throw conflict('BTTY_TELEGRAM_UNAVAILABLE');
    // Telegram requires a single media type per document album. Freeze the
    // names of its visual files too, including the names used on delivery.
    const settings=(content as any).settings || {};
    if (live && (joins.length>telegramLimits.album || telegramSettingsIssue(settings)))
      throw new UnprocessableEntityException({code:'BTTY_TELEGRAM_'+(joins.length>telegramLimits.album?'MEDIA_COUNT':telegramSettingsIssue(settings))});
    const asFiles=live && telegramAsFiles(joins.map(x=>x.assetVersion),settings);
    const covers:Record<string,string> = live ? settings.bttyVideoCovers || {} : {};
    const videoIds=new Set(joins.filter(x=>x.assetVersion.mime.startsWith('video/')).map(x=>x.assetVersionId));
    if(Object.keys(covers).some(id=>!videoIds.has(id) || !/^[0-9a-f-]{36}$/i.test(covers[id])))
      throw new UnprocessableEntityException({code:'BTTY_TELEGRAM_COVER'});
    const attachments: {assetVersionId:string;position:number;cover:boolean;sha256:string;byteSize:number;mime:string;filename?:string;sourceSha256?:string}[] = [];
    const attachment=async (x:typeof joins[number])=>{
      const {media:file,mime,sha256,byteSize}=x.assetVersion;
      const bytes=live ? await this.assets.telegramMedia(org,x.assetVersion,verifyBytes,asFiles) : {sha256,byteSize,mime};
      let filename=file.type==='document' ? file.originalName : null;
      if (asFiles && file.type!=='document') {
        const ext=bytes.mime==='image/jpeg' ? 'jpg' : bytes.mime==='video/quicktime' ? 'mov' :
          bytes.mime==='audio/mpeg' ? 'mp3' : bytes.mime==='audio/mp4' ? 'm4a' : bytes.mime.split('/')[1];
        const name=file.originalName || '';
        filename=telegramFileName.test(name)
          && Buffer.byteLength(name)<=255 ? name : 'file-'+(x.position+1)+'.'+ext;
      }
      const coverId=covers[x.assetVersionId];
      const title=settings.bttyFileDetails?.[x.position]?.title?.trim();
      if (asFiles && filename && title) {
        filename=telegramAttachmentName(filename,title);
        if (!telegramFileName.test(filename) || Buffer.byteLength(filename)>255)
          throw new UnprocessableEntityException({code:'BTTY_TELEGRAM_MEDIA'});
      }
      let poster;
      if (coverId) {
        const image=await tx.bttyAssetVersion.findFirst({where:{organizationId:org,contentItemId:p.contentItemId,id:coverId,
          mime:{in:['image/jpeg','image/png']}}});
        if(!image || image.byteSize>telegramLimits.photoBytes || joins.some(m=>m.assetVersionId===coverId))
          throw new UnprocessableEntityException({code:'BTTY_TELEGRAM_COVER'});
        if (verifyBytes) await this.assets.verifyContent(org,p.contentItemId,[coverId]);
        poster=await this.assets.telegramMedia(org,image,verifyBytes);
      }
      return {assetVersionId:x.assetVersionId,position:x.position,cover:x.cover,
        ...bytes,...(filename ? {filename} : {}),...(poster ? {poster} : {})};
    };
    // Two image decoders at most, in input order. Finish both before leaving
    // the transaction on error. Keep heavier document and video checks serial.
    const batchSize=live && verifyBytes && joins.every(x=>x.assetVersion.mime.startsWith('image/')) ? 2 : 1;
    for(let i=0;i<joins.length;i+=batchSize){
      const results=await Promise.allSettled(joins.slice(i,i+batchSize).map(attachment));
      for(const result of results){
        if(result.status==='rejected') throw result.reason;
        attachments.push(result.value);
      }
    }
    const telegram = live ? await this.telegram!.prepare(tx,org,p,r,attachments) : undefined;
    let masterRevision:any=null;
    if (!social) {
      const master=await tx.bttyPublication.findUniqueOrThrow({where:{organizationId_caseId_variantKey:{organizationId:org,caseId:p.caseId,variantKey:'master'}}});
      masterRevision=await tx.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:org,publicationId:master.id,number:master.version}}});
    }
    const fresh=social || p.kind==='MASTER' || p.lastCheckedMasterRevisionId===masterRevision.id && ['CURRENT','SYNCED'].includes(p.syncStatus);
    const snapshot=snapshotEnvelope({...(p.integrationId?{integrationId:p.integrationId}:{}),organizationId:org,caseId:p.caseId,publicationId:p.id,revisionId:r.id,contentHash:r.contentHash,
      platform:p.kind==='MASTER'?'wordpress':p.platformKey,format:p.kind==='MASTER'?'article':p.formatKey,
      plannedAt:p.plannedAt?.toISOString()||null,target:target.success?target.data:null,
      ...(telegram ? {telegram:telegram.payload} : {}),
      media:attachments},owner,envelopeVersion||(social||p.integrationId?2:1));
    return {snapshot,hash:fingerprint(snapshot),fresh,masterRevisionId:masterRevision?.id||null,revision:r,telegram};
  }
  async gate(tx:Tx,org:string,p:any,approvalId:string,expectedHash:string,verifyBytes:boolean) {
    const eligibility=await this.eligibility.check(tx,org,p);
    if(eligibility.reason)throw conflict('BTTY_'+eligibility.reason);
    const approval=await tx.bttyApproval.findFirst({where:{id:approvalId,organizationId:org,publicationId:p.id}});
    let version:1|2=p.kind==='STANDALONE'||p.integrationId?2:1;
    if (approval) {
      try { version=snapshotVersion(approval.snapshot); } catch { throw conflict('BTTY_APPROVAL_INVALIDATED'); }
    }
    if(approval&&((approval.snapshot as any).integrationId||null)!==(p.integrationId||null))throw conflict('BTTY_APPROVAL_INVALIDATED');
    const s=await this.snapshot(tx,org,p,verifyBytes,version);
    if (!s.fresh) throw conflict('BTTY_PUBLICATION_STALE');
    if (!s.snapshot.target) throw conflict('BTTY_RECIPIENT_REQUIRED');
    if (p.editorialStatus!=='APPROVED' || p.activeApprovalId!==approvalId) throw conflict('BTTY_APPROVAL_REQUIRED');
    if (!approval || approval.revisionId!==s.revision.id || approval.snapshotHash!==s.hash || expectedHash!==s.hash) throw conflict('BTTY_APPROVAL_INVALIDATED');
    await this.human(tx,org,approval.actorId,true);
    return s;
  }
  event(tx:Tx,org:string,actor:string,action:string,details:any,p?:any,request?:{key:string,hash:string}) {
    return tx.bttyActionEvent.create({data:{organizationId:org,contentItemId:p?.contentItemId,caseId:p?.caseId,publicationId:p?.id,action,actorId:actor,details:JSON.parse(JSON.stringify(details)),requestKey:request?.key,requestHash:request?.hash}});
  }
  async receipt(tx:Tx,org:string,key:string,hash:string) {
    const identity=JSON.stringify(['btty-human-action',org,key]);
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${identity},0))::text AS locked`;
    const e=await tx.bttyActionEvent.findUnique({where:{organizationId_requestKey:{organizationId:org,requestKey:key}}});
    if (e && e.requestHash!==hash) throw conflict('BTTY_IDEMPOTENCY_CONFLICT');
    return e;
  }
}
