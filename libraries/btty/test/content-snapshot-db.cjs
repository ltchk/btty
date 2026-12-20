// New snapshot source + generated client on an isolated restored DB, no build.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {randomUUID}=require('node:crypto'),{PrismaClient}=require('/app/node_modules/@prisma/client');
const ts=require('/app/node_modules/typescript');
const dist='/app/apps/backend/dist/libraries/btty/src/';
const Oracle=require(dist+'delivery/snapshots.service.js').BttySnapshotsService;
const originalResolve=Module._resolveFilename;
Module._resolveFilename=function(request,parent,...rest){
 if(request.startsWith('.') && parent?.filename){
  const cached=path.resolve(path.dirname(parent.filename),request)+'.js';
  if(require.cache[cached])return cached;
 }
 for(const [prefix,folder] of [['@gitroom/nestjs-libraries/','nestjs-libraries'],['@gitroom/helpers/','helpers'],['@btty/','btty']]){
  if(request.startsWith(prefix))return originalResolve.call(this,'/app/apps/backend/dist/libraries/'+folder+'/src/'+request.slice(prefix.length),parent,...rest);
 }
 return originalResolve.call(this,request,parent,...rest);
};
function load(relative){
 const filename=dist+relative.replace(/\.ts$/,'.js'),m=new Module(filename,module);m.filename=filename;m.paths=Module._nodeModulePaths('/app');
 require.cache[filename]=m;
 const source=fs.readFileSync('/btty-source/libraries/btty/src/'+relative,'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,experimentalDecorators:true,emitDecoratorMetadata:true,esModuleInterop:true}}).outputText;
 m._compile(code,filename);return m.exports;
}
const envelopes=load('content/snapshot-envelope.ts');load('delivery/write-lock.ts');
const Assets=load('editorial/assets.service.ts').BttyAssetsService;
const Snapshots=load('delivery/snapshots.service.ts').BttySnapshotsService;
const {fingerprint}=require(dist+'cases/contracts.js');
(async()=>{
 assert.equal(process.env.DATABASE_URL,'postgresql://stage2@127.0.0.1:5432/rehearsal','Isolated restored DB required');
 const db=new PrismaClient();try{
  const snapshots=new Snapshots(db,new Assets(db,{})),oracle=new Oracle(db,{});
  const legacy=await db.bttyPublication.findFirstOrThrow({where:{kind:'MASTER'},orderBy:{createdAt:'asc'}});
  const before=await oracle.snapshot(db,legacy.organizationId,legacy,false);
  const after=await snapshots.snapshot(db,legacy.organizationId,legacy,false);
  assert.deepEqual(after,before);assert.equal(envelopes.snapshotVersion(after.snapshot),1);
  const approvals=await db.bttyApproval.findMany();let v1=0,v2=0;
  for(const a of approvals){const version=envelopes.snapshotVersion(a.snapshot);assert.equal(fingerprint(a.snapshot),a.snapshotHash);if(version===1)v1++;else v2++;}
  const org=await db.organization.create({data:{name:'Stage 2 snapshot source synthetic'}});
  const item=await db.bttyContentItem.create({data:{organizationId:org.id,type:'SOCIAL',createdById:'synthetic'}});
  const pub=await db.bttyPublication.create({data:{organizationId:org.id,contentItemId:item.id,kind:'STANDALONE',variantKey:randomUUID(),platformKey:'telegram',formatKey:'post',deliveryConfig:{mode:'FAKE',recipientKey:'fake:source',label:'',simulation:'success'}}});
  const content={title:'Standalone',body:'Independent text',format:'text',summary:'',hashtags:[],links:[],settings:{},media:[]};
  const revision=await db.bttyRevision.create({data:{organizationId:org.id,contentItemId:item.id,publicationId:pub.id,number:1,title:content.title,body:content.body,format:content.format,content,contentHash:fingerprint(content),actorId:'synthetic'}});
  const result=await snapshots.snapshot(db,org.id,pub,true);
  assert.equal(result.fresh,true);assert.equal(result.masterRevisionId,null);assert.equal(envelopes.snapshotVersion(result.snapshot),2);
  assert.equal(result.snapshot.caseId,null);assert.equal(result.snapshot.contentItemId,item.id);
  assert.equal(await db.bttyCase.count({where:{contentItemId:item.id}}),0);
  assert.equal(await db.bttyPublication.count({where:{contentItemId:item.id,kind:'MASTER'}}),0);
  const approval=await db.bttyApproval.create({data:{organizationId:org.id,contentItemId:item.id,publicationId:pub.id,revisionId:revision.id,snapshot:result.snapshot,snapshotHash:result.hash,actorId:'synthetic'}});
  assert.equal(envelopes.snapshotVersion(approval.snapshot),2);
  await assert.rejects(snapshots.snapshot(db,org.id,pub,false,1));
  await assert.rejects(snapshots.snapshot(db,randomUUID(),pub,true));
  const common=await db.bttyPublication.create({data:{organizationId:org.id,contentItemId:item.id,kind:'COMMON',variantKey:'common'}});
  await assert.rejects(snapshots.snapshot(db,org.id,common,false));
  console.log(JSON.stringify({legacySnapshotIdentical:true,storedV1:v1,storedV2:v2,storedHashesUnchanged:true,socialWithoutMaster:true,unknownOwnerDenied:true,commonNotDeliverable:true}));
 }finally{await db.$disconnect();}
})().catch(error=>{console.error(error);process.exitCode=1;});
