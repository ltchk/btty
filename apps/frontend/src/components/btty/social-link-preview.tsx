'use client';
import React, {useEffect,useState} from 'react';
import {useBtty} from './api';
import {useVariables} from '@gitroom/react/helpers/variable.context';
import { BttyIcon } from './icons';
import {postUrl} from './social-versions';

// Parse only the editor's local document. Never request arbitrary remote URLs.
export function socialLinks(body:string):string[] {
  if(typeof DOMParser==='undefined')return [];
  const doc=new DOMParser().parseFromString(body,'text/html'), links:string[]=[];
  const add=(raw:string)=>{try {const url=new URL(raw);if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&!links.includes(url.href))links.push(url.href);}catch{}};
  const walk=(node:Node)=>{
    if(node.nodeType===1){const element=node as Element;if(element.tagName==='A'){add(element.getAttribute('href')||'');return;}}
    if(node.nodeType===3){for(const match of (node.textContent||'').matchAll(/https?:\/\/[^\s<>"']+/gi))add(match[0].replace(/[.,;!]+$/,''));}
    for(const child of Array.from(node.childNodes))walk(child);
  };
  walk(doc.body);return links;
}
export function socialLinkState(body:string,settings:Record<string,any>|undefined){
  const attached=postUrl(settings?.bttyTelegram?.link || '') || typeof settings?.bttyAttachedLink==='string' && postUrl(settings.bttyAttachedLink);
  if (attached) return {urls:[attached],url:attached,enabled:true};
  const urls=socialLinks(body), preference=settings?.bttyLinkPreview;
  const url=urls.includes(preference?.url)?preference.url:urls[0];
  return {urls,url,enabled:preference?.enabled!==false};
}
export function SocialLinkControl({body,settings,disabled,onChange,telegram}:{telegram?:boolean;body:string;settings?:Record<string,any>;disabled:boolean;onChange:(settings:Record<string,any>)=>void}){
  const {urls,url,enabled}=socialLinkState(body,settings);
  if(!url)return null;
  const preference=settings?.bttyLinkPreview;
  const change=(enabled:boolean,nextUrl=url,options:Record<string,unknown>={})=>
    onChange({...settings,bttyLinkPreview:{...preference,enabled,url:nextUrl,...options}});
  if(!enabled)return <button className="b-social-link-restore" type="button" disabled={disabled} onClick={()=>change(true)}><BttyIcon name="link"/>Показать превью ссылки</button>;
  return <section className="b-social-link-control" aria-label="Превью ссылки">
    <header><strong>Ссылка</strong><button type="button" disabled={disabled} title="Убрать превью ссылки, сохранив ссылку в тексте" aria-label="Убрать превью ссылки" onClick={()=>change(false)}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></button></header>
    <div className="b-social-link-address">{urls.length>1?<select aria-label="Ссылка для предпросмотра" disabled={disabled} value={url} onChange={event=>change(true,event.target.value)}>{urls.map(value=><option key={value} value={value}>{value}</option>)}</select>:<span title={url}>{url}</span>}</div>
    {telegram && <div className="b-social-link-options">
      <select aria-label="Расположение карточки" disabled={disabled} value={preference?.above?'above':'below'}
        onChange={event=>change(true,url,{above:event.target.value==='above'})}>
        <option value="below">Под текстом</option><option value="above">Над текстом</option>
      </select>
      <select aria-label="Размер изображения" disabled={disabled} value={preference?.size || ''}
        onChange={event=>change(true,url,{size:event.target.value||undefined})}>
        <option value="">Автоматически</option><option value="small">Маленькое изображение</option>
        <option value="large">Большое изображение</option>
      </select>
    </div>}
  </section>;
}
export function useSocialLinkPreviewData(body:string,settings?:Record<string,any>){
  const {url,enabled}=socialLinkState(body,settings);
  const {request}=useBtty(),{backendUrl}=useVariables();
  const [result,setResult]=useState<any>();
  const [failedImage,setFailedImage]=useState('');
  useEffect(()=>{
    let live=true;setResult(undefined);setFailedImage('');
    if(!url||!enabled)return;
    const timer=setTimeout(()=>{request('/link-preview','POST',{url}).then(data=>{if(live)setResult({forUrl:url,...data});}).catch(()=>{if(live)setResult({forUrl:url,status:'unavailable'});});},500);
    return ()=>{live=false;clearTimeout(timer);};
  },[url,enabled,request]);
  const data=result?.forUrl===url?result:undefined;
  return {url:enabled?url:undefined,data,imageUrl:data?.imageId&&failedImage!==data.imageId?backendUrl+'/btty/v1/link-preview/images/'+data.imageId:undefined,onImageError:()=>setFailedImage(data?.imageId)};
}
export function SocialLinkCard({body,settings}:{body:string;settings?:Record<string,any>}){
  const {url,data,imageUrl,onImageError}=useSocialLinkPreviewData(body,settings);
  if(!url)return null;
  return <div className="b-social-link-card" data-size={settings?.bttyLinkPreview?.size} aria-label="Превью ссылки" aria-busy={!data}>
    <strong>{new URL(url).hostname}</strong>
    {data?.title&&<b className="b-social-link-title">{data.title}</b>}
    {data?.description&&<p className="b-social-link-description">{data.description}</p>}
    {!data?.title&&!data?.description&&<span>{url}</span>}
    {imageUrl&&<img className="b-social-link-image" src={imageUrl} alt="" referrerPolicy="no-referrer" onError={onImageError}/>}
  </div>;
}
