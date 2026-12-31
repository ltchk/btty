import React from 'react';
import './post-document.css';

export type PostDocument = {name:string;byteSize:number};

export function documentSize(bytes:number) {
  const unit=bytes>=1024**2 ? 1024**2 : bytes>=1024 ? 1024 : 1;
  return Number((bytes/unit).toFixed(2))+' '+(unit===1?'B':unit===1024?'KB':'MB');
}

export function DocumentTile({file}:{file:PostDocument}) {
  const extension=file.name.split('.').pop() || '';
  return <span className="b-post-document" title={file.name}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v4a1 1 0 0 0 1 1h4"/>
    </svg>
    <small>{extension.toLowerCase()} &nbsp;{documentSize(file.byteSize).replace('B','b')}</small>
  </span>;
}
