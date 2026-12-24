// Explicit visual-test data, exclusively in the retained isolated stage5 copy.
const assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
assert.match(process.env.DATABASE_URL||'',/^postgresql:\/\/stage2@stage5-pg:5432\/stage5_[a-f0-9]+$/);
assert.equal(process.env.FRONTEND_URL,'http://localhost:14037');
const {PrismaClient}=require('/app/node_modules/@prisma/client'),db=new PrismaClient();
(async()=>{
 const fixture=JSON.parse(fs.readFileSync('/stage5-report/fixtures.json'));
 assert(await db.integration.findFirst({where:{organizationId:fixture.org,providerIdentifier:'max',internalId:'stage5-max-preview'}}));
 const reference=process.argv.includes('--reference-photo');
 const name=reference?'Provider preview · reference photo':'MAX preview · bundled sample photo';
 const existing=await db.media.findFirst({where:{organizationId:fixture.org,name,deletedAt:null},select:{id:true}});
 if(!existing){
  const path='/uploads/stage5-fixtures/'+randomUUID()+'.jpg';
  // Read the explicitly staged private reference or bundled image. Never fetch or overwrite media.
  fs.copyFileSync(reference?'/stage5-report/reference-photo.jpg':'/app/apps/frontend/public/auth/avatars/maria.jpg',path,fs.constants.COPYFILE_EXCL);
  await db.media.create({data:{organizationId:fixture.org,name,originalName:reference?'Фото из референса.jpg':'Локальное тестовое фото.jpg',path}});
 }
 console.log(JSON.stringify({fixture:reference?'Provider reference photo':'MAX preview sample',created:!existing,existingMediaUnchanged:true}));
})().finally(()=>db.$disconnect()).catch(error=>{console.error(error.name);process.exitCode=1;});
