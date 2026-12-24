'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { RichPreview } from './content';
import { SocialLinkCard } from './social-link-preview';
import { BttyIcon } from './icons';

// Presentation only: a detached document is linkified and passed to the existing
// safe React renderer. Neither editor HTML nor the material snapshot is changed.
function linkified(body:string,format:string){
  const doc=new DOMParser().parseFromString(format==='html'?body:'','text/html');
  if(format!=='html')doc.body.textContent=body;
  const walker=doc.createTreeWalker(doc.body,4),nodes:Node[]=[];let node:Node|null;
  while((node=walker.nextNode()))nodes.push(node);
  for(const node of nodes){
    if(node.parentElement?.closest('a,code,pre,script,style,textarea'))continue;
    const text=node.textContent||'',matches=Array.from(text.matchAll(/https?:\/\/[^\s<>"']+/gi));
    if(!matches.length)continue;
    const fragment=doc.createDocumentFragment();let offset=0;
    for(const match of matches){
      const raw=match[0].replace(/[.,;!]+$/,'');
      let url:URL;try{url=new URL(raw);if(url.username||url.password)continue;}catch{continue;}
      fragment.append(doc.createTextNode(text.slice(offset,match.index)));
      const anchor=doc.createElement('a');anchor.href=url.href;anchor.textContent=raw;fragment.append(anchor);
      offset=match.index!+raw.length;
    }
    fragment.append(doc.createTextNode(text.slice(offset)));node.parentNode?.replaceChild(fragment,node);
  }
  return doc.body.innerHTML;
}
export function TelegramPreview({name,body,format='html',media,settings,timestamp,views}: {
  name:string;body:string;format?:string;media:{id?:string;path:string}[];
  settings?:Record<string,any>;timestamp?:string;views?:number;
}) {
  const [created,setCreated]=useState<Date>();
  useEffect(()=>setCreated(new Date()),[]);
  const now=timestamp&&Number.isFinite(Date.parse(timestamp))?new Date(timestamp):created;
  const html=useMemo(()=>created?linkified(body,format):body,[body,format,created]);
  return <section className="b-telegram-stage" aria-label="Предпросмотр Telegram">
    <div className="b-telegram-label">Telegram</div>
    <div className="b-telegram-message-row">
      <article className="b-telegram-post" aria-label="Публикация Telegram">
        <span className="b-telegram-tail b-telegram-tail-desktop" aria-hidden="true"><BttyIcon name="telegramTail"/></span>
        <span className="b-telegram-tail b-telegram-tail-mobile" aria-hidden="true"><BttyIcon name="telegramTailMobile"/></span>
        <header className="b-telegram-channel">{name}</header>
        {!!media.length&&<div className="b-telegram-media" data-count={media.length}>
          {media.map((item,index)=><div className="b-telegram-media-item" key={item.id||item.path+index}><VideoOrImage src={item.path} autoplay={false}/></div>)}
        </div>}
        {!!body&&<div className="b-telegram-body"><RichPreview body={html} format={created?'html':format} telegramSpoilers/></div>}
        {!media.length&&<SocialLinkCard body={body} settings={settings}/>}
        <footer className="b-telegram-post-meta">
          <span className="b-telegram-views" title={views===undefined?'Просмотры появятся после публикации':'Просмотры'}>
            <span className="b-telegram-eye b-telegram-eye-desktop"><BttyIcon name="telegramView"/></span>
            <span className="b-telegram-eye b-telegram-eye-mobile"><BttyIcon name="telegramViewMobile"/></span>
            {views===undefined?'—':views}
          </span>
          <time dateTime={now?.toISOString()}>{now?.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</time>
        </footer>
      </article>
    </div>
  </section>;
}
