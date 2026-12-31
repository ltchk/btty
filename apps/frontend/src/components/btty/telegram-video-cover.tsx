import React,{useState,useRef} from 'react';
import {Dialog} from './dialog';
import type {Media} from './social-versions';

export function TelegramVideoCover({file,disabled,onChange}:{
  file:Media;disabled:boolean;onChange:(cover?:File)=>void;
}) {
  const [open,setOpen]=useState(false);
  const [error,setError]=useState('');
  const player=useRef<HTMLVideoElement>(null);
  const upload=useRef<HTMLInputElement>(null);
  const choose=(file?:File)=>{
    setOpen(false);
    onChange(file);
  };
  const frame=()=>{
    const video=player.current;
    if(!video || video.readyState<2 || !video.videoWidth || !video.videoHeight) {
      setError('Дождитесь загрузки кадра.');
      return;
    }
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,1920/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.round(video.videoWidth*scale);
    canvas.height=Math.round(video.videoHeight*scale);
    try {
      canvas.getContext('2d')!.drawImage(video,0,0,canvas.width,canvas.height);
      canvas.toBlob(blob=>{
        if(blob) choose(new File([blob],'cover.jpg',{type:'image/jpeg'}));
        else setError('Не удалось получить кадр. Выберите изображение.');
      },'image/jpeg',.92);
    } catch {
      setError('Не удалось получить кадр. Выберите изображение.');
    }
  };
  return <div className="b-telegram-cover">
    <video src={file.path} poster={file.poster} muted playsInline preload="metadata"/>
    <button className="b-social-media-control" type="button" disabled={disabled}
      aria-label="Выбрать обложку" onClick={()=>{setOpen(true);setError('')}}/>
    {open && <Dialog title="Обложка" close={()=>setOpen(false)} busy={disabled}>
      <video ref={player} src={file.path} crossOrigin="use-credentials" controls playsInline preload="auto"/>
      <input ref={upload} type="file" accept="image/jpeg,image/png" hidden
        onChange={e=>{const file=e.target.files?.[0];if(file)choose(file)}}/>
      <div className="b-telegram-cover-actions">
        <button type="button" onClick={frame}>Выбрать текущий кадр обложкой</button>
        <button type="button" onClick={()=>upload.current?.click()}>Загрузить свою обложку</button>
        {file.poster && <button type="button" onClick={()=>choose()}>Удалить обложку</button>}
      </div>
      {error && <p role="alert">{error}</p>}
    </Dialog>}
  </div>;
}
