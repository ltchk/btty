'use client';
import {LimitedPreviewText} from './social-text-limit-preview';
import React,{useEffect,useMemo,useState} from 'react';
import {VideoOrImage} from '@gitroom/react/helpers/video.or.image';
import {hasExtension} from '@gitroom/helpers/utils/has.extension';
import {RichPreview} from './content';
import {PreviewPhoto} from './preview-photo';
import {socialTextContent} from './social-text-limits';
import {linkifiedPreviewBody} from './social-preview-body';
import {useSocialLinkPreviewData} from './social-link-preview';
import {youtubeDuration} from './youtube-preview';
import {LocationMap, type PreviewLocation} from './social-location';
import {SocialToolIcon} from './social-tool-icons';

type Media={id?:string;path:string;name?:string};
type Props={name:string;picture?:string;body:string;format?:string;formatKey?:string;media:Media[];settings?:Record<string,any>;timestamp?:string;children?:React.ReactNode;location?:PreviewLocation};
function OkIcon({name}:{name:'menu'|'comment'|'share'|'like'|'view'|'play'}){
 return <svg aria-hidden="true"><use href={'/btty-preview/odnoklassniki/icons.svg#ico-preview-ok-'+name}/></svg>;
}
function OkMedia({item}:{item:Media}){
 const video=hasExtension(item.path,'mp4'),[ratio,setRatio]=useState(1),[duration,setDuration]=useState<string>();
 return <div className="b-ok-media-item" data-video={video||undefined} data-square={video&&ratio<=1||undefined}>
  <div className="b-ok-media-cover" style={{aspectRatio:ratio,'--ok-video-ratio':ratio} as React.CSSProperties} onLoadedMetadataCapture={event=>{
   const v=event.target as HTMLVideoElement;if(v.tagName!=='VIDEO')return;
   if(v.videoWidth&&v.videoHeight)setRatio(v.videoWidth/v.videoHeight);
   const value=youtubeDuration(v.duration);setDuration(value&&value.length<5?value.padStart(5,'0'):value);
  }}>
   {video?<><VideoOrImage src={item.path} autoplay={false} isContain/><span className="b-ok-play"><OkIcon name="play"/></span>{duration&&<span className="b-ok-duration">{duration}</span>}</>:<PreviewPhoto src={item.path} ratio={ratio} onRatio={setRatio}/>}
  </div>
  {video&&<><div className="b-ok-media-name">{item.name||'Видео публикации'}</div><div className="b-ok-media-views" aria-label="Пример статистики видео">0 просмотров</div></>}
 </div>;
}
function OkFeed({name,picture,body,format='html',media,settings,timestamp,children,location}:Props){
 const [created,setCreated]=useState<Date>(),[expanded,setExpanded]=useState(false);
 useEffect(()=>setCreated(new Date()),[]);
 const text=useMemo(()=>socialTextContent(body,format,'ok'),[body,format]);
 const html=useMemo(()=>created?linkifiedPreviewBody(text,'text'):text,[text,created]);
 const now=timestamp&&Number.isFinite(Date.parse(timestamp))?new Date(timestamp):created;
 const date=now?`${now.getDate()} ${['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'][now.getMonth()]}`:'';
 const {url,data,imageUrl,onImageError}=useSocialLinkPreviewData(body,settings),domain=url?new URL(url).hostname:'';
 const shown=expanded?media:media.slice(0,1);
 return <article className="b-ok-post" aria-label="Публикация Одноклассников">
  <header className="b-ok-header"><div className="b-ok-avatar-wrap">{picture?<img className="b-ok-avatar" src={picture} alt=""/>:<span className="b-ok-avatar b-ok-avatar-fallback" aria-hidden="true">{name.trim().slice(0,2)}</span>}<span className="b-ok-avatar-dot"/></div><div className="b-ok-author"><div className="b-ok-name">{name}</div><time dateTime={now?.toISOString()}>{date}</time></div><span className="b-ok-menu"><OkIcon name="menu"/></span></header>
 {!!text&&<div className="b-ok-content" data-short={!media.length&&!url&&text.length<140||undefined}><RichPreview body={html} format={created?'html':'text'}/></div>}
  {!!media.length&&<div className="b-ok-media">{shown.map((item,index)=><OkMedia key={(item.id||'')+':'+item.path+':'+index} item={item}/>)}{!expanded&&media.length>1&&<button type="button" className="b-ok-show-more" onClick={()=>setExpanded(true)}>Показать еще</button>}</div>}
  {url&&<a className="b-ok-link" href={url} target="_blank" rel="noopener noreferrer" aria-label="Превью ссылки" aria-busy={!data}>{imageUrl&&<img src={imageUrl} alt="" referrerPolicy="no-referrer" onError={onImageError}/>}<span><strong>{data?.title||domain}</strong>{data?.description&&<span>{data.description}</span>}<small>{domain}</small></span></a>}
  {children}
  {location && <div className="b-ok-location">
   {location.point && <LocationMap preview name={location.name} point={location.point}/>}
   <div className="b-ok-location-widget">
    <span className="b-ok-location-icon"><SocialToolIcon name="location"/></span>
    <div><strong>{location.name}</strong><span>Геолокация</span></div>
    <SocialToolIcon name="next"/>
   </div>
  </div>}
  <footer className="b-ok-footer" aria-label="Пример реакций в макете Одноклассников">{(['comment','share','like'] as const).map(icon=><span className="b-ok-reaction" key={icon}><OkIcon name={icon}/>{icon!=='share'&&<span>{icon==='comment'?'Комментировать':'Класс'}</span>}</span>)}<span className="b-ok-views"><OkIcon name="view"/><span>1</span></span></footer>
 </article>;
}
// The reference has a feed card only for Post. Other formats show standalone
// text (or the unavailable state), without converting or discarding media.
export function OdnoklassnikiPreview(props:Props){
 const text=useMemo(()=>socialTextContent(props.body,props.format||'html','ok'),[props.body,props.format]);
 const feed=!props.formatKey||['post','video','carousel'].includes(props.formatKey);
 return <section className="b-ok-stage" data-empty={!feed&&!text||undefined} aria-label="Предпросмотр Одноклассников"><div className="b-ok-label">Odnoklassniki</div>{feed?<OkFeed {...props}/>:text?<div className="b-ok-standalone"><LimitedPreviewText text={text}/></div>:<p className="b-ok-fallback">Предпросмотр недоступен!</p>}</section>;
}
