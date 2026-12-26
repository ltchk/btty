'use client';
import React, {useEffect, useRef, useState} from 'react';
import {BttyIcon} from './icons';
import type {Media, SocialVersion} from './social-versions';

type Field = 'firstComment' | 'location';
type Fields = Record<Field, boolean>;
const fieldLabels = {firstComment:'Первый комментарий', location:'Геопозиция'};

export function hashtagCount(text: string) {
  return text.match(/(?:^|[^\p{L}\p{N}_/#])#[\p{L}\p{N}_]+/gu)?.length ?? 0;
}

// Work on text nodes only. Keep URLs, code and link labels intact.
export function typographPost(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  let changed = false;
  for (let node=walker.nextNode(); node; node=walker.nextNode()) {
    if (node.parentElement?.closest('a,code,pre')) continue;
    const text = node.nodeValue || '';
    const next = text.split(/(https?:\/\/\S+)/i).map((part,i)=>i%2 ? part : part
      .replace(/"([^"\n]+)"/g,'«$1»')
      .replace(/ +-{1,2} +/g,' — ')
      .replace(/\.{3}(?!\.)/g,'…')
      .replace(/([,.;:!?]) +/g,'$1 ')
      .replace(/(^|\s)([а-яё]{1,2}) +(?=[а-яё])/gi,'$1$2\u00a0')).join('');
    if (next!==text) {
      node.nodeValue=next;
      changed=true;
    }
  }
  return changed ? doc.body.innerHTML : html;
}

export function SocialDraftFields({fields,version,disabled,remove,change}: {
  fields: Fields;
  version: SocialVersion;
  disabled: boolean;
  remove: (field: Field)=>void;
  change: (field: Field,value: string)=>void;
}) {
  return <>{(Object.keys(fieldLabels) as Field[]).map(field=>fields[field] && (
    <section key={field} className="b-social-draft-field" aria-label={fieldLabels[field]}>
      <header>
        <strong>{fieldLabels[field]}</strong>
        <button type="button" disabled={disabled} onClick={()=>remove(field)}
          aria-label={'Удалить поле «'+fieldLabels[field]+'»'} title="Удалить">
          <BttyIcon name="editorClose"/>
        </button>
      </header>
      {field==='firstComment'
        ? <textarea aria-label={fieldLabels[field]} disabled={disabled} maxLength={2200}
            rows={2} placeholder="Напишите комментарий" value={version.firstComment||''}
            onChange={event=>change(field,event.target.value)}/>
        : <input aria-label={fieldLabels[field]} disabled={disabled} maxLength={256}
            placeholder="Название места или адрес" value={version.location||''}
            onChange={event=>change(field,event.target.value)}/>}
      <small>Сохраняется в черновике. Отправка пока недоступна.</small>
    </section>
  ))}</>;
}

const ratios = ['1:1','4:3','4:5','3:4','16:9','9:16'];

function PhotoFormat({photos,disabled,apply,close}: {
  photos: Media[];
  disabled: boolean;
  apply: (media: Media,file: File)=>void;
  close: ()=>void;
}) {
  const [selected,setSelected] = useState(photos[0]?.id);
  const [ratio,setRatio] = useState('1:1');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const photo = photos.find(p=>p.id===selected) || photos[0];
  const [w,h] = ratio.split(':').map(Number);
  const crop = () => {
    const img = image.current;
    if (!img?.naturalWidth || !photo) return;
    const scale = Math.min(img.naturalWidth/w,img.naturalHeight/h);
    const width = w*scale, height = h*scale;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width);
    canvas.height = Math.round(height);
    setBusy(true);
    const fail = () => {
      setBusy(false);
      setError('Не удалось обрезать фото. Исходный файл сохранён.');
    };
    try {
      canvas.getContext('2d')!.drawImage(img,(img.naturalWidth-width)/2,(img.naturalHeight-height)/2,
        width,height,0,0,canvas.width,canvas.height);
      canvas.toBlob(blob=>{
        if (!blob) return fail();
        apply(photo,new File([blob],crypto.randomUUID()+'.jpg',{type:'image/jpeg'}));
        close();
      },'image/jpeg',0.95);
    } catch {
      fail();
    }
  };
  return <section className="b-social-photo-format" aria-label="Формат фото">
    <header><strong>Формат фото</strong>
      <button type="button" disabled={busy} onClick={close} aria-label="Закрыть выбор формата"><BttyIcon name="editorClose"/></button>
    </header>
    {photo ? <>
      {photos.length>1 && <div className="b-social-photo-choices">{photos.map((p,index)=>
        <button type="button" key={p.id} disabled={busy} aria-label={'Фото '+(index+1)}
          aria-pressed={p.id===photo.id} onClick={()=>{setSelected(p.id);setError('');}}>
          <img src={p.path} alt=""/>
        </button>)}</div>}
      <div className="b-social-format-options">{ratios.map(value=>
        <button type="button" key={value} disabled={busy} aria-pressed={value===ratio} onClick={()=>setRatio(value)}>{value}</button>)}</div>
      <img className="b-social-crop-preview" ref={image} alt="Предпросмотр обрезки" src={photo.path}
        style={{aspectRatio:w/h}} onError={()=>setError('Не удалось открыть фото.')}/>
      <button type="button" disabled={disabled||busy||!!error} onClick={crop}>Обрезать и загрузить копию</button>
      {error && <span role="alert">{error}</span>}
    </> : <span>Добавьте фото, чтобы выбрать формат.</span>}
  </section>;
}

export function SocialPostTools({upload,pictures,disabled,fields,toggleField,formatText,settingsOpen,toggleSettings,crop}: {
  upload: ()=>void;
  pictures: Media[];
  disabled: boolean;
  fields: Fields;
  toggleField: (field: Field)=>void;
  formatText: ()=>void;
  settingsOpen?: boolean;
  toggleSettings: ()=>void;
  crop: (media: Media,file: File)=>void;
}) {
  const [formatOpen,setFormatOpen] = useState(false);
  const tools = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    // The shared uploader renders the media library and emoji actions as
    // clickable divs. Give both the same keyboard controls as the other tools.
    const toolbar = tools.current?.parentElement;
    const library = toolbar?.querySelector<HTMLElement>('.b2:has([class~="maxMedia:hidden"]) > div');
    const emoji = toolbar?.querySelector<HTMLElement>('[data-tooltip-id]');
    const activate = (event: KeyboardEvent) => {
      if (event.key!=='Enter' && event.key!==' ') return;
      event.preventDefault();
      if (!disabled) (event.currentTarget as HTMLElement).click();
    };
    const buttons = [library,emoji];
    buttons.forEach((element,index)=>{
      if (!element) return;
      const label = index===0 ? 'Вставить медиа из библиотеки' : 'Вставить эмодзи';
      element.setAttribute('role','button');
      element.setAttribute('aria-label',label);
      element.setAttribute('aria-disabled',String(disabled));
      element.tabIndex = disabled ? -1 : 0;
      if (index===0) element.title=label;
      element.addEventListener('keydown',activate);
    });
    return ()=>buttons.forEach(element=>element?.removeEventListener('keydown',activate));
  },[disabled]);
  const tool = (label: string,icon: React.ReactNode,action: ()=>void,active?:boolean) =>
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={action}>{icon}</button>;
  const icon = (path: string) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>;
  return <>
    <div ref={tools} className="b-social-post-tools" role="group" aria-label="Инструменты публикации">
      {tool('Прикрепить файл',icon('M20 11 11 20a6 6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8'),upload)}
      {tool('Выбрать формат',icon('M4 4h16v16H4zM4 9h5V4m6 16v-5h5'),()=>setFormatOpen(!formatOpen),formatOpen)}
      {tool(fields.firstComment?'Удалить первый комментарий':'Написать первый комментарий',
        icon('M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 1-2Z M7 8h10M7 12h6'),()=>toggleField('firstComment'),fields.firstComment)}
      {tool(fields.location?'Удалить геопозицию':'Добавить геопозицию',
        icon('M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'),()=>toggleField('location'),fields.location)}
      {tool('Типограф · кавычки, тире и пробелы',icon('M4 7V4h16v3M12 4v16M8 20h8'),formatText)}
      {settingsOpen!==undefined && tool('Настройки публикации',<BttyIcon name="settings"/>,toggleSettings,settingsOpen)}
    </div>
    {formatOpen && <PhotoFormat photos={pictures.filter(p=>!/\.mp4(?:[?#]|$)/i.test(p.path))}
      disabled={disabled} apply={(media,file)=>{if(tools.current)crop(media,file);}} close={()=>setFormatOpen(false)}/>}
  </>;
}
