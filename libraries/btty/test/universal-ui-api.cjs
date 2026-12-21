// Reuse the accepted HTTP matrix against the new isolated copy and append
// stage-5 projection/native-writer checks. No working DB or provider calls.
const fs=require('node:fs'),Module=require('node:module');
let source=fs.readFileSync(__dirname+'/delivery-content-api-db.cjs','utf8');
source=source.replace('stage4_[a-z0-9]+','stage5_[a-f0-9]+').replaceAll('/stage4-report/','/stage5-report/');
source=source.replace("const DeliveryController=", "const Workspace=own('workspace/workspace.service','BttyWorkspaceService');\nconst WorkspaceController=require(dist+'apps/backend/src/btty/workspace.controller').BttyWorkspaceController;\nconst DeliveryController=");
source=source.replace('controllers:[ContentController,CasesController,EditorialController,DeliveryController]','controllers:[ContentController,CasesController,EditorialController,DeliveryController,WorkspaceController]');
source=source.replace('Cases,Editorial,Assets,Content,Caps,Eligibility','Cases,Editorial,Assets,Content,Workspace,Caps,Eligibility');
const checks=String.raw`
 await check('unified home/catalog group ARTICLE and SOCIAL, including empty drafts; tenant isolation and real photo versions',async()=>{
  const canonical=await article(),draft=await setup([tg1,tg2]),blank=ok(await call(admin,'POST','/btty/v1/content',{type:'SOCIAL',format:'post',title:'Empty draft stage5'}));
  const m=await media(draft);let current=await get(draft.id);ok(await call(admin,'PATCH','/btty/v1/content/'+draft.id,{expectedVersion:current.version,common:{media:[{assetVersionId:m.asset.id}]}}),200);
  const home=ok(await call(admin,'GET','/btty/v1/home'),200);
  assert.equal(home.materials.filter(x=>x.id===draft.id).length,1);assert(home.materials.some(x=>x.id===blank.id&&x.type==='SOCIAL'));
  assert(home.materials.some(x=>x.id===canonical.id&&x.type==='ARTICLE'));assert.equal(home.materials.find(x=>x.id===draft.id).photoCount,1);
  const catalog=ok(await call(admin,'GET','/btty/v1/catalog/materials?q=Empty%20draft%20stage5'),200);assert.equal(catalog.total,1);assert.equal(catalog.rows[0].id,blank.id);
  const otherCatalog=ok(await call(other,'GET','/btty/v1/catalog/materials?q=Empty%20draft%20stage5'),200);assert.equal(otherCatalog.total,0);
  const p=pubs(draft)[0];await approve([p.id]);const commandResult=await dispatch([p.id],{schedule:{when:'SCHEDULE',at:new Date(now+7200000).toISOString(),timeZone:'UTC'}});
  const calendar=ok(await call(admin,'GET','/btty/v1/calendar?filter=scheduled'),200);const event=calendar.rows.find(c=>c.id===commandResult.commands[0].id);assert(event);assert(event.publication.contentItem.type==='SOCIAL');assert.equal(event.publication.contentItemId,draft.id);assert.equal(event.publication.integration.id,p.integrationId);assert.equal(event.publication.case,null);
 });
 await check('bounded native settings survive revisions and revoke exact approval after settings edit',async()=>{
  let item=await setup([tg1]);const p=pubs(item)[0];await configure(item,p,'success',{providerSettings:{legacy:'old'}});await approve([p.id]);item=await get(item.id);
  ok(await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:item.version,destinations:[{clientId:p.clientId,platformKey:p.platformKey,formatKey:p.formatKey,integrationId:p.integrationId,overrides:{settings:{options:{caption:'Individual'},collaborators:['team']}}}]}),200);
  const fresh=pubs(await get(item.id))[0];assert.equal(fresh.activeApprovalId,null);assert.deepEqual(fresh.content.settings,{options:{caption:'Individual'},collaborators:['team']});assert.equal(fresh.deliveryConfig.providerSettings,undefined);const approvalView=await preview('APPROVE',selected([fresh.id]));assert.equal(approvalView.members[0].snapshot.contentHash,(await db.bttyRevision.findUnique({where:{id:fresh.revisionId}})).contentHash);
  assert.equal((await call(admin,'PATCH','/btty/v1/content/'+item.id,{expectedVersion:item.version,common:{body:'conflicting'}})).status,409);
 });
 await check('native Postiz repository content writers fail before touching persistence',async()=>{
  const file=repo+'libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.ts',target=dist+'libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.js';virtual.set(target,file);delete require.cache[target];
  const Repo=require(target).PostsRepository;assert(Repo);let touched=0;const trap=new Proxy({}, {get(){touched++;throw new Error('Persistence must not be reached');}});const native=new Repo(trap);
  for(const name of ['updateImages','deletePost','updatePost','updateReleaseId','updateResolvedRelease','changeState','changeDate','submit','updateMessage','createOrUpdatePost'])await assert.rejects(async()=>native[name]('draft','synthetic','2027-01-01',{},[], 'WEB'),error=>error.getResponse?.().code==='BTTY_NATIVE_WRITER_DISABLED',name);
  assert.equal(touched,0);
 });
`;
source=source.replace(" await delivery.recoverExpired();assert.equal",checks+"\n await delivery.recoverExpired();assert.equal");
const script=new Module(__filename,module);script.filename=__filename;script.paths=module.paths;script._compile(source,__filename);
