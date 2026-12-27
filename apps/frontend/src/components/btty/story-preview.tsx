'use client';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {VideoOrImage} from '@gitroom/react/helpers/video.or.image';
import {RichPreview} from './content';
import {linkifiedPreviewBody} from './social-preview-body';
import {formatSocialPost} from '@gitroom/helpers/utils/social-post-format';

function StoryIcon({name}:{name:string}) {
  return <svg viewBox={name==='preview-vk-next-2'?'0 0 12 16':'0 0 24 24'} aria-hidden="true"><use href={'/btty-preview/story/icons.svg#ico-'+name}/></svg>;
}

// A read-only view of the active version. Navigation never changes media order,
// recipients, content, format or server capabilities; videos do not autoplay.
export function StoryPreview({platform,name,picture,body,format='html',media,timestamp}:{
  platform:string;name:string;picture?:string;body:string;format?:string;
  media:{id?:string;path:string}[];timestamp?:string;
}) {
  const provider=platform.startsWith('instagram')?'instagram':platform;
  const [index,setIndex]=useState(0);
  const card=useRef<HTMLElement>(null);
  const gesture=useRef({x:0,time:0,last:0});
  const start=useRef<{x:number;y:number}|null>(null);
  useEffect(()=>{
    const node=card.current;if(!node||media.length<2)return;
    const wheel=(event:WheelEvent)=>{
      if(event.ctrlKey||Math.abs(event.deltaX)<=Math.abs(event.deltaY)*1.2)return;
      event.preventDefault();
      const now=Date.now(),g=gesture.current;
      if(now-g.time>180){g.x=0;g.last=0;}
      if(g.x&&Math.sign(event.deltaX)!==Math.sign(g.x))g.x=0;
      g.time=now;
      if(g.last)return;
      g.x+=event.deltaX*(event.deltaMode===1?16:1);
      if(Math.abs(g.x)<45)return;
      const step=g.x>0?1:-1;g.x=0;g.last=now;
      setIndex(i=>Math.max(0,Math.min(media.length-1,i+step)));
    };
    node.addEventListener('wheel',wheel,{passive:false});
    return()=>node.removeEventListener('wheel',wheel);
  },[media.length]);
  const [opened,setOpened]=useState<Date>();
  const [ready,setReady]=useState(false);
  useEffect(()=>{setOpened(new Date());setReady(true);},[]);
  const html=useMemo(()=>{
    if(!ready||provider!=='telegram')return body;
    const post=formatSocialPost(body,format,'telegram');
    return linkifiedPreviewBody(post.message,post.format);
  },[body,format,provider,ready]);
  const now=timestamp&&Number.isFinite(Date.parse(timestamp))?new Date(timestamp):opened;
  const date=now?.toLocaleDateString('ru-RU',provider==='vk'?{day:'numeric',month:'short',year:'numeric'}:{day:'numeric',month:'long'}).replace(/\s*г\.$/,'');
  const selected=Math.min(index,Math.max(0,media.length-1));
  const next=()=>setIndex(i=>Math.min(media.length-1,i+1));
  const previous=()=>setIndex(i=>Math.max(0,i-1));
  const dots=media.length>1&&<div className="b-story-progress" aria-label="Кадры истории">
    {media.map((item,i)=><button key={item.id||item.path+i} type="button" aria-label={'Кадр '+(i+1)} aria-pressed={selected===i} onClick={()=>setIndex(i)}/>)}
  </div>;
  const arrows=media.length>1&&<div className="b-story-arrows">
    {selected>0&&<button type="button" className="b-story-previous" aria-label="Предыдущий кадр истории" onClick={previous}><StoryIcon name={provider==='vk'?'preview-vk-next-2':provider==='instagram'?'preview-inst-next':'arrow-right'}/></button>}
    {selected<media.length-1&&<button type="button" className="b-story-next" aria-label="Следующий кадр истории" onClick={next}><StoryIcon name={provider==='vk'?'preview-vk-next-2':provider==='instagram'?'preview-inst-next':'arrow-right'}/></button>}
  </div>;
  return <section className="b-story-stage" data-provider={provider} aria-label={'Предпросмотр Story '+(provider==='vk'?'ВКонтакте':provider==='instagram'?'Instagram':'Telegram')}>
    <div className="b-story-label">{provider==='vk'?'VKontakte':provider==='instagram'?'Instagram':'Telegram'}</div>
    <article ref={card} className="b-story-card" aria-label="История" style={{touchAction:'pan-y'}}
      onPointerDown={event=>{if((event.target as Element).closest('button,a')||media.length<2)return;start.current={x:event.clientX,y:event.clientY};event.currentTarget.setPointerCapture(event.pointerId);}}
      onPointerCancel={()=>{start.current=null;}}
      onPointerUp={event=>{const from=start.current;start.current=null;if(!from)return;const x=event.clientX-from.x,y=event.clientY-from.y;if(Math.abs(x)>40&&Math.abs(x)>Math.abs(y)*1.3)setIndex(i=>Math.max(0,Math.min(media.length-1,i+(x<0?1:-1))));}}>
      {!!media.length&&<div className="b-story-media"><VideoOrImage loading="lazy" src={media[selected].path} autoplay={false} isContain={provider==='instagram'||provider==='telegram'}/></div>}
      {arrows}
      {provider!=='telegram'&&<>
        <header className="b-story-header">
          {dots}
          <div className="b-story-header-row">
            <div className="b-story-user">
              {picture?<img className="b-story-avatar" src={picture} alt=""/>:<span className="b-story-avatar b-story-initial" aria-hidden="true">{name.slice(0,1)}</span>}
              <div className="b-story-user-info"><span className="b-story-name">{name}</span><time dateTime={now?.toISOString()}>{date}</time></div>
            </div>
            {provider==='instagram'&&<span className="b-story-play"><StoryIcon name="preview-inst-play"/></span>}
            <span className="b-story-menu"><StoryIcon name={provider==='vk'?'preview-vk-more':'preview-inst-menu'}/></span>
          </div>
        </header>
        <footer className="b-story-footer" aria-hidden="true">
          {provider==='vk'&&<span className="b-story-like"><StoryIcon name="preview-vk-like"/></span>}
          <div className="b-story-footer-row">
            <span className="b-story-reply">{provider==='vk'?<><span>Сообщение</span>...</>:'Ответьте '+name+'…'}</span>
            {provider==='instagram'&&<span className="b-story-action"><StoryIcon name="preview-inst-like"/></span>}
            <span className="b-story-action"><StoryIcon name={provider==='vk'?'preview-vk-share':'preview-inst-share'}/></span>
            {provider==='vk'&&<span className="b-story-footer-more b-story-action"><StoryIcon name="preview-vk-more"/></span>}
          </div>
        </footer>
      </>}
    </article>
    {provider==='telegram'&&!!body&&<div className="b-story-caption"><RichPreview body={html} format={ready?'html':format} telegramSpoilers/></div>}
  </section>;
}
