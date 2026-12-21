// HTTP API with real Nest guards, generated Prisma and an isolated PostgreSQL.
require('/app/node_modules/reflect-metadata');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {randomUUID}=require('node:crypto'),ts=require('/app/node_modules/typescript');
const {PrismaClient}=require('/app/node_modules/@prisma/client');
assert.match(process.env.DATABASE_URL||'',/^postgresql:\/\/stage2@127\.0\.0\.1:5432\/stage4_[a-z0-9]+$/);
const dist='/app/apps/backend/dist/',repo='/btty-source/';
const originalResolve=Module._resolveFilename,originalJs=Module._extensions['.js'];
const virtual=new Map();
function candidate(file){
 let source;
 if(file.startsWith(dist+'libraries/btty/src/'))source=repo+'libraries/btty/src/'+file.slice((dist+'libraries/btty/src/').length).replace(/\.js$/,'.ts');
 if(file.startsWith(dist+'apps/backend/src/btty/'))source=repo+'apps/backend/src/btty/'+file.slice((dist+'apps/backend/src/btty/').length).replace(/\.js$/,'.ts');
 if(source&&fs.existsSync(source)){virtual.set(file,source);return file;}
}
Module._resolveFilename=function(request,parent,...args){
 const aliases=[['@btty/','libraries/btty/src/'],['@gitroom/nestjs-libraries/','libraries/nestjs-libraries/src/'],['@gitroom/helpers/','libraries/helpers/src/'],['@gitroom/backend/','apps/backend/src/']];
 let target=request;
 for(const [a,b] of aliases)if(request.startsWith(a)){target=dist+b+request.slice(a.length);break;}
 if(target.startsWith('.'))target=path.resolve(path.dirname(parent.filename),target);
 if(target.startsWith(dist)){const f=target.endsWith('.js')?target:target+'.js';if(candidate(f))return f;}
 return originalResolve.call(this,target,parent,...args);
};
Module._extensions['.js']=function(m,file){
 if(!virtual.has(file))return originalJs(m,file);
 const source=fs.readFileSync(virtual.get(file),'utf8');
 m._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,experimentalDecorators:true,emitDecoratorMetadata:true,esModuleInterop:true}}).outputText,file);
};
const own=(f,k)=>require(dist+'libraries/btty/src/'+f)[k];
const Cases=own('cases/cases.service','BttyCasesService'),Editorial=own('editorial/editorial.service','BttyEditorialService'),Assets=own('editorial/assets.service','BttyAssetsService'),Content=own('content/content.service','BttyContentService');
const {BttyCapabilitiesService:Caps,BTTY_PROVIDER_METADATA}=require(dist+'libraries/btty/src/content/capabilities.service');
const {BttySessionGuard}=require(dist+'apps/backend/src/btty/session.guard');
const ContentController=require(dist+'apps/backend/src/btty/content.controller').BttyContentController;
const CasesController=require(dist+'apps/backend/src/btty/cases.controller').BttyCasesController;
const EditorialController=require(dist+'apps/backend/src/btty/editorial.controller').BttyEditorialController;
const {PrismaService}=require(dist+'libraries/nestjs-libraries/src/database/prisma/prisma.service.js');
const {IntegrationManager}=require(dist+'libraries/nestjs-libraries/src/integrations/integration.manager.js');
const {Module:DecorateModule}=require('/app/node_modules/@nestjs/common'),{NestFactory}=require('/app/node_modules/@nestjs/core');
const {snapshotVersion}=require(dist+'libraries/btty/src/content/snapshot-envelope');
const {BttySnapshotsService}=require(dist+'libraries/btty/src/delivery/snapshots.service');
const DeliveryController=require(dist+'apps/backend/src/btty/delivery.controller').BttyDeliveryController;
const Review=own('delivery/review.service','BttyReviewService'),Delivery=own('delivery/delivery.service','BttyDeliveryService'),Clock=own('delivery/clock','BttyDeliveryClock'),Fake=own('delivery/fake-provider','BttyFakeProvider'),Eligibility=own('delivery/eligibility.service','BttyPublishingEligibility');
const {nativeProviderMetadata}=require(dist+'libraries/btty/src/content/native-validation');
const db=new PrismaClient(),manager=new IntegrationManager(),passed=[];let app,now=Date.now();
const metadata=id=>nativeProviderMetadata(manager.getSocialIntegration(id));
async function check(name,work){if(process.env.STAGE4_GROUP&&!new RegExp(process.env.STAGE4_GROUP).test(name))return;await work();passed.push(name);fs.writeFileSync('/stage4-report/http-progress.json',JSON.stringify({passed,count:passed.length},null,2));console.log('PASS '+name);}
(async()=>{try{
 const org=await db.organization.create({data:{name:'Stage 4 isolated A'}}),foreign=await db.organization.create({data:{name:'Stage 4 isolated B'}});
 const actor=await db.user.create({data:{email:randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}}),reader=await db.user.create({data:{email:randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}}),approver=await db.user.create({data:{email:randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}});
 await db.userOrganization.createMany({data:[{organizationId:org.id,userId:actor.id,role:'ADMIN'},{organizationId:foreign.id,userId:actor.id,role:'SUPERADMIN'},{organizationId:org.id,userId:reader.id,role:'USER'},{organizationId:org.id,userId:approver.id,role:'ADMIN'}]});
 const sessions=new Map(),session=(organizationId,userId)=>{const auth=randomUUID();sessions.set(auth,{org:{id:organizationId},user:{id:userId}});return {auth};},admin=session(org.id,actor.id),other=session(foreign.id,actor.id),user=session(org.id,reader.id),second=session(org.id,approver.id);
 class TestModule{}
 DecorateModule({controllers:[ContentController,CasesController,EditorialController,DeliveryController],providers:[{provide:PrismaService,useValue:db},Cases,Editorial,Assets,Content,Caps,Eligibility,BttySnapshotsService,Review,Delivery,Fake,BttySessionGuard,{provide:Clock,useValue:{now:()=>new Date(now)}},{provide:BTTY_PROVIDER_METADATA,useValue:metadata}]})(TestModule);
 app=await NestFactory.create(TestModule,{logger:false});app.use(require('/app/node_modules/cookie-parser')());
 // Test-only issuer; actual SessionGuard, controllers, services and PostgreSQL.
 app.use((req,res,next)=>{const s=sessions.get(req.cookies.auth);if(s){req.user=s.user;req.org=s.org;}req.isOAuthApp=req.headers['x-test-oauth']==='1';next();});
 await app.listen(0,'127.0.0.1');const base=await app.getUrl(),delivery=app.get(Delivery),fake=app.get(Fake),editorial=app.get(Editorial);
 async function call(s,method,url,body,options={}){
  const headers={...(s?{cookie:'auth='+s.auth}:{}),...(['GET','HEAD'].includes(method)?{}:{origin:process.env.FRONTEND_URL,'x-btty-csrf':s?.csrf||'','idempotency-key':options.key||randomUUID()}),...(body===undefined?{}:{'content-type':'application/json'}),...options.headers};
  const r=await fetch(base+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),text=await r.text();let data;try{data=JSON.parse(text);}catch{data=text;}return {status:r.status,data};
 }
 function ok(r,status=201){assert.equal(r.status,status,JSON.stringify(r.data));return r.data;}
 for(const s of [admin,other,user,second])s.csrf=ok(await call(s,'GET','/btty/v1/session'),200).csrfToken;
 async function channel(provider,extra={}){return db.integration.create({data:{organizationId:org.id,internalId:randomUUID(),name:'Synthetic '+provider,providerIdentifier:provider,type:'social',token:'synthetic-no-external-use',scopes:JSON.stringify(metadata(provider)?.scopes||[]),...extra}});}
 const tg1=await channel('telegram'),tg2=await channel('telegram'),tg3=await channel('telegram'),wp=await channel('wordpress'),ig=await channel('instagram'),unknown=await channel('instagram',{scopes:null});
 const dest=(a,formatKey='post',overrides={})=>({clientId:randomUUID(),platformKey:a.providerIdentifier,formatKey,integrationId:a.id,overrides});
 async function get(id,s=admin){return ok(await call(s,'GET','/btty/v1/content/'+id),200);}
 async function social(accounts=[tg1,tg2],extras={}){const r=ok(await call(admin,'POST','/btty/v1/content',{type:'SOCIAL',format:'post',common:{body:'Shared content',format:'text'},destinations:accounts.map(a=>dest(a)),...extras}));return get(r.id);}
 async function configure(item,p,simulation='success',extra={},s=admin){return ok(await call(s,'PATCH','/btty/v1/content/'+item.id+'/publications/'+p.id+'/target',{expectedVersion:p.version,expectedDeliveryVersion:p.deliveryVersion??0,target:{mode:'FAKE',recipientKey:'fake:'+p.id,simulation,...extra}}),200);}
 async function setup(accounts=[tg1,tg2],simulations=[]){const item=await social(accounts);for(const [i,p]of item.publications.filter(p=>p.kind==='STANDALONE').entries())await configure(item,p,simulations[i]||'success',p.platformKey==='wordpress'?{providerSettings:{title:'Standalone article',type:'post'}}:{});return get(item.id);}
 const selected=ids=>({kind:'SELECTED',publicationIds:ids}),all=id=>({kind:'ALL_CURRENT_CONTENT',contentItemId:id});
 async function preview(purpose,selection,extra={},s=admin){return ok(await call(s,'POST','/btty/v1/review/preview',{purpose,selection,...extra}));}
 async function approve(ids,s=admin){const v=await preview('APPROVE',selected(ids),{},s);return ok(await call(s,'POST','/btty/v1/review/confirm',{token:v.token,key:randomUUID()}));}
 async function dispatch(ids,extra={}){const v=await preview('DISPATCH',selected(ids),extra);return ok(await call(admin,'POST','/btty/v1/dispatch/confirm',{token:v.token,key:randomUUID()}));}
 async function command(id,s=admin){return ok(await call(s,'GET','/btty/v1/dispatch/'+id),200);}
 async function run(id){const claim=await delivery.claim(id);if(claim)await delivery.execute(claim);return command(id);}
 const pubs=item=>item.publications.filter(p=>p.kind==='STANDALONE'||p.kind==='DERIVED'||p.kind==='MASTER');
 async function article(){const r=ok(await call(admin,'POST','/btty/v1/content',{type:'ARTICLE',title:'Canonical material',master:{title:'Canonical article',body:'Canonical content',format:'text'}}));let item=await get(r.id),m=item.publications.find(p=>p.kind==='MASTER');
  const d=ok(await call(admin,'POST','/btty/v1/cases/'+item.caseId+'/publications',{variantKey:randomUUID(),platformKey:'telegram',formatKey:'post',sourceMasterRevisionId:m.revisionId,content:{body:'Derived content',format:'text'}}));
  // The legacy target route and generic route share one implementation.
  ok(await call(admin,'PATCH','/btty/v1/cases/'+item.caseId+'/publications/'+m.id+'/target',{expectedVersion:m.version,expectedDeliveryVersion:0,integrationId:wp.id,target:{mode:'FAKE',recipientKey:'fake:'+m.id,providerSettings:{type:'post'}}}),200);
  ok(await call(admin,'PATCH','/btty/v1/content/'+item.id+'/publications/'+d.id+'/target',{expectedVersion:d.version,expectedDeliveryVersion:0,integrationId:tg1.id,target:{mode:'FAKE',recipientKey:'fake:'+d.id}}),200);return get(item.id);
 }
 async function media(item){const bytes=Buffer.concat([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64'),Buffer.from(randomUUID())]),relative=org.id+'/'+randomUUID()+'.png';fs.mkdirSync('/uploads/'+org.id,{recursive:true});fs.writeFileSync('/uploads/'+relative,bytes);
  const m=await db.media.create({data:{organizationId:org.id,name:'Synthetic PNG',path:'/uploads/'+relative,fileSize:bytes.length}}),a=ok(await call(admin,'POST','/btty/v1/content/'+item.id+'/assets',{mediaId:m.id,externalId:randomUUID(),expectedVersion:0}));return {bytes,asset:a.revision};
 }
 await check('session, role, origin, CSRF, strict delivery authority and project isolation',async()=>{
  const item=await setup([tg1]),p=pubs(item)[0],body={purpose:'APPROVE',selection:selected([p.id])};
  assert.equal((await call(null,'POST','/btty/v1/review/preview',body)).status,401);assert.equal((await call(user,'POST','/btty/v1/review/preview',body)).status,403);
  for(const headers of [{origin:'https://foreign.invalid'},{'x-btty-csrf':''},{impersonate:'x'},{'x-test-oauth':'1'}])assert([401,403].includes((await call(admin,'POST','/btty/v1/review/preview',body,{headers})).status));
  assert.equal((await call(other,'POST','/btty/v1/review/preview',body)).status,404);assert.equal((await call(other,'GET','/btty/v1/content/'+item.id+'/delivery-history')).status,404);
  assert.equal((await call(admin,'POST','/btty/v1/review/preview',{...body,organizationId:foreign.id})).status,422);
  assert.equal((await call(admin,'PATCH','/btty/v1/content/'+item.id+'/publications/'+p.id+'/target',{expectedVersion:1,expectedDeliveryVersion:1,target:{mode:'REAL',recipientKey:'native'}})).status,422);
 });
 await check('ARTICLE master and legacy derivative share submit, approve, return and revoke history',async()=>{
  const item=await article(),ids=pubs(item).map(p=>p.id);for(const purpose of ['SUBMIT','APPROVE','RETURN','REVOKE']){const v=await preview(purpose,selected(ids));ok(await call(admin,'POST','/btty/v1/review/confirm',{token:v.token,key:randomUUID()}));}
  const history=ok(await call(admin,'GET','/btty/v1/content/'+item.id+'/delivery-history'),200);assert.equal(history.approvals.length,2);assert.equal(history.commands.length,0);assert(history.events.some(e=>e.action==='REVOKE'));assert.equal(fake.calls.size,0);
  await approve(ids);const commands=(await dispatch(ids)).commands;for(const c of commands)assert.equal((await run(c.id)).status,'SENT');
 });
 await check('SOCIAL selected approval binds each account and never creates commands implicitly',async()=>{
  const item=await setup(),ids=pubs(item).map(p=>p.id);await approve([ids[0]]);let v=await get(item.id);assert.equal(v.publications.filter(p=>p.editorialStatus==='APPROVED').length,1);await approve([ids[1]]);
  const rows=await db.bttyApproval.findMany({where:{contentItemId:item.id}});assert.equal(rows.length,2);assert.equal(new Set(rows.map(r=>r.snapshot.integrationId)).size,2);assert(rows.every(r=>r.snapshot.snapshotVersion===2&&r.snapshot.caseId===null));assert.equal(await db.bttyDispatchCommand.count({where:{contentItemId:item.id}}),0);
 });
 await check('all-in-content excludes COMMON, archived, missing accounts and unverified formats; collection CAS',async()=>{
  let item=await social([], {destinations:[dest(tg1),dest(tg2),dest(ig,'story'),{clientId:randomUUID(),platformKey:'telegram',formatKey:'post'}]});
  for(const p of pubs(item))await configure(item,p);const removed=pubs(item).find(p=>p.integrationId===tg2.id),keep=pubs(item).filter(p=>p.id!==removed.id).map(p=>({clientId:p.clientId,platformKey:p.platformKey,formatKey:p.formatKey,integrationId:p.integrationId}));
  ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:(await get(item.id)).version,destinations:keep}),200);
  const stale=await preview('APPROVE',all(item.id));assert.equal(stale.members.length,1);for(const reason of ['COMMON_NOT_DELIVERABLE','PUBLICATION_ARCHIVED','ACCOUNT_REQUIRED','FORMAT_UNVERIFIED_OR_UNSUPPORTED'])assert(stale.excluded.some(x=>x.reason===reason));
  item=await get(item.id);ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:item.version,destinations:[...keep,dest(tg3)]}),200);
  assert.equal((await call(admin,'POST','/btty/v1/review/confirm',{token:stale.token,key:randomUUID()})).status,409);
  const fresh=await preview('APPROVE',all(item.id));assert.equal(fresh.members.length,1);assert(fresh.excluded.some(x=>x.reason==='RECIPIENT_REQUIRED'));ok(await call(admin,'POST','/btty/v1/review/confirm',{token:fresh.token,key:randomUUID()}));
  const v=await get(item.id),newP=pubs(v).find(p=>p.integrationId===tg3.id);await configure(v,newP);
  const final=await preview('APPROVE',all(item.id));assert.equal(ok(await call(admin,'POST','/btty/v1/review/confirm',{token:final.token,key:randomUUID()})).publications.length,2);
  for(const p of v.publications.filter(p=>p.kind==='COMMON'||p.archived||p.integrationId===ig.id))assert.equal((await call(admin,'POST','/btty/v1/review/preview',{purpose:'APPROVE',selection:selected([p.id])})).status,409);
 });
 await check('shared schedule and per-account override preserve UTC and IANA zone without early dispatch',async()=>{
  const item=await setup(),ids=pubs(item).map(p=>p.id);await approve(ids);const at=new Date(now+4*3600000).toISOString().replace('Z','+03:00');
  const result=await dispatch(ids,{schedule:{when:'SCHEDULE',at,timeZone:'Europe/Moscow'},plans:[{publicationId:ids[1],when:'NOW',timeZone:'UTC'}]});
  const scheduled=result.commands.find(c=>c.publicationId===ids[0]),immediate=result.commands.find(c=>c.publicationId===ids[1]);assert.equal(scheduled.timeZone,'Europe/Moscow');assert.equal(Date.parse(scheduled.scheduledAt),now+3600000);
  assert.equal(await delivery.claim(scheduled.id),null);assert.equal((await run(immediate.id)).status,'SENT');assert.equal(fake.calls.get(scheduled.id)||0,0);
  now+=3600001;assert.equal((await run(scheduled.id)).status,'SENT');now-=3600001;
 });
 await check('reschedule, cancel and time-zone/plan conflicts use command CAS',async()=>{
  const item=await setup([tg1]),id=pubs(item)[0].id;await approve([id]);let c=(await dispatch([id],{schedule:{when:'SCHEDULE',at:new Date(now+3600000).toISOString()}})).commands[0];
  assert.equal((await call(admin,'POST','/btty/v1/dispatch/'+c.id+'/reschedule',{key:randomUUID(),expectedVersion:c.version,at:new Date(now+7200000).toISOString(),timeZone:'Europe/Moscow'})).status,422);
  const key=randomUUID(),body={key,expectedVersion:c.version,at:new Date(now+7200000).toISOString(),timeZone:'UTC'};c=ok(await call(admin,'POST','/btty/v1/dispatch/'+c.id+'/reschedule',body));assert.deepEqual(ok(await call(admin,'POST','/btty/v1/dispatch/'+c.id+'/reschedule',body)),c);
  assert.equal((await call(admin,'POST','/btty/v1/dispatch/'+c.id+'/cancel',{key:randomUUID(),expectedVersion:1})).status,409);c=ok(await call(admin,'POST','/btty/v1/dispatch/'+c.id+'/cancel',{key:randomUUID(),expectedVersion:c.version}));assert.equal(c.status,'CANCELLED');assert.equal(await delivery.claim(c.id),null);
  const bad={purpose:'DISPATCH',selection:selected([id]),schedule:{when:'SCHEDULE',at:new Date(now-1).toISOString()}};assert.equal((await call(admin,'POST','/btty/v1/review/preview',bad)).status,409);
  const another=await setup([tg2]);await approve(pubs(another).map(p=>p.id));const x=pubs(another)[0].id;
  for(const plans of [[{publicationId:x,when:'NOW'},{publicationId:x,when:'NOW'}],[{publicationId:randomUUID(),when:'NOW'}]])assert.equal((await call(admin,'POST','/btty/v1/review/preview',{purpose:'DISPATCH',selection:selected([x]),plans})).status,422);
 });
 await check('partial success, explicit safe retry and UNKNOWN never auto-retry across accounts',async()=>{
  const item=await setup([tg1,tg2,wp],['success','reject_once','timeout_after']),ids=pubs(item).map(p=>p.id);await approve(ids);const batch=await dispatch(ids);for(const c of batch.commands)await run(c.id);
  const commands=await Promise.all(batch.commands.map(c=>command(c.id)));assert.deepEqual(commands.map(c=>c.status).sort(),['FAILED_SAFE','SENT','UNKNOWN']);
  const uncertain=commands.find(c=>c.status==='UNKNOWN'),safe=commands.find(c=>c.status==='FAILED_SAFE');await delivery.pump();assert.equal(fake.calls.get(uncertain.id),1);assert.equal(fake.effects.get(uncertain.id),1);
  for(const action of ['retry','cancel','reschedule'])assert.equal((await call(admin,'POST','/btty/v1/dispatch/'+uncertain.id+'/'+action,{expectedVersion:uncertain.version,key:randomUUID(),...(action==='cancel'?{}:{at:new Date(now+1000).toISOString(),timeZone:'UTC'})})).status,409);
  await assert.rejects(db.bttyDispatchCommand.update({where:{id:uncertain.id},data:{status:'READY',version:{increment:1}}}));
  ok(await call(admin,'POST','/btty/v1/dispatch/'+safe.id+'/retry',{expectedVersion:safe.version,key:randomUUID(),at:new Date(now+1000).toISOString(),timeZone:'UTC'}));now+=1001;assert.equal((await run(safe.id)).status,'SENT');now-=1001;assert.equal(fake.calls.get(safe.id),2);
  const history=ok(await call(admin,'GET','/btty/v1/content/'+item.id+'/delivery-history'),200);assert(history.outcomes.some(x=>x.status==='UNKNOWN'));assert(history.events.some(e=>e.action==='DISPATCH_UNKNOWN'));assert.equal(history.commands.find(c=>c.id===safe.id).attempts.length,2);
 });
 await check('parallel confirmation, receipt replay and competing workers produce one effect',async()=>{
  const item=await setup([tg1]),id=pubs(item)[0].id;await approve([id]);const v=await preview('DISPATCH',selected([id])),body={token:v.token,key:randomUUID()};
  const results=await Promise.all(Array.from({length:5},()=>call(admin,'POST','/btty/v1/dispatch/confirm',body)));results.forEach(r=>ok(r));assert.equal(new Set(results.map(r=>r.data.commands[0].id)).size,1);const c=results[0].data.commands[0];
  assert.equal((await call(admin,'POST','/btty/v1/dispatch/confirm',{token:v.token,key:randomUUID()})).status,409);
  const claims=await Promise.all(Array.from({length:5},()=>delivery.claim(c.id)));assert.equal(claims.filter(Boolean).length,1);await Promise.all([delivery.execute(claims.find(Boolean)),delivery.execute(claims.find(Boolean))]);assert.equal(fake.calls.get(c.id),1);assert.equal(fake.effects.get(c.id),1);
  assert.deepEqual(ok(await call(admin,'POST','/btty/v1/dispatch/confirm',body)),results[0].data);assert.equal((await call(admin,'GET','/btty/v1/dispatch/'+c.id,undefined,{headers:{cookie:'auth='+other.auth}})).status,404);
 });
 await check('SOCIAL owner locks are independent and EXECUTING blocks content changes',async()=>{
  const one=await setup([tg1]),two=await setup([tg2]);await approve([pubs(one)[0].id,pubs(two)[0].id]);const batch=await dispatch([pubs(one)[0].id,pubs(two)[0].id]);
  const a=await delivery.claim(batch.commands[0].id),b=await delivery.claim(batch.commands[1].id);assert(a&&b);const v=await get(one.id);assert.equal((await call(admin,'PATCH','/btty/v1/content/'+one.id,{expectedVersion:v.version,common:{body:'Unsafe concurrent edit'}})).status,409);
  await delivery.execute(a);await delivery.execute(b);assert.equal((await command(a.id)).status,'SENT');assert.equal((await command(b.id)).status,'SENT');
 });
 await check('concurrent revocation, edit and worker claim fail closed under database lock contention',async()=>{
  const item=await setup([tg1]),p=pubs(item)[0];await approve([p.id]);const c=(await dispatch([p.id])).commands[0],view=await get(item.id),snap=app.get(BttySnapshotsService),human=snap.human.bind(snap);
  let entered,resume,once=true;const held=new Promise(resolve=>entered=resolve),pause=new Promise(resolve=>resume=resolve);let claim,editing,revoking;
  const waiting=async(table)=>{for(let i=0;i<100;i++){const rows=await db.$queryRaw`SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND position(${table} in query)>0`;if(rows.length)return;await new Promise(r=>setTimeout(r,10));}throw new Error('Expected contention on '+table);};
  snap.human=async(...args)=>{if(args[3]&&once){once=false;entered();await pause;}return human(...args);};
  try{
   claim=delivery.claim(c.id).then(value=>({value}),error=>({error}));await held;
   editing=call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:view.version,common:{body:'Concurrent editorial change'}});await waiting('btty_content_items');
   revoking=db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{disabled:true}}).then(value=>value);await waiting('UserOrganization');resume();
   const claimed=await claim,edit=await editing;await revoking;assert([200,403,409].includes(edit.status),JSON.stringify(edit));if(claimed.value)await delivery.execute(claimed.value);else await delivery.claim(c.id);
   assert.equal(fake.calls.get(c.id)||0,0);assert.equal((await db.bttyDispatchCommand.findUnique({where:{id:c.id}})).status,'BLOCKED');
  }finally{resume();await Promise.allSettled([claim,editing,revoking].filter(Boolean));snap.human=human;await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{disabled:false,role:'ADMIN'}});}
 });
 await check('content, account, provider settings and archive invalidate only matching approvals and READY commands',async()=>{
  const item=await setup(),ids=pubs(item).map(p=>p.id);await approve(ids);const batch=await dispatch(ids,{schedule:{when:'SCHEDULE',at:new Date(now+3600000).toISOString()}});let v=await get(item.id);
  const selectedPub=v.publications.find(p=>p.id===ids[0]),otherPub=v.publications.find(p=>p.id===ids[1]);
  assert.equal((await call(admin,'PATCH','/btty/v1/content/'+item.id+'/publications/'+selectedPub.id+'/target',{expectedVersion:selectedPub.version,expectedDeliveryVersion:selectedPub.deliveryVersion,integrationId:otherPub.integrationId,target:selectedPub.deliveryConfig})).status,409);
  assert.equal((await db.bttyPublication.findUnique({where:{id:selectedPub.id}})).integrationId,selectedPub.integrationId);assert((await db.bttyPublication.findUnique({where:{id:selectedPub.id}})).activeApprovalId);assert((await Promise.all(batch.commands.map(c=>command(c.id)))).every(c=>c.status==='READY'));
  const first=v.publications.find(p=>p.id===ids[0]);ok(await call(admin,'PATCH','/btty/v1/content/'+item.id+'/publications/'+first.id+'/target',{expectedVersion:first.version,expectedDeliveryVersion:1,integrationId:tg3.id,target:{mode:'FAKE',recipientKey:'fake:'+first.id,providerSettings:{disable_web_page_preview:true}}}),200);
  v=await get(item.id);assert.equal((await db.bttyPublication.findUnique({where:{id:ids[0]}})).activeApprovalId,null);assert((await db.bttyPublication.findUnique({where:{id:ids[1]}})).activeApprovalId);
  assert.equal((await command(batch.commands.find(c=>c.publicationId===ids[0]).id)).status,'BLOCKED');assert.equal((await command(batch.commands.find(c=>c.publicationId===ids[1]).id)).status,'READY');
  ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:v.version,common:{body:'Material changed'}}),200);assert.equal((await command(batch.commands.find(c=>c.publicationId===ids[1]).id)).status,'BLOCKED');
  const snapshot=await preview('APPROVE',selected([ids[1]]));v=await get(item.id);ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:v.version,destinations:[{clientId:first.clientId,platformKey:'telegram',formatKey:'post',integrationId:tg3.id}]}),200);assert.equal((await call(admin,'POST','/btty/v1/review/confirm',{token:snapshot.token,key:randomUUID()})).status,409);
 });
 await check('revoked requester or approver, disabled account and lost scopes fail at claim and final boundary',async()=>{
  for(const reason of ['requester','approver','account','scopes']){
   const account=await channel(reason==='scopes'?'instagram':'telegram');let item=await setup([account]);const id=pubs(item)[0].id;if(reason==='scopes'){const m=await media(item);ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:(await get(item.id)).version,common:{media:[{assetVersionId:m.asset.id}]}}),200);const row=await db.bttyPublication.findUnique({where:{id}});await configure(item,row,'success',{providerSettings:{post_type:'post'}});}await approve([id],second);const c=(await dispatch([id])).commands[0],claim=await delivery.claim(c.id);assert(claim);
   if(reason==='requester'||reason==='approver')await db.userOrganization.update({where:{userId_organizationId:{userId:reason==='requester'?actor.id:approver.id,organizationId:org.id}},data:{disabled:true}});
   else await db.integration.update({where:{id:account.id},data:reason==='account'?{disabled:true}:{scopes:null}});
   await delivery.execute(claim);assert.equal((await db.bttyDispatchCommand.findUnique({where:{id:c.id}})).status,'BLOCKED');assert.equal(fake.calls.get(c.id)||0,0);
   if(reason==='requester'||reason==='approver')await db.userOrganization.update({where:{userId_organizationId:{userId:reason==='requester'?actor.id:approver.id,organizationId:org.id}},data:{disabled:false}});
  }
 });
 await check('revoked membership and role cannot replay a successful review or dispatch receipt',async()=>{
  const item=await setup([tg1]),id=pubs(item)[0].id,v=await preview('APPROVE',selected([id])),body={token:v.token,key:randomUUID()};const receipt=ok(await call(admin,'POST','/btty/v1/review/confirm',body));
  for(const data of [{disabled:true},{disabled:false,role:'USER'}]){await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data});assert.equal((await call(admin,'POST','/btty/v1/review/confirm',body)).status,403);}
  await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{disabled:false,role:'ADMIN'}});assert.deepEqual(ok(await call(admin,'POST','/btty/v1/review/confirm',body)),receipt);
 });
 await check('capability and payload validation reject unknown formats and incompatible media before approval',async()=>{
  for(const d of [dest(ig,'story'),dest(unknown),dest(tg1,'video')]){const item=await social([], {destinations:[d]});await configure(item,pubs(item)[0]);assert.equal((await call(admin,'POST','/btty/v1/review/preview',{purpose:'APPROVE',selection:selected([pubs(item)[0].id])})).status,409);}
  const item=await social([ig]);await configure(item,pubs(item)[0],'success',{providerSettings:{post_type:'post'}});assert.equal((await call(admin,'POST','/btty/v1/review/preview',{purpose:'APPROVE',selection:selected([pubs(item)[0].id])})).status,409);
  const m=await media(item),view=await get(item.id);ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:view.version,common:{media:[{assetVersionId:m.asset.id}]}}),200);await approve([pubs(item)[0].id]);
 });
 await check('material read exposes live review and target CAS without relying on guessed versions',async()=>{
  let item=await setup([tg1]),p=pubs(item)[0];assert.equal(p.deliveryVersion,1);assert.equal(p.deliveryConfig.mode,'FAKE');assert.equal(p.activeApprovalId,null);assert(Number.isInteger(p.reviewVersion));
  await approve([p.id]);item=await get(item.id);p=pubs(item)[0];assert(p.activeApprovalId);assert.equal(p.editorialStatus,'APPROVED');await configure(item,p,'reject_once');p=pubs(await get(item.id))[0];assert.equal(p.deliveryVersion,2);assert.equal(p.activeApprovalId,null);assert.equal(p.editorialStatus,'DRAFT');
 });
 await check('legacy manual confirmation stays distinct from a fake send and creates no external effect',async()=>{
  let item=await article(),m=pubs(item).find(p=>p.kind==='MASTER');ok(await call(admin,'PATCH','/btty/v1/content/'+item.id+'/publications/'+m.id+'/target',{expectedVersion:m.version,expectedDeliveryVersion:1,target:{mode:'MANUAL',recipientKey:'manual:synthetic',providerSettings:{type:'post'}}}),200);await approve([m.id]);
  const before=fake.calls.size,v=await preview('MANUAL_RECORD',selected([m.id]),{manual:{at:new Date(now-1000).toISOString(),timeZone:'UTC',url:'https://btty-fake.invalid/manual/fixture'}}),result=ok(await call(admin,'POST','/btty/v1/dispatch/confirm',{token:v.token,key:randomUUID()}));
  const c=await command(result.commands[0].id);assert.equal(c.status,'MANUAL_RECORDED');assert.equal(c.externalResultSource,'USER_CONFIRMATION');assert.equal(c.attempts[0].resultSource,'USER_CONFIRMATION');assert.equal(fake.calls.size,before);assert.equal(await delivery.claim(c.id),null);
 });
 await check('immutable photo changes cannot pass preview confirmation or final byte gate',async()=>{
  const item=await setup([tg1]),m=await media(item);let view=await get(item.id);ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:view.version,common:{media:[{assetVersionId:m.asset.id,cover:true}]}}),200);const id=pubs(item)[0].id,v=await preview('APPROVE',selected([id]));
  const file=path.join(process.env.BTTY_ASSET_DIRECTORY,m.asset.storageKey);fs.chmodSync(file,0o600);fs.writeFileSync(file,Buffer.from('changed bytes'));try{assert.equal((await call(admin,'POST','/btty/v1/review/confirm',{token:v.token,key:randomUUID()})).status,409);}finally{fs.writeFileSync(file,m.bytes);fs.chmodSync(file,0o400);}
  await approve([id]);const c=(await dispatch([id])).commands[0],claim=await delivery.claim(c.id);assert(claim);fs.chmodSync(file,0o600);fs.writeFileSync(file,Buffer.from('changed again'));try{await delivery.execute(claim);assert.equal((await command(c.id)).status,'BLOCKED');assert.equal(fake.calls.get(c.id)||0,0);}finally{fs.writeFileSync(file,m.bytes);fs.chmodSync(file,0o400);}
 });
 await check('legacy derivative freshness remains separate from approval and no-change allows safe continuation',async()=>{
  const item=await article(),d=pubs(item).find(p=>p.kind==='DERIVED');await approve([d.id]);const c=(await dispatch([d.id])).commands[0],view=await get(item.id),m=pubs(view).find(p=>p.kind==='MASTER');
  ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:view.version,master:{title:'New master title'}}),200);assert.equal(await delivery.claim(c.id),null);assert.equal((await command(c.id)).status,'BLOCKED');const allView=await preview('APPROVE',all(item.id));assert(allView.excluded.some(x=>x.publicationId===d.id&&x.reason==='STALE'));
  const job=await editorial.startSync(org.id,actor.id,item.caseId,d.id,{expectedVersion:d.version});await editorial.finishSync(org.id,actor.id,item.caseId,d.id,job.id,{outcome:'no_change',explanation:'Title does not change this text'});
  assert.equal((await run((await dispatch([d.id])).commands[0].id)).status,'SENT');assert.equal(pubs(await get(item.id)).find(p=>p.id===m.id).content.title,'New master title');
 });
 await check('expired lease and exception after external boundary become UNKNOWN with no automatic replay',async()=>{
  const item=await setup([tg1]),id=pubs(item)[0].id;await approve([id]);const c=(await dispatch([id])).commands[0],claim=await delivery.claim(c.id);assert(claim);now+=30001;await delivery.recoverExpired();now-=30001;assert.equal((await command(c.id)).status,'UNKNOWN');await delivery.execute(claim);assert.equal(fake.calls.get(c.id)||0,0);
  const next=await setup([tg2]),p=pubs(next)[0].id;await approve([p]);const target=(await dispatch([p])).commands[0],claimed=await delivery.claim(target.id),send=fake.send.bind(fake);
  fake.send=async(cmd,...rest)=>{if(cmd.id===target.id){await send(cmd,...rest);throw new Error('Synthetic loss after effect');}return send(cmd,...rest);};try{await delivery.execute(claimed);}finally{fake.send=send;}
  assert.equal((await command(target.id)).status,'UNKNOWN');await delivery.pump();assert.equal(fake.calls.get(target.id),1);assert.equal(fake.effects.get(target.id),1);
 });
 await check('stale or foreign attempt IDs cannot alter another project delivery history',async()=>{
  const item=await setup([tg1]),p=pubs(item)[0];await approve([p.id]);const own=(await dispatch([p.id])).commands[0],foreignAccount=await channel('telegram',{organizationId:foreign.id});
  const foreignItem=await get(ok(await call(other,'POST','/btty/v1/content',{type:'SOCIAL',format:'post',common:{body:'Foreign isolated content',format:'text'},destinations:[dest(foreignAccount)]})).id,other),f=pubs(foreignItem)[0];await configure(foreignItem,f,'success',{},other);await approve([f.id],other);
  const view=await preview('DISPATCH',selected([f.id]),{},other),fc=ok(await call(other,'POST','/btty/v1/dispatch/confirm',{token:view.token,key:randomUUID()})).commands[0],a=await delivery.claim(own.id),b=await delivery.claim(fc.id);assert(a&&b);
  const before=await command(fc.id,other);await delivery.execute({...a,token:randomUUID()});assert.equal((await command(own.id)).status,'EXECUTING');await delivery.execute({...a,attemptId:b.attemptId});
  assert.equal((await command(own.id)).status,'BLOCKED');assert.deepEqual(await command(fc.id,other),before);assert.equal(fake.calls.get(own.id)||0,0);
  const ownAttempt=await db.bttyDispatchAttempt.findUnique({where:{id:a.attemptId}});assert.equal(ownAttempt.status,'BLOCKED');assert.equal((await db.bttyDispatchAttempt.findUnique({where:{id:b.attemptId}})).status,'STARTED');
  await delivery.execute(b);assert.equal((await command(fc.id,other)).status,'SENT');await delivery.execute(a);await delivery.execute(b);assert.equal(fake.calls.get(fc.id),1);
 });
 await check('native provider publishing remains blocked; fake only has synthetic effects',async()=>{
  for(const id of ['telegram','wordpress','instagram','youtube'])await assert.rejects(async()=>manager.getSocialIntegration(id).post('synthetic','no-token',[],{}));
  assert([...fake.effects.values()].every(n=>n===1));
 });
 await delivery.recoverExpired();assert.equal(await db.bttyDispatchCommand.count({where:{status:'EXECUTING'}}),0);if(process.env.STAGE4_GROUP==='^$')assert.equal(fake.calls.size,0);
 fs.writeFileSync('/stage4-report/http.json',JSON.stringify({passed,count:passed.length,workingDatabaseUntouched:true},null,2));console.log(JSON.stringify({httpGroupsPassed:passed.length}));
}finally{if(app)await app.close();await db.$disconnect();}})().catch(error=>{console.error(error);process.exitCode=1;});
