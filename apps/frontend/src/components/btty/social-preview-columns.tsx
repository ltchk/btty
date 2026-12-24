'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'btty.social.preview-width.v1';
const MIN_PREVIEW = 280, MIN_EDITOR = 480, MOBILE_BREAKPOINT = 820;
const clamp = (width:number, available:number) => Math.min(Math.max(MIN_PREVIEW, width), Math.max(MIN_PREVIEW, available - MIN_EDITOR));
function remember(width:number|null) {
  try {
    if(width===null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, String(width));
  } catch { /* Resizing remains available when browser storage is disabled. */ }
}

// Only this lightweight shell rerenders during a drag. The editor/preview are
// unchanged children: resizing cannot update text, recipients or material state.
export function SocialPreviewColumns({children, empty, collapsed}: {
  children:React.ReactNode; empty:boolean; collapsed:boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const preference = useRef<number|null>(null);
  const drag = useRef<{pointerId:number; startX:number; startWidth:number; lastWidth:number; initial:number|null; handle:HTMLDivElement}|null>(null);
  const [width, setWidth] = useState<number|null>(null);
  const [available, setAvailable] = useState(0);
  const [resizing, setResizing] = useState(false);
  const update = useCallback((value:number|null) => { preference.current=value; setWidth(value); }, []);
  const finish = useCallback((cancel=false) => {
    const active=drag.current;
    if(!active) return;
    drag.current=null;
    update(cancel ? active.initial : active.lastWidth);
    setResizing(false);
    if(active.handle.hasPointerCapture(active.pointerId)) active.handle.releasePointerCapture(active.pointerId);
    if(!cancel) remember(active.lastWidth);
  }, [update]);

  useEffect(() => {
    try {
      const saved=Number(localStorage.getItem(STORAGE_KEY));
      if(Number.isFinite(saved) && saved>=MIN_PREVIEW && saved<=32768) update(saved);
    } catch { /* Use the approved default width. */ }
    const element=container.current;
    if(!element) return;
    const measure=()=>setAvailable(element.getBoundingClientRect().width);
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(element);
    const cancel=()=>finish(true);
    window.addEventListener('blur',cancel);
    return ()=>{observer.disconnect();window.removeEventListener('blur',cancel);drag.current=null;};
  }, [finish,update]);
  useEffect(()=>{if(collapsed || available<=MOBILE_BREAKPOINT) finish(true);},[collapsed,available,finish]);

  const current=clamp(width ?? Math.min((available+20)/3,566.67),available);
  const reset=()=>{finish(true);update(null);remember(null);};
  return <div ref={container} className="b-social-columns" data-empty={empty} data-resizing={resizing || undefined}
    style={width===null ? undefined : {'--b-social-preview-width':`${width}px`} as React.CSSProperties}>
    {children}
    {!collapsed && available>MOBILE_BREAKPOINT && <div className="b-social-preview-resizer" role="separator" tabIndex={0}
      aria-label="Ширина панели предпросмотра" aria-orientation="vertical" aria-controls="b-social-right-panel"
      aria-valuemin={MIN_PREVIEW} aria-valuemax={Math.round(Math.max(MIN_PREVIEW,available-MIN_EDITOR))}
      aria-valuenow={Math.round(current)} aria-valuetext={`${Math.round(current)} пикселей`}
      title="Потяните границу для изменения ширины. Двойной щелчок — исходная ширина."
      onPointerDown={event=>{
        if(event.button!==0 || !event.isPrimary || drag.current) return;
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current={pointerId:event.pointerId,startX:event.clientX,startWidth:current,lastWidth:current,initial:preference.current,handle:event.currentTarget};
        setResizing(true);
      }}
      onPointerMove={event=>{
        const active=drag.current;
        if(!active || active.pointerId!==event.pointerId) return;
        const next=clamp(active.startWidth+active.startX-event.clientX,container.current?.getBoundingClientRect().width || available);
        active.lastWidth=next;
        update(next);
      }}
      onPointerUp={()=>finish()} onPointerCancel={()=>finish(true)} onLostPointerCapture={()=>finish()}
      onDoubleClick={reset}
      onKeyDown={event=>{
        if(event.key==='Escape'){if(drag.current){event.preventDefault();finish(true);}return;}
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        if(drag.current) return;
        const next=clamp(event.key==='Home'?MIN_PREVIEW:event.key==='End'?available-MIN_EDITOR:current+(event.key==='ArrowLeft'?1:-1)*(event.shiftKey?50:10),available);
        update(next);remember(next);
      }}/>}
  </div>;
}
