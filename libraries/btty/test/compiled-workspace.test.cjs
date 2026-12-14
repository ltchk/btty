const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {PrismaClient}=require('@prisma/client');
const {BttyWorkspaceService}=require('/app/apps/backend/dist/libraries/btty/src/workspace/workspace.service');
const {BttyCasesService}=require('/app/apps/backend/dist/libraries/btty/src/cases/cases.service');
const {BttyEditorialService}=require('/app/apps/backend/dist/libraries/btty/src/editorial/editorial.service');
test('workspace projections use real tenant data and strict bounded filters',async()=>{
 const db=new PrismaClient(),org=randomUUID(),other=randomUUID(),actor=randomUUID();
 try{
  await db.organization.create({data:{id:org,name:'Workspace E'}});await db.organization.create({data:{id:other,name:'Other E'}});
  const cases=new BttyCasesService(db),ed=new BttyEditorialService(db),workspace=new BttyWorkspaceService(db);
  const c=await cases.create(org,actor,randomUUID(),{title:'Парк Берёзовый',address:'Демонстрационная аллея',master:{body:'Статья'}});
  await cases.create(other,actor,randomUUID(),{title:'Чужой объект'});
  let overview=await workspace.overview(org);assert.equal(overview.counts.cases,1);assert.equal(overview.counts.drafts,1);assert.equal(overview.recent[0].id,c.id);
  let list=await workspace.cases(org,{q:'берёз',sort:'title',direction:'asc'});assert.equal(list.total,1);assert.equal(list.rows[0].publications,1);
  assert.equal((await workspace.cases(org,{q:'Чужой'})).total,0);
  assert.equal((await workspace.cases(org,{q:"%' OR true --"})).total,0);
  assert.equal((await workspace.cases(org,{limit:1,offset:1})).rows.length,0);
  assert.equal((await workspace.calendar(org,{filter:'all'})).total,0);
  await assert.rejects(workspace.calendar(org,{from:'2030-01-02T10:00:00Z',to:'2030-01-01T10:00:00Z'}),e=>e.getStatus()===422);
  await assert.rejects(workspace.cases(org,{limit:101}),e=>e.getStatus()===422);
  await assert.rejects(workspace.workbench(other,c.id),e=>e.getStatus()===404);
  const master=await cases.master(org,c.id),p=await ed.create(org,actor,c.id,{variantKey:'tg-e',platformKey:'telegram',formatKey:'post',sourceMasterRevisionId:master.revision.id,content:{body:'Производная'}});
  assert.equal((await workspace.workbench(org,c.id)).publications.length,2);
  assert.equal((await workspace.revision(org,c.id,master.revision.id)).body,'Статья');
  await assert.rejects(workspace.revision(other,c.id,master.revision.id),e=>e.getStatus()===404);
  await cases.updateMaster(org,actor,c.id,{expectedVersion:1,body:'Новый факт'});
  overview=await workspace.overview(org);assert.equal(overview.counts.stale,1);
  await assert.rejects(ed.startSync(org,actor,c.id,p.id,{expectedVersion:1,expectedMasterRevisionId:master.revision.id}),e=>e.getStatus()===409);
  assert.equal(await db.bttySyncJob.count({where:{publicationId:p.id}}),0);
  assert.equal((await workspace.cases(org,{filter:'attention'})).rows[0].attention,1);
  const publications=await workspace.publications(org,{filter:'attention'});assert.equal(publications.total,1);assert.equal(publications.rows[0].id,p.id);assert.equal(publications.rows[0].fresh,false);
 }finally{await db.$disconnect();}
});
