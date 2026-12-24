import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { JSDOM } from 'jsdom';
import sharp from 'sharp';
import { ssrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import { isBlockedIp } from '@gitroom/nestjs-libraries/dtos/webhooks/webhook.url.validator';

const TTL=10*60*1000,MAX_HTML=2*1024*1024,MAX_IMAGE=3*1024*1024;
type Metadata={url:string;title?:string;description?:string;imageId?:string;status:'ready'|'unavailable'};
type Entry={org:string;expires:number;data:Metadata;image?:Buffer};
const entries=new Map<string,Entry>(),rates=new Map<string,{at:number;count:number}>();
let active=0;
export function previewUrl(raw:string,base?:string):URL {
 const url=new URL(raw,base),host=url.hostname.replace(/^\[|\]$/g,'').toLowerCase();
 if(raw.length>2048||!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||(isIP(host)&&isBlockedIp(host)))throw new Error('URL_NOT_PUBLIC');
 url.hash='';return url;
}
async function boundedFetch(url:URL,signal:AbortSignal,max:number,kind:'html'|'image'){
 for(let hop=0;hop<=3;hop++){
  const response=await fetch(url,{
   redirect:'manual',signal,
   // Mandatory pinned-DNS protection, irrespective of deployment opt-out.
   // @ts-ignore undici dispatcher is not part of lib.dom RequestInit
   dispatcher:ssrfSafeDispatcher,
   headers:{Accept:kind==='html'?'text/html,application/xhtml+xml':'image/jpeg,image/png,image/webp,image/avif','User-Agent':'BttyLinkPreview/1.0'},
  });
  if([301,302,303,307,308].includes(response.status)){
   const location=response.headers.get('location');await response.body?.cancel();
   if(!location||hop===3)throw new Error('REDIRECT_LIMIT');
   url=previewUrl(location,url.href);continue;
  }
  const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(!response.ok||Number(response.headers.get('content-length'))>max||!(kind==='html'?['text/html','application/xhtml+xml']:['image/jpeg','image/png','image/webp','image/avif']).includes(type)){
   await response.body?.cancel();throw new Error('UNSUPPORTED_RESPONSE');
  }
  const reader=response.body?.getReader();if(!reader)throw new Error('EMPTY_RESPONSE');
  const chunks:Buffer[]=[];let size=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw new Error('RESPONSE_TOO_LARGE');chunks.push(Buffer.from(value));}}
  finally{await reader.cancel().catch(()=>{});}
  return {bytes:Buffer.concat(chunks),url};
 }
 throw new Error('REDIRECT_LIMIT');
}
function prune(){for(const [key,value]of entries)if(value.expires<Date.now())entries.delete(key);while(entries.size>=32)entries.delete(entries.keys().next().value!);while(rates.size>256)rates.delete(rates.keys().next().value!);}
export function previewImage(org:string,id:string):Buffer|undefined{
 for(const row of entries.values())if(row.org===org&&row.expires>Date.now()&&row.data.imageId===id)return row.image;
 return undefined;
}
export async function linkMetadata(org:string,raw:string):Promise<Metadata>{
 const url=previewUrl(raw);prune();const key=JSON.stringify([org,url.href]),cached=entries.get(key);
 if(cached)return cached.data;
 const now=Date.now(),rate=rates.get(org);
 if(active>=2||(rate&&now-rate.at<60000&&rate.count>=12))throw new Error('RATE_LIMIT');
 rates.set(org,rate&&now-rate.at<60000?{...rate,count:rate.count+1}:{at:now,count:1});
 active++;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 const data:Metadata={url:url.href,status:'unavailable'};let image:Buffer|undefined;
 try {
  const page=await boundedFetch(url,controller.signal,MAX_HTML,'html');
  const dom=new JSDOM(page.bytes.toString('utf8')); // scripts/resources never enabled
  let imageUrl:string|undefined;
  try{
   const doc=dom.window.document;
   const meta=(...names:string[])=>{for(const name of names){const value=Array.from(doc.querySelectorAll('meta')).find(e=>e.getAttribute('property')===name||e.getAttribute('name')===name)?.getAttribute('content')?.trim();if(value)return value;}return '';};
   data.title=(meta('og:title','twitter:title')||doc.title).replace(/\s+/g,' ').trim().slice(0,300)||undefined;
   data.description=meta('og:description','twitter:description','description').replace(/\s+/g,' ').trim().slice(0,1000)||undefined;
   const candidate=meta('og:image:secure_url','og:image','twitter:image','twitter:image:src');
   if(candidate){try{imageUrl=previewUrl(candidate,page.url.href).href;}catch{}}
   data.status='ready';
  }finally{dom.window.close();}
  if(imageUrl){try{
   const photo=await boundedFetch(new URL(imageUrl),controller.signal,MAX_IMAGE,'image');
   const bytes=photo.bytes;
   const raster=(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')||(bytes.toString('ascii',4,8)==='ftyp'&&['avif','avis'].includes(bytes.toString('ascii',8,12)));
   if(!raster)throw new Error('UNSUPPORTED_IMAGE');
   const normalized=await sharp(photo.bytes,{limitInputPixels:16000000,animated:false}).rotate().resize({width:1000,height:1000,fit:'inside',withoutEnlargement:true}).webp({quality:75}).toBuffer();
   if(normalized.length<=512*1024){image=normalized;data.imageId=randomUUID();}
  }catch{/* Valid text metadata remains useful without an available image. */}}
 }catch{/* Unavailable sites remain ordinary links; never fabricate metadata. */}
 finally{clearTimeout(timer);active--;}
 entries.set(key,{org,expires:Date.now()+(data.status==='ready'?TTL:30000),data,image});
 return data;
}
