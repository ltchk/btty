// Isolated database fixtures only. Login remains the normal Postiz login/JWT path.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {randomUUID}=require('node:crypto');
assert.equal(process.env.BTTY_STAGE6_ISOLATED,'1');
assert.equal(new URL(process.env.DATABASE_URL).pathname,'/stage6_acceptance');
const {PrismaClient}=require('/app/node_modules/@prisma/client');
const {IntegrationManager}=require('/app/apps/backend/dist/libraries/nestjs-libraries/src/integrations/integration.manager');
const {nativeProviderMetadata}=require('/app/apps/backend/dist/libraries/btty/src/content/native-validation');
const db=new PrismaClient();
(async()=>{
 const input=JSON.parse(fs.readFileSync(0,'utf8'));
 const template=await db.user.findUniqueOrThrow({where:{email_providerName:{email:input.email,providerName:'LOCAL'}}});
 assert(template.password&&template.activated);
 const org=await db.organization.create({data:{name:'Stage 6 · изолированная приёмка'}});
 const foreign=await db.organization.create({data:{name:'Stage 6 · второй проект'}});
 const actor=await db.user.create({data:{email:randomUUID()+'@stage6.btty.invalid',password:template.password,name:'Проверка',providerName:'LOCAL',activated:true,timezone:0,timezoneName:'Europe/Moscow'}});
 const reader=await db.user.create({data:{email:randomUUID()+'@stage6.btty.invalid',password:template.password,name:'Наблюдатель',providerName:'LOCAL',activated:true,timezone:0}});
 await db.userOrganization.createMany({data:[{organizationId:org.id,userId:actor.id,role:'SUPERADMIN'},{organizationId:foreign.id,userId:actor.id,role:'ADMIN'},{organizationId:org.id,userId:reader.id,role:'USER'}]});
 const manager=new IntegrationManager(),channels=[];
 for(const [provider,name] of [['telegram','Тест · один'],['telegram','Тест · два'],['telegram','Тест · три'],['wordpress','Тест · статья']]){
  const meta=nativeProviderMetadata(manager.getSocialIntegration(provider));
  channels.push(await db.integration.create({data:{organizationId:org.id,internalId:randomUUID(),name,providerIdentifier:provider,type:'social',token:'synthetic-no-external-use',scopes:JSON.stringify(meta.scopes||[])}}));
 }
 fs.writeFileSync('/stage6-report/fixtures.json',JSON.stringify({org:org.id,foreign:foreign.id,actor:{id:actor.id,email:actor.email},reader:{id:reader.id,email:reader.email},channels:channels.map(x=>({id:x.id,provider:x.providerIdentifier}))},null,2));
 console.log('Isolated fixture accounts created; authentication issuer unchanged; credentials not exported');
})().then(()=>db.$disconnect()).then(()=>process.exit(0)).catch(async()=>{console.error('Isolated fixture setup failed; inspect private diagnostics');await db.$disconnect();process.exit(1);});
