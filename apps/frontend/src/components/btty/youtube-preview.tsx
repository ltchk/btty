'use client';
import {LimitedPreviewText} from './social-text-limit-preview';
import React,{useMemo,useState} from 'react';
import {VideoOrImage} from '@gitroom/react/helpers/video.or.image';
import {socialTextContent} from './social-text-limits';

export function youtubeDuration(value:number):string|undefined {
  if(!Number.isFinite(value)||value<0)return undefined;
  const seconds=Math.floor(value),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;
  return hours?`${hours}:${String(minutes).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`:`${minutes}:${String(seconds%60).padStart(2,'0')}`;
}
function YoutubeIcon({name}:{name:'verified'|'menu'|'like'|'comment'|'share'}){
  return <svg viewBox="0 0 24 24" aria-hidden="true"><use href={'/btty-preview/youtube/icons.svg#ico-preview-yt-'+name}/></svg>;
}
function YoutubeCover({src}:{src?:string}){
  const [duration,setDuration]=useState<string>();
  return <div className="b-youtube-media" onLoadedMetadataCapture={event=>{
    const video=event.target as HTMLVideoElement;
    if(video.tagName==='VIDEO')setDuration(youtubeDuration(video.duration));
  }}>
    {src&&<VideoOrImage loading="lazy" src={src} autoplay={false}/>}
    {duration&&<span className="b-youtube-duration">{duration}</span>}
  </div>;
}
// Presentation only: title is the native YouTube settings.title; body remains
// the description. Neither device mode nor media metadata writes a revision.
export function YoutubeFeedPreview({name,picture,title,body,format='html',media}:{
  name:string;picture?:string;title?:string;body:string;format?:string;media:{id?:string;path:string}[];
}){
  const text=useMemo(()=>socialTextContent(body,format,'youtube'),[body,format]);
  const cover=media[0];
  return <section className="b-youtube-stage" aria-label="Предпросмотр YouTube">
    <div className="b-youtube-label">YouTube</div>
    <article className="b-youtube-post" aria-label="Публикация YouTube">
      <div className="b-youtube-row">
        <YoutubeCover key={(cover?.id||'')+':'+(cover?.path||'')} src={cover?.path}/>
        <div className="b-youtube-body">
          {picture?<img className="b-youtube-avatar" src={picture} alt=""/>:<span className="b-youtube-avatar b-youtube-avatar-fallback" aria-hidden="true">{name.trim().slice(0,2)}</span>}
          <div className="b-youtube-content">
            {typeof title==='string'&&title&&<div className="b-youtube-title">{title}</div>}
            <div className="b-youtube-info">
              <div className="b-youtube-account"><span className="b-youtube-name">{name}</span><span className="b-youtube-verified"><YoutubeIcon name="verified"/></span></div>
              <span className="b-youtube-example-stats" aria-label="Пример статистики в макете YouTube"><span className="b-youtube-views">41 тыс. просмотров</span><span className="b-youtube-dot">•</span><span>1 день назад</span></span>
            </div>
          </div>
          <span className="b-youtube-menu" aria-hidden="true"><YoutubeIcon name="menu"/></span>
        </div>
      </div>
    </article>
    {!!text&&<div className="b-youtube-description"><LimitedPreviewText text={text}/></div>}
  </section>;
}

export function youtubeMediaIssues(media:{path:string}[],format:string){
  return media.length>1?[{tone:'danger' as const,message:'Вы можете добавить не более 1 медиафайла для публикации в YouTube'+(format==='short_video'?' Shorts':'')+'.'}]:[];
}
function ShortsAvatar({name,picture}:{name:string;picture?:string}){
  return <span className="b-youtube-short-avatar">{picture?<img src={picture} alt=""/>:<span>{name.trim().slice(0,2)}</span>}<small>Shorts</small></span>;
}
export function YoutubeShortsPreview({name,picture,title,body,format='html',media}:{
  name:string;picture?:string;title?:string;body:string;format?:string;media:{id?:string;path:string}[];
}){
  const text=useMemo(()=>socialTextContent(body,format,'youtube'),[body,format]);
  return <section className="b-youtube-stage" aria-label="Предпросмотр YouTube Shorts">
    <div className="b-youtube-label">YouTube</div>
    <article className="b-youtube-shorts" aria-label="Публикация YouTube Shorts">
      <div className="b-youtube-short-body">
        <div className="b-youtube-short-media">
          {media[0]&&<VideoOrImage loading="lazy" src={media[0].path} autoplay={false} isContain/>}
          <div className="b-youtube-short-overlay">
            <header><ShortsAvatar name={name} picture={picture}/><strong>@{name.replace(/^@/,'').replace(/\s+/g,'')}</strong></header>
            {typeof title==='string'&&title&&<div className="b-youtube-short-title">{title}</div>}
          </div>
        </div>
        <aside className="b-youtube-short-actions" aria-label="Пример реакций в макете YouTube Shorts">
          {[['like','80'],['like','Не нравится'],['comment','2'],['share','Поделиться'],['menu','']].map(([icon,label],index)=><div className="b-youtube-short-action" key={index}><span className={'b-youtube-short-icon'+(index===1?' b-youtube-short-dislike':'')}><YoutubeIcon name={icon as 'like'|'comment'|'share'|'menu'}/></span>{label&&<span className="b-youtube-short-action-label">{label}</span>}</div>)}
          <ShortsAvatar name={name} picture={picture}/>
        </aside>
      </div>
    </article>
    {!!text&&<div className="b-youtube-description"><LimitedPreviewText text={text}/></div>}
  </section>;
}
