import React, {useEffect,useRef,useState} from 'react';
import {Dialog} from './dialog';
import {DocumentTile, documentSize} from './post-document';
import type {Media} from './social-versions';
import './post-media.css';

export function PostMediaViewer({files,initialId,close}:{
  files:Media[];
  initialId:string;
  close:()=>void;
}) {
  const [id,setId]=useState(initialId);
  const strip=useRef<HTMLDivElement>(null);
  const index=files.findIndex(file=>file.id===id);
  const current=files[index];
  useEffect(()=>{
    strip.current?.querySelector('[aria-current=true]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  },[id]);
  useEffect(()=>{
    function navigate(event:KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey ||
        !(event.target instanceof Element) || !event.target.closest('[role=dialog]')?.contains(strip.current) ||
        event.target.closest('video,audio')) return;
      const next=event.key==='ArrowRight' ? index+1 : event.key==='ArrowLeft' ? index-1 : -1;
      if (files[next]) {
        event.preventDefault();
        setId(files[next].id);
      }
    }
    document.addEventListener('keydown',navigate);
    return ()=>document.removeEventListener('keydown',navigate);
  },[index,files]);
  if (!current) return null;
  const label=current.details?.title || current.fileInfo?.name || 'Вложение '+(index+1);
  const original=<a href={current.path} target="_blank" rel="noopener noreferrer">Открыть оригинал</a>;
  return <Dialog title="Просмотр вложений" className="b-post-dialog b-post-media-viewer" close={close} headerAction={original}>
    <div className="b-post-media-stage" onClick={event=>{if(event.target===event.currentTarget)close()}}>
      {current.mime?.startsWith('video/') ?
        <video key={id} src={current.path} poster={current.poster} controls playsInline aria-label={label}/> :
        current.mime?.startsWith('audio/') ?
        <audio key={id} src={current.path} controls aria-label={label}/> :
        current.document ? <a href={current.path} download><DocumentTile file={current.document}/></a> :
        <img key={id} alt={label} src={current.path}/>}
    </div>
    <div ref={strip} className="b-post-media-strip">
      {files.map((file,i)=>{
        const video=file.mime?.startsWith('video/');
        const doc=file.document || (file.mime?.startsWith('audio/') && file.fileInfo);
        return <button key={file.id} type="button" aria-current={file.id===id}
          aria-label={file.details?.title || doc?.name || file.fileInfo?.name || (video?'Видео ':'Фото ')+(i+1)}
          onClick={()=>setId(file.id)}>
          {doc ? <DocumentTile file={doc}/> : video ?
            <video src={file.path} poster={file.poster} muted playsInline preload="metadata"/> :
            <img src={file.path} alt=""/>}
          {video && file.fileInfo && <small>{documentSize(file.fileInfo.byteSize)}</small>}
        </button>;
      })}
    </div>
  </Dialog>;
}
