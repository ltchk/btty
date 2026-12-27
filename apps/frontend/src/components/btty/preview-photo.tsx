'use client';
import React from 'react';

// Reuse the selected local media URL, never request a remote page or metadata.
// The foreground keeps its proportions; the clipped backdrop fills the frame.
export function PreviewPhoto({src,ratio=1,onRatio}:{src:string;ratio?:number;onRatio?:(ratio:number)=>void}){
  return <div className="b-provider-photo" style={{aspectRatio:ratio}}>
    <img className="b-provider-photo-backdrop" loading="lazy" decoding="async" src={src} alt="" aria-hidden="true"/>
    <img className="b-provider-photo-image" loading="lazy" decoding="async" src={src} alt="Фото публикации" onLoad={event=>{
      const {naturalWidth,naturalHeight}=event.currentTarget;
      if(naturalWidth&&naturalHeight)onRatio?.(naturalWidth/naturalHeight);
    }}/>
  </div>;
}
