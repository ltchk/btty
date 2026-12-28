// Isolated visual acceptance harness. Not imported by the application bootstrap.
// Real BTTY controllers/services/guards + PostgreSQL; fixed fixture session issuer.
require('/app/node_modules/reflect-metadata');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID,randomBytes}=require('node:crypto');
assert.match(process.env.DATABASE_URL||'',/^postgresql:\/\/stage2@stage5-pg:5432\/stage5_[a-f0-9]+$/);
assert.equal(process.env.FRONTEND_URL,'http://localhost:14037');
const dist='/app/apps/backend/dist/',own=(f,k)=>require(dist+'libraries/btty/src/'+f)[k];
const {PrismaClient}=require('/app/node_modules/@prisma/client'),db=new PrismaClient();
const {Module:DecorateModule}=require('/app/node_modules/@nestjs/common'),{NestFactory}=require('/app/node_modules/@nestjs/core');
const {PrismaService}=require(dist+'libraries/nestjs-libraries/src/database/prisma/prisma.service');
const {IntegrationManager}=require(dist+'libraries/nestjs-libraries/src/integrations/integration.manager');
const {BTTY_PROVIDER_METADATA,BttyCapabilitiesService:Caps}=require(dist+'libraries/btty/src/content/capabilities.service');
const {nativeProviderMetadata}=require(dist+'libraries/btty/src/content/native-validation');
const Cases=own('cases/cases.service','BttyCasesService'),Editorial=own('editorial/editorial.service','BttyEditorialService'),Assets=own('editorial/assets.service','BttyAssetsService'),Content=own('content/content.service','BttyContentService'),Workspace=own('workspace/workspace.service','BttyWorkspaceService'),Snapshots=own('delivery/snapshots.service','BttySnapshotsService'),Review=own('delivery/review.service','BttyReviewService'),Delivery=own('delivery/delivery.service','BttyDeliveryService'),Clock=own('delivery/clock','BttyDeliveryClock'),Fake=own('delivery/fake-provider','BttyFakeProvider'),Eligibility=own('delivery/eligibility.service','BttyPublishingEligibility');
const {BttySessionGuard:Guard,csrfFor}=require(dist+'apps/backend/src/btty/session.guard');
const controllers=['content','cases','editorial','workspace','delivery'].map(f=>{const m=require(dist+'apps/backend/src/btty/'+f+'.controller');return Object.values(m).find(v=>typeof v==='function');});
const manager=new IntegrationManager(),metadata=id=>nativeProviderMetadata(manager.getSocialIntegration(id));
const stateFile='/stage5-report/fixtures.json';
let fixtures,sessions=new Map();

// Only the synthetic blog in the isolated preview has this example site profile.
class PreviewCapabilities extends Caps {
 async list(tx,org){
  const accounts=await super.list(tx,org);
  if(org!==fixtures.org)return accounts;
  return accounts.map(account=>{
   if(account.platformKey!=='wordpress'||!fixtures.channels.includes(account.integrationId))return account;
   return {...account,wordpressSite:{
    categories:['Санитарная обрезка','Аварийные деревья','Вырубка деревьев','Дробление пней'],
    locations:['Александров','Балашиха','Одинцово'],
    geocoderAddress:true,postFormats:true,seo:true,
   }};
  });
 }
}
(async()=>{
 class PreviewModule{}
 DecorateModule({controllers,providers:[{provide:PrismaService,useValue:db},Cases,Editorial,Assets,Content,Workspace,{provide:Caps,useFactory:()=>new PreviewCapabilities(metadata)},Snapshots,Review,Delivery,Clock,Fake,Eligibility,Guard,{provide:BTTY_PROVIDER_METADATA,useValue:metadata}]})(PreviewModule);
 const app=await NestFactory.create(PreviewModule,{logger:['error','warn']});
 const express=require('/app/node_modules/express');app.use(require('/app/node_modules/cookie-parser')());app.use(express.json({limit:'2mb'}));
 const content=app.get(Content),assets=app.get(Assets),review=app.get(Review),delivery=app.get(Delivery),editorial=app.get(Editorial);
 if(fs.existsSync(stateFile)){fixtures=JSON.parse(fs.readFileSync(stateFile));}
 else{
  // Cloned original accounts are read-only/unavailable. No live credentials are
  // used; the internal Docker network additionally has no external route.
  await db.integration.updateMany({data:{disabled:true}});
  const actor=await db.user.create({data:{email:randomUUID()+'@stage5.btty.invalid',name:'Павел',providerName:'LOCAL',timezone:0,timezoneName:'Europe/Moscow'}}),reader=await db.user.create({data:{email:randomUUID()+'@stage5.btty.invalid',name:'Наблюдатель',providerName:'LOCAL',timezone:0,timezoneName:'Europe/Moscow'}});
  const org=await db.organization.create({data:{name:'Арбокультура · предпросмотр'}}),empty=await db.organization.create({data:{name:'Учебный проект'}});
  for(const u of [actor,reader])for(const o of [org,empty])await db.userOrganization.create({data:{userId:u.id,organizationId:o.id,role:u.id===actor.id?'SUPERADMIN':'USER'}});
  const channels=[];
  for(const [provider,name]of [['telegram','Арбокультура'],['telegram','Новости команды'],['vk','Городские сады'],['wordpress','Блог Арбокультуры'],['instagram','Арбокультура · Instagram'],['youtube','Арбокультура · Видео']])channels.push(await db.integration.create({data:{organizationId:org.id,internalId:randomUUID(),name,providerIdentifier:provider,type:'social',token:'synthetic-fixture-no-external-use',scopes:JSON.stringify(metadata(provider)?.scopes||[])}}));
  fixtures={actor:actor.id,reader:reader.id,org:org.id,empty:empty.id,channels:channels.map(c=>c.id),contentIds:[]};
  const dest=(a,overrides={})=>({clientId:randomUUID(),integrationId:a.id,platformKey:a.providerIdentifier,formatKey:'post',overrides});
  const article=await content.create(org.id,actor.id,randomUUID(),{type:'ARTICLE',title:'Санитарная обрезка лип на Сосновой аллее',master:{title:'Санитарная обрезка лип на Сосновой аллее',body:'Удалили сухие ветви над прогулочной дорожкой и сохранили естественную форму крон. После обрезки осмотрели места срезов и убрали ветки с аллеи.',format:'text'}});
  const originalImages=await db.media.findMany({where:{deletedAt:null},take:30});
  const files=originalImages.filter(m=>/\.(png|jpe?g|webp)$/i.test(m.path)&&m.path.startsWith('/uploads/')&&fs.existsSync(m.path)).slice(0,3);
  async function media(owner){const refs=[];for(const m of files){const target='/uploads/stage5-fixtures/'+randomUUID()+path.extname(m.path);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(m.path,target);const file=await db.media.create({data:{organizationId:org.id,name:path.basename(target),path:target,originalName:'Фотография для предпросмотра'}}),a=await assets.registerContent(org.id,actor.id,owner,{mediaId:file.id,externalId:file.id,expectedVersion:0});refs.push({assetVersionId:a.revision.id,cover:refs.length===0});}return refs;}
  let a=await content.get(org.id,actor.id,article.id);const articleMedia=await media(a.id);a=await content.get(org.id,actor.id,a.id);await content.patch(org.id,actor.id,a.id,randomUUID(),{expectedVersion:a.version,master:{media:articleMedia}});
  fixtures.contentIds.push(article.id);
  for(const [i,title]of ['Новости команды: зимний уход','Как подготовить сад к весне','Завершили работы на участке','Публикация с ошибкой отправки','Проверить результат отправки'].entries()){
   const created=await content.create(org.id,actor.id,randomUUID(),{type:'SOCIAL',format:'post',title,common:{body:['Сохраняем здоровье деревьев и рассказываем о работе команды.','Собрали короткий список работ, которые стоит запланировать до начала сезона.'][i%2],format:'text'},destinations:[dest(channels[0]),...(i===0?[dest(channels[1],{body:'Индивидуальный текст для новостей команды'})]:[])]});
   fixtures.contentIds.push(created.id);let item=await content.get(org.id,actor.id,created.id);
   if(i<2&&files.length){const refs=await media(item.id);item=await content.get(org.id,actor.id,item.id);await content.patch(org.id,actor.id,item.id,randomUUID(),{expectedVersion:item.version,common:{media:refs}});item=await content.get(org.id,actor.id,item.id);}
   for(const p of item.publications.filter(p=>p.kind==='STANDALONE'))await review.configureContent(org.id,actor.id,item.id,p.id,{expectedVersion:p.version,expectedDeliveryVersion:p.deliveryVersion,target:{mode:'FAKE',recipientKey:'fake:'+p.id,simulation:i===3?'safe_error':i===4?'timeout_after':'success'}});
   item=await content.get(org.id,actor.id,item.id);const selection={kind:'ALL_CURRENT_CONTENT',contentItemId:item.id};
   if(i===1){const v=await review.preview(org.id,actor.id,{purpose:'SUBMIT',selection});await review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});}
   if(i>=2){let v=await review.preview(org.id,actor.id,{purpose:'APPROVE',selection});await review.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});v=await review.preview(org.id,actor.id,{purpose:'DISPATCH',selection,...(i===2?{schedule:{when:'SCHEDULE',at:new Date(Date.now()+86400000).toISOString(),timeZone:'UTC'}}:{})});await delivery.confirm(org.id,actor.id,{token:v.token,key:randomUUID()});if(i>=3){const commands=await db.bttyDispatchCommand.findMany({where:{organizationId:org.id,contentItemId:item.id,status:'READY'}});for(const c of commands){const claim=await delivery.claim(c.id);if(claim)await delivery.execute(claim);}}}
  }
  fs.writeFileSync(stateFile,JSON.stringify(fixtures,null,2));
 }
 // Presentation fixture only: MAX has no verified native adapter. Keep the
 // production capabilities/review guards authoritative (UNKNOWN, no dispatch).
 // The assertions above restrict this harness to the restored stage5 database.
 let maxFixture=await db.integration.findFirst({where:{organizationId:fixtures.org,providerIdentifier:'max',internalId:'stage5-max-preview'},select:{id:true}});
 if(!maxFixture){
  if(!fs.existsSync('/stage5-report/fixtures-before-max-preview.json'))fs.copyFileSync(stateFile,'/stage5-report/fixtures-before-max-preview.json',fs.constants.COPYFILE_EXCL);
  maxFixture=await db.integration.create({data:{organizationId:fixtures.org,internalId:'stage5-max-preview',name:'MAX · предпросмотр',providerIdentifier:'max',type:'social',token:'synthetic-fixture-no-external-use',scopes:'[]'},select:{id:true}});
 }
 if(!fixtures.channels.includes(maxFixture.id)){fixtures.channels.push(maxFixture.id);fs.writeFileSync(stateFile,JSON.stringify(fixtures,null,2));}
 const cookieOptions={httpOnly:true,sameSite:'lax',path:'/'};
 // Only the isolated fixture owner can provision a key. The file stays in
 // the preview container, outside mounted content, reports and web roots.
 const keyFile='/tmp/btty-14037-polza.key';
 const installKey=key=>{
  if(!/^pza_[A-Za-z0-9._-]{16,240}$/.test(key)) throw new Error('Invalid Polza credential');
  process.env.BTTY_POLZA_API_KEY=key;
  process.env.BTTY_POLZA_ORG_ID=fixtures.org;
 };
 if(fs.existsSync(keyFile)){
  const stat=fs.lstatSync(keyFile);
  assert.ok(stat.isFile()&&stat.uid===process.getuid()&&(stat.mode&0o077)===0);
  installKey(fs.readFileSync(keyFile,'utf8'));
 }
 const readForm=express.urlencoded({extended:false,limit:'1kb'});
 const configurePolza=async(req,res)=>{
  if(req.headers.host!=='localhost:14037'||req.user.id!==fixtures.actor||req.org.id!==fixtures.org) return res.sendStatus(403);
  if(req.method==='POST')req.headers['x-btty-csrf']=req.body?.csrf;
  await app.get(Guard).canActivate({switchToHttp:()=>({getRequest:()=>req})});
  if(!['ADMIN','SUPERADMIN'].includes(req.bttyRole))return res.sendStatus(403);
  if(process.env.BTTY_POLZA_API_KEY)return res.type('text').send('Polza.ai подключена');
  if(req.method==='GET'){
   res.set('Content-Security-Policy',"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
   return res.type('html').send('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Бэтти · 14037</title><form method="post" autocomplete="off"><input type="hidden" name="csrf" value="'+csrfFor(req)+'"><label>Ключ Polza.ai <input type="password" name="key" autocomplete="off" required></label><button>Подключить Polza.ai</button></form></html>');
  }
  if(req.method!=='POST'||typeof req.body?.key!=='string'||!/^pza_[A-Za-z0-9._-]{16,240}$/.test(req.body.key))return res.sendStatus(400);
  fs.writeFileSync(keyFile,req.body.key,{mode:0o600,flag:'wx'});
  installKey(req.body.key);
  return res.type('text').send('Polza.ai подключена');
 };
 app.use(async(req,res,next)=>{
  if(!['localhost:14037','localhost','127.0.0.1:3000'].includes(req.headers.host))return res.status(403).json({code:'PREVIEW_LOCALHOST_ONLY'});
  res.setHeader('Cache-Control','no-store');
  if(req.path==='/preview'){
   const actor=req.query.role==='reader'?fixtures.reader:fixtures.actor,token=randomBytes(32).toString('hex');sessions.set(token,actor);
   res.cookie('auth',token,cookieOptions);res.cookie('showorg',fixtures.org,cookieOptions);res.cookie('i18next','ru',{path:'/',sameSite:'lax'});return res.redirect('/btty');
  }
  const actor=sessions.get(req.cookies.auth);if(!actor)return res.status(401).json({code:'PREVIEW_SESSION_REQUIRED'});
  const orgId=req.headers.showorg||req.cookies.showorg||fixtures.org;
  const member=await db.userOrganization.findUnique({where:{userId_organizationId:{userId:actor,organizationId:orgId}}});
  if(!member||member.disabled)return res.status(403).json({code:'PREVIEW_PROJECT_FORBIDDEN'});
  req.user={id:actor};req.org={id:orgId};req.isOAuthApp=false;
  if(req.path==='/btty/v1/preview/polza')return readForm(req,res,err=>{
   if(err)return res.sendStatus(400);
   configurePolza(req,res).catch(()=>res.sendStatus(403));
  });
  if(req.path.startsWith('/btty/v1'))return next();
  if(req.method!=='GET'&&(req.headers.origin!==process.env.FRONTEND_URL||(member.role==='USER'&&req.path!=='/user/change-org')))return res.status(403).json({code:'PREVIEW_WRITE_FORBIDDEN'});
  if(req.path==='/user/self'){const user=await db.user.findUnique({where:{id:actor},select:{id:true,name:true,email:true,timezone:true,timezoneName:true,picture:true}});return res.json({...user,orgId,role:member.role,tier:'ULTIMATE',publicApi:'',totalChannels:fixtures.channels.length,impersonate:false,allowTrial:false,isTrailing:false,streakSince:null});}
  if(req.path==='/user/organizations')return res.json(await db.organization.findMany({where:{deletedAt:null,users:{some:{userId:actor,disabled:false}}},select:{id:true,name:true,users:{where:{userId:actor},select:{role:true}}}}));
  if(req.path==='/user/change-org'&&req.method==='POST'){
   if(typeof req.body.id!=='string'||!await db.userOrganization.findFirst({where:{userId:actor,organizationId:req.body.id,disabled:false,organization:{deletedAt:null}}}))return res.sendStatus(403);res.cookie('showorg',req.body.id,cookieOptions);return res.json({id:req.body.id});
  }
  if(req.path==='/integrations/list')return res.json(await db.integration.findMany({where:{organizationId:orgId,deletedAt:null},select:{id:true,name:true,picture:true,providerIdentifier:true,disabled:true}}));
  if(req.path==='/media'&&req.method==='GET'){const where={organizationId:orgId,deletedAt:null};return res.json({pages:Math.ceil(await db.media.count({where})/18),results:await db.media.findMany({where,take:18,skip:Math.max(0,(Number(req.query.page)||1)-1)*18,select:{id:true,name:true,originalName:true,path:true,thumbnail:true,alt:true,status:true}})});}
  if(req.path==='/media/upload-server'&&req.method==='POST')return upload(req,res,async err=>{if(err||!req.file)return res.status(400).json({code:'PREVIEW_INVALID_UPLOAD'});const f=req.file;return res.json(await db.media.create({data:{organizationId:orgId,name:f.filename,path:f.path,originalName:f.originalname},select:{id:true,path:true,name:true,status:true}}));});
  if(req.path==='/notifications')return res.json({notifications:[],lastReadNotifications:new Date().toISOString(),total:0});
  if(req.path==='/notifications/count')return res.json({total:0});
  if(req.path.startsWith('/posts')&&req.method!=='GET')return res.status(403).json({code:'BTTY_NATIVE_WRITER_DISABLED'});
  if(req.path==='/third-party')return res.json([]);
  if(req.path==='/signatures')return res.json([]);
  if(req.path==='/announcements')return res.json([]);
  return res.status(404).json({code:'PREVIEW_ROUTE_NOT_ENABLED'});
 });
 const {streamUploadOptions}=require(dist+'libraries/nestjs-libraries/src/upload/multer.stream.engine');
 const upload=require('/app/node_modules/multer')(streamUploadOptions()).single('file');
 await app.listen(3000,'0.0.0.0');
 let running=false;setInterval(async()=>{if(running)return;running=true;try{await delivery.pump(fixtures.org);}catch(e){console.error('Preview fake worker:',e.message);}finally{running=false;}},1500).unref();
 console.log('Isolated BTTY visual acceptance API ready; fixture session entry /preview; fake transport only');
})().catch(e=>{console.error(e);process.exit(1);});
