import React, {useEffect, useRef, useState} from 'react';
import {postUrl} from './social-versions';

// Remote media goes through the browser's CORS checks and the same uploader
// as a local file. Do not send cookies, follow redirects or proxy requests.
const mediaTypes: Record<string, string> = {
  'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp', 'video/mp4':'mp4',
};

function isMedia(bytes: Uint8Array, type: string) {
  const text = (start:number,end:number)=>String.fromCharCode(...bytes.slice(start,end));
  if (type==='image/jpeg') return bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  if (type==='image/png') return bytes[0]===137 && text(1,8)==='PNG\r\n\x1a\n';
  if (type==='image/webp') return text(0,4)==='RIFF' && text(8,12)==='WEBP';
  return type==='video/mp4' && text(4,8)==='ftyp';
}

export async function fileFromUrl(input: string, signal: AbortSignal) {
  const address = postUrl(input);
  const url = address && new URL(address);
  if (!url || url.protocol!=='https:' || url.port || !url.hostname.includes('.') ||
      /(?:^|\.)(localhost|local|internal|home|lan)\.?$/i.test(url.hostname) || /^[\d.]+$/.test(url.hostname)) {
    throw new Error('Укажите публичную ссылку HTTPS на файл.');
  }
  const response = await fetch(url.href,{signal,mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
  const extension = mediaTypes[type];
  const maxBytes = (type==='video/mp4' ? 100 : 30)*1024*1024;
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Файл недоступен.');
  const chunks: BlobPart[] = [];
  const signature = new Uint8Array(12);
  let total=0;
  try {
    if (!response.ok || !extension) throw new Error('Нужна прямая ссылка на JPEG, PNG, WebP или MP4.');
    if (Number(response.headers.get('content-length'))>maxBytes) throw new Error('Файл слишком большой.');
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      if (total<signature.length) signature.set(value.subarray(0,signature.length-total),total);
      total+=value.byteLength;
      if (total>maxBytes) throw new Error('Файл слишком большой.');
      chunks.push(new Uint8Array(value));
    }
  } finally {
    await reader.cancel().catch(()=>{});
  }
  if (!isMedia(signature,type)) {
    throw new Error('Содержимое файла не соответствует его формату.');
  }
  return new File(chunks,crypto.randomUUID()+'.'+extension,{type});
}

export function SocialUrlUpload({disabled,upload,close}: {
  disabled:boolean; upload:(file:File)=>void; close:()=>void;
}) {
  const [url,setUrl] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const pending = useRef<AbortController | undefined>(undefined);
  useEffect(()=>()=>pending.current?.abort(),[]);
  const loadFile = async () => {
    if (busy || disabled) return;
    const controller = new AbortController();
    pending.current=controller;
    setBusy(true);
    setError('');
    const timer=setTimeout(()=>controller.abort(),30000);
    try {
      const file=await fileFromUrl(url,controller.signal);
      if (!controller.signal.aborted) {
        upload(file);
        close();
      }
    } catch (reason) {
      setError(reason instanceof TypeError || controller.signal.aborted
        ? 'Сайт не разрешил загрузку или файл недоступен. Выберите файл на устройстве.'
        : reason instanceof Error ? reason.message : 'Не удалось загрузить файл.');
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  };
  return <>
    <input type="url" aria-label="Ссылка на файл" placeholder="https://" value={url}
      maxLength={2048} disabled={disabled||busy} onChange={event=>setUrl(event.target.value)}/>
    <small>Прямая ссылка HTTPS. Фото до 30 МБ, видео MP4 до 100 МБ.</small>
    <button type="button" disabled={disabled||busy||!url.trim()} onClick={loadFile}>{busy?'Загрузка…':'Загрузить файл'}</button>
    {error && <span role="alert">{error}</span>}
  </>;
}
