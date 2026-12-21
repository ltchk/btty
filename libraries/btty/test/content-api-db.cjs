// HTTP API with real Nest guards, generated Prisma and an isolated PostgreSQL.
require('/app/node_modules/reflect-metadata');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {randomUUID}=require('node:crypto'),ts=require('/app/node_modules/typescript');
const {PrismaClient}=require('/app/node_modules/@prisma/client');
assert.match(process.env.DATABASE_URL||'',/^postgresql:\/\/stage2@127\.0\.0\.1:5432\/stage3(?:_[a-z0-9]+)?$/);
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
const db=new PrismaClient(),manager=new IntegrationManager(),passed=[];
const metadata=id=>{const p=manager.getSocialIntegration(id);return p?{identifier:p.identifier,scopes:p.scopes||[]}:null;};
let app;
async function check(name,work){if(process.env.STAGE3_GROUP&&!new RegExp(process.env.STAGE3_GROUP).test(name))return;await work();passed.push(name);console.log('PASS '+name);}
(async()=>{try{
 const org=await db.organization.create({data:{name:'Stage 3 isolated API A'}}),foreign=await db.organization.create({data:{name:'Stage 3 isolated API B'}});
 const actor=await db.user.create({data:{email:randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}}),reader=await db.user.create({data:{email:randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}});
 await db.userOrganization.createMany({data:[{organizationId:org.id,userId:actor.id,role:'ADMIN'},{organizationId:foreign.id,userId:actor.id,role:'SUPERADMIN'},{organizationId:org.id,userId:reader.id,role:'USER'}]});
 const sessions=new Map(),session=(organizationId,userId)=>{const auth=randomUUID();sessions.set(auth,{org:{id:organizationId},user:{id:userId}});return {auth};};
 const admin=session(org.id,actor.id),other=session(foreign.id,actor.id),user=session(org.id,reader.id);
 class TestModule{}
 DecorateModule({controllers:[ContentController,CasesController,EditorialController],providers:[{provide:PrismaService,useValue:db},Cases,Editorial,Assets,Content,Caps,BttySessionGuard,{provide:BTTY_PROVIDER_METADATA,useValue:metadata}]})(TestModule);
 app=await NestFactory.create(TestModule,{logger:false});
 app.use(require('/app/node_modules/cookie-parser')());
 // A test-only session issuer supplies principals. Production AuthMiddleware
 // remains unchanged; every request exercises the actual BttySessionGuard.
 app.use((req,res,next)=>{const s=sessions.get(req.cookies.auth);if(s){req.user=s.user;req.org=s.org;}req.isOAuthApp=req.headers['x-test-oauth']==='1';next();});
 await app.listen(0,'127.0.0.1');const base=await app.getUrl();
 async function call(s,method,url,body,options={}){
  const headers={...(s?{cookie:'auth='+s.auth}:{}),...(['GET','HEAD'].includes(method)?{}:{origin:process.env.FRONTEND_URL,'x-btty-csrf':s?.csrf||'','idempotency-key':options.key||randomUUID()}),...(body===undefined?{}:{'content-type':'application/json'}),...options.headers};
  const response=await fetch(base+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),text=await response.text();let data;try{data=JSON.parse(text);}catch{data=text;}return {status:response.status,data,headers:response.headers};
 }
 for(const s of [admin,other,user]){const r=await call(s,'GET','/btty/v1/session');assert.equal(r.status,200);s.csrf=r.data.csrfToken;}
 const create=(body,options={})=>call(admin,'POST','/btty/v1/content',body,options);
 const get=async(id,s=admin)=>{const r=await call(s,'GET','/btty/v1/content/'+id);assert.equal(r.status,200,JSON.stringify(r.data));return r.data;};
 const patch=async(id,body,options={})=>call(admin,'PATCH','/btty/v1/content/'+id,body,options);
 let root,article,a1,a2,ig,unknown,sourceBefore,creationRequest;
 await check('authentication, role, CSRF, origin, impersonation and OAuth denied',async()=>{
  assert.equal((await call(null,'GET','/btty/v1/content')).status,401);
  assert.equal((await call(user,'POST','/btty/v1/content',{type:'SOCIAL',format:'post'})).status,403);
  for(const headers of [{'x-btty-csrf':''},{origin:'https://foreign.invalid'},{impersonate:'x'},{'x-test-oauth':'1'},{'x-btty-csrf':other.csrf}])assert.equal((await create({type:'SOCIAL',format:'post'},{headers})).status,headers['x-test-oauth']?401:403);
  assert.equal((await create({type:'SOCIAL',format:'post'},{headers:{'idempotency-key':''}})).status,422);
 });
 await check('concurrent idempotent create without channels, case, MASTER or native Post',async()=>{
  const key=randomUUID(),body={type:'SOCIAL',title:'Independent',format:'post',common:{body:'Shared',format:'text'}};
  creationRequest={body,key};
  const responses=await Promise.all(Array.from({length:5},()=>create(body,{key})));assert(responses.every(r=>r.status===201));assert.equal(new Set(responses.map(r=>r.data.id)).size,1);root=responses[0].data.id;
  assert.equal((await create({...body,title:'Changed'},{key})).status,409);
  const view=await get(root);assert.equal(view.caseId,null);assert.equal(view.publications.filter(p=>p.kind==='MASTER').length,0);assert.equal(view.publications.filter(p=>p.kind==='STANDALONE').length,0);
  assert.equal(await db.bttyCase.count({where:{contentItemId:root}}),0);assert.equal(await db.post.count({where:{organizationId:org.id}}),0);
 });
 await check('strict inputs cannot inject organization, approval, MASTER or send authority',async()=>{
  for(const field of ['organizationId','caseId','master','approval','send','state'])assert.equal((await create({type:'SOCIAL',format:'post',[field]:'injected'})).status,422);
 });
 await check('tenant isolation for material, history and duplicate; USER read allowed',async()=>{
  assert.equal((await call(other,'GET','/btty/v1/content/'+root)).status,404);
  assert.equal((await call(other,'GET','/btty/v1/content/'+root+'/history')).status,404);
  assert.equal((await call(other,'POST','/btty/v1/content/'+root+'/duplicate',{expectedVersion:1})).status,404);
  await get(root,user);
 });
 async function channel(provider,organizationId=org.id,extra={}){return db.integration.create({data:{organizationId,internalId:randomUUID(),name:'Synthetic '+provider,providerIdentifier:provider,type:'social',token:'synthetic-no-external-use',scopes:JSON.stringify(metadata(provider)?.scopes||[]),...extra}});}
 a1=await channel('telegram');a2=await channel('telegram');ig=await channel('instagram');unknown=await channel('instagram',org.id,{scopes:null});
 await check('capabilities use native provider identity, permissions and account state; no tokens returned',async()=>{
  const r=await call(admin,'GET','/btty/v1/content/capabilities');assert.equal(r.status,200);
  const find=id=>r.data.find(a=>a.integrationId===id);assert.equal(find(a1.id).status,'VERIFIED');assert(find(ig.id).unverifiedFormats.includes('story'));assert(!find(ig.id).formats.includes('story'));assert.equal(find(unknown.id).status,'UNKNOWN');
  assert(!JSON.stringify(r.data).includes('synthetic-no-external-use'));assert(!JSON.stringify(r.data).includes('refreshToken'));
  await db.integration.update({where:{id:a2.id},data:{refreshNeeded:true}});
  assert.equal((await call(admin,'GET','/btty/v1/content/capabilities')).data.find(a=>a.integrationId===a2.id).status,'UNAVAILABLE');await db.integration.update({where:{id:a2.id},data:{refreshNeeded:false}});
 });
 await check('unverified account-specific story format remains an incomplete draft, not verified support',async()=>{
  const r=await create({type:'SOCIAL',format:'story',destinations:[{clientId:randomUUID(),platformKey:'instagram',formatKey:'story',integrationId:ig.id}]});assert.equal(r.status,201,JSON.stringify(r.data));assert.equal((await get(r.data.id)).caseId,null);
 });
 const client1=randomUUID(),client2=randomUUID();
 await check('two accounts of one network have independent overrides',async()=>{
  const v=await get(root);const r=await patch(root,{expectedVersion:v.version,destinations:[{clientId:client1,platformKey:'telegram',formatKey:'post',integrationId:a1.id,overrides:{body:'Personal'}},{clientId:client2,platformKey:'telegram',formatKey:'post',integrationId:a2.id}]});assert.equal(r.status,200,JSON.stringify(r.data));
  const next=await get(root);assert.equal(next.publications.filter(p=>p.kind==='STANDALONE').length,2);assert.equal(next.publications.find(p=>p.clientId===client1).content.body,'Personal');assert.equal(next.publications.find(p=>p.clientId===client2).content.body,'Shared');
 });
 await check('common edit preserves individual fields; omitted common fields remain unchanged',async()=>{
  let v=await get(root);assert.equal((await patch(root,{expectedVersion:v.version,common:{body:'New shared'}})).status,200);
  v=await get(root);assert.equal(v.common.content.format,'text');assert.equal(v.publications.find(p=>p.clientId===client1).content.body,'Personal');assert.equal(v.publications.find(p=>p.clientId===client2).content.body,'New shared');
 });
 await check('unsupported format, duplicate targets, mismatched and foreign accounts rejected atomically',async()=>{
  const foreignAccount=await channel('telegram',foreign.id),v=await get(root),base={clientId:randomUUID(),platformKey:'telegram',formatKey:'post',integrationId:a1.id};
  for(const dests of [[{...base,formatKey:'story'}],[base,{...base,clientId:randomUUID()}],[{...base,platformKey:'instagram'}],[{...base,integrationId:foreignAccount.id}]]){const r=await patch(root,{expectedVersion:v.version,destinations:dests});assert([404,422].includes(r.status),JSON.stringify(r));assert.equal((await get(root)).version,v.version);}
 });
 await check('concurrent real edits from one version have one winner and one conflict',async()=>{
  const v=await get(root),r=await Promise.all(['One','Two'].map(body=>patch(root,{expectedVersion:v.version,common:{body}})));assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);
 });
 await check('idempotent patch replays its exact receipt after subsequent edits',async()=>{
  const v=await get(root),key=randomUUID(),body={expectedVersion:v.version,common:{summary:'Saved'}};
  const first=await patch(root,body,{key});assert.equal(first.status,200);let n=await get(root);await patch(root,{expectedVersion:n.version,common:{summary:'Later'}});
  const replay=await patch(root,body,{key});assert.equal(replay.status,200);assert.deepEqual(replay.data,first.data);
 });
 let asset,version,bytes;
 await check('media registration, immutable snapshots, scoped download and foreign media denial',async()=>{
  bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
  const relative=org.id+'/stage3.png';fs.mkdirSync('/uploads/'+org.id,{recursive:true});fs.writeFileSync('/uploads/'+relative,bytes);
  const media=await db.media.create({data:{organizationId:org.id,name:'Stage 3 synthetic PNG',path:'/uploads/'+relative,fileSize:bytes.length}});
  const body={mediaId:media.id,externalId:randomUUID(),expectedVersion:0};let r=await call(admin,'POST','/btty/v1/content/'+root+'/assets',body);assert.equal(r.status,201,JSON.stringify(r.data));asset=r.data;version=asset.revision.id;
  r=await call(admin,'POST','/btty/v1/content/'+root+'/assets',body);assert.equal(r.data.revision.id,version);
  const v=await get(root);assert.equal((await patch(root,{expectedVersion:v.version,common:{media:[{assetVersionId:version,cover:true}]}})).status,200);
  let download=await fetch(base+'/btty/v1/content/'+root+'/asset-versions/'+version+'/download',{headers:{cookie:'auth='+admin.auth}});assert.equal(download.status,200);assert.deepEqual(Buffer.from(await download.arrayBuffer()),bytes);assert.equal(download.headers.get('x-content-type-options'),'nosniff');
  assert.equal((await call(other,'GET','/btty/v1/content/'+root+'/asset-versions/'+version+'/download')).status,404);
  const otherDraft=await create({type:'SOCIAL',format:'post'});assert.equal((await patch(otherDraft.data.id,{expectedVersion:otherDraft.data.version,common:{media:[{assetVersionId:version}]}})).status,422);
  const foreignMedia=await db.media.create({data:{organizationId:foreign.id,name:'Foreign',path:'/uploads/'+relative}});assert.equal((await call(admin,'POST','/btty/v1/content/'+root+'/assets',{mediaId:foreignMedia.id,externalId:randomUUID(),expectedVersion:0})).status,422);
 });
 await check('SOCIAL duplicate remaps inline images in individual HTML without changing inherited media',async()=>{
  const draft=await create({type:'SOCIAL',format:'post'});assert.equal(draft.status,201);const id=draft.data.id;
  const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64'),relative=org.id+'/inline-duplicate.png';
  fs.mkdirSync('/uploads/'+org.id,{recursive:true});fs.writeFileSync('/uploads/'+relative,image);
  const media=await db.media.create({data:{organizationId:org.id,name:'Inline duplicate PNG',path:'/uploads/'+relative,fileSize:image.length}});
  const registered=await call(admin,'POST','/btty/v1/content/'+id+'/assets',{mediaId:media.id,externalId:randomUUID(),expectedVersion:0});assert.equal(registered.status,201);
  const old=registered.data.revision.id,html='<p>Individual</p><img src="https://btty-assets.invalid/'+old+'" data-btty-asset-version="'+old+'">';
  let view=await get(id);assert.equal((await patch(id,{expectedVersion:view.version,common:{body:'Common',format:'html',media:[{assetVersionId:old,cover:true}]},destinations:[{clientId:randomUUID(),platformKey:'telegram',formatKey:'post',integrationId:a1.id,overrides:{body:html}},{clientId:randomUUID(),platformKey:'telegram',formatKey:'post',integrationId:a2.id,overrides:{body:html,media:[{assetVersionId:old,cover:true}]}}]})).status,200);
  const before=await get(id),copy=await call(admin,'POST','/btty/v1/content/'+id+'/duplicate',{expectedVersion:before.version});assert.equal(copy.status,201,JSON.stringify(copy.data));
  view=await get(copy.data.id);const fresh=view.common.content.media[0].assetVersionId;assert.notEqual(fresh,old);
  for(const p of view.publications.filter(p=>p.kind==='STANDALONE')){assert(p.content.body.includes('https://btty-assets.invalid/'+fresh));assert(p.content.body.includes('data-btty-asset-version="'+fresh+'"'));assert(!p.content.body.includes(old));assert.equal(p.content.media[0].assetVersionId,fresh);}
  assert(!Object.hasOwn(view.publications.find(p=>p.integrationId===a1.id).overrides,'media'));assert.equal(view.publications.find(p=>p.integrationId===a2.id).overrides.media[0].assetVersionId,fresh);
  const downloaded=await fetch(base+'/btty/v1/content/'+copy.data.id+'/asset-versions/'+fresh+'/download',{headers:{cookie:'auth='+admin.auth}});assert.equal(downloaded.status,200);assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),image);assert.deepEqual(await get(id),before);
 });
 await check('HTML is canonicalized and explicit empty media overrides are preserved',async()=>{
  let v=await get(root);const r=await patch(root,{expectedVersion:v.version,common:{body:'<script>bad()</script><p>Safe</p>',format:'html'},destinations:[{clientId:client1,platformKey:'telegram',formatKey:'post',integrationId:a1.id,overrides:{body:'Personal',media:[]}},{clientId:client2,platformKey:'telegram',formatKey:'post',integrationId:a2.id}]});assert.equal(r.status,200,JSON.stringify(r.data));
  v=await get(root);assert(!v.common.content.body.includes('<script'));assert.equal(v.publications.find(p=>p.clientId===client1).content.media.length,0);assert.equal(v.publications.find(p=>p.clientId===client2).content.media[0].assetVersionId,version);
 });
 await check('revision history is append-only and restore appends without losing other overrides',async()=>{
  let v=await get(root),p=v.publications.find(p=>p.clientId===client1),history=await call(admin,'GET','/btty/v1/content/'+root+'/history');assert.equal(history.status,200);assert(history.data.revisions.length>3);
  const first=history.data.revisions.filter(r=>r.publicationId===p.id).sort((a,b)=>a.number-b.number)[0];
  const r=await call(admin,'POST','/btty/v1/content/'+root+'/restore',{expectedVersion:v.version,publicationId:p.id,revisionNumber:first.number});assert.equal(r.status,201,JSON.stringify(r.data));
  const again=await call(admin,'GET','/btty/v1/content/'+root+'/history');assert(again.data.revisions.some(r=>r.origin==='RESTORE'&&r.restoredFromRevisionId===first.id));
  await assert.rejects(db.bttyRevision.update({where:{id:first.id},data:{body:'mutate'}}));
 });
 await check('archive/remove destination retains history and blocks stale approval',async()=>{
  let v=await get(root);const old=v.publications.find(p=>p.clientId===client1),remaining=v.publications.filter(p=>p.kind==='STANDALONE'&&!p.archived&&p.id!==old.id).map(p=>({clientId:p.clientId,platformKey:p.platformKey,formatKey:p.formatKey,integrationId:p.integrationId}));
  assert.equal((await patch(root,{expectedVersion:v.version,destinations:remaining})).status,200);v=await get(root);assert(v.publications.find(p=>p.id===old.id).archived);assert(await db.bttyRevision.count({where:{publicationId:old.id}})>0);
 });
 await check('SOCIAL duplicate clones media references and never copies approvals or commands',async()=>{
  let v=await get(root);const key=randomUUID(),active=v.publications.find(p=>p.kind==='STANDALONE'&&!p.archived);
  await db.bttyPublication.update({where:{id:active.id},data:{deliveryConfig:{mode:'FAKE',recipientKey:'fake:stage3-history',label:'',simulation:'success'},deliveryVersion:{increment:1}}});
  const snapshot=new BttySnapshotsService(db,new Assets(db,new Editorial(db))),pub=await db.bttyPublication.findUnique({where:{id:active.id}}),frozen=await snapshot.snapshot(db,org.id,pub,true);
  const approval=await db.bttyApproval.create({data:{organizationId:org.id,contentItemId:root,publicationId:pub.id,revisionId:frozen.revision.id,snapshot:frozen.snapshot,snapshotHash:frozen.hash,actorId:actor.id}});
  await db.bttyPublication.update({where:{id:pub.id},data:{editorialStatus:'APPROVED',activeApprovalId:approval.id}});
  const command=await db.bttyDispatchCommand.create({data:{organizationId:org.id,contentItemId:root,publicationId:pub.id,revisionId:frozen.revision.id,approvalId:approval.id,snapshotHash:frozen.hash,dedupKey:randomUUID(),mode:'FAKE',platformKey:'telegram',recipientKey:'fake:stage3-history',status:'UNKNOWN',scheduledAt:new Date(),timeZone:'UTC',requestedById:actor.id}});
  v=await get(root);sourceBefore=JSON.stringify(v);
  const r=await call(admin,'POST','/btty/v1/content/'+root+'/duplicate',{expectedVersion:v.version},{key});assert.equal(r.status,201,JSON.stringify(r.data));
  const duplicate=await get(r.data.id);assert.equal(duplicate.caseId,null);assert.equal(duplicate.publications.filter(p=>p.kind==='STANDALONE'&&!p.archived).length,1);assert.equal(duplicate.common.content.body,v.common.content.body);
  assert.notEqual(duplicate.common.content.media[0].assetVersionId,version);assert.equal(await db.bttyApproval.count({where:{contentItemId:r.data.id}}),0);assert.equal(await db.bttyDispatchCommand.count({where:{contentItemId:r.data.id}}),0);
  assert.equal(JSON.stringify(await get(root)),sourceBefore);assert.equal((await db.bttyDispatchCommand.findUnique({where:{id:command.id}})).status,'UNKNOWN');assert.deepEqual((await call(admin,'POST','/btty/v1/content/'+root+'/duplicate',{expectedVersion:v.version},{key})).data,r.data);
 });
 await check('ARTICLE create/read/edit shares legacy canonical API and detects legacy concurrent edits',async()=>{
  let r=await create({type:'ARTICLE',title:'Canonical',master:{body:'Original',format:'text'}});assert.equal(r.status,201,JSON.stringify(r.data));article=r.data.id;
  let v=await get(article);assert(v.caseId);let legacy=await call(admin,'GET','/btty/v1/cases/'+v.caseId+'/master');assert.equal(legacy.data.revision.body,'Original');
  const stale=v.version;r=await call(admin,'PATCH','/btty/v1/cases/'+v.caseId+'/master',{expectedVersion:legacy.data.version,body:'Legacy edit'});assert.equal(r.status,200,JSON.stringify(r.data));
  assert.equal((await patch(article,{expectedVersion:stale,master:{body:'Lost edit'}})).status,409);
  v=await get(article);assert.equal((await patch(article,{expectedVersion:v.version,master:{body:'Unified edit'}})).status,200);
  legacy=await call(admin,'GET','/btty/v1/cases/'+v.caseId+'/master');assert.equal(legacy.data.revision.body,'Unified edit');
 });
 await check('legacy derivative API reuses the shared revision writer and duplicates safely',async()=>{
  let v=await get(article),master=v.publications.find(p=>p.kind==='MASTER');
  let r=await call(admin,'POST','/btty/v1/cases/'+v.caseId+'/publications',{variantKey:'stage3-derived',platformKey:'telegram',formatKey:'post',sourceMasterRevisionId:master.revisionId,content:{body:'Derivative',format:'text'}});assert.equal(r.status,201,JSON.stringify(r.data));const id=r.data.id;
  r=await call(admin,'PATCH','/btty/v1/cases/'+v.caseId+'/publications/'+id,{expectedVersion:r.data.version,content:{body:'Legacy derivative edit',format:'text'}});assert.equal(r.status,200,JSON.stringify(r.data));
  const history=await call(admin,'GET','/btty/v1/cases/'+v.caseId+'/publications/'+id+'/history');assert.equal(history.status,200);assert.equal(history.data.length,2);assert.equal(history.data[0].body,'Legacy derivative edit');
  v=await get(article);r=await call(admin,'POST','/btty/v1/content/'+article+'/duplicate',{expectedVersion:v.version});assert.equal(r.status,201,JSON.stringify(r.data));const copy=await get(r.data.id),p=copy.publications.find(p=>p.kind==='DERIVED');assert.equal(p.content.body,'Legacy derivative edit');assert.equal(p.editorialStatus,'DRAFT');assert.equal(await db.bttyApproval.count({where:{contentItemId:copy.id}}),0);assert.equal(await db.bttyDispatchCommand.count({where:{contentItemId:copy.id}}),0);
  const revised=await db.bttyRevision.findUnique({where:{id:p.revisionId}});assert.equal(revised.sourceMasterRevisionId,copy.publications.find(p=>p.kind==='MASTER').revisionId);
  const filtered=await call(admin,'GET','/btty/v1/content?type=ARTICLE&format=post');assert(filtered.data.some(i=>i.id===article));const canonical=await call(admin,'GET','/btty/v1/content?format=article');assert(canonical.data.some(i=>i.id===article));assert(canonical.data.every(i=>i.type==='ARTICLE'));
 });
 await check('ARTICLE duplication resets approval/history while retaining canonical content',async()=>{
  const v=await get(article),r=await call(admin,'POST','/btty/v1/content/'+article+'/duplicate',{expectedVersion:v.version});assert.equal(r.status,201,JSON.stringify(r.data));
  const n=await get(r.data.id);assert.notEqual(n.caseId,v.caseId);assert.equal(n.publications.find(p=>p.kind==='MASTER').content.body,'Unified edit');assert.equal(await db.bttyApproval.count({where:{contentItemId:n.id}}),0);
 });
 await check('catalog filters and pagination remain tenant-scoped and one item per material',async()=>{
  const all=await call(admin,'GET','/btty/v1/content?type=SOCIAL&integrationId='+a2.id);assert.equal(all.status,200);assert(all.data.some(i=>i.id===root));assert.equal(new Set(all.data.map(i=>i.id)).size,all.data.length);assert(all.data.every(i=>i.organizationId===org.id&&i.type==='SOCIAL'));
  const articles=await call(admin,'GET','/btty/v1/content?type=ARTICLE');assert.equal(articles.status,200);assert(articles.data.some(i=>i.id===article));assert(articles.data.every(i=>i.type==='ARTICLE'));
  assert.equal((await call(admin,'GET','/btty/v1/content?limit=1')).data.length,1);assert.equal((await call(admin,'GET','/btty/v1/content?limit=0')).status,422);assert(!(await call(other,'GET','/btty/v1/content')).data.some(i=>i.id===root));
 });
 await check('capabilities cannot be client-certified; account binding participates in v2 snapshots',async()=>{
  const v=await get(root),p=v.publications.find(p=>p.kind==='STANDALONE'&&!p.archived),snapshot=new BttySnapshotsService(db,new Assets(db,new Editorial(db)));
  const row=await db.bttyPublication.findUnique({where:{id:p.id}}),s=await snapshot.snapshot(db,org.id,row,true);assert.equal(snapshotVersion(s.snapshot),2);assert.equal(s.snapshot.integrationId,a2.id);
  assert.equal((await patch(root,{expectedVersion:v.version,destinations:[{clientId:p.clientId,platformKey:'telegram',formatKey:'post',integrationId:a2.id,capabilities:{status:'VERIFIED'}}]})).status,422);
 });
 await check('revoked membership and changed role cannot reuse an old session or idempotency key',async()=>{
  await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{disabled:true}});assert.equal((await call(admin,'GET','/btty/v1/content/'+root)).status,403);assert.equal((await create(creationRequest.body,{key:creationRequest.key})).status,403);
  await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{disabled:false,role:'USER'}});assert.equal((await create({type:'SOCIAL',format:'post'})).status,403);
  await db.userOrganization.update({where:{userId_organizationId:{userId:actor.id,organizationId:org.id}},data:{role:'ADMIN'}});
 });
 await check('native external publishing stays blocked',async()=>{await assert.rejects(async()=>manager.getSocialIntegration('telegram').post('synthetic','no-token',[],{}));});
 fs.writeFileSync('/stage3-report/http.json',JSON.stringify({passed,count:passed.length,workingDatabaseUntouched:true},null,2));
 console.log(JSON.stringify({httpGroupsPassed:passed.length}));
}finally{if(app)await app.close();await db.$disconnect();}})().catch(error=>{console.error(error);process.exitCode=1;});
