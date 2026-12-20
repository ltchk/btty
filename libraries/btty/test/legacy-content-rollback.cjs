// Run only in the isolated PG namespace, using the accepted old compiled app.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('/app/node_modules/@prisma/client');
const { BttyCasesService } = require('/app/apps/backend/dist/libraries/btty/src/cases/cases.service.js');
(async()=>{
 assert.equal(process.env.DATABASE_URL,'postgresql://stage2@127.0.0.1:5432/rehearsal','Isolated restored DB required');
 const db=new PrismaClient();
 try {
  const c=new BttyCasesService(db), actor=randomUUID();
  const org=await db.organization.create({data:{name:'Stage 2 rollback synthetic'}});
  const item=await c.create(org.id,actor,randomUUID(),{title:'Legacy client article',master:{body:'Preserved old editor text',format:'text'}});
  const owner=await db.$queryRaw`SELECT "contentItemId" FROM btty_cases WHERE id=${item.id}`;
  assert.equal(owner[0].contentItemId,item.id);
  const before=await c.master(org.id,item.id);
  await c.updateMaster(org.id,actor,item.id,{expectedVersion:before.version,body:'Edited by the old binary'});
  assert.equal((await c.master(org.id,item.id)).revision.body,'Edited by the old binary');
  assert.equal((await c.history(org.id,item.id,100,0)).length,1);
  assert.equal((await c.history(org.id,item.id,100,0,true)).length,2);
  assert.equal(await db.integration.count({where:{organizationId:org.id}}),0);
  assert.equal(await db.post.count({where:{organizationId:org.id}}),0);
  console.log('Old generated Prisma client and compiled case/master editor: create/read/edit passed');
 } finally {await db.$disconnect();}
})().catch(()=>{console.error('Old client rollback compatibility failed; inspect private log');process.exitCode=1;});
