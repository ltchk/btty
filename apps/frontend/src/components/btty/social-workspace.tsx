'use client';
import React, {useEffect, useRef} from 'react';
import { AccountAvatar } from './account-avatar';
import { BttyIcon, type BttyIconName } from './icons';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { stripHtmlValidation } from '@gitroom/helpers/utils/strip.html.validation';

// A server-verified unsupported format is unavailable. Unknown capabilities can
// still hold a draft; the protected review/dispatch APIs remain authoritative.
// ReactSortable emits its initial list and UI-only flags on mount. Those echoes
// must not create a media override or mark a saved publication dirty.
export function sameSocialMedia(left: any[], right: any[]): boolean {
  const normalize = (media: any) => Object.fromEntries(Object.entries(media)
    .filter(([key]) => !['chosen', 'selected', 'filtered'].includes(key) && !(media.frozen && key === 'path'))
    .sort(([a], [b]) => a.localeCompare(b)));
  return JSON.stringify(left.map(normalize)) === JSON.stringify(right.map(normalize));
}

export function supportsSocialFormat(account: any, format: string): boolean {
  return !account || account.status !== 'VERIFIED' ||
    account.formats?.includes(format) || account.unverifiedFormats?.includes(format) || false;
}

// Labels describe the platform's preview format. Account-level delivery
// checks still use the server capabilities, including unverified formats.
export function socialFormatLabel(account: {platformKey: string; status?: string}, format: string) {
  if (account.status==='UNAVAILABLE') return;
  const platform = account.platformKey;
  if (format==='story' && ['telegram','instagram','instagram-standalone','vk','vkontakte','ok','odnoklassniki'].includes(platform)) {
    return 'Story';
  }
  if (format==='short_video') {
    if (['vk','vkontakte'].includes(platform)) return 'Клип';
    if (['instagram','instagram-standalone','tiktok','tiktok-business'].includes(platform)) return 'Reels';
    if (platform==='youtube') return 'Shorts';
  }
}

export function SocialFormatPicker({value, accounts, disabled, onChange}: {
  value: string; accounts: any[]; disabled: boolean; onChange: (format: string) => void;
}) {
  const formats = [
    {key:'post', label:'Post', icon:'socialPost'},
    {key:'story', label:'Story', icon:'socialStory'},
    {key:'short_video', label:'Reels/Shorts/Clips', icon:'socialReels'},
    ...(value === 'video' ? [{key:'video',label:'Видео',icon:'media'}] : []),
    ...(value === 'carousel' ? [{key:'carousel',label:'Карусель',icon:'media'}] : []),
  ] as const;
  return <div className="b-social-format-picker" role="group" aria-label="Тип публикации">
    {formats.map(f => {
      const supported = accounts.every(account=>supportsSocialFormat(account, f.key));
      return <button type="button" key={f.key} aria-pressed={value === f.key}
        disabled={disabled} title={!supported ? 'Аккаунт не поддерживает этот формат. При выборе появится предупреждение.' : f.label}
        aria-label={f.label + (!supported ? ' — не поддерживается аккаунтом' : '')} onClick={() => onChange(f.key)}>
        <BttyIcon name={f.icon as BttyIconName} />{f.label}
      </button>;
    })}
  </div>;
}

// Native Postiz previews are reused for feed posts. Story/short-video layout
// reuses its media renderer and reflects this account's content.
export function SocialPreview({format, name, platform, picture, body, media, children}: {
  format: string; name: string; platform: string; picture?: string; body: string;
  media: {path:string}[]; children: React.ReactNode;
}) {
  if (!['story','short_video'].includes(format)) return <>{children}</>;
  return <div className="b-social-portrait-preview">
    {media[0] ? <VideoOrImage loading="lazy" src={media[0].path} autoplay={false} /> : <div className="b-social-portrait-placeholder"><BttyIcon name="media" /><span>Добавьте {format === 'story' ? 'фото или видео' : 'видео'}</span></div>}
    <header><AccountAvatar name={name} platform={platform} picture={picture} /><strong>{name}</strong></header>
    {!!body && <p>{stripHtmlValidation('normal', body, true)}</p>}
    {media.length > 1 && <span className="b-social-preview-media-count">Медиа: {media.length}</span>}
  </div>;
}


// The native details trigger remains usable without a separate popup library.
export function SocialActionMenu({label, children, trigger, disabled, below}: {
  label:string; children:React.ReactNode; trigger?:React.ReactNode; disabled?:boolean; below?:boolean;
}) {
  const element = useRef<HTMLDetailsElement>(null);
  const close = (focus=false) => {
    if (!element.current?.open) return;
    element.current.open=false;
    if (focus) element.current.querySelector('summary')?.focus();
  };
  useEffect(()=>{
    const outside=(e:PointerEvent)=>{if(!element.current?.contains(e.target as Node)) close();};
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[]);
  useEffect(()=>{if(disabled) close();},[disabled]);
  return <details ref={element} className="b-social-action-menu"
    onToggle={event=>{
      if(below && event.currentTarget.open)
        event.currentTarget.querySelector('[role="menu"]')?.scrollIntoView?.({block:'nearest'});
    }}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) close();}}
    onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();close(true);return;}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      if(element.current) element.current.open=true;
      const options=Array.from(element.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') || []);
      if(!options.length) return;
      const current=options.indexOf(document.activeElement as HTMLButtonElement);
      const next=e.key==='Home'?0:e.key==='End'?options.length-1:e.key==='ArrowDown'?(current+1)%options.length:(current<0?options.length-1:(current-1+options.length)%options.length);
      options[next]?.focus();
    }}>
    <summary aria-label={label} title={label} aria-haspopup="menu" aria-disabled={disabled}
      onClick={event=>{if(disabled)event.preventDefault();}}>{trigger || <BttyIcon name="down" />}</summary>
    <div role="menu" aria-label={label} className="b-social-action-popup" onClick={e=>{if((e.target as HTMLElement).closest('button')) close(true);}}>{children}</div>
  </details>;
}


export function SocialNotice({tone='warning', children, help, id}: {
  id?:string; tone?:'info'|'warning'|'danger'; children:React.ReactNode; help?:React.ReactNode;
}) {
  return <section id={id} className="b-social-notice" data-tone={tone} role={tone==='danger'?'alert':'status'}>
    <p>{children}</p>
    {help && <details className="b-social-notice-help">
      <summary><BttyIcon name="doc" />Как исправить?</summary>
      <p>{help}</p>
    </details>}
  </section>;
}
