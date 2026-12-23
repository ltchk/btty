'use client';
import React, {useEffect, useRef} from 'react';
import { AccountAvatar } from './account-avatar';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { BttyIcon, type BttyIconName } from './icons';
import { platforms } from './ui';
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

export function SocialFormatPicker({value, account, disabled, onChange}: {
  value: string; account?: any; disabled: boolean; onChange: (format: string) => void;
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
      const supported = supportsSocialFormat(account, f.key);
      return <button type="button" key={f.key} aria-pressed={value === f.key}
        disabled={disabled || !supported} title={!supported ? 'Формат недоступен этому аккаунту' : f.label}
        aria-label={f.label + (!supported ? ' — формат недоступен' : '')} onClick={() => onChange(f.key)}>
        <BttyIcon name={f.icon as BttyIconName} />{f.label}
        {!supported && <span className="b-social-unavailable" aria-hidden>—</span>}
      </button>;
    })}
  </div>;
}

const notebookColors: Record<string,string> = {
  telegram:'#229ed9',vk:'#0077ff',max:'#3b3eed',ok:'#ee8208',dzen:'#ffcc00',instagram:'#c13584',
  'instagram-standalone':'#c13584',wordpress:'#21759b',youtube:'#ff0033',facebook:'#1877f2',x:'#000000',
  tiktok:'#000000','tiktok-business':'#000000',linkedin:'#0a66c2','linkedin-page':'#0a66c2',
  pinterest:'#e60023',threads:'#000000',bluesky:'#1185fe',mastodon:'#6364ff',discord:'#5865f2',reddit:'#ff4500',
};

export function SocialVersionTabs({destinations, accounts, current, onChange, disabled = false}: {
  destinations: {clientId: string; integrationId: string; platformKey: string; overrides: Record<string, any>; pictures?: any[]}[];
  accounts: any[]; current: string; onChange: (value: string) => void; disabled?: boolean;
}) {
  const tabs = destinations.map(d => {
    const a = accounts.find(a => a.integrationId === d.integrationId);
    return {key:d.clientId, name:a?.name || d.platformKey, platform:d.platformKey};
  });
  return <nav className="b-social-notebook" role="tablist" aria-label="Версии выбранных аккаунтов" aria-orientation="vertical">
    {tabs.map((t, i) => <button key={t.key} type="button" role="tab" id={'b-social-tab-' + t.key} data-platform={t.platform}
      style={{'--b-social-network':notebookColors[t.platform] || 'var(--b-control)'} as React.CSSProperties}
      aria-label={t.platform ? (platforms[t.platform] || t.platform) + ': ' + t.name : t.name} aria-selected={current === t.key} aria-controls="b-social-version-panel" tabIndex={current === t.key ? 0 : -1}
      disabled={disabled} title={(platforms[t.platform] || t.platform) + ': ' + t.name}
      onClick={() => onChange(t.key)} onKeyDown={e => {
        const step = ['ArrowDown','ArrowRight'].includes(e.key) ? 1 : ['ArrowUp','ArrowLeft'].includes(e.key) ? -1 : 0;
        if (!step && !['Home','End'].includes(e.key)) return;
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + step + tabs.length) % tabs.length;
        onChange(tabs[next].key);
        document.getElementById('b-social-tab-' + tabs[next].key)?.focus();
      }}>
      <PlatformIcon identifier={t.platform} size={24} className="b-social-bookmark-icon" />
      <span className="sr-only">{t.name}</span>
    </button>)}
  </nav>;
}

// Native Postiz previews are reused for feed posts. Story/short-video layout
// reuses its media renderer and reflects only the active account's content.
export function SocialPreview({format, name, platform, picture, body, media, children}: {
  format: string; name: string; platform: string; picture?: string; body: string;
  media: {path:string}[]; children: React.ReactNode;
}) {
  if (!['story','short_video'].includes(format)) return <>{children}</>;
  return <div className="b-social-portrait-preview">
    {media[0] ? <VideoOrImage src={media[0].path} autoplay={false} /> : <div className="b-social-portrait-placeholder"><BttyIcon name="media" /><span>Добавьте {format === 'story' ? 'фото или видео' : 'видео'}</span></div>}
    <header><AccountAvatar name={name} platform={platform} picture={picture} /><strong>{name}</strong></header>
    {!!body && <p>{stripHtmlValidation('normal', body, true)}</p>}
    {media.length > 1 && <span className="b-social-preview-media-count">Медиа: {media.length}</span>}
  </div>;
}


// Snapshot the active SOCIAL version; COMMON remains a technical draft only.
export function independentSocialContent(content: any) {
  return JSON.parse(JSON.stringify({title:content.title,body:content.body || '',format:content.format || 'html',settings:content.settings || {}}));
}


// The native details trigger remains usable without a separate popup library.
export function SocialActionMenu({label, children}: {label:string; children:React.ReactNode}) {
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
  return <details ref={element} className="b-social-action-menu"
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
    <summary aria-label={label} title={label} aria-haspopup="menu"><BttyIcon name="down" /></summary>
    <div role="menu" aria-label={label} className="b-social-action-popup" onClick={e=>{if((e.target as HTMLElement).closest('button')) close(true);}}>{children}</div>
  </details>;
}


export function SocialNotice({tone='warning', children, help}: {
  tone?:'info'|'warning'|'danger'; children:React.ReactNode; help?:React.ReactNode;
}) {
  return <section className="b-social-notice" data-tone={tone} role={tone==='danger'?'alert':'status'}>
    <p>{children}</p>
    {help && <details className="b-social-notice-help">
      <summary><BttyIcon name="doc" />Как исправить?</summary>
      <p>{help}</p>
    </details>}
  </section>;
}
