'use client';
import React, {useEffect, useState} from 'react';
import Link from 'next/link';
import {getTimezone} from '@gitroom/frontend/components/layout/set.timezone';
import {BttyIcon} from './icons';

// Header geometry and static icon paths measured from the owner's open
// PostMyPost composer, 23.12.2026. BTTY colour tokens and project model remain.
export function SocialWorkspaceHeader({project}: {project?: {name: string}}) {
  const [clock, setClock] = useState('');
  useEffect(() => {
    const format = new Intl.DateTimeFormat('ru-RU', {timeZone:getTimezone(),hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    const update = () => setClock(format.format(new Date()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const name = project?.name || '';
  const initials = name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0] || '').join('').toLocaleUpperCase('ru');
  return <header className="b-social-workspace-bar">
    <div className="b-social-project-identity" title={name}>
      <span className="b-social-project-avatar" aria-hidden="true">{initials}</span>
      <span className="b-social-project-info">
        <span className="b-social-project-name">{name}</span>
        <time className="b-social-project-time" aria-label="Текущее время">{clock}</time>
      </span>
    </div>
    <div className="b-social-header-controls">
      <div id="b-social-top-actions" />
      <Link className="b-social-close" href="/btty/cases" aria-label="Закрыть редактор" title="Закрыть редактор"><BttyIcon name="editorClose" /></Link>
    </div>
  </header>;
}

export function SocialHeaderControls({mode, collapsed, onMode, onCollapse}: {
  mode: 'preview'|'discussion'; collapsed: boolean;
  onMode: (mode:'preview'|'discussion')=>void; onCollapse:()=>void;
}) {
  return <div className="b-social-header-panel-controls">
    <div className="b-social-header-switch" role="group" aria-label="Правая панель редактора">
      <button type="button" aria-pressed={mode==='preview'} onClick={()=>onMode('preview')}>Предпросмотр</button>
      <button type="button" aria-pressed={mode==='discussion'} onClick={()=>onMode('discussion')}>Обсуждение</button>
    </div>
    <button className="b-social-panel-toggle" type="button" aria-label={collapsed?'Развернуть правую панель':'Свернуть правую панель'}
      title={collapsed?'Развернуть правую панель':'Свернуть правую панель'} aria-expanded={!collapsed} aria-controls="b-social-right-panel" onClick={onCollapse}>
      <BttyIcon name={collapsed?'panelRightShow':'panelRightHide'} />
    </button>
  </div>;
}
