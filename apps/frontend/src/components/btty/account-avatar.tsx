import React from 'react';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';

export function AccountAvatar({ name, picture, platform }: { name: string; picture?: string; platform: string }) {
  return (
    <span className="b-social-avatar" aria-hidden="true">
      {picture ? <img src={picture} alt="" onError={e => { e.currentTarget.hidden = true; }} /> : null}
      <span>{name.trim().slice(0, 2).toUpperCase()}</span>
      {platform && <PlatformIcon identifier={platform} size={16} className="b-social-avatar-platform" iconClassName="rounded-full" />}
    </span>
  );
}
