import React from 'react';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';

export function AccountAvatar({ name, picture, platform, warning }: { name: string; picture?: string; platform: string; warning?: string }) {
  return (
    <span className="b-social-avatar" aria-hidden="true">
      {picture ? <img src={picture} alt="" onError={e => { e.currentTarget.hidden = true; }} /> : null}
      <span>{name.trim().slice(0, 2).toUpperCase()}</span>
      {warning && <span className="b-social-avatar-warning" title={warning}>
        <svg viewBox="0 0 16 16" fill="none"><path d="M7.1 2.5a1 1 0 0 1 1.8 0l5.5 9.5a1 1 0 0 1-.9 1.5h-11a1 1 0 0 1-.9-1.5l5.5-9.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/><path d="M8 5.5V9M8 11v.1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
      </span>}
      {platform && <PlatformIcon identifier={platform} size={16} className="b-social-avatar-platform" iconClassName="rounded-full" />}
    </span>
  );
}
