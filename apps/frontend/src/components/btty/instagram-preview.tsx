'use client';
import {LimitedPreviewText} from './social-text-limit-preview';
import React,{useEffect,useMemo,useState} from 'react';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { SliderComponent } from '@gitroom/frontend/components/third-parties/slider.component';
import { socialTextContent } from './social-text-limits';
import { FirstCommentPreview } from './social-comment-preview';
import type {PreviewLocation} from './social-location';

function InstagramIcon({name}:{name:string}){
  return <svg viewBox="0 0 24 24" aria-hidden="true"><use href={'/btty-preview/instagram/icons.svg#ico-preview-inst-'+name}/></svg>;
}

// Presentation only; revisions, validation and delivery stay in the editor.
export function InstagramFeedPreview({name,picture,body,format='html',media,timestamp,firstComment,location}:{
  name:string;picture?:string;body:string;format?:string;media:{id?:string;path:string}[];timestamp?:string;firstComment?:string;location?:PreviewLocation;
}){
  const [created,setCreated]=useState<Date>();
  const [ratio,setRatio]=useState(1);
  useEffect(()=>setCreated(new Date()),[]);
  useEffect(()=>setRatio(1),[media[0]?.path]);
  const text=useMemo(()=>socialTextContent(body,format,'instagram'),[body,format]);
  const now=timestamp&&Number.isFinite(Date.parse(timestamp))?new Date(timestamp):created;
  const date=now?.toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
  return <section className="b-inst-stage" aria-label="Предпросмотр Instagram">
    <div className="b-inst-label">Instagram</div>
    <article className="b-inst-post" aria-label="Публикация Instagram">
      <header className="b-inst-header">
        {picture?<img className="b-inst-avatar" src={picture} alt=""/>:<span className="b-inst-avatar b-inst-avatar-fallback" aria-hidden="true">{name.slice(0,1)}</span>}
        <div className="b-inst-header-body"><div className="b-inst-header-row">
          <strong className="b-inst-name">{name}</strong><span className="b-inst-dot">•</span><time className="b-inst-header-date" dateTime={now?.toISOString()}>{date}</time>
        </div>
          {location && <span className="b-inst-location">{location.name}</span>}
        </div>
        <span className="b-inst-more"><InstagramIcon name="more"/></span>
      </header>
      {!!media.length&&<div className="b-inst-media" style={{aspectRatio:ratio}} onLoadCapture={event=>{
        const image=event.target as HTMLImageElement;
        if(media.length===1&&image.tagName==='IMG'&&image.naturalWidth&&image.naturalHeight)setRatio(image.naturalWidth/image.naturalHeight);
      }}>
        <SliderComponent key={media.map(item=>item.id||item.path).join('|')} className="b-inst-slider" list={media.map((item,index)=><VideoOrImage loading="lazy" key={item.id||item.path+index} src={item.path} autoplay={false} isContain/>)}/>
      </div>}
      <div className="b-inst-body">
        <div className="b-inst-actions" aria-label="Реакции в предпросмотре">
          <span className="b-inst-actions-left"><span><InstagramIcon name="like"/></span><span><InstagramIcon name="comment"/></span><span><InstagramIcon name="share"/></span></span>
          <span className="b-inst-save"><InstagramIcon name="save"/></span>
        </div>
        {!!text&&<div className="b-inst-caption"><strong>{name}</strong>{' '}<LimitedPreviewText text={text}/></div>}
        <time className="b-inst-footer-date" dateTime={now?.toISOString()}>{date}</time>
        <FirstCommentPreview platform="instagram" name={name} picture={picture} text={firstComment} date={date}/>
        <div className="b-inst-comment" aria-hidden="true"><span>Добавьте комментарий…</span><span className="b-inst-emoji"><InstagramIcon name="emoji"/></span></div>
      </div>
    </article>
  </section>;
}
