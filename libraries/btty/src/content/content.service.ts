import { requestKey as keySchema } from '../delivery/contracts';
import { randomUUID } from 'crypto';
import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { BttyCasesService } from '../cases/cases.service';
import { canonicalSocial } from './social-content';
import { fingerprint, parse } from '../cases/contracts';
import { contentSchema } from '../editorial/contracts';
import { BttyAssetsService } from '../editorial/assets.service';
import { assertContentEditable, lockContent, isTransactionConflict } from '../delivery/write-lock';
import { assertContentMember } from './access';
import { runQuickCommand } from './quick-commands';
import { BttyCapabilitiesService } from './capabilities.service';
import { createArticleMaterialSchema, createSocialMaterialSchema, resolveSocialContent, socialOverridesSchema } from './contracts';
import { contentPageSchema, duplicateMaterialSchema, patchMaterialSchema, restoreMaterialSchema } from './api-contracts';
import { appendContentRevision, revisionContent } from './revision-writer';
type Tx=Prisma.TransactionClient;
const conflict=(code:string)=>new ConflictException({code});
@Injectable()
export class BttyContentService {
 constructor(private readonly db:PrismaService,private readonly cases:BttyCasesService,private readonly assets:BttyAssetsService,private readonly capabilities:BttyCapabilitiesService){}
 async quickCommand(org:string,actor:string,input:unknown){
  await this.db.$transaction(tx=>assertContentMember(tx,org,actor,true));
  return runQuickCommand(org,actor,input);
 }
 private async item(tx:Tx,org:string,id:string){const c=await tx.bttyContentItem.findFirst({where:{id,organizationId:org}});if(!c)throw new NotFoundException();return c;}
 private async head(tx:Tx,org:string,p:any){return tx.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:org,publicationId:p.id,number:p.version}}});}
 private async result(tx:Tx,org:string,id:string){const c=await this.item(tx,org,id);return {id:c.id,type:c.type,version:c.version};}
 private async event(tx:Tx,org:string,actor:string,id:string,action:string,details:any,request?:{key:string;hash:string}){
  const c=await tx.bttyCase.findFirst({where:{organizationId:org,contentItemId:id},select:{id:true}});
  await tx.bttyActionEvent.create({data:{organizationId:org,contentItemId:id,caseId:c?.id||null,actorId:actor,action,publicationId:details.publicationId,details:JSON.parse(JSON.stringify(details)),requestKey:request?.key,requestHash:request?.hash}});
 }
 private async request(org:string,actor:string,key:string,operation:string,input:any,work:(tx:Tx)=>Promise<{id:string;type:string;version:number}>){
  key=parse(keySchema,key);
  const hash=fingerprint({actor,operation,input});
  return this.db.$transaction(async tx=>{
   await assertContentMember(tx,org,actor,true);
   const identity=JSON.stringify(['btty-human-action',org,key]);await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${identity},0))::text AS locked`;
   const prior=await tx.bttyActionEvent.findUnique({where:{organizationId_requestKey:{organizationId:org,requestKey:key}}});
   if(prior){if(prior.requestHash!==hash)throw conflict('BTTY_IDEMPOTENCY_CONFLICT');return (prior.details as any).result;}
   const result=await work(tx);await this.event(tx,org,actor,result.id,'CONTENT_REQUEST',{operation,result},{key,hash});return result;
  },{timeout:30000}).catch(error=>{
   if(isTransactionConflict(error))throw conflict('BTTY_VERSION_CONFLICT');
   if(error instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(error.code))throw conflict(error.code==='P2034'?'BTTY_VERSION_CONFLICT':'BTTY_UNIQUE_CONFLICT');
   throw error;
  });
 }
 private async canonical(tx:Tx,org:string,id:string,input:any){
  const c=parse(contentSchema,input),ids=c.media.map(x=>x.assetVersionId);
  if(ids.length&&await tx.bttyAssetVersion.count({where:{organizationId:org,contentItemId:id,id:{in:ids}}})!==ids.length)throw new UnprocessableEntityException({code:'BTTY_ASSET_UNAVAILABLE'});
  return {...c,...canonicalSocial(c)};
 }
 private async account(tx:Tx,org:string,d:any){
  if(!d.integrationId)return;
  const capability=await this.capabilities.account(tx,org,d.integrationId,d.platformKey);
  if(capability.status==='VERIFIED'&&!capability.formats.includes(d.formatKey)&&!capability.unverifiedFormats?.includes(d.formatKey))throw new UnprocessableEntityException({code:'BTTY_FORMAT_UNSUPPORTED'});
 }
 private async touch(tx:Tx,org:string,id:string,data:any={}){await tx.bttyContentItem.update({where:{id,organizationId:org},data:{...data,version:{increment:1}}});}
 private async revision(tx:Tx,org:string,actor:string,p:any,content:any,metadata:any,extra:any={}){
  const r=await appendContentRevision(tx,org,actor,p,content,{...extra,manualChanges:metadata});
  return tx.bttyPublication.update({where:{id:p.id},data:{version:r.number,editorialStatus:'DRAFT',activeApprovalId:null}});
 }
 async create(org:string,actor:string,key:string,input:any){
  const data=input?.type==='ARTICLE'?parse(createArticleMaterialSchema,input):parse(createSocialMaterialSchema,input);
  return this.request(org,actor,key,'CREATE',data,async tx=>{
   if(data.type==='ARTICLE'){
    const c=await this.cases.inTransaction(tx).create(org,actor,'content:'+key,{title:data.title,master:data.master});return this.result(tx,org,c.contentItemId);
   }
   const c=await tx.bttyContentItem.create({data:{organizationId:org,type:'SOCIAL',title:data.title,formatKey:data.format,createdById:actor}});
   await this.saveSocial(tx,org,actor,c,data);return this.result(tx,org,c.id);
  });
 }
 private async saveSocial(tx:Tx,org:string,actor:string,item:any,data:any,extra:any={}){
  const restoreExtra=(p:any)=>extra.restorePublicationId===p.id?{origin:'RESTORE',restoredFromRevisionId:extra.restoredFromRevisionId}:{provenance:extra.restoredFromRevisionId?{propagatedRestoreRevisionId:extra.restoredFromRevisionId}:{}};
  const all=await tx.bttyPublication.findMany({where:{organizationId:org,contentItemId:item.id},orderBy:{id:'asc'}});
  let cp=all.find(p=>p.kind==='COMMON'),common=cp?revisionContent(await this.head(tx,org,cp)):undefined;
  if(data.common!==undefined){
   common=await this.canonical(tx,org,item.id,{...common,...data.common});
   if(!cp)cp=await tx.bttyPublication.create({data:{organizationId:org,contentItemId:item.id,kind:'COMMON',variantKey:'common'}});
   const old=cp.version&&await tx.bttyRevision.findUnique({where:{organizationId_publicationId_number:{organizationId:org,publicationId:cp.id,number:cp.version}}});
   if(!old||old.contentHash!==fingerprint(common)||extra.restorePublicationId===cp.id)await this.revision(tx,org,actor,cp,common,{},restoreExtra(cp));
  }
  const active=all.filter(p=>p.kind==='STANDALONE'&&!p.archived);
  const desired=data.destinations===undefined?active.map(p=>({clientId:p.variantKey,platformKey:p.platformKey,formatKey:p.formatKey,integrationId:p.integrationId,overrides:p.contentOverrides})):data.destinations.map((d:any)=>{
   const p=all.find(p=>p.variantKey===d.clientId);return {...d,integrationId:d.integrationId===undefined?p?.integrationId||null:d.integrationId,overrides:d.overrides===undefined?p?.contentOverrides||{}:d.overrides};
  });
  // Reuse the shared structural/duplicate/effective-content validation.
  parse(createSocialMaterialSchema,{type:'SOCIAL',title:data.title??item.title,format:data.format||item.formatKey||'post',common,destinations:desired});
  for(const p of active)if(!desired.some((d:any)=>d.clientId===p.variantKey)){await tx.bttyPublication.update({where:{id:p.id},data:{archived:true}});await this.event(tx,org,actor,item.id,'CONTENT_DESTINATION_ARCHIVED',{publicationId:p.id,integrationId:p.integrationId,revisionNumber:p.version});}
  for(const d of [...desired].sort((a:any,b:any)=>(a.integrationId||a.clientId).localeCompare(b.integrationId||b.clientId))){
   await this.account(tx,org,d);
   const overrides=parse(socialOverridesSchema,d.overrides),effective=await this.canonical(tx,org,item.id,resolveSocialContent(common,overrides));
   let p=all.find(p=>p.variantKey===d.clientId);
   const metadata={overrides,integrationId:d.integrationId,formatKey:d.formatKey};
   if(!p)p=await tx.bttyPublication.create({data:{organizationId:org,contentItemId:item.id,kind:'STANDALONE',variantKey:d.clientId,platformKey:d.platformKey,formatKey:d.formatKey,integrationId:d.integrationId,contentOverrides:overrides}});
   else if(p.kind!=='STANDALONE')throw conflict('BTTY_DESTINATION_IDENTITY_CONFLICT');
   const explicit=data.destinations?.find((input:any)=>input.clientId===d.clientId)?.overrides;
   const target=p.deliveryConfig as any;
   const normalizeSettings=!!target?.providerSettings&&explicit!==undefined&&(Object.prototype.hasOwnProperty.call(explicit,'settings')||Object.keys(explicit).length===0);
   if(normalizeSettings){
    const clean={...target};delete clean.providerSettings;
    p=await tx.bttyPublication.update({where:{id:p.id},data:{deliveryConfig:clean,deliveryVersion:{increment:1}}});
    await this.event(tx,org,actor,item.id,'CONTENT_PROVIDER_SETTINGS_NORMALIZED',{publicationId:p.id,deliveryVersion:p.deliveryVersion});
   }
   const old=await tx.bttyRevision.findUnique({where:{organizationId_publicationId_number:{organizationId:org,publicationId:p.id,number:p.version}}});
   const changed=normalizeSettings||!old||old.contentHash!==fingerprint(effective)||fingerprint(old.manualChanges)!==fingerprint(metadata)||p.platformKey!==d.platformKey||p.formatKey!==d.formatKey||p.integrationId!==d.integrationId||p.archived||extra.restorePublicationId===p.id;
   if(changed){
    p=await tx.bttyPublication.update({where:{id:p.id},data:{platformKey:d.platformKey,formatKey:d.formatKey,integrationId:d.integrationId,contentOverrides:overrides,archived:false}});
    await this.revision(tx,org,actor,p,effective,metadata,restoreExtra(p));
   }
  }
  if(data.title!==undefined&&data.title!==item.title||data.format!==undefined&&data.format!==item.formatKey)await this.touch(tx,org,item.id,{title:data.title??item.title,formatKey:data.format??item.formatKey});
 }
 // Save the draft and cancel its exact command under the same lock used by the worker.
 private async returnToDraft(tx:Tx,org:string,actor:string,itemId:string,expected:{commandId:string;expectedVersion:number}){
  const command=await tx.bttyDispatchCommand.findFirst({where:{
   organizationId:org,contentItemId:itemId,id:expected.commandId,mode:'TELEGRAM',
  }});
  if(!command || command.version!==expected.expectedVersion)throw conflict('BTTY_VERSION_CONFLICT');
  if(command.status!=='READY')throw conflict('BTTY_EXTERNAL_MAY_HAVE_STARTED');
  const publication=await tx.bttyPublication.findFirst({where:{
   organizationId:org,contentItemId:itemId,id:command.publicationId,archived:false,
   editorialStatus:'APPROVED',activeApprovalId:command.approvalId,
  }});
  if(!publication || (await this.head(tx,org,publication)).id!==command.revisionId)throw conflict('BTTY_VERSION_CONFLICT');
  await tx.bttyDispatchCommand.update({where:{id:command.id},data:{
   status:'CANCELLED',version:{increment:1},errorCode:'USER_CANCELLED',
  }});
  await tx.bttyPublication.update({where:{id:publication.id},data:{editorialStatus:'DRAFT',activeApprovalId:null}});
  const details={publicationId:publication.id,revisionId:command.revisionId,commandId:command.id};
  await this.event(tx,org,actor,itemId,'CANCEL',{...details,scheduledAt:command.scheduledAt});
  await this.event(tx,org,actor,itemId,'REVOKE',{...details,previousApprovalId:command.approvalId,status:'DRAFT'});
  await this.touch(tx,org,itemId);
 }
 async patch(org:string,actor:string,id:string,key:string,input:any){
  const data=parse(patchMaterialSchema,input);
  return this.request(org,actor,key,'PATCH',{id,...data},async tx=>{
   await lockContent(tx,org,id);const item=await this.item(tx,org,id);if(item.version!==data.expectedVersion)throw conflict('BTTY_VERSION_CONFLICT');await assertContentEditable(tx,org,id);
   if(item.type==='SOCIAL'){
    if(data.master!==undefined)throw new UnprocessableEntityException({code:'BTTY_SOCIAL_HAS_NO_MASTER'});
    if(data.returnToDraft)await this.returnToDraft(tx,org,actor,id,{
     commandId:data.returnToDraft.commandId!,expectedVersion:data.returnToDraft.expectedVersion!,
    });
    await this.saveSocial(tx,org,actor,item,data);
   }else{
    if(data.common!==undefined||data.destinations!==undefined||data.format!==undefined||data.returnToDraft)throw new UnprocessableEntityException({code:'BTTY_ARTICLE_INPUT_REQUIRED'});
    const c=await tx.bttyCase.findFirstOrThrow({where:{organizationId:org,contentItemId:id}}),cases=this.cases.inTransaction(tx);
    if(data.title!==undefined){if(!data.title)throw new UnprocessableEntityException();await cases.update(org,actor,c.id,{expectedVersion:c.version,title:data.title});}
    if(data.master!==undefined){const p=await cases.master(org,c.id);await cases.updateMaster(org,actor,c.id,{expectedVersion:p.version,...data.master});}
   }
   await this.event(tx,org,actor,id,'CONTENT_EDITED',{previousVersion:item.version,previousTitle:item.title,previousFormat:item.formatKey,title:data.title??item.title,format:data.format??item.formatKey});
   return this.result(tx,org,id);
  });
 }
 async get(org:string,actor:string,id:string){
  return this.db.$transaction(async tx=>{
   await assertContentMember(tx,org,actor);
   return this.view(tx,org,id);
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
 }
 private async view(tx:Tx,org:string,id:string){
  const item=await this.item(tx,org,id);
  const pubs=await tx.bttyPublication.findMany({where:{organizationId:org,contentItemId:id},orderBy:{id:'asc'}});
  // Read only the pinned heads in the same snapshot, with one round trip for all channels.
  const heads=pubs.length ? await tx.bttyRevision.findMany({
   where:{organizationId:org,contentItemId:id,OR:pubs.map(p=>({publicationId:p.id,number:p.version}))},
   select:{id:true,publicationId:true,number:true,title:true,body:true,format:true,content:true},
  }) : [];
  const byPublication=new Map(heads.map(head=>[head.publicationId,head]));
  const rows=pubs.map(p=>{
   const head=byPublication.get(p.id);
   if(!head || head.number!==p.version)throw new NotFoundException();
   return {id:p.id,clientId:p.variantKey,kind:p.kind,archived:p.archived,version:p.version,
    platformKey:p.platformKey,formatKey:p.formatKey,integrationId:p.integrationId,overrides:p.contentOverrides,
    editorialStatus:p.editorialStatus,activeApprovalId:p.activeApprovalId,reviewVersion:p.reviewVersion,
    deliveryVersion:p.deliveryVersion,deliveryConfig:p.deliveryConfig,plannedAt:p.plannedAt,
    revisionId:head.id,content:revisionContent(head)};
  });
  const c=item.type==='ARTICLE'?await tx.bttyCase.findFirst({where:{organizationId:org,contentItemId:id},select:{id:true}}):null;
  const targets=rows.filter(p=>!p.archived && p.platformKey==='telegram' && p.activeApprovalId);
  const scheduled=targets.length ? await tx.bttyDispatchCommand.findFirst({
   where:{organizationId:org,contentItemId:id,mode:'TELEGRAM',status:'READY',
    OR:targets.map(p=>({publicationId:p.id,revisionId:p.revisionId,approvalId:p.activeApprovalId!}))},
   select:{id:true,version:true,scheduledAt:true,timeZone:true,publicationId:true},
  }) : null;
  return {...item,caseId:c?.id||null,common:rows.find(p=>p.kind==='COMMON')||null,publications:rows,scheduled};
 }
 async list(org:string,actor:string,input:unknown){
  const q=parse(contentPageSchema,input);return this.db.$transaction(async tx=>{await assertContentMember(tx,org,actor);
   const AND:Prisma.BttyContentItemWhereInput[]=[];
   if(q.format)AND.push(q.format==='article'?{type:'ARTICLE'}:{OR:[{formatKey:q.format},{publications:{some:{formatKey:q.format,archived:false}}}]});
   if(q.integrationId)AND.push({publications:{some:{integrationId:q.integrationId,archived:false}}});
   return tx.bttyContentItem.findMany({where:{organizationId:org,type:q.type,AND},orderBy:[{updatedAt:'desc'},{id:'asc'}],take:q.limit,skip:q.offset});
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 }
 async revisionView(org:string,actor:string,id:string,revisionId:string){return this.db.$transaction(async tx=>{await assertContentMember(tx,org,actor);await this.item(tx,org,id);const revision=await tx.bttyRevision.findFirst({where:{organizationId:org,contentItemId:id,id:revisionId}});if(!revision)throw new NotFoundException();return {...revision,...revisionContent(revision)};},{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});}
 async accountCapabilities(org:string,actor:string){return this.db.$transaction(async tx=>{await assertContentMember(tx,org,actor);return this.capabilities.list(tx,org);},{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});}
 async history(org:string,actor:string,id:string,limit:number,offset:number){return this.db.$transaction(async tx=>{
  await assertContentMember(tx,org,actor);await this.item(tx,org,id);
  const [revisions,events]=await Promise.all([tx.bttyRevision.findMany({where:{organizationId:org,contentItemId:id},orderBy:[{createdAt:'desc'},{id:'asc'}],take:limit,skip:offset}),tx.bttyActionEvent.findMany({where:{organizationId:org,contentItemId:id},orderBy:[{createdAt:'desc'},{id:'asc'}],take:limit,skip:offset})]);return {revisions,events};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});}
 async restore(org:string,actor:string,id:string,key:string,input:unknown){
  const d=parse(restoreMaterialSchema,input);return this.request(org,actor,key,'RESTORE',{id,...d},async tx=>{
   await lockContent(tx,org,id);const c=await this.item(tx,org,id);if(c.version!==d.expectedVersion)throw conflict('BTTY_VERSION_CONFLICT');await assertContentEditable(tx,org,id);
   const p=await tx.bttyPublication.findFirst({where:{organizationId:org,contentItemId:id,id:d.publicationId}});if(!p)throw new NotFoundException();
   const r=await tx.bttyRevision.findUnique({where:{organizationId_publicationId_number:{organizationId:org,publicationId:p.id,number:d.revisionNumber}}});if(!r)throw new NotFoundException();
   if(c.type==='ARTICLE'){
    if(p.kind!=='MASTER')throw new UnprocessableEntityException({code:'BTTY_USE_EXISTING_DERIVATIVE_RESTORE'});
    await this.cases.inTransaction(tx).updateMaster(org,actor,p.caseId,{expectedVersion:p.version,revisionNumber:r.number},true);
   }else{
    const extra={restorePublicationId:p.id,restoredFromRevisionId:r.id};
    if(p.kind==='COMMON')await this.saveSocial(tx,org,actor,c,{common:revisionContent(r)},extra);
    else{if(p.archived)throw conflict('BTTY_DESTINATION_ARCHIVED');const destinations=(await tx.bttyPublication.findMany({where:{organizationId:org,contentItemId:id,kind:'STANDALONE',archived:false}})).map(a=>({clientId:a.variantKey,platformKey:a.platformKey,formatKey:a.formatKey,integrationId:a.integrationId,overrides:a.id===p.id?revisionContent(r):a.contentOverrides}));await this.saveSocial(tx,org,actor,c,{destinations},extra);}
   }
   return this.result(tx,org,id);
  });
 }
 async duplicate(org:string,actor:string,id:string,key:string,input:unknown){
  const d=parse(duplicateMaterialSchema,input);return this.request(org,actor,key,'DUPLICATE',{id,...d},async tx=>{
   await lockContent(tx,org,id);const source=await this.item(tx,org,id);if(source.version!==d.expectedVersion)throw conflict('BTTY_VERSION_CONFLICT');await assertContentEditable(tx,org,id);
   const pubs=await tx.bttyPublication.findMany({where:{organizationId:org,contentItemId:id,archived:false},orderBy:{id:'asc'}}),heads=await Promise.all(pubs.map(p=>this.head(tx,org,p)));
   let target:any;
   if(source.type==='ARTICLE'){const master=heads[pubs.findIndex(p=>p.kind==='MASTER')],card=await tx.bttyCase.findFirstOrThrow({where:{organizationId:org,contentItemId:id}});const c=await this.cases.inTransaction(tx).create(org,actor,'content:'+key,{title:d.title??source.title,workDate:card.workDate?.toISOString().slice(0,10)||null,address:card.address,sourceDescription:card.sourceDescription,sourceMaterials:card.sourceMaterials,master:{title:master.title,body:master.body,format:master.format}});target=await this.item(tx,org,c.contentItemId);}
   else target=await tx.bttyContentItem.create({data:{organizationId:org,type:'SOCIAL',title:d.title??source.title,formatKey:source.formatKey,createdById:actor}});
   const versions=[...new Set(heads.flatMap(r=>(revisionContent(r).media||[]).map((a:any)=>a.assetVersionId)))] as string[];
   const remap=await this.assets.cloneContentVersions(tx,org,actor,id,target.id,versions);
   const remapContent=(c:any)=>({...c,...(c.body!==undefined?{body:c.body.replace(/https:\/\/btty-assets\.invalid\/([a-f0-9-]{36})/gi,(text:string,id:string)=>remap[id]?'https://btty-assets.invalid/'+remap[id]:text).replace(/data-btty-asset-version=([\"'])([a-f0-9-]{36})\1/gi,(text:string,quote:string,id:string)=>remap[id]?'data-btty-asset-version='+quote+remap[id]+quote:text)}:{}),media:(c.media||[]).map((a:any)=>({...a,assetVersionId:remap[a.assetVersionId]}))});
   if(source.type==='SOCIAL'){
    const common=pubs.findIndex(p=>p.kind==='COMMON');
    const clientIds=new Map<string,string>();
    const destinations=pubs.filter(p=>p.kind==='STANDALONE').map(p=>{
     const overrides:any={...p.contentOverrides as any};
     const legacy=(p.deliveryConfig as any)?.providerSettings;if(legacy)overrides.settings={...revisionContent(heads[pubs.findIndex(row=>row.id===p.id)]).settings,...legacy};
     const remapped=remapContent(overrides);
     if(overrides.body!==undefined)overrides.body=remapped.body;
     if(overrides.media!==undefined)overrides.media=remapped.media;
     const clientId=randomUUID();
     clientIds.set(p.variantKey,clientId);
     return {clientId,platformKey:p.platformKey,formatKey:p.formatKey,integrationId:p.integrationId,overrides};
    });
    const shared=common>=0?remapContent(revisionContent(heads[common])):undefined;
    const layout=shared?.settings?.bttyPostVersions;
    if(Array.isArray(layout)){
     shared.settings={...shared.settings,bttyPostVersions:layout.map(group=>
      Array.isArray(group)?group.map(id=>clientIds.get(id)??id):group)};
    }
    await this.saveSocial(tx,org,actor,target,{common:shared,destinations});
   }else{
    const cases=this.cases.inTransaction(tx),c=await tx.bttyCase.findFirstOrThrow({where:{organizationId:org,contentItemId:target.id}}),masterIndex=pubs.findIndex(p=>p.kind==='MASTER');
    const master=await cases.master(org,c.id);await cases.updateMaster(org,actor,c.id,{expectedVersion:master.version,...remapContent({title:heads[masterIndex].title,body:heads[masterIndex].body,format:heads[masterIndex].format,media:revisionContent(heads[masterIndex]).media})});
    const newMaster=await cases.master(org,c.id);
    for(let i=0;i<pubs.length;i++)if(pubs[i].kind==='DERIVED'){
     const p=await tx.bttyPublication.create({data:{organizationId:org,contentItemId:target.id,caseId:c.id,kind:'DERIVED',variantKey:pubs[i].variantKey,platformKey:pubs[i].platformKey,formatKey:pubs[i].formatKey,integrationId:pubs[i].integrationId,syncStatus:'NEEDS_SYNC'}});
     const r=await appendContentRevision(tx,org,actor,p,remapContent(revisionContent(heads[i])),{sourceMasterRevisionId:newMaster.revision.id,provenance:{duplicatedFrom:heads[i].id}});await tx.bttyPublication.update({where:{id:p.id},data:{version:r.number}});
    }
   }
   await this.event(tx,org,actor,target.id,'CONTENT_DUPLICATED',{sourceId:id,sourceVersion:source.version});return this.result(tx,org,target.id);
  });
 }
}
