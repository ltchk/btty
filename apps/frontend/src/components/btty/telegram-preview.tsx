'use client';
import './telegram-preview.css';
import React, { useEffect, useMemo, useState } from 'react';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { PreviewPhoto } from './preview-photo';
import { RichPreview } from './content';
import { SocialLinkCard } from './social-link-preview';
import { BttyIcon } from './icons';
import { linkifiedPreviewBody as linkified } from './social-preview-body';
import {telegramPlan,telegramButtons,telegramIssues,type TelegramMedia,type TelegramExtras} from '@gitroom/helpers/utils/telegram-plan';
import { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';
import {SocialPollPreview} from './social-poll';
import type {SocialPoll} from './social-versions';
import {LocationMap, type PreviewLocation} from './social-location';
import {SocialToolIcon} from './social-tool-icons';
import {documentSize,type PostDocument} from './post-document';

type PreviewMedia = {id?:string;path:string;poster?:string;document?:PostDocument;fileInfo?:PostDocument;mime?:string;inspection?:TelegramMedia};
export function telegramFile(file:PreviewMedia): TelegramMedia {
  const name = file.document?.name || file.fileInfo?.name || file.path.split(/[?#]/)[0];
  const mime = file.mime || (file.document ? 'application/pdf'
    : /\.mp4$/i.test(name) ? 'video/mp4' : /\.webp$/i.test(name) ? 'image/webp'
    : /\.gif$/i.test(name) ? 'image/gif' : /\.png$/i.test(name) ? 'image/png' : 'image/jpeg');
  return {mime,byteSize:(file.document || file.fileInfo)?.byteSize,...file.inspection};
}

function durationLabel(seconds:number) {
  const full=Math.floor(seconds);
  return Math.floor(full/60)+':'+String(full%60).padStart(2,'0');
}

function VideoPlayer({file,note=false,animation=false}:{file:PreviewMedia;note?:boolean;animation?:boolean}) {
  const video=React.useRef<HTMLVideoElement>(null);
  const [duration,setDuration]=useState(file.inspection?.duration);
  const [playing,setPlaying]=useState(false);
  return <div className="b-telegram-video" data-note={note}>
    <video src={file.path} poster={file.poster} playsInline ref={video} preload="metadata"
      aria-label={note?'Видеокружок':animation?'Анимация':'Видео'} autoPlay={animation} loop={animation} muted={animation}
      onLoadedMetadata={event=>setDuration(event.currentTarget.duration)}
      onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
      onClick={()=>{if (video.current?.paused) void video.current.play().catch(()=>{}); else video.current?.pause();}}/>
    {duration && Number.isFinite(duration) && <small>{durationLabel(duration)}</small>}
    <button type="button" aria-label={playing?'Пауза':'Воспроизвести видео'} aria-pressed={playing}
      onClick={()=>{if(playing) video.current?.pause(); else void video.current?.play().catch(()=>{});}}>
      {playing?'Ⅱ':'▶'}
    </button>
  </div>;
}

function AudioPlayer({file,voice=false,asFile=false}:{file:PreviewMedia;voice?:boolean;asFile?:boolean}) {
  const audio=React.useRef<HTMLAudioElement>(null);
  const [playing,setPlaying]=useState(false);
  const [elapsed,setElapsed]=useState(0);
  const [duration,setDuration]=useState(file.inspection?.duration || 0);
  const [failed,setFailed]=useState(false);
  const title=voice?'Голосовое сообщение':asFile ? file.fileInfo?.name || 'Аудиозапись' :
    file.inspection?.title || file.fileInfo?.name || 'Аудиозапись';
  return <div className="b-telegram-audio">
    <audio ref={audio} src={file.path} preload="metadata" onDurationChange={e=>{
      const value=e.currentTarget.duration;
      if (Number.isFinite(value) && value>0) setDuration(value);
    }}
      onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>setFailed(true)}
      onTimeUpdate={e=>setElapsed(e.currentTarget.currentTime)}/>
    <button type="button" aria-label={playing?'Пауза':'Прослушать '+title} disabled={failed}
      onClick={()=>{if(playing)audio.current?.pause();else void audio.current?.play().catch(()=>setFailed(true));}}>
      {!voice && file.inspection?.artwork && <img alt="" src={file.inspection.artwork}/>}
      <span>{playing?'Ⅱ':'▶'}</span>
    </button>
    <div><strong>{title}</strong>
      {!voice && <span>{file.inspection?.performer}{asFile && file.inspection?.title && ' · '+file.inspection.title}</span>}
      {duration>0 && Number.isFinite(duration) && <input type="range" min={0} max={duration} step="0.01"
        value={elapsed} aria-label="Позиция воспроизведения" onChange={e=>{
          if (audio.current) audio.current.currentTime=Number(e.target.value);
        }}/>}
      <small>{failed?'Формат недоступен для воспроизведения':playing || duration>0 ? durationLabel(playing?elapsed:duration) : '—'}
        {file.fileInfo && ' · '+documentSize(file.fileInfo.byteSize)}</small>
    </div>
    <a download={file.fileInfo?.name} href={file.path} aria-label="Скачать аудио"><SocialToolIcon name="download"/></a>
  </div>;
}

function albumRows(ratios:number[]) {
  const count=ratios.length;
  if (count===2) return ratios.every(ratio=>ratio>1.4) ? [1,1] : [2];
  if (count===3) return [1,2];
  if (count===4) return ratios[0]>1.35 ? [1,3] : [2,2];
  // Keep the original order and avoid an orphan thumbnail at the end.
  const rows=Math.ceil(count/3);
  return Array.from({length:rows},(_,i)=>Math.floor(count/rows)+(i<count%rows?1:0));
}

function TelegramAlbum({media}:{media:PreviewMedia[]}) {
  const [dimensions,setDimensions]=useState<Record<string,number>>({});
  const ratios=media.map(file=>dimensions[file.path] || 1);
  const tall=media.length===3 && ratios[0]<.8;
  const measure=(event:React.SyntheticEvent)=>{
    const element=event.target;
    if (!(element instanceof HTMLImageElement || element instanceof HTMLVideoElement)) return;
    const path=element.getAttribute('src');
    const ratio=element instanceof HTMLImageElement ? element.naturalWidth/element.naturalHeight : element.videoWidth/element.videoHeight;
    if (path && ratio>0 && Number.isFinite(ratio))
      setDimensions(old=>old[path]===ratio ? old : {...old,[path]:ratio});
  };
  const tile=(file:PreviewMedia)=><div className="b-telegram-media-item" key={file.id||file.path}>
    {telegramFile(file).mime.startsWith('video/') ? <VideoPlayer file={file}/> : telegramFile(file).mime==='image/gif'
      ? <img src={file.path} alt="Анимация"/> : <VideoOrImage loading="lazy" src={file.path} autoplay={false}/>}
  </div>;
  let start=0;
  return <div className="b-telegram-media" data-count={media.length} data-tall={tall}
    onLoadCapture={measure} onLoadedMetadataCapture={measure}>
    {tall ? media.map(tile) : albumRows(ratios).map((count,index)=>{
      const files=media.slice(start,start+count);
      const widths=ratios.slice(start,start+count).map(value=>Math.max(.7,Math.min(value,1.8)));
      start+=count;
      const equal=media.length===3 && widths.every(value=>value>=.85 && value<=1.2);
      const aspectRatio=equal ? (index===0 ? 1.2 : 2.323) : widths.reduce((sum,value)=>sum+value,0);
      const columns=widths.map(value=>'minmax(0,'+(equal?1:value)+'fr)').join(' ');
      return <div className="b-telegram-media-row" key={index} style={{aspectRatio,gridTemplateColumns:columns}}>
        {files.map(tile)}
      </div>;
    })}
  </div>;
}

function DocumentList({media,caption}:{media:PreviewMedia[];caption:React.ReactNode}) {
  return <div className="b-telegram-files">
    {media.map((item,index)=>{
      const {id,path,document,fileInfo}=item;
      const mime=telegramFile(item).mime;
      const thumbnail=mime.startsWith('image/') || mime.startsWith('video/');
      const file=document || fileInfo;
      const name=file?.name || (hasExtension(path,'mp4') ? 'video.mp4' : 'photo.jpg');
      return <React.Fragment key={id||path}>
        {mime.startsWith('audio/') ? <AudioPlayer file={item} asFile/> :
        <a className="b-telegram-file" href={path} download={name} title={name}>
          <span data-thumbnail={thumbnail}>
            {thumbnail && (mime.startsWith('video/') ? <video src={path} muted preload="metadata"/> : <img src={path} alt="" loading="lazy"/>)}
            <span><SocialToolIcon name="download"/></span>
          </span>
          <div><strong>{name}</strong>{file && <small>{documentSize(file.byteSize)}</small>}</div>
        </a>}
        {index===0 && caption}
      </React.Fragment>;
    })}
  </div>;
}
export function TelegramPreview({name,body,format='html',media,settings,timestamp,views,device='mobile',poll,location,children}: {
  name:string;body:string;format?:string;media:PreviewMedia[];
  settings?:Record<string,any>;timestamp?:string;views?:number|null;device?:'mobile'|'desktop';
  poll?:SocialPoll;location?:PreviewLocation;children?:React.ReactNode;
}) {
  const [created,setCreated]=useState<Date>();
  useEffect(()=>setCreated(new Date()),[]);
  const [ratio,setRatio]=useState(1);
  const post=useMemo(()=>formatSocialPost(body,format,'telegram'),[body,format]);
  const extras=settings?.bttyTelegram as TelegramExtras|undefined;
  const buttons=telegramButtons(extras?.button);
  poll=poll || extras?.poll;
  location=location || (extras?.location && extras.locationPoint ? {name:extras.location,point:{zoom:14,...extras.locationPoint}} : undefined);
  const plan=telegramPlan(media.map(telegramFile),post.text,settings);
  const keyboardStep=plan.steps.find(step=>step.method==='sendMessage') || plan.steps[0];
  const asFiles=plan.documents;
  const photoWidth=Math.min(device==='mobile'?341.875:376.25,(device==='mobile'?332.5:376.25)*ratio);
  const now=timestamp&&Number.isFinite(Date.parse(timestamp))?new Date(timestamp):created;
  const html=useMemo(()=>{
    if(!created)return body;
    return linkified(post.message,post.format);
  },[body,post,created]);
  const meta = <footer className="b-telegram-post-meta">
    {views!==null && <span className="b-telegram-views" title={views===undefined?'Условный счётчик в предпросмотре':'Просмотры'}>
      <span className="b-telegram-eye b-telegram-eye-desktop"><BttyIcon name="telegramView"/></span>
      <span className="b-telegram-eye b-telegram-eye-mobile"><BttyIcon name="telegramViewMobile"/></span>
      {views??1}
    </span>}
    {settings?.pin && <span aria-label="Закрепить" className="b-telegram-pin"><SocialToolIcon name="vkPin"/></span>}
    <time dateTime={now?.toISOString()}>{now?.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</time>
  </footer>;
  const caption=!!body&&<div className="b-telegram-body"><RichPreview body={html} format={created?'html':format} telegramSpoilers/></div>;
  const tail = <>
    <span className="b-telegram-tail b-telegram-tail-desktop" aria-hidden="true"><BttyIcon name="telegramTail"/></span>
    <span className="b-telegram-tail b-telegram-tail-mobile" aria-hidden="true"><BttyIcon name="telegramTailMobile"/></span>
  </>;
  return <section className="b-telegram-stage" aria-label="Предпросмотр Telegram">
    <div className="b-telegram-label">Telegram</div>
    <div className="b-telegram-message-row">
      {plan.issue && (media.length || body || extras) && <div role="alert" className="b-telegram-label">{telegramIssues[plan.issue]}</div>}
      {plan.steps.filter(step=>step.count || step.method==='sendMessage').map(step=>{
        const files=media.slice(step.start,step.start+step.count);
        const visual=asFiles ? [] : files;
        const photo=step.method==='sendPhoto' ? visual[0] : undefined;
        const audio=step.method==='sendAudio' || step.method==='sendVoice' ||
          step.method==='sendMediaGroup' && settings?.telegramMode==='audio';
        const video=step.method==='sendVideo' || step.method==='sendVideoNote' ||
          step.method==='sendAnimation' && telegramFile(files[0]).mime==='video/mp4';
        const gif=step.method==='sendAnimation' && !video;
        const text=step.text ? caption : null;
        const showButtons=buttons.length>0 && step===keyboardStep && step.method!=='sendMediaGroup' && step.method!=='sendVideoNote';
        const showLink=step.method==='sendMessage' && !media.length;
        const link=showLink && <SocialLinkCard body={body} settings={settings}/>;
        return <article key={step.start} data-buttons={showButtons || undefined} className="b-telegram-post" data-photo={!!photo || undefined} data-media={!!visual.length || undefined}
          data-files={asFiles && !!files.length || undefined} data-method={step.method}
          style={photo?{width:photoWidth+(device==='mobile'?2:0)}:visual.length>1?{width:device==='mobile'?343.875:376.25}:undefined}
          aria-label="Публикация Telegram">
          {tail}
          <header className="b-telegram-channel">{name}</header>
          {audio ? files.map((file,index)=><React.Fragment key={file.id||file.path}>
            <AudioPlayer file={file} voice={step.method==='sendVoice'}/>{index===0 && text}
          </React.Fragment>) : video ? <VideoPlayer file={files[0]} note={step.method==='sendVideoNote'} animation={step.method==='sendAnimation'}/>
            : gif ? <img className="b-telegram-gif" src={files[0].path} alt="Анимация"/>
            : photo ? <div className="b-telegram-single-photo"><PreviewPhoto src={photo.path} ratio={ratio} onRatio={setRatio}/></div>
            : !!visual.length && <TelegramAlbum media={visual}/>}
          {settings?.bttyLinkPreview?.above && link}
          {asFiles && files.length ? <DocumentList media={files} caption={text}/> : !audio && text}
          {!settings?.bttyLinkPreview?.above && link}
          {meta}
          {showButtons && <div className="b-telegram-inline-keyboard" aria-label="Кнопки публикации">
            {buttons.map((row,i)=><div key={i}>{row.map((button,j)=>
              <span key={j} className="b-telegram-inline-button">{button.label || 'Название'}<BttyIcon name="external"/></span>)}</div>)}
          </div>}
        </article>;
      })}
      {children}
      {extras?.repost && <article className="b-telegram-post" aria-label="Репост">
        {tail}<header className="b-telegram-channel">{name}</header>
        <div className="b-telegram-body">В этом месте будет репост <span title={extras.repost}>поста</span>.</div>{meta}
      </article>}
      {poll && <article className="b-telegram-post b-telegram-poll" aria-label="Опрос Telegram">
        {tail}
        <header className="b-telegram-channel">{name}</header>
        <SocialPollPreview poll={poll} platform="telegram"/>
        {meta}
      </article>}
      {location && <article className="b-telegram-post b-telegram-location" aria-label={'Геопозиция · '+location.name}>
        {tail}
        <header className="b-telegram-channel">{name}</header>
        {location.point
          ? <LocationMap preview name={location.name} point={location.point}/>
          : <div className="b-telegram-place-name"><SocialToolIcon name="location"/>{location.name}</div>}
        {meta}
      </article>}
    </div>
  </section>;
}
