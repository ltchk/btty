import {telegramLength, telegramLimits} from '@gitroom/helpers/utils/telegram-plan';
import {countLength,textSlicer} from '@gitroom/helpers/utils/count.length';
import {formatSocialPost,supportsSocialPostLayout} from '@gitroom/helpers/utils/social-post-format';
import {threadsPreviewText} from './threads-preview-text';

export type SocialTextBudget={platform:string;limit?:number};
export const socialTextBlock=/^(address|article|aside|blockquote|div|dl|dt|dd|h[1-6]|li|ol|p|pre|section|ul)$/;
export const socialTextIgnored=new Set(['script','style','template','noscript','iframe','object','embed','svg']);

// Prefer the existing native provider metadata, including its settings-dependent
// function. A missing adapter does not invent a limit or grant compatibility.
export function socialTextLimit(platform:string,format:string,mediaCount:number,providerMaximum?:number|((settings:any)=>number),additionalSettings:any=[]):number|undefined{
 if(format==='story'&&['telegram','instagram','instagram-standalone','vk','vkontakte'].includes(platform))return undefined;
 if(platform==='max')return 4000; // Observed reference and official POST /messages.
 if(platform==='telegram' && format==='post')return telegramLimits.message;
 if(platform==='tiktok-business')return 2200; // The inspected business adapter differs from the classic UI leaf.
 let limit:number|undefined;
 try{limit=typeof providerMaximum==='function'?providerMaximum(additionalSettings):providerMaximum;}catch{return undefined;}
 return typeof limit==='number'&&Number.isFinite(limit)&&limit>0?limit:undefined;
}
export function socialTextContent(body:string,format='html',platform=''){
 if(supportsSocialPostLayout(platform))return formatSocialPost(body,format,platform).text;
 return threadsPreviewText(body,format);
}
export function socialTextCount(text:string,platform:string){return platform==='telegram' ? telegramLength(text) : countLength(platform,text);}

export function splitSocialText(text:string,limit:number,platform:string){
 if(socialTextCount(text,platform)<=limit)return {before:text,after:''};
 if(platform==='x'){
  const end=textSlicer(platform,limit,text).end+1;
  return {before:text.slice(0,end),after:text.slice(end)};
 }
 let end=0,used=0;
 for(const point of text){const size=platform==='threads'||platform==='telegram'?1:point.length;if(used+size>Math.max(0,limit))break;used+=size;end+=point.length;}
 return {before:text.slice(0,end),after:text.slice(end)};
}
export function socialTextInfo(body:string,format:string,platform:string,limit?:number){
 const text=socialTextContent(body,format,platform),count=socialTextCount(text,platform);
 return {text,count,limit,excess:limit===undefined?0:Math.max(0,count-limit)};
}
export function socialTextCounterRange(body:string,format:string,versions:{body:string;format:string;platform:string}[]):[number,number]|undefined{
 const text=socialTextContent(body,format);
 const counts=versions.filter(v=>socialTextContent(v.body,v.format)===text).map(v=>socialTextInfo(v.body,v.format,v.platform).count);
 return counts.length?[Math.min(...counts),Math.max(...counts)]:undefined;
}
