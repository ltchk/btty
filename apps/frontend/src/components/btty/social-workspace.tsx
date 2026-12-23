'use client';
import React from 'react';
import { AccountAvatar } from './account-avatar';
import { BttyIcon } from './icons';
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
    {key:'post', label:'Пост', icon:'cases'},
    {key:'story', label:'История', icon:'history'},
    {key:'short_video', label:'Reels', icon:'video'},
    ...(value === 'video' ? [{key:'video',label:'Видео',icon:'media'}] : []),
    ...(value === 'carousel' ? [{key:'carousel',label:'Карусель',icon:'media'}] : []),
  ] as const;
  return <div className="b-social-format-picker" role="group" aria-label="Тип публикации">
    {formats.map(f => {
      const supported = supportsSocialFormat(account, f.key);
      return <button type="button" key={f.key} aria-pressed={value === f.key}
        disabled={disabled || !supported} title={!supported ? 'Формат недоступен этому аккаунту' : f.label}
        aria-label={f.label + (!supported ? ' — формат недоступен' : '')} onClick={() => onChange(f.key)}>
        <BttyIcon name={f.icon as 'cases' | 'history' | 'media' | 'video'} />{f.label}
        {!supported && <span className="b-social-unavailable" aria-hidden>—</span>}
      </button>;
    })}
  </div>;
}

export function SocialVersionTabs({destinations, accounts, current, onChange, disabled = false}: {
  destinations: {clientId: string; integrationId: string; platformKey: string; overrides: Record<string, any>; pictures?: any[]}[];
  accounts: any[]; current: string; onChange: (value: string) => void; disabled?: boolean;
}) {
  const tabs = [
    ...(destinations.length !== 1 ? [{key:'common',name:'Общий контент',platform:'',picture:undefined, individual:false}] : []),
    ...destinations.map(d => {
      const a = accounts.find(a => a.integrationId === d.integrationId);
      return {key:d.clientId, name:a?.name || d.platformKey, platform:d.platformKey,
        picture:a?.picture, individual:Object.keys(d.overrides).length > 0 || !!d.pictures};
    }),
  ];
  return <nav className="b-social-notebook" role="tablist" aria-label="Версии выбранных аккаунтов" aria-orientation="vertical">
    {tabs.map((t, i) => <button key={t.key} type="button" role="tab" id={'b-social-tab-' + t.key}
      aria-label={t.platform ? (platforms[t.platform] || t.platform) + ': ' + t.name : t.name} aria-selected={current === t.key} aria-controls="b-social-version-panel" tabIndex={current === t.key ? 0 : -1}
      disabled={disabled} title={t.name + (t.individual ? ' · Индивидуальная версия' : '')}
      onClick={() => onChange(t.key)} onKeyDown={e => {
        const step = ['ArrowDown','ArrowRight'].includes(e.key) ? 1 : ['ArrowUp','ArrowLeft'].includes(e.key) ? -1 : 0;
        if (!step && !['Home','End'].includes(e.key)) return;
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + step + tabs.length) % tabs.length;
        onChange(tabs[next].key);
        document.getElementById('b-social-tab-' + tabs[next].key)?.focus();
      }}>
      {t.platform ? <AccountAvatar name={t.name} picture={t.picture} platform={t.platform} /> : <span className="b-social-common-icon"><BttyIcon name="cases" /></span>}
      <span className="b-social-tab-name"><strong>{t.platform ? platforms[t.platform] || t.platform : 'Общий контент'}</strong>{t.platform && <small>{t.name}</small>}</span>
      {t.individual && <span className="b-social-individual-mark" aria-label="Индивидуальная версия" />}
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
