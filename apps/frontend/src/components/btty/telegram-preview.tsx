'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { PreviewPhoto } from './preview-photo';
import { RichPreview } from './content';
import { SocialLinkCard } from './social-link-preview';
import { BttyIcon } from './icons';
import { linkifiedPreviewBody as linkified } from './social-preview-body';
import { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';
export function TelegramPreview({name,body,format='html',media,settings,timestamp,views,device='mobile'}: {
  name:string;body:string;format?:string;media:{id?:string;path:string}[];
  settings?:Record<string,any>;timestamp?:string;views?:number;device?:'mobile'|'desktop';
}) {
  const [created,setCreated]=useState<Date>();
  useEffect(()=>setCreated(new Date()),[]);
  const [ratio,setRatio]=useState(1);
  const photo=media.length===1&&!hasExtension(media[0].path,'mp4')?media[0]:undefined;
  const photoWidth=Math.min(device==='mobile'?341.875:376.25,(device==='mobile'?332.5:376.25)*ratio);
  const now=timestamp&&Number.isFinite(Date.parse(timestamp))?new Date(timestamp):created;
  const html=useMemo(()=>{
    if(!created)return body;
    const post=formatSocialPost(body,format,'telegram');
    return linkified(post.message,post.format);
  },[body,format,created]);
  return <section className="b-telegram-stage" aria-label="Предпросмотр Telegram">
    <div className="b-telegram-label">Telegram</div>
    <div className="b-telegram-message-row">
      <article className="b-telegram-post" data-photo={!!photo || undefined} data-media={!!media.length || undefined} style={photo?{width:photoWidth+(device==='mobile'?2:0)}:undefined} aria-label="Публикация Telegram">
        <span className="b-telegram-tail b-telegram-tail-desktop" aria-hidden="true"><BttyIcon name="telegramTail"/></span>
        <span className="b-telegram-tail b-telegram-tail-mobile" aria-hidden="true"><BttyIcon name="telegramTailMobile"/></span>
        <header className="b-telegram-channel">{name}</header>
        {photo?<div className="b-telegram-single-photo"><PreviewPhoto src={photo.path} ratio={ratio} onRatio={setRatio}/></div>:!!media.length&&<div className="b-telegram-media" data-count={media.length}>
          {media.map((item,index)=><div className="b-telegram-media-item" key={item.id||item.path+index}><VideoOrImage src={item.path} autoplay={false}/></div>)}
        </div>}
        {!!body&&<div className="b-telegram-body"><RichPreview body={html} format={created?'html':format} telegramSpoilers/></div>}
        {!media.length&&<SocialLinkCard body={body} settings={settings}/>}
        <footer className="b-telegram-post-meta">
          <span className="b-telegram-views" title={views===undefined?'Условный счётчик в предпросмотре':'Просмотры'}>
            <span className="b-telegram-eye b-telegram-eye-desktop"><BttyIcon name="telegramView"/></span>
            <span className="b-telegram-eye b-telegram-eye-mobile"><BttyIcon name="telegramViewMobile"/></span>
            {views??1}
          </span>
          <time dateTime={now?.toISOString()}>{now?.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</time>
        </footer>
      </article>
    </div>
  </section>;
}
