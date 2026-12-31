import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AccountCapabilities } from './contracts';
export const BTTY_PROVIDER_METADATA='BTTY_PROVIDER_METADATA';
export const wordpressDemoSite={
 categories:['Санитарная обрезка','Аварийные деревья','Вырубка деревьев','Дробление пней'],
 locations:['Александров','Балашиха','Одинцово'],
 geocoderAddress:true,postFormats:true,seo:true,
};
export type ValidationMedia={id:string;mime:string;byteSize:number;localPath:string};
export type ProviderMetadata=(identifier:string)=>{identifier:string;scopes:string[];validate?:(content:any,media:ValidationMedia[])=>Promise<string|null>}|null;
// Explicit adapters for inspected provider code, not a shared imaginary catalog.
// Compatibility is distinct from live authorization and media validation.
const formats:Record<string,AccountCapabilities['formats']>={
 telegram:['post','video','carousel'],vk:['post'],wordpress:['post'],
 instagram:['post','story','short_video','carousel'],'instagram-standalone':['post','story','short_video','carousel'],
 youtube:['video','short_video'],tiktok:['post','video','short_video','carousel'],'tiktok-business':['video','short_video'],
};
export const channelProjection={id:true,organizationId:true,internalId:true,name:true,picture:true,providerIdentifier:true,disabled:true,deletedAt:true,refreshNeeded:true,inBetweenSteps:true,tokenExpiration:true,scopes:true} as const;
@Injectable()
export class BttyCapabilitiesService {
 constructor(@Inject(BTTY_PROVIDER_METADATA)private readonly metadata:ProviderMetadata){}
 describe(account:any):AccountCapabilities {
  const base={platformKey:account.providerIdentifier,integrationId:account.id,providerVersion:'postiz-v2.26.4:btty-capabilities-v1',formats:[] as AccountCapabilities['formats']};
  if(account.deletedAt||account.disabled||account.refreshNeeded||account.inBetweenSteps||account.tokenExpiration&&account.tokenExpiration<new Date())return {...base,status:'UNAVAILABLE',reason:'Подключение отключено, не завершено или требует обновления.'};
  let provider:ReturnType<ProviderMetadata>;try{provider=this.metadata(account.providerIdentifier);}catch{provider=null;}
  if(!provider||provider.identifier!==account.providerIdentifier||!formats[provider.identifier])return {...base,status:'UNKNOWN',reason:'Форматы этого адаптера ещё не подтверждены.'};
  let granted:unknown;try{granted=account.scopes?JSON.parse(account.scopes):null;}catch{granted=null;}
  if(provider.scopes.length&&(!Array.isArray(granted)||provider.scopes.some(scope=>!granted.includes(scope))))return {...base,status:'UNKNOWN',reason:'Сохранённых разрешений аккаунта недостаточно для подтверждения форматов.'};
  // The current native auth record does not persist account_type. A code
  // branch for Stories alone cannot verify eligibility of a specific account.
  const unverifiedFormats:AccountCapabilities['formats']=provider.identifier.startsWith('instagram')?['story']:[];
  return {...base,status:'VERIFIED',formats:account.providerIdentifier==='telegram' && account.internalId?.startsWith('btty:telegram:') ? ['post'] : formats[provider.identifier].filter(f=>!unverifiedFormats.includes(f)),unverifiedFormats,reason:unverifiedFormats.length?'Тип аккаунта для историй не подтверждён сохранёнными данными подключения.':''};
 }
 async list(tx:Prisma.TransactionClient,org:string){
  const rows=await tx.integration.findMany({where:{organizationId:org,deletedAt:null},select:channelProjection,orderBy:{id:'asc'}});
  return rows.map(a=>{
   const telegramBot = a.providerIdentifier === 'telegram' && a.internalId.startsWith('btty:telegram:');
   const picture = telegramBot
     ? '/api/btty/v1/channels/telegram/' + encodeURIComponent(a.id) + '/avatar'
     : a.picture;
   const account={name:a.name,picture,...this.describe(a),...(telegramBot?{telegramBot:true}:{})};
   // The local demo is opt-in and scoped to one synthetic integration in this project.
   if(account.platformKey==='wordpress'&&account.status==='VERIFIED'&&a.id===process.env.BTTY_WORDPRESS_DEMO_ACCOUNT_ID)
    return {...account,wordpressSite:wordpressDemoSite};
   return account;
  });
 }
 async account(tx:Prisma.TransactionClient,org:string,id:string,platform:string){
  await tx.$queryRaw`SELECT id FROM "Integration" WHERE id=${id} AND "organizationId"=${org} FOR SHARE`;
  const account=await tx.integration.findFirst({where:{id,organizationId:org,deletedAt:null},select:channelProjection});
  if(!account||account.providerIdentifier!==platform)throw new NotFoundException();
  return this.describe(account);
 }
 async validate(platform:string,content:any,media:ValidationMedia[]){
  try{const p=this.metadata(platform);return p?.validate?await p.validate(content,media):'BTTY_PROVIDER_VALIDATION_UNAVAILABLE';}
  catch{return 'BTTY_PROVIDER_VALIDATION_FAILED';}
 }
}
