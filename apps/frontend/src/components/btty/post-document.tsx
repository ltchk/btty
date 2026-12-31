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
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M5 3h9l5 5v13H5zM14 3v5h5M8 12h8M8 16h6"/>
    </svg>
    <small>{extension.toLowerCase()} &nbsp;{documentSize(file.byteSize).replace('B','b')}</small>
  </span>;
}
