// Real compiled services, PostgreSQL, actual sanitizer and filesystem snapshots.
// This file must run on a restored database and dedicated test media volumes.
const {test}=require('node:test'), assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
const {PrismaClient}=require('@prisma/client');
const compiled=path.resolve(__dirname,'../../../apps/backend/dist');
const load=p=>require(path.join(compiled,p));
const {BttyCasesService}=load('libraries/btty/src/cases/cases.service.js');
const {BttyEditorialService}=load('libraries/btty/src/editorial/editorial.service.js');
const {BttyAssetsService}=load('libraries/btty/src/editorial/assets.service.js');
const {MediaRepository}=load('libraries/nestjs-libraries/src/database/prisma/media/media.repository.js');
assert.ok(new URL(process.env.DATABASE_URL).pathname.startsWith('/btty_restore_'));
const db=new PrismaClient(),cases=new BttyCasesService(db),service=new BttyEditorialService(db),assets=new BttyAssetsService(db,service),actor=randomUUID();
const rejects=(n)=>e=>{assert.equal(e.getStatus(),n);return true;};
const text=(body,extra={})=>({title:'Synthetic title',body,format:'text',...extra});
const fake={propose:async (context,body)=>({outcome:'changed',content:text(body),explanation:'Deterministic confirmed fact replacement; no network'})};

test('Stage C derivative, sync, import and immutable media acceptance',async t=>{
 const org=await db.organization.create({data:{name:'C synthetic owner'}}),foreign=await db.organization.create({data:{name:'C synthetic foreign'}});
 const c=await cases.create(org.id,actor,randomUUID(),{title:'Synthetic case',master:text('Fact 1')});
 let master=(await cases.master(org.id,c.id)).revision;
 const create=(variant,platform='telegram',format='post')=>service.create(org.id,actor,c.id,{variantKey:variant,platformKey:platform,formatKey:format,sourceMasterRevisionId:master.id,content:text('Fact 1')});
 let p,q;
 await t.test('all seven platforms, future platform, multiple formats, no connected account',async()=>{
   p=await create('main');q=await create('short','telegram','short_video');
   for(const platform of ['vk','ok','dzen','max','instagram','tiktok','future']) await create(platform,platform);
   assert.equal((await service.list(org.id,c.id)).length,9);assert.equal(p.fresh,true);
   assert.equal(await db.integration.count({where:{organizationId:org.id}}),0);assert.equal(await db.post.count({where:{organizationId:org.id}}),0);
   assert.equal((await create('main')).id,p.id);
   await assert.rejects(service.create(org.id,actor,c.id,{variantKey:'main',platformKey:'vk',formatKey:'post',sourceMasterRevisionId:master.id,content:text('Fact 1')}),rejects(409));
 });
 await t.test('independent edits, provenance and append-only restore',async()=>{
   await db.bttyPublication.update({where:{id:p.id},data:{editorialStatus:'APPROVED'}}); // synthetic state only, no approval/dispatch action
   p=await service.edit(org.id,actor,c.id,p.id,{expectedVersion:1,content:text('Human correction')});
   assert.equal(p.editorialStatus,'DRAFT');
   assert.equal(p.revision.origin,'MANUAL');assert.equal(p.revision.manualChanges.protected,true);assert.ok(p.revision.provenance.changedFields.includes('body'));
   assert.equal((await service.get(org.id,c.id,q.id)).revision.body,'Fact 1');
   p=await service.edit(org.id,actor,c.id,p.id,{expectedVersion:2,revisionNumber:1},true);
   assert.equal(p.version,3);assert.equal(p.revision.origin,'RESTORE');assert.ok(p.revision.restoredFromRevisionId);assert.equal((await service.history(org.id,c.id,p.id,100,0)).length,3);
   await assert.rejects(db.bttyRevision.update({where:{id:p.revision.id},data:{body:'overwrite'}}));
 });
 await t.test('concurrent manual edits have exactly one winner',async()=>{
   const results=await Promise.allSettled(['A','B'].map(body=>service.edit(org.id,actor,c.id,p.id,{expectedVersion:3,content:text(body)})));
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.find(r=>r.status==='rejected').reason.getStatus(),409);
   p=await service.get(org.id,c.id,p.id);
 });
 await t.test('master edit invalidates all derivatives and leaves their bytes unchanged',async()=>{
   const before=p.revision.contentHash;
   await cases.updateMaster(org.id,actor,c.id,{expectedVersion:1,body:'Fact 2'});master=(await cases.master(org.id,c.id)).revision;
   p=await service.get(org.id,c.id,p.id);assert.equal(p.syncStatus,'NEEDS_SYNC');assert.equal(p.fresh,false);assert.equal(p.revision.contentHash,before);
   assert.equal((await service.get(org.id,c.id,q.id)).fresh,false);
 });
 await t.test('sync input includes old/new master, current, provenance, manual edits and rules; duplicate starts return same job',async()=>{
   const jobs=await Promise.all([1,2].map(()=>service.startSync(org.id,actor,c.id,q.id,{expectedVersion:1})));
   assert.equal(jobs[0].id,jobs[1].id);const ctx=jobs[0].context;
   assert.equal(ctx.previousMaster.body,'Fact 1');assert.equal(ctx.targetMaster.body,'Fact 2');assert.ok(ctx.history.length);assert.equal(ctx.rules.platform,'telegram');assert.ok(ctx.rules.prompt);
   await db.bttyPublication.update({where:{id:q.id},data:{editorialStatus:'APPROVED'}});
   const result=await service.finishSync(org.id,actor,c.id,q.id,jobs[0].id,await fake.propose(ctx,'Fact 2'));
   assert.equal(result.status,'CHANGED');q=await service.get(org.id,c.id,q.id);assert.equal(q.version,2);assert.equal(q.revision.origin,'SYNC');assert.equal(q.revision.sourceMasterRevisionId,master.id);assert.equal(q.fresh,true);assert.equal(q.editorialStatus,'DRAFT');
   assert.equal((await service.finishSync(org.id,actor,c.id,q.id,jobs[0].id,await fake.propose(ctx,'Fact 2'))).id,result.id);
   await assert.rejects(service.finishSync(org.id,actor,c.id,q.id,jobs[0].id,{outcome:'error',explanation:'different'}),rejects(409));
 });
 await t.test('no-change check creates durable audit without a text revision',async()=>{
   await cases.updateMaster(org.id,actor,c.id,{expectedVersion:2,title:'Unrelated headline'});master=(await cases.master(org.id,c.id)).revision;
   const job=await service.startSync(org.id,actor,c.id,q.id,{expectedVersion:2});
   const before=await db.bttyRevision.count({where:{publicationId:q.id}});
   assert.equal((await service.finishSync(org.id,actor,c.id,q.id,job.id,{outcome:'no_change',explanation:'Headline irrelevant to this short video'})).status,'NO_CHANGE');
   q=await service.get(org.id,c.id,q.id);assert.equal(q.fresh,true);assert.equal(q.revision.sourceMasterRevisionId,job.context.previousMaster.id);assert.equal(q.lastCheckedMasterRevisionId,master.id);
   assert.equal(await db.bttyRevision.count({where:{publicationId:q.id}}),before);
   await assert.rejects(db.bttySyncJob.update({where:{id:job.id},data:{status:'PENDING'}}));
 });
 await t.test('late result cannot overwrite or certify a newer master',async()=>{
   await cases.updateMaster(org.id,actor,c.id,{expectedVersion:3,body:'Fact 4'});
   const job=await service.startSync(org.id,actor,c.id,q.id,{expectedVersion:2});
   await cases.updateMaster(org.id,actor,c.id,{expectedVersion:4,body:'Fact 5'});master=(await cases.master(org.id,c.id)).revision;
   const result=await service.finishSync(org.id,actor,c.id,q.id,job.id,{outcome:'no_change',explanation:'Late no-change result'});
   assert.equal(result.status,'STALE');q=await service.get(org.id,c.id,q.id);assert.equal(q.fresh,false);assert.equal(q.syncStatus,'NEEDS_SYNC');assert.equal(q.version,2);
 });
 await t.test('parallel human edit invalidates a running result even when master is unchanged',async()=>{
   const job=await service.startSync(org.id,actor,c.id,q.id,{expectedVersion:2});
   q=await service.edit(org.id,actor,c.id,q.id,{expectedVersion:2,content:text('Manual while running')});
   assert.equal((await service.finishSync(org.id,actor,c.id,q.id,job.id,await fake.propose(job.context,'Late auto replacement'))).status,'STALE');
   assert.equal((await service.get(org.id,c.id,q.id)).revision.body,'Manual while running');
 });
 await t.test('new automatic suggestion preserves manual head as INCOMING conflict; next edit uses max number + 1',async()=>{
   const before=await service.get(org.id,c.id,p.id), job=await service.startSync(org.id,actor,c.id,p.id,{expectedVersion:before.version});
   const r=await service.finishSync(org.id,actor,c.id,p.id,job.id,await fake.propose(job.context,'Proposed fact 4'));
   assert.equal(r.status,'CONFLICT');p=await service.get(org.id,c.id,p.id);assert.equal(p.version,before.version);assert.equal(p.revision.body,before.revision.body);
   const history=await service.history(org.id,c.id,p.id,100,0);assert.equal(history[0].disposition,'INCOMING');
   p=await service.edit(org.id,actor,c.id,p.id,{expectedVersion:p.version,content:text('Preserved next manual')});assert.equal(p.version,history[0].number+1);
 });
 await t.test('explicit conflict/error outcomes are recorded independently from approval',async()=>{
   for(const outcome of ['conflict','error']){
     const x=await create(outcome), job=await service.startSync(org.id,actor,c.id,x.id,{expectedVersion:1});
     assert.equal((await service.finishSync(org.id,actor,c.id,x.id,job.id,{outcome,explanation:'Synthetic '+outcome})).status,outcome.toUpperCase());
     const current=await service.get(org.id,c.id,x.id);assert.equal(current.editorialStatus,'DRAFT');assert.equal(current.version,1);assert.equal(current.fresh,false);
   }
 });
 await t.test('repeat import deduplicates, retains user master/derived heads and allocates around INCOMING revisions',async()=>{
   const payload={sourceSystem:'make',externalCaseId:randomUUID(),sourceVersion:'v1',case:{title:'Imported synthetic',master:text('Imported 1'),sourceMaterials:[{kind:'drive',url:'https://docs.google.com/document/d/Synthetic/edit'}]},publications:[{externalId:'tg-1',variantKey:'post-1',platformKey:'telegram',formatKey:'post',content:text('Imported derived 1')}]};
   const receipts=await Promise.all([1,2].map(()=>service.import(org.id,actor,payload)));assert.equal(receipts[0].id,receipts[1].id);
   const cid=receipts[0].result.caseId, pub=(await service.list(org.id,cid))[0];
   assert.equal((await service.get(org.id,cid,pub.id)).revision.origin,'IMPORT');
   await service.edit(org.id,actor,cid,pub.id,{expectedVersion:1,content:text('Protected human imported')});
   await cases.updateMaster(org.id,actor,cid,{expectedVersion:1,body:'Protected master'});
   const next={...payload,sourceVersion:'v2',case:{...payload.case,master:text('New incoming master')},publications:[{...payload.publications[0],content:text('New incoming derived')}]};
   const second=await service.import(org.id,actor,next);assert.equal(second.result.incoming,true);
   assert.equal((await cases.master(org.id,cid)).revision.body,'Protected master');assert.equal((await service.get(org.id,cid,pub.id)).revision.body,'Protected human imported');
   await assert.rejects(service.import(org.id,actor,{...next,case:{title:'Conflicting payload'}}),rejects(409));
   const mh=await cases.history(org.id,cid,100,0,true);assert.equal(mh[0].disposition,'INCOMING');
   const saved=await cases.updateMaster(org.id,actor,cid,{expectedVersion:2,body:'After incoming'});assert.equal(saved.version,mh[0].number+1);
   const ph=await service.history(org.id,cid,pub.id,100,0);const restored=await service.edit(org.id,actor,cid,pub.id,{expectedVersion:2,revisionNumber:1},true);assert.equal(restored.version,ph[0].number+1);
 });
 let asset,asset2;
 await t.test('Postiz Media snapshots have real checksums, dedup bytes and immutable file versions',async()=>{
   const dir=process.env.UPLOAD_DIRECTORY||'/uploads';await fs.mkdir(dir,{recursive:true});
   const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=','base64');
   const name=randomUUID()+'.png';await fs.writeFile(path.join(dir,name),png);
   const m=await db.media.create({data:{organizationId:org.id,name,path:'/uploads/'+name}});
   const input={externalId:'photo-1',mediaId:m.id,expectedVersion:0};asset=await assets.register(org.id,actor,c.id,input);
   assert.equal(asset.revision.sha256,createHash('sha256').update(png).digest('hex'));
   assert.equal((await assets.register(org.id,actor,c.id,input)).revision.id,asset.revision.id);
   const reused=await assets.register(org.id,actor,c.id,{...input,externalId:'same-bytes'});assert.equal(reused.revision.storageKey,asset.revision.storageKey);
   const n2=randomUUID()+'.png';await fs.writeFile(path.join(dir,n2),Buffer.concat([png,Buffer.from('synthetic file v2')]));
   const m2=await db.media.create({data:{organizationId:org.id,name:n2,path:'/uploads/'+n2}});
   asset2=await assets.register(org.id,actor,c.id,{externalId:'photo-1',mediaId:m2.id,expectedVersion:1,sourceVersion:'v2'});assert.equal(asset2.version,2);assert.notEqual(asset2.revision.sha256,asset.revision.sha256);
   await assert.rejects(db.bttyAssetVersion.update({where:{id:asset.revision.id},data:{sha256:'f'.repeat(64)}}));
   assert.equal((await assets.download(org.id,c.id,asset.revision.id)).sha256,asset.revision.sha256);
 });
 await t.test('one file is reused across revisions/publications; ordered media and cover survive restore',async()=>{
   const rich=text('Rich',{summary:'Short',hashtags:['tree'],links:['https://example.invalid'],settings:{aspect:'9:16'},media:[{assetVersionId:asset.revision.id,cover:false},{assetVersionId:asset2.revision.id,cover:true}]});
   let x=await create('rich');x=await service.edit(org.id,actor,c.id,x.id,{expectedVersion:1,content:rich});
   let y=await create('rich-other');await service.edit(org.id,actor,c.id,y.id,{expectedVersion:1,content:rich});
   assert.equal(await db.bttyRevisionAsset.count({where:{assetVersionId:asset.revision.id}}),2);
   x=await service.edit(org.id,actor,c.id,x.id,{expectedVersion:2,content:{...rich,media:[...rich.media].reverse()}});
   x=await service.edit(org.id,actor,c.id,x.id,{expectedVersion:3,revisionNumber:2},true);
   assert.deepEqual(x.revision.fullContent.media,rich.media);assert.equal(x.revision.fullContent.summary,'Short');
   await assert.rejects(new MediaRepository({model:db}).deleteMedia(org.id,asset.revision.mediaId),rejects(409));
   await assert.rejects(db.media.update({where:{id:asset.revision.mediaId},data:{deletedAt:new Date()}}));
   await assert.rejects(db.media.delete({where:{id:asset.revision.mediaId}}));
   await assets.archive(org.id,c.id,asset.id,2);assert.equal((await assets.list(org.id,c.id)).find(a=>a.id===asset.id).archived,true);
   assert.equal((await assets.download(org.id,c.id,asset.revision.id)).sha256,asset.revision.sha256);
 });
 await t.test('cross-workspace and cross-case API/service/FK references are refused',async()=>{
   for(const f of [()=>service.get(foreign.id,c.id,p.id),()=>service.history(foreign.id,c.id,p.id,10,0),()=>service.jobs(foreign.id,c.id,p.id,10,0),()=>assets.download(foreign.id,c.id,asset.revision.id)]) await assert.rejects(f(),rejects(404));
   const other=await cases.create(foreign.id,actor,randomUUID(),{title:'Foreign'}), otherMaster=(await cases.master(foreign.id,other.id)).revision;
   await assert.rejects(service.create(org.id,actor,c.id,{variantKey:'bad',platformKey:'max',formatKey:'post',sourceMasterRevisionId:otherMaster.id,content:text('Spoof')}),rejects(422));
   await assert.rejects(service.create(foreign.id,actor,other.id,{variantKey:'bad',platformKey:'max',formatKey:'post',sourceMasterRevisionId:otherMaster.id,content:text('Spoof',{media:[{assetVersionId:asset.revision.id}]})}),rejects(422));
   await assert.rejects(db.bttyRevisionAsset.create({data:{organizationId:foreign.id,caseId:other.id,revisionId:otherMaster.id,assetVersionId:asset.revision.id,position:0}}));
   await assert.rejects(assets.register(foreign.id,actor,other.id,{externalId:'spoof',expectedVersion:0,mediaId:asset.revision.mediaId}),rejects(422));
 });
 await t.test('no SSRF or traversal through media metadata',async()=>{
   for(const file of ['https://evil.invalid/x.png','/etc/passwd','../etc/passwd','/uploads/../../etc/passwd']){
     const m=await db.media.create({data:{organizationId:org.id,name:'unsafe',path:file}});
     await assert.rejects(assets.register(org.id,actor,c.id,{externalId:randomUUID(),mediaId:m.id,expectedVersion:0}),rejects(422));
     assert.ok((await new MediaRepository({model:db}).deleteMedia(org.id,m.id)).deletedAt); // unused native Media retains normal deletion behavior
   }
 });
 await t.test('editorial planning date is versioned/restorable metadata and never a dispatch',async()=>{
   let x=await service.create(org.id,actor,c.id,{variantKey:'dated',platformKey:'max',formatKey:'post',sourceMasterRevisionId:master.id,content:text('Planned draft'),plannedAt:'2030-01-01T10:00:00Z'});
   x=await service.edit(org.id,actor,c.id,x.id,{expectedVersion:1,content:text('Planned draft'),plannedAt:'2030-02-01T10:00:00Z'});
   assert.equal(x.revision.provenance.previousPlannedAt,'2030-01-01T10:00:00.000Z');
   x=await service.edit(org.id,actor,c.id,x.id,{expectedVersion:2,revisionNumber:1},true);
   assert.equal(x.plannedAt.toISOString(),'2030-01-01T10:00:00.000Z');assert.equal(x.editorialStatus,'DRAFT');
 });
 await t.test('native draft binding is explicit, tenant/platform checked, never queues, and detects editor divergence',async()=>{
   const i=await db.integration.create({data:{organizationId:org.id,internalId:randomUUID(),providerIdentifier:'telegram',name:'Synthetic no credentials',type:'social',token:'invalid-synthetic-not-a-credential'}});
   const post=await db.post.create({data:{organizationId:org.id,integrationId:i.id,content:'Native draft',state:'DRAFT',publishDate:new Date('2030-01-01'),group:randomUUID()}});
   const x=await create('link');const link=await service.bind(org.id,actor,c.id,x.id,{expectedVersion:1,postId:post.id});assert.equal(link.postId,post.id);
   assert.equal((await service.link(org.id,c.id,x.id)).diverged,false);
   await db.post.update({where:{id:post.id},data:{content:'Native editor changed'}});assert.equal((await service.link(org.id,c.id,x.id)).diverged,true);
   assert.equal((await db.post.findUnique({where:{id:post.id}})).state,'DRAFT');
   await assert.rejects(service.bind(foreign.id,actor,c.id,x.id,{expectedVersion:1,postId:post.id}),rejects(404));
   const published=await db.post.create({data:{organizationId:org.id,integrationId:i.id,content:'Synthetic historical fixture only',state:'PUBLISHED',publishDate:new Date(),group:randomUUID()}});
   const y=await create('invalid-link');await assert.rejects(service.bind(org.id,actor,c.id,y.id,{expectedVersion:1,postId:published.id}),rejects(422));
 });
}).finally(()=>db.$disconnect());
