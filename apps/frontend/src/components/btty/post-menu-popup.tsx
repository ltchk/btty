import React, {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import './post-menu.css';

export function PostMenuPopup({trigger,setOpen,children,published,compact,attachment}:{
  trigger:React.RefObject<HTMLButtonElement | null>;
  setOpen:(open:boolean)=>void;
  children:React.ReactNode;
  published?:boolean;
  compact?:boolean;
  attachment?:boolean;
}) {
  const popup=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!trigger.current || !popup.current) return;
    const menu=popup.current;
    const rect=trigger.current.getBoundingClientRect();
    menu.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(8,Math.min(rect.bottom,window.innerHeight-menu.offsetHeight-8))+'px';
    menu.querySelector<HTMLElement>('button,a')?.focus({preventScroll:true});
    const dismiss=()=>setOpen(false);
    const outside=(event:PointerEvent)=>{
      if (!menu.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) dismiss();
    };
    document.addEventListener('pointerdown',outside);
    window.addEventListener('resize',dismiss);
    window.addEventListener('scroll',dismiss,true);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      window.removeEventListener('resize',dismiss);
      window.removeEventListener('scroll',dismiss,true);
    };
  },[trigger,setOpen]);
  return createPortal(<div className="btty b-pmp b-post-menu" data-published={published} data-compact={compact}
    data-attachment={attachment} role="menu" aria-label={attachment?'Действия с файлом':undefined} ref={popup}
      onBlur={e=>{if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget!==trigger.current) setOpen(false)}}
      onKeyDown={e=>{
        if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}
        if(['ArrowDown','ArrowUp'].includes(e.key)) {
          e.preventDefault();
          const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)'));
          const index=items.indexOf(document.activeElement as HTMLElement);
          items[(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
        }
      }}>
    {children}
  </div>,document.body);
}
