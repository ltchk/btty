import React,{useEffect,useRef,useState} from 'react';
import {DocumentTile} from './post-document';
import type {Media} from './social-versions';

export function TelegramAudioMenu({file,files,mode,disabled,change}:{
  file:Media;files:Media[];mode?:string;disabled:boolean;change:(mode:string)=>void;
}) {
  const [open,setOpen]=useState(false);
  const wrapper=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open)return;
    const close=(e:PointerEvent)=>{if(!wrapper.current?.contains(e.target as Node)) setOpen(false)};
    document.addEventListener('pointerdown',close);
    return ()=>document.removeEventListener('pointerdown',close);
  },[open]);
  const music=files.every(item=>['audio/mp4','audio/mpeg'].includes(item.mime||''));
  const voice=files.length===1 && (music || file.mime==='audio/ogg');
  return <div ref={wrapper} className="b-telegram-cover" onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}>
    <DocumentTile file={file.fileInfo!}/>
    <button className="b-social-media-control" type="button" disabled={disabled} aria-expanded={open}
      aria-label={'Способ отправки · '+file.fileInfo!.name} onClick={()=>setOpen(!open)}/>
    {open && <div className="b-telegram-audio-menu">
      {([['file','Файл',true],['audio','Музыка',music],['voice','Голосовое',voice]] as const).map(([key,title,enabled])=>
        <button key={key} type="button" disabled={!enabled} aria-pressed={(mode||'file')===key}
          onClick={()=>{change(key);setOpen(false)}}>{title}</button>)}
    </div>}
  </div>;
}
