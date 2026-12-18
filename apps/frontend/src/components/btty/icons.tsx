import React from 'react';
const paths = {
  bold: <path d="M6 3h7a5 5 0 0 1 0 10H6V3Zm0 10h8a4 4 0 0 1 0 8H6v-8Z" />,
  italic: <path d="M9 3h11M4 21h11M15 3 9 21" />,
  underline: <path d="M6 3v9a6 6 0 0 0 12 0V3M4 21h16" />,
  bullet: <path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01" />,
  ordered: (
    <>
      <path d="M9 5h12M9 12h12M9 19h12M2 3h2v5M2 11c4-3 5 1 2 3l-2 2h4M2 19h3l-2 2h2" />
    </>
  ),
  undo: <path d="m8 3-6 6 6 6M2 9h12a7 7 0 0 1 0 14" />,
  redo: <path d="m16 3 6 6-6 6M22 9H10a7 7 0 0 0 0 14" />,
  link: (
    <path
      d="m10 13 4-4M7 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M17 8l2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"
      transform="translate(1 0) scale(.9)"
    />
  ),
  focus: <path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5" />,
  arrow: <path d="m10 5-7 7 7 7M3 12h18" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  edit: (
    <>
      <path d="m14 5 5 5M3 21l5-1L21 7l-5-5L3 15Z" />
    </>
  ),
  history: (
    <>
      <path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="10" cy="10" r="6" />
      <path d="m15 15 5 5" />
    </>
  ),
  doc: (
    <>
      <path d="M5 3h10l4 4v14H5Z" />
      <path d="M14 3v5h5M8 12h8M8 16h6" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="5" width="13" height="14" rx="2" />
      <path d="m16 10 5-4v12l-5-4" />
    </>
  ),

  home: (
    <>
      <path d="m3 10 9-7 9 7v10H3Z" />
      <path d="M9 20v-7h6v7" />
    </>
  ),
  cases: (
    <>
      <rect x="3" y="6" width="18" height="15" rx="2" />
      <path d="M8 6V3h8v3M3 11h18" />
    </>
  ),
  review: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="m8 12 3 3 5-6M8 7h8" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4m10-4v4M3 10h18M7 14h2m4 0h4" />
    </>
  ),
  media: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8" cy="8" r="1.5" />
      <path d="m3 17 6-6 4 4 3-3 5 5" />
    </>
  ),
  channels: (
    <path d="m9 15 6-6M8 11l-2 2a4 4 0 0 0 6 6l2-2M16 13l2-2a4 4 0 0 0-6-6l-2 2" />
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m9 3-1 3-3 1-2 4 2 2v3l3 2 2 3h4l2-3 3-2v-3l2-2-2-4-3-1-1-3Z" />
    </>
  ),
  leaf: (
    <>
      <path d="M20 3C7 2 2 8 5 15c3 7 15 3 15-12Z" />
      <path d="m4 21 11-11" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  chevron: <path d="m9 5 7 7-7 7" />,
};
export type BttyIconName = keyof typeof paths;
export function BttyIcon({ name }: { name: BttyIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
