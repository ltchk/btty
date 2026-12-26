// Synthetic presentation account, exclusively in the restored 14037 database.
const assert=require('node:assert/strict'),fs=require('node:fs');
assert.match(process.env.DATABASE_URL||'',/^postgresql:\/\/stage2@stage5-pg:5432\/stage5_[a-f0-9]+$/);
assert.equal(process.env.FRONTEND_URL,'http://localhost:14037');
const {PrismaClient}=require('/app/node_modules/@prisma/client'),db=new PrismaClient();
(async()=>{
 const path='/stage5-report/fixtures.json',fixture=JSON.parse(fs.readFileSync(path));
 const where={organizationId:fixture.org,providerIdentifier:'ok',internalId:'stage5-ok-preview'};
 let account=await db.integration.findFirst({where,select:{id:true}});
 if(!account){
  if(!fs.existsSync('/stage5-report/fixtures-before-odnoklassniki-preview.json'))fs.copyFileSync(path,'/stage5-report/fixtures-before-odnoklassniki-preview.json',fs.constants.COPYFILE_EXCL);
  account=await db.integration.create({data:{...where,name:'Одноклассники · предпросмотр',type:'social',token:'synthetic-fixture-no-external-use',scopes:'[]'},select:{id:true}});
 }
 if(!fixture.channels.includes(account.id)){fixture.channels.push(account.id);fs.writeFileSync(path,JSON.stringify(fixture,null,2));}
 console.log(JSON.stringify({fixture:'Одноклассники',synthetic:true,scopes:[],existingAccountsUnchanged:true}));
})().finally(()=>db.$disconnect()).catch(error=>{console.error(error.name);process.exitCode=1;});
