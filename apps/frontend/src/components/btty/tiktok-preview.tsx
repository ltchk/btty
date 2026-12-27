'use client';
import {LimitedPreviewText} from './social-text-limit-preview';
import React,{useMemo,useState} from 'react';
import {VideoOrImage} from '@gitroom/react/helpers/video.or.image';
import {socialTextContent} from './social-text-limits';

function TiktokIcon({name}:{name:'audio'|'like'|'comment'|'bookmark'|'share'}){
 return <svg viewBox="0 0 48 48" aria-hidden="true"><use href={'/btty-preview/tiktok/icons.svg#ico-preview-tiktok-'+name}/></svg>;
}
function Avatar({name,picture}:{name:string;picture?:string}){
 return picture?<img src={picture} alt=""/>:<span className="b-tiktok-avatar-fallback">{name.trim().slice(0,2)}</span>;
}
function TiktokMedia({src,children}:{src:string;children:React.ReactNode}){
 const [ratio,setRatio]=useState(9/16);
 const dimensions=(width:number,height:number)=>{if(width>0&&height>0)setRatio(width/height);};
 return <div className="b-tiktok-media" data-landscape={ratio>1||undefined} style={{'--tt-media-ratio':ratio} as React.CSSProperties}
  onLoadCapture={event=>{const img=event.target as HTMLImageElement;if(img.tagName==='IMG')dimensions(img.naturalWidth,img.naturalHeight);}}
  onLoadedMetadataCapture={event=>{const video=event.target as HTMLVideoElement;if(video.tagName==='VIDEO')dimensions(video.videoWidth,video.videoHeight);}}>
  <VideoOrImage loading="lazy" src={src} autoplay={false} isContain/>{children}<div className="b-tiktok-progress" aria-hidden="true"/>
 </div>;
}
// All three composer formats use the observed TikTok visual. This is not a
// format conversion or permission to send; the existing server gates decide.
export function TiktokPreview({name,picture,username,body,format='html',media}:{
 name:string;picture?:string;username?:string;body:string;format?:string;media:{id?:string;path:string}[];
}){
 const text=useMemo(()=>socialTextContent(body,format,'tiktok'),[body,format]),cover=media[0];
 return <section className="b-tiktok-stage" data-empty={!cover||undefined} aria-label="Предпросмотр TikTok">
  <div className="b-tiktok-label">TikTok</div>
  {!cover?<p className="b-tiktok-fallback">Предпросмотр недоступен!</p>:<article className="b-tiktok-post" aria-label="Публикация TikTok">
   <div className="b-tiktok-body">
    <TiktokMedia key={(cover.id||'')+':'+cover.path} src={cover.path}>
     <div className="b-tiktok-overlay"><div className="b-tiktok-content">
      <header><span className="b-tiktok-name">{name}</span><span className="b-tiktok-login">{username||name}</span><span className="b-tiktok-date" aria-label="Пример даты в макете"> · 1 дн. назад</span></header>
      {!!text&&<div className="b-tiktok-caption"><LimitedPreviewText text={text}/></div>}
      <div className="b-tiktok-audio"><TiktokIcon name="audio"/><span>оригинальное аудио</span></div>
     </div></div>
    </TiktokMedia>
    <aside className="b-tiktok-actions" aria-label="Пример реакций в макете TikTok">
     <div className="b-tiktok-avatar"><Avatar name={name} picture={picture}/><span className="b-tiktok-plus" aria-hidden="true">+</span></div>
     {([['like','80'],['comment','2'],['bookmark','20'],['share','10']] as const).map(([icon,label])=><div className={'b-tiktok-action b-tiktok-action-'+icon} key={icon}><span className="b-tiktok-action-icon"><TiktokIcon name={icon}/></span><span className="b-tiktok-count">{label}</span></div>)}
     <div className="b-tiktok-disc" aria-hidden="true"><Avatar name={name} picture={picture}/></div>
    </aside>
   </div>
  </article>}
 </section>;
}
