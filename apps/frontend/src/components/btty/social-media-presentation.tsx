'use client';
import React,{useEffect,useState} from 'react';
export type MediaSize={width:number;height:number};
export const telegramStoryWide='Файл слишком широкий для Telegram. Пожалуйста, подготовьте файл в соответствии с требованиями социальной сети, иначе будут добавлены поля сверху и снизу.';
export const telegramStoryCount='Вы можете добавить не более 1 медиафайла для публикации в Telegram Story.';
export function telegramStoryIssues(media:{path:string}[],sizes:Record<string,MediaSize>){
  const issues:{tone:'warning'|'danger';message:string}[]=[];
  if(media.length>1)issues.push({tone:'danger',message:telegramStoryCount});
  // Allow one pixel of resized-image rounding around 9:16.
  if(media.some(m=>{const s=sizes[m.path];return s&&s.width*16>s.height*9+16;}))issues.push({tone:'warning',message:telegramStoryWide});
  return issues;
}
export function useSocialMediaSizes(stories:{path:string}[]){
  const [sizes,setSizes]=useState<Record<string,MediaSize>>({});
  const record=(path:string,width:number,height:number)=>{
    if(width>0&&height>0)setSizes(old=>old[path]?.width===width&&old[path]?.height===height?old:{...old,[path]:{width,height}});
  };
  // Only a Telegram Story requires validation even when its preview is hidden.
  // Other photos are measured from their own lazy-loaded thumbnails.
  const signature=JSON.stringify(Array.from(new Set(stories.map(m=>m.path))).sort());
  useEffect(()=>{
    let live=true;const cleanups:(()=>void)[]=[];
    for(const path of JSON.parse(signature) as string[]){
      const save=(width:number,height:number)=>{if(live)record(path,width,height);};
      if(/\.mp4(?:[?#]|$)/i.test(path)){
        const video=document.createElement('video');video.preload='metadata';video.muted=true;
        video.onloadedmetadata=()=>save(video.videoWidth,video.videoHeight);video.src=path;
        cleanups.push(()=>{video.onloadedmetadata=null;video.removeAttribute('src');video.load();});
      }else{
        const image=new Image();image.onload=()=>save(image.naturalWidth,image.naturalHeight);image.src=path;cleanups.push(()=>{image.onload=null;});
      }
    }
    return()=>{live=false;cleanups.forEach(fn=>fn());};
  },[signature]);
  return {sizes,record};
}
function UploadIcon({name}:{name:string}){return <svg viewBox="0 0 24 24" aria-hidden="true"><use href={'/btty-preview/story/upload-icons.svg#ico-'+name}/></svg>;}
export function StoryUploadBar({upload,paste,disabled}:{upload:()=>void;paste:()=>Promise<void>;disabled:boolean}){
  return <div className="b-story-upload-bar">
    <div><button type="button" disabled={disabled} onClick={upload}><UploadIcon name="attachment"/><span>Загрузить</span></button>
      <button type="button" disabled={disabled} aria-label="Вставить из буфера обмена" title="Вставить из буфера обмена" onClick={()=>void paste()}><UploadIcon name="past-img"/></button></div>
    <span>Вы можете добавить до 10 файлов</span>
  </div>;
}
