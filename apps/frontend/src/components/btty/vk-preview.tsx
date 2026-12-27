'use client';
import React,{useEffect,useMemo,useState} from 'react';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { RichPreview } from './content';
import { linkifiedPreviewBody } from './social-preview-body';
import { socialTextContent } from './social-text-limits';
import { useSocialLinkPreviewData } from './social-link-preview';
import { PreviewPhoto } from './preview-photo';
import { FirstCommentPreview } from './social-comment-preview';
import type {PreviewLocation} from './social-location';
import {SocialToolIcon} from './social-tool-icons';

function VkIcon({name}:{name:string}){
  return <svg viewBox={name==='next'?'0 0 20 20':name==='bookmark'?'0 0 28 28':'0 0 24 24'} aria-hidden="true"><use href={'/btty-preview/vk/icons.svg#ico-preview-vk-'+name}/></svg>;
}

export function VkPreview({name,picture,body,format='html',media,settings,timestamp,children,firstComment,location,device='mobile'}:{
  name:string;picture?:string;body:string;format?:string;media:{id?:string;path:string}[];
  settings?:Record<string,any>;timestamp?:string;children?:React.ReactNode;firstComment?:string;location?:PreviewLocation;
  device?:'mobile'|'desktop';
}){
  const [created,setCreated]=useState<Date>();
  useEffect(()=>setCreated(new Date()),[]);
  const html=useMemo(()=>created?linkifiedPreviewBody(socialTextContent(body,format,'vk'),'text'):body,[body,format,created]);
  const now=timestamp&&Number.isFinite(Date.parse(timestamp))?new Date(timestamp):created;
  const date=now?`${now.getDate()} ${['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'][now.getMonth()]} ${now.getFullYear()}`:'';
  const {url,data,imageUrl,onImageError}=useSocialLinkPreviewData(body,settings);
  const domain=url?new URL(url).hostname:'';
  return <section className="b-vk-stage" aria-label="Предпросмотр ВКонтакте">
    <div className="b-vk-label">VKontakte</div>
    <article className="b-vk-post" aria-label="Публикация ВКонтакте">
      <header className="b-vk-header">
        {picture?<img className="b-vk-avatar" src={picture} alt=""/>:<span className="b-vk-avatar b-vk-avatar-fallback" aria-hidden="true">{name.slice(0,1)}</span>}
        <div className="b-vk-author">
          <span className="b-vk-name">{name}</span>
          <time className="b-vk-header-date" dateTime={now?.toISOString()}>{date}</time>
          {location && device==='desktop' && <span className="b-vk-location-header"><SocialToolIcon name="vkPin"/>{location.name}</span>}
        </div>
        <span className="b-vk-more"><VkIcon name="more"/></span>
      </header>
      <div className="b-vk-content" data-link-only={!!url&&!media.length}>
      {!!body&&<div className="b-vk-body"><RichPreview body={html} format={created?'html':format}/></div>}
      {!!media.length&&<div className="b-vk-media" data-count={media.length}>
        {media.map((item,index)=><div className="b-vk-media-item" key={item.id||item.path+index}>{hasExtension(item.path,'mp4')?<VideoOrImage src={item.path} autoplay={false} isContain/>:<PreviewPhoto src={item.path}/>}</div>)}
      </div>}
      {url&&<a className="b-vk-link" data-with-media={!!media.length} data-image={!!imageUrl} href={url} target="_blank" rel="noopener noreferrer" aria-label="Превью ссылки" aria-busy={!data}>
        {media.length?<>
          {imageUrl&&<img src={imageUrl} alt="" referrerPolicy="no-referrer" onError={onImageError}/>}
          <span><strong>{data?.title||domain}</strong><small>{domain}/</small></span>
          <VkIcon name="next"/>
        </>:<>
          {imageUrl&&<span className="b-vk-link-cover">
            <img src={imageUrl} alt="" referrerPolicy="no-referrer" onError={onImageError}/>
            <span className="b-vk-link-bookmark"><VkIcon name="bookmark"/></span>
          </span>}
          <span className="b-vk-link-caption"><strong>{data?.title||domain}</strong><small>{domain}</small></span>
        </>}
      </a>}
      </div>
      {children}
      {location && device==='mobile' && <div className="b-vk-location-widget">
        <span className="b-vk-location-icon"><SocialToolIcon name="location"/></span>
        <div><span>{location.name}</span><small>Геолокация</small></div>
        <VkIcon name="next"/>
      </div>}
      <footer className="b-vk-footer">
        <span className="b-vk-reactions" aria-label="Реакции в предпросмотре">
          <span><VkIcon name="like"/></span><span><VkIcon name="comment"/></span><span><VkIcon name="share"/></span>
        </span>
        <span className="b-vk-views" title="Условный счётчик в предпросмотре"><VkIcon name="view"/>1</span>
        <time className="b-vk-footer-date" dateTime={now?.toISOString()}>{date}</time>
      </footer>
      <FirstCommentPreview platform="vk" name={name} picture={picture} text={firstComment} date={date}/>
    </article>
  </section>;
}
