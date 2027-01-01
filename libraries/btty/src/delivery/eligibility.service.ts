import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as path from 'path';
import { BttyCapabilitiesService } from '../content/capabilities.service';
import { revisionContent } from '../content/revision-writer';
import { telegramLength, telegramLimits } from '@gitroom/helpers/utils/telegram-plan';
import { formatSocialPost, supportsSocialPostLayout } from '@gitroom/helpers/utils/social-post-format';
// Media-bearing native settings must refer to the same frozen files as the
// approved revision; nesting cannot turn an external URL into an unbound file.
export function hasUnboundSettingsMedia(settings:any,bound:Set<string>,mediaField=false):boolean {
 if(typeof settings==='string'&&mediaField&&/^(https?:|data:|blob:|file:|\/uploads\/)/i.test(settings)){
  const match=/^https:\/\/btty-assets\.invalid\/([a-f0-9-]+)$/.exec(settings);return !match||!bound.has(match[1]);
 }
 if(Array.isArray(settings))return settings.some(v=>hasUnboundSettingsMedia(v,bound,mediaField));
 if(settings&&typeof settings==='object')return Object.entries(settings).some(([k,v])=>hasUnboundSettingsMedia(v,bound,mediaField||/cover|thumb|image|video|media/i.test(k)));
 return false;
}
@Injectable()
export class BttyPublishingEligibility {
 constructor(private readonly capabilities:BttyCapabilitiesService){}
 async check(tx:Prisma.TransactionClient,org:string,p:any){
  if(p.kind==='COMMON')return {reason:'COMMON_NOT_DELIVERABLE'};
  if(p.archived)return {reason:'PUBLICATION_ARCHIVED'};
  if(!p.integrationId)return {reason:'ACCOUNT_REQUIRED'};
  const platform=p.kind==='MASTER'?'wordpress':p.platformKey,format=p.kind==='MASTER'?'post':p.formatKey;
  let c;try{c=await this.capabilities.account(tx,org,p.integrationId,platform);}catch{return {reason:'ACCOUNT_UNAVAILABLE'};}
  const meta={integrationId:p.integrationId,providerVersion:c.providerVersion,status:c.status,format};
  if(c.status!=='VERIFIED')return {...meta,reason:'ACCOUNT_CAPABILITIES_'+c.status};
  if(!c.formats.includes(format)||c.unverifiedFormats?.includes(format))return {...meta,reason:'FORMAT_UNVERIFIED_OR_UNSUPPORTED'};
  const revision=await tx.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:org,publicationId:p.id,number:p.version}}});
  const content=revisionContent(revision),joins=await tx.bttyRevisionAsset.findMany({where:{organizationId:org,contentItemId:p.contentItemId,revisionId:revision.id},include:{assetVersion:true},orderBy:{position:'asc'}});
  const media=joins.map(j=>j.assetVersion);
  const social=p.kind==='STANDALONE' && supportsSocialPostLayout(platform);
  const body=social ? formatSocialPost(content.body,content.format,platform).text : content.body;
  const extras=platform==='telegram' && p.deliveryConfig?.mode==='TELEGRAM' && content.settings.bttyTelegram;
  if(!body.trim()&&!media.length&&!(extras?.locationPoint || extras?.poll || extras?.repost)&&!(platform==='wordpress'&&content.title.trim()))return {...meta,reason:'EMPTY_CONTENT'};
  if(social && platform==='telegram' && telegramLength(body)>telegramLimits.message)return {...meta,reason:'TELEGRAM_TEXT'};
  const images=media.filter(m=>m.mime.startsWith('image/')).length,videos=media.filter(m=>m.mime.startsWith('video/')).length;
  if(['video','short_video'].includes(format)&&(media.length!==1||videos!==1)||format==='carousel'&&(media.length<2||media.length>35)||format==='story'&&media.length!==1)return {...meta,reason:'FORMAT_MEDIA_MISMATCH'};
  if(platform.startsWith('instagram')&&(format==='post'&&(media.length!==1||images!==1)||format==='carousel'&&media.length>20))return {...meta,reason:'FORMAT_MEDIA_MISMATCH'};
  // post_type determines the native Instagram branch; it must agree with the
  // selected BTTY format. Settings are already inside the revision/target hash.
  const settings={...content.settings,...p.deliveryConfig?.providerSettings};
  if(hasUnboundSettingsMedia(settings,new Set(media.map(m=>m.id))))return {...meta,reason:'EMBEDDED_MEDIA_UNFROZEN'};
  if(platform.startsWith('instagram')&&settings.post_type!==(format==='story'?'story':'post'))return {...meta,reason:'FORMAT_SETTINGS_MISMATCH'};
  if(platform==='wordpress'&&p.kind==='MASTER')settings.title=content.title;
  // A verified bot uses its own publisher, including the compound plan and the
  // bot-specific media checks. Native Postiz validators describe another route.
  if(platform==='telegram' && p.deliveryConfig?.mode==='TELEGRAM')return {...meta,reason:null};
  const error=await this.capabilities.validate(platform,{...content,body,settings},media.map(m=>({id:m.id,mime:m.mime,byteSize:m.byteSize,localPath:path.join(process.env.BTTY_ASSET_DIRECTORY||'/btty-assets',m.storageKey)})));
  return {...meta,reason:error||null};
 }
}
