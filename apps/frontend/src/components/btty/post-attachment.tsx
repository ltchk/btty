import React, {useRef,useState} from 'react';
import {validFileDetails,type FileDetails} from '@gitroom/helpers/utils/telegram-plan';
import {Dialog} from './dialog';
import {DocumentTile} from './post-document';
import {PostMenuPopup} from './post-menu-popup';
import {SocialToolIcon} from './social-tool-icons';
import {TelegramVideoCover} from './telegram-video-cover';
import type {Media} from './social-versions';
import './post-media.css';

function FileProperties({details,save,close}:{
  details?:FileDetails;
  save:(details:FileDetails)=>void;
  close:()=>void;
}) {
  const [title,setTitle]=useState(details?.title || '');
  const [description,setDescription]=useState(details?.description || '');
  const value={title:title.trim(),description};
  const valid=validFileDetails(value) && new Blob([value.title]).size<=249;
  return <Dialog title="Свойства файла" className="b-post-dialog b-file-properties" close={close}>
    <form onSubmit={event=>{
      event.preventDefault();
      if (valid) {
        save(value);
        close();
      }
    }}>
      <input aria-label="Заголовок" placeholder="Заголовок" value={title} maxLength={120}
        onChange={event=>setTitle(event.target.value)}/>
      <textarea aria-label="Описание" placeholder="Описание" value={description} maxLength={2000}
        onChange={event=>setDescription(event.target.value)}/>
      {!valid && <span role="alert">Укоротите заголовок и уберите из него символы / и \.</span>}
      <button type="submit" disabled={!valid}>Сохранить</button>
    </form>
  </Dialog>;
}

export function PostAttachment({file,files,disabled,zoom,save,remove,cover,mode,changeMode}:{
  file:Media;
  files:Media[];
  disabled:boolean;
  zoom:()=>void;
  save:(details:FileDetails)=>void;
  remove:()=>void;
  cover?:(file?:File)=>void;
  mode?:string;
  changeMode?:(mode:string)=>void;
}) {
  const [open,setOpen]=useState(false);
  const [dialog,setDialog]=useState<'details'|'cover'>();
  const trigger=useRef<HTMLButtonElement>(null);
  const video=file.mime?.startsWith('video/');
  const audio=file.mime?.startsWith('audio/');
  const doc=file.document || (audio && file.fileInfo);
  const music=files.every(item=>['audio/mp4','audio/mpeg'].includes(item.mime||''));
  const voice=files.length===1 && (music || file.mime==='audio/ogg');
  function choose(action:()=>void) {
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
    action();
  }
  return <div className="b-post-attachment">
    {doc ? <DocumentTile file={doc}/> : video ?
      <video src={file.path} poster={file.poster} muted playsInline preload="metadata" draggable={false}/> :
      <img src={file.path} alt="" draggable={false}/>}
    {!doc && <button className="b-social-media-control b-media-zoom" type="button" aria-label="Увеличить"
      onClick={zoom}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5"/><path d="M15.5 15.5 22 22M6.5 10h7M10 6.5v7"/>
      </svg>
    </button>}
    <button ref={trigger} className="b-social-media-control" type="button" disabled={disabled}
      aria-label="Действия с файлом" aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(!open)}/>
    {open && <PostMenuPopup trigger={trigger} setOpen={setOpen} attachment>
      <button type="button" role="menuitem" onClick={()=>choose(()=>setDialog('details'))}>
        <SocialToolIcon name="shorter"/>Заголовок и описание
      </button>
      {video && cover && <button type="button" role="menuitem" onClick={()=>choose(()=>setDialog('cover'))}>
        <SocialToolIcon name="photo"/>Выбрать обложку
      </button>}
      {audio && changeMode && ([['file','Файл',true],['audio','Музыка',music],['voice','Голосовое',voice]] as const)
        .map(([key,title,enabled])=><button type="button" key={key} role="menuitem" disabled={!enabled}
          aria-pressed={(mode||'file')===key} onClick={()=>choose(()=>changeMode(key))}>
          <SocialToolIcon name={key==='file'?'attachment':'comment'}/> {title}
        </button>)}
      <button type="button" role="menuitem" onClick={()=>choose(remove)}><SocialToolIcon name="trash"/>Удалить</button>
    </PostMenuPopup>}
    {dialog==='details' && <FileProperties details={file.details} save={save} close={()=>setDialog(undefined)}/>}
    {dialog==='cover' && cover && <TelegramVideoCover file={file} disabled={disabled} onChange={cover} close={()=>setDialog(undefined)}/>}
  </div>;
}
