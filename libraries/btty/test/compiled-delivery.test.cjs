const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),path=require('node:path');
const {PrismaClient}=require('@prisma/client'),db=new PrismaClient();
const root=path.resolve(__dirname,'../../../apps/backend/dist'),load=p=>require(path.join(root,p));
const cls=(file,name)=>load('libraries/btty/src/'+file+'.js')[name];
const Cases=cls('cases/cases.service','BttyCasesService'),Editorial=cls('editorial/editorial.service','BttyEditorialService'),Assets=cls('editorial/assets.service','BttyAssetsService');
const Snapshots=cls('delivery/snapshots.service','BttySnapshotsService'),Review=cls('delivery/review.service','BttyReviewService'),Delivery=cls('delivery/delivery.service','BttyDeliveryService'),Clock=cls('delivery/clock','BttyDeliveryClock'),Fake=cls('delivery/fake-provider','BttyFakeProvider');
assert.ok(new URL(process.env.DATABASE_URL).pathname.startsWith('/btty_restore_'));
const cases=new Cases(db),ed=new Editorial(db),assets=new Assets(db,ed),snap=new Snapshots(db,assets),clock=new Clock(),fake=new Fake();let now=Date.now();clock.now=()=>new Date(now);
const review=new Review(db,snap,clock),delivery=new Delivery(db,review,snap,clock,fake);
const denied=n=>e=>{assert.equal(e.getStatus(),n);return true;};
let org,actor,foreign,reader;
const selection=ids=>({kind:'SELECTED',publicationIds:ids});
async function preview(purpose,ids,extra={}){return review.preview(org.id,actor.id,{purpose,selection:selection(ids),...extra});}
async function approve(ids){const v=await preview('APPROVE',ids);return review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});}
async function request(ids,extra={}){const v=await preview('DISPATCH',ids,extra);return delivery.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});}
async function variant(c,key,sim='success',mode='FAKE'){
 const m=(await cases.master(org.id,c.id)).revision;
 let p=await ed.create(org.id,actor.id,c.id,{variantKey:key,platformKey:'telegram',formatKey:'post',sourceMasterRevisionId:m.id,content:{body:'Confirmed '+key,format:'text'}});
 await review.configure(org.id,actor.id,c.id,p.id,{expectedVersion:1,expectedDeliveryVersion:0,target:mode==='FAKE'?{mode,recipientKey:'fake:'+key,simulation:sim}:{mode,recipientKey:'manual:'+key}});
 return ed.get(org.id,c.id,p.id);
}
async function claimAndRun(id){const c=await delivery.claim(id);if(c)await delivery.execute(c);return delivery.command(org.id,id);}

test('D approval/dispatch real database, races and fake external effects',async t=>{
 org=await db.organization.create({data:{name:'D synthetic owner'}});foreign=await db.organization.create({data:{name:'D synthetic foreign'}});
 actor=await db.user.create({data:{email:randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}});
 reader=await db.user.create({data:{email:randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}});
 await db.userOrganization.createMany({data:[{userId:actor.id,organizationId:org.id,role:'SUPERADMIN'},{userId:reader.id,organizationId:org.id,role:'USER'}]});
 const c=await cases.create(org.id,actor.id,randomUUID(),{title:'D synthetic',master:{body:'Canonical confirmed',format:'text'}});
 const master=(await cases.master(org.id,c.id));
 await t.test('canonical approval independent of WordPress; submit/approve never sends',async()=>{
  await review.configure(org.id,actor.id,c.id,master.id,{expectedVersion:1,expectedDeliveryVersion:0,target:{mode:'MANUAL',recipientKey:'wordpress:synthetic'}});
  let v=await preview('SUBMIT',[master.id]);await review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});
  assert.equal((await cases.master(org.id,c.id)).editorialStatus,'IN_REVIEW');await approve([master.id]);
  assert.equal((await cases.master(org.id,c.id)).editorialStatus,'APPROVED');assert.equal(await db.bttyDispatchCommand.count({where:{organizationId:org.id}}),0);assert.equal(fake.calls.size,0);
 });
 await t.test('no approval/no command/reader/foreign/token tampering cannot authorize sends',async()=>{
  const p=await variant(c,'unapproved');await assert.rejects(request([p.id]),denied(409));const v=await preview('APPROVE',[p.id]);
  await assert.rejects(review.preview(org.id,reader.id,{purpose:'APPROVE',selection:selection([p.id])}),denied(403));
  await assert.rejects(review.preview(foreign.id,actor.id,{purpose:'APPROVE',selection:selection([p.id])}),denied(403));
  await assert.rejects(review.confirm(org.id,actor.id,{token:v.token.slice(0,-1)+'x',key:randomUUID()}),denied(409));
  await delivery.execute({id:randomUUID(),token:randomUUID(),attemptId:randomUUID()});assert.equal(fake.calls.size,0);
 });
 let a,b;
 await t.test('bulk selected approval binds exact set/revisions and idempotent replay',async()=>{
  a=await variant(c,'bulk-a');b=await variant(c,'bulk-b');const v=await preview('APPROVE',[a.id,b.id]),key=randomUUID();
  await ed.edit(org.id,actor.id,c.id,a.id,{expectedVersion:1,content:{body:'A changed',format:'text'}});
  await assert.rejects(review.confirm(org.id,actor.id,{token:v.token,key}),denied(409));
  const fresh=await preview('APPROVE',[a.id,b.id]);const result=await review.confirm(org.id,actor.id,{token:fresh.token,key});
  assert.equal(result.publications.length,2);assert.deepEqual(await review.confirm(org.id,actor.id,{token:fresh.token,key}),JSON.parse(JSON.stringify(result)));
  assert.equal(await db.bttyApproval.count({where:{organizationId:org.id,publicationId:{in:[a.id,b.id]}}}),2);
  await assert.rejects(review.confirm(org.id,actor.id,{token:fresh.token,key,note:'changed'}),denied(409));
 });
 await t.test('all-current case rejects collection change; excludes stale members; approvals immutable',async()=>{
  const v=await review.preview(org.id,actor.id,{purpose:'APPROVE',selection:{kind:'ALL_CURRENT_CASE',caseId:c.id}});
  await variant(c,'new-member');await assert.rejects(review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()}),denied(409));
  const again=await review.preview(org.id,actor.id,{purpose:'APPROVE',selection:{kind:'ALL_CURRENT_CASE',caseId:c.id}});
  await review.confirm(org.id,actor.id,{token:again.token,key:randomUUID()});
  const approval=await db.bttyApproval.findFirstOrThrow({where:{publicationId:a.id}});
  await assert.rejects(db.bttyApproval.update({where:{id:approval.id},data:{snapshotHash:'f'.repeat(64)}}));
 });
 await t.test('substantial content/recipient changes invalidate approval and queued command',async()=>{
  const p=await variant(c,'invalidated');await approve([p.id]);
  const result=await request([p.id],{plans:[{publicationId:p.id,when:'SCHEDULE',at:new Date(now+3600000).toISOString(),timeZone:'UTC'}]});
  await ed.edit(org.id,actor.id,c.id,p.id,{expectedVersion:1,content:{body:'Meaning changed',format:'text'}});
  const current=await ed.get(org.id,c.id,p.id);assert.equal(current.activeApprovalId,null);assert.equal(current.editorialStatus,'DRAFT');assert.equal((await delivery.command(org.id,result.commands[0].id)).status,'BLOCKED');
  await approve([p.id]);await review.configure(org.id,actor.id,c.id,p.id,{expectedVersion:2,expectedDeliveryVersion:1,target:{mode:'FAKE',recipientKey:'fake:new-recipient'}});
  assert.equal((await ed.get(org.id,c.id,p.id)).activeApprovalId,null);
 });
 await t.test('master edit blocks stale send; no-change attestation retains same approval',async()=>{
  const p=await variant(c,'freshness');await approve([p.id]);const before=await ed.get(org.id,c.id,p.id);
  const queued=(await request([p.id])).commands[0];
  await cases.updateMaster(org.id,actor.id,c.id,{expectedVersion:1,title:'New master title'});
  assert.equal((await ed.get(org.id,c.id,p.id)).activeApprovalId,before.activeApprovalId);
  assert.equal(await delivery.claim(queued.id),null);assert.equal((await delivery.command(org.id,queued.id)).status,'BLOCKED');
  const all=await review.preview(org.id,actor.id,{purpose:'APPROVE',selection:{kind:'ALL_CURRENT_CASE',caseId:c.id}});assert.ok(!all.members.some(v=>v.publicationId===p.id));assert.ok(all.excluded.some(v=>v.publicationId===p.id && v.reason==='STALE'));
  const job=await ed.startSync(org.id,actor.id,c.id,p.id,{expectedVersion:1});
  await ed.finishSync(org.id,actor.id,c.id,p.id,job.id,{outcome:'no_change',explanation:'Title irrelevant to derivative'});
  const after=await ed.get(org.id,c.id,p.id);assert.equal(after.activeApprovalId,before.activeApprovalId);assert.equal(after.version,1);assert.equal(after.fresh,true);
  const command=(await request([p.id])).commands[0];assert.equal((await claimAndRun(command.id)).status,'SENT');
 });
 await t.test('withdraw/return/reapprove histories and no sends after withdrawal',async()=>{
  const p=await variant(c,'withdraw');await approve([p.id]);const cmd=(await request([p.id])).commands[0];
  let v=await preview('REVOKE',[p.id]);await review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});assert.equal(await delivery.claim(cmd.id),null);
  v=await preview('RETURN',[p.id]);await review.confirm(org.id,actor.id,{token:v.token,key:randomUUID(),note:'Please revise'});assert.equal((await ed.get(org.id,c.id,p.id)).editorialStatus,'CHANGES_REQUESTED');
  await approve([p.id]);const hist=await review.history(org.id,p.id,100,0);assert.equal(hist.approvals.length,2);assert.ok(hist.events.some(e=>e.action==='REVOKE'));
 });
 await t.test('per-publication schedule/timezones/reschedule/cancel do not trigger immediate sends',async()=>{
  const p=await variant(c,'scheduled');await approve([p.id]);
  const at=new Date(now+3600000+3*3600000).toISOString().replace('Z','+03:00');
  let cmd=(await request([p.id],{plans:[{publicationId:p.id,when:'SCHEDULE',at,timeZone:'Europe/Moscow'}]})).commands[0];
  assert.equal(await delivery.claim(cmd.id),null);
  cmd=await delivery.action(org.id,actor.id,cmd.id,{expectedVersion:1,key:randomUUID(),at:new Date(now+7200000).toISOString(),timeZone:'UTC'},'RESCHEDULE');
  assert.equal(cmd.version,2);cmd=await delivery.action(org.id,actor.id,cmd.id,{expectedVersion:2,key:randomUUID()},'CANCEL');assert.equal(cmd.status,'CANCELLED');
  now+=10800000;assert.equal(await delivery.claim(cmd.id),null);now-=10800000;assert.equal(fake.calls.get(cmd.id)||0,0);
 });
 await t.test('parallel commands and parallel workers have one effect; repeat delivery rejected',async()=>{
  const p=await variant(c,'parallel');await approve([p.id]);const v=await preview('DISPATCH',[p.id]);
  const results=await Promise.allSettled([1,2].map(()=>delivery.confirm(org.id,actor.id,{token:v.token,key:randomUUID()})));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);const id=results.find(r=>r.status==='fulfilled').value.commands[0].id;
  const claims=await Promise.all([delivery.claim(id),delivery.claim(id)]);assert.equal(claims.filter(Boolean).length,1);
  await Promise.all([delivery.execute(claims.find(Boolean)),delivery.execute(claims.find(Boolean))]);assert.equal(fake.calls.get(id),1);assert.equal(fake.effects.get(id),1);
  await assert.rejects(request([p.id]),denied(409));assert.equal((await delivery.command(org.id,id)).attempts.length,1);
 });
 await t.test('selected bulk excludes already committed members without resending them',async()=>{
  const old=await db.bttyPublication.findFirstOrThrow({where:{organizationId:org.id,editorialStatus:'APPROVED',syncStatus:{in:['CURRENT','SYNCED']},commands:{some:{status:'SENT'}}}});
  const p=await variant(c,'bulk-new-only');await approve([p.id]);
  const v=await preview('DISPATCH',[old.id,p.id]);assert.equal(v.members.length,1);assert.equal(v.excluded[0].reason,'DELIVERY_ALREADY_COMMITTED');
  const result=await delivery.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});assert.equal(result.commands.length,1);assert.equal(result.commands[0].publicationId,p.id);
  await claimAndRun(result.commands[0].id);assert.equal((await db.bttyDispatchCommand.findMany({where:{publicationId:old.id,status:'SENT'}})).length,1);
 });
 await t.test('boundary blocks edit/revoke/cancel before fake call; existing published revision is preserved',async()=>{
  const p=await variant(c,'boundary','slow_success');await approve([p.id]);const cmd=(await request([p.id])).commands[0],claim=await delivery.claim(cmd.id);
  await assert.rejects(ed.edit(org.id,actor.id,c.id,p.id,{expectedVersion:1,content:{body:'Racing change'}}),denied(409));
  await assert.rejects(delivery.action(org.id,actor.id,cmd.id,{expectedVersion:2,key:randomUUID()},'CANCEL'),denied(409));
  const v=await preview('REVOKE',[p.id]);await assert.rejects(review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()}),denied(409));
  await assert.rejects(cases.updateMaster(org.id,actor.id,c.id,{expectedVersion:2,body:'Racing master'}),denied(409));
  await delivery.execute(claim);await ed.edit(org.id,actor.id,c.id,p.id,{expectedVersion:1,content:{body:'After publishing',format:'text'}});
  assert.equal((await delivery.command(org.id,cmd.id)).revisionId,cmd.revisionId);assert.equal((await delivery.command(org.id,cmd.id)).status,'SENT');
 });
 await t.test('final permission check after claim blocks disabled commander',async()=>{
  const p=await variant(c,'permissions');await approve([p.id]);const cmd=(await request([p.id])).commands[0],claim=await delivery.claim(cmd.id);
  await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{disabled:true}});
  await delivery.execute(claim);assert.equal((await delivery.command(org.id,cmd.id)).status,'BLOCKED');assert.equal(fake.calls.get(cmd.id)||0,0);
  await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{disabled:false}});
 });
 await t.test('partial bulk success, safe failure, timeout before/after and explicit safe retry',async()=>{
  const pubs=[];for(const sim of ['success','safe_error','timeout_before','timeout_after','reject_once'])pubs.push(await variant(c,'partial-'+sim,sim));
  await approve(pubs.map(p=>p.id));const batch=await request(pubs.map(p=>p.id)),results=[];
  for(const cmd of batch.commands)results.push(await claimAndRun(cmd.id));
  const byPub=new Map(results.map(r=>[r.publicationId,r]));assert.deepEqual(pubs.map(p=>byPub.get(p.id).status),['SENT','FAILED_SAFE','UNKNOWN','UNKNOWN','FAILED_SAFE']);
  for(const r of results.filter(r=>r.status==='UNKNOWN')){await assert.rejects(delivery.action(org.id,actor.id,r.id,{expectedVersion:r.version,key:randomUUID(),at:new Date(now+1000).toISOString(),timeZone:'UTC'},'RETRY'),denied(409));assert.equal(r.attempts[0].retryStatus,'RECONCILE_REQUIRED');}
  let retry=byPub.get(pubs[4].id);retry=await delivery.action(org.id,actor.id,retry.id,{expectedVersion:retry.version,key:randomUUID(),at:new Date(now+1000).toISOString(),timeZone:'UTC'},'RETRY');
  now+=2000;retry=await claimAndRun(retry.id);assert.equal(retry.status,'SENT');assert.equal(retry.attempts.length,2);assert.equal(fake.effects.get(retry.id),1);now-=2000;
 });
 await t.test('worker restart/expired claim is UNKNOWN, never blindly retried',async()=>{
  const p=await variant(c,'lost-worker');await approve([p.id]);const cmd=(await request([p.id])).commands[0],claim=await delivery.claim(cmd.id);
  now+=31000;await delivery.recoverExpired();assert.equal((await delivery.command(org.id,cmd.id)).status,'UNKNOWN');
  await delivery.execute(claim);assert.equal(fake.calls.get(cmd.id)||0,0);assert.equal(await delivery.claim(cmd.id),null);now-=31000;
 });
 await t.test('manual confirmation stores date/URL and distinct source, with no fake/API call',async()=>{
  const p=await variant(c,'manual','success','MANUAL');await approve([p.id]);
  const v=await preview('MANUAL_RECORD',[p.id],{manual:{at:new Date(now-60000).toISOString(),timeZone:'UTC',url:'https://manual.btty-test.invalid/post/1'}});
  const r=await delivery.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});const cmd=await delivery.command(org.id,r.commands[0].id);
  assert.equal(cmd.status,'MANUAL_RECORDED');assert.equal(cmd.attempts[0].resultSource,'USER_CONFIRMATION');assert.equal(cmd.attempts[0].externalId,null);assert.equal(fake.calls.get(cmd.id)||0,0);
 });
 await t.test('cancel/claim and revoke/claim races linearize without duplicate effects',async()=>{
  for(const kind of ['cancel','revoke']){
   const p=await variant(c,'race-'+kind);await approve([p.id]);const cmd=(await request([p.id])).commands[0],v=await preview('REVOKE',[p.id]);
   const raced=await Promise.allSettled([delivery.claim(cmd.id),kind==='cancel'?delivery.action(org.id,actor.id,cmd.id,{expectedVersion:1,key:randomUUID()},'CANCEL'):review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()})]);
   const claim=raced[0].status==='fulfilled'?raced[0].value:null;
   if(claim){assert.equal(raced[1].status,'rejected');await delivery.execute(claim);assert.equal(fake.effects.get(cmd.id),1);}
   else{assert.equal(raced[1].status,'fulfilled');assert.equal(fake.calls.get(cmd.id)||0,0);}
  }
 });
 await t.test('media bytes/order/cover and master attachments are in approval; corruption blocks final call',async()=>{
  const fs=require('node:fs/promises'),dir=process.env.UPLOAD_DIRECTORY||'/uploads';await fs.mkdir(dir,{recursive:true});
  const png=Buffer.concat([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=','base64'),Buffer.from(randomUUID())]);
  const name=randomUUID()+'.png';await fs.writeFile(path.join(dir,name),png);
  const media=await db.media.create({data:{organizationId:org.id,name,path:'/uploads/'+name}});
  const asset=await assets.register(org.id,actor.id,c.id,{mediaId:media.id,externalId:randomUUID(),expectedVersion:0});
  let p=await variant(c,'media-bound');p=await ed.edit(org.id,actor.id,c.id,p.id,{expectedVersion:1,content:{body:'With media',format:'text',media:[{assetVersionId:asset.revision.id,cover:true}]}});
  await approve([p.id]);const approved=await db.bttyApproval.findUniqueOrThrow({where:{id:(await ed.get(org.id,c.id,p.id)).activeApprovalId}});assert.equal(approved.snapshot.media[0].sha256,asset.revision.sha256);assert.equal(approved.snapshot.media[0].cover,true);
  const cmd=(await request([p.id])).commands[0],claim=await delivery.claim(cmd.id),file=path.join(process.env.BTTY_ASSET_DIRECTORY||'/btty-assets',asset.revision.storageKey);
  await fs.chmod(file,0o600);await fs.writeFile(file,Buffer.from('own synthetic corruption fixture'));
  try{await delivery.execute(claim);assert.equal((await delivery.command(org.id,cmd.id)).status,'BLOCKED');assert.equal(fake.calls.get(cmd.id)||0,0);}finally{await fs.writeFile(file,png);await fs.chmod(file,0o400);}
  const m=await cases.master(org.id,c.id);const saved=await cases.updateMaster(org.id,actor.id,c.id,{expectedVersion:m.version,media:[{assetVersionId:asset.revision.id,cover:true}]});assert.equal(saved.revision.content.media[0].assetVersionId,asset.revision.id);
  await approve([saved.id]);const ar=await db.bttyApproval.findUniqueOrThrow({where:{id:(await cases.master(org.id,c.id)).activeApprovalId}});assert.equal(ar.snapshot.media[0].sha256,asset.revision.sha256);
  const markup='<p>Immutable inline</p><img src="https://btty-assets.invalid/'+asset.revision.id+'" data-btty-asset-version="'+asset.revision.id+'" alt="Demo">';
  const inlineSaved=await cases.updateMaster(org.id,actor.id,c.id,{expectedVersion:saved.version,body:markup});await approve([inlineSaved.id]);
  let inlinePub=await variant(c,'inline-approved');inlinePub=await ed.edit(org.id,actor.id,c.id,inlinePub.id,{expectedVersion:1,content:{body:markup,format:'html',media:[{assetVersionId:asset.revision.id,cover:false}]}});
  await approve([inlinePub.id]);const inlineCommand=(await request([inlinePub.id])).commands[0];await claimAndRun(inlineCommand.id);assert.equal(fake.effects.get(inlineCommand.id),1);

 });
 await t.test('expired view and unfrozen embedded media fail closed',async()=>{
  const p=await variant(c,'expired'),v=await preview('APPROVE',[p.id]);now+=600001;await assert.rejects(review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()}),denied(409));now-=600001;
  await ed.edit(org.id,actor.id,c.id,p.id,{expectedVersion:1,content:{body:'<p>Text</p><img src="https://external.btty-test.invalid/image.png">',format:'html'}});
  await assert.rejects(preview('APPROVE',[p.id]),denied(422));
  await ed.edit(org.id,actor.id,c.id,p.id,{expectedVersion:2,content:{body:'![photo][source]\n[source]: https://external.btty-test.invalid/a.png',format:'markdown'}});
  await assert.rejects(preview('APPROVE',[p.id]),denied(422));
 });
 await t.test('cross-workspace IDs and append-only command/attempt/event journal are protected',async()=>{
  const c=await db.bttyDispatchCommand.findFirstOrThrow({where:{organizationId:org.id,status:'SENT'}});
  await assert.rejects(delivery.command(foreign.id,c.id),denied(404));await assert.rejects(review.history(foreign.id,c.publicationId,10,0),denied(404));
  await assert.rejects(db.bttyDispatchCommand.update({where:{id:c.id},data:{status:'READY',version:{increment:1}}}));
  const a=await db.bttyDispatchAttempt.findFirstOrThrow({where:{commandId:c.id}});await assert.rejects(db.bttyDispatchAttempt.delete({where:{id:a.id}}));
  const e=await db.bttyActionEvent.findFirstOrThrow({where:{organizationId:org.id}});await assert.rejects(db.bttyActionEvent.delete({where:{id:e.id}}));
 });
}).finally(()=>db.$disconnect());
