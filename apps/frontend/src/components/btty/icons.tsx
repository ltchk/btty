import React from 'react';
import { referenceIcons } from './reference-icons';
export type BttyIconName = keyof typeof referenceIcons;
export function BttyIcon({ name }: { name: BttyIconName }) {
  const icon = referenceIcons[name];
  return (
    <svg
      viewBox={icon.viewBox}
      width="24"
      height="24"
      fill={icon.fill}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon.body }}
    />
  );
}
