'use client';
import React,{useMemo} from 'react';
import {VideoOrImage} from '@gitroom/react/helpers/video.or.image';
import {threadsPreviewParts} from './threads-preview-text';

// Threads uses the same compact generic card in both reference device modes.
// This renderer only reads the active version; it has no publishing actions.
export function ThreadsPreview({name,picture,body,format='html',media}:{
  name:string;picture?:string;body:string;format?:string;media:{id?:string;path:string}[];
}){
  const {text,before,after}=useMemo(()=>threadsPreviewParts(body,format),[body,format]);
  return <section className="b-threads-stage" aria-label="Предпросмотр Threads">
    <div className="b-threads-label">Threads</div>
    <article className="b-threads-post" aria-label="Публикация Threads">
      <header className="b-threads-header">
        {picture?<img className="b-threads-avatar" src={picture} alt=""/>:<span className="b-threads-avatar b-threads-avatar-fallback" aria-hidden="true">{name.trim().slice(0,2)}</span>}
        <span className="b-threads-name">{name}</span>
        <span className="b-threads-more" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6.498 11.997c0-.275-.225-.5-.5-.497-.276 0-.5.225-.5.5s.224.5.5.5c.275 0 .5-.225.5-.503M12.5 11.997c0-.275-.225-.5-.5-.497-.275 0-.5.225-.5.5s.225.5.5.5.5-.225.5-.503M18.503 11.997c0-.275-.225-.5-.5-.497-.276 0-.5.225-.5.5s.224.5.5.5c.275 0 .5-.225.5-.503" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
      </header>
      {!!text&&<div className="b-threads-body">{before}{after&&<span className="b-threads-overflow">{after}</span>}</div>}
      {!!media.length&&<div className="b-threads-media" data-count={media.length}>
        {media.map((item,index)=><div className="b-threads-media-item" key={item.id||item.path+index}><VideoOrImage src={item.path} autoplay={false}/></div>)}
      </div>}
    </article>
  </section>;
}
