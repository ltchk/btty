'use client';
import React,{useEffect,useId,useRef,useState} from 'react';
import {PlatformIcon} from '@gitroom/frontend/components/ui/platform.icon.component';
import type {SocialTextWarning} from './social-text-limit-preview';
import {socialEditorLimitRange} from './social-text-limit-range';

type Entry={warning:SocialTextWarning;range:Range;x:number;y:number;height:number};
type Group={key:string;entries:Entry[];x:number;y:number;popupX:number;popupY:number;popupWidth:number;popupHeight:number;above:boolean};

export function SocialTextLimitAnnotations({holder,body,warnings}:{holder:React.RefObject<HTMLDivElement|null>;body:string;warnings:SocialTextWarning[]}){
 const overlay=useRef<HTMLDivElement>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const latest=useRef({body,warnings});latest.current={body,warnings};
 const [groups,setGroups]=useState<Group[]>([]),[opened,setOpened]=useState<string>(),[detail,setDetail]=useState<string>(),[pinned,setPinned]=useState(false),[tints,setTints]=useState<React.CSSProperties[]>([]);
 const name='btty-social-limit-'+useId().replace(/[^a-zA-Z0-9-]/g,'');
 const signature=JSON.stringify(warnings.map(w=>[w.clientId,w.platform,w.limit,w.count,w.accountName,w.message]));
 const clearTimer=()=>{if(timer.current)clearTimeout(timer.current);};
 const close=()=>{clearTimer();setOpened(undefined);setDetail(undefined);setPinned(false);};
 useEffect(()=>{
  const target=holder.current,host=target?.closest<HTMLElement>('.b-social-block-editor');if(!target||!host)return;
  let frame=0,disposed=false;
  const measure=()=>{
   if(disposed)return;
   const {body,warnings}=latest.current,card=host.closest('.b-social-compose')?.getBoundingClientRect()||host.getBoundingClientRect();
   const area=host.closest('.b-social-edit-area')?.getBoundingClientRect();
   const right=Math.min(area?.right??window.innerWidth,window.innerWidth)-8;
   const margin=right-card.right>=53;
   if(warnings.length)host.dataset.limitRail=margin?'margin':'inside';else delete host.dataset.limitRail;
   const box=host.getBoundingClientRect(),rail=(margin?card.right+4:card.right-55)-box.left;
   const entries:Entry[]=[];
   for(const warning of warnings){
    const result=socialEditorLimitRange(target,body,warning.platform,warning.limit);if(!result)continue;
    const rect=result.head.getClientRects?.()[0];if(!rect?.height)continue;
    entries.push({warning,range:result.range,x:rect.left-box.left,y:rect.top-box.top,height:rect.height});
   }
   entries.sort((a,b)=>a.y-b.y||a.x-b.x||a.warning.clientId.localeCompare(b.warning.clientId));
   const rows:Group[]=[];
   for(const entry of entries){
    const previous=rows[rows.length-1],y=entry.y+entry.height;
    if(previous&&y-previous.y<24){previous.entries.push(entry);continue;}
    const width=Math.max(1,Math.min(320,card.width-16,window.innerWidth-16));
    const popupX=Math.max(Math.max(8,card.left)-box.left,Math.min(rail+60-width,right-box.left-width));
    const below=window.innerHeight-(box.top+y+16)-8,above=below<100&&box.top+y>window.innerHeight/2;
    rows.push({key:entry.warning.clientId,entries:[entry],x:rail,y,popupX,popupY:y+(above?-16:16),popupWidth:width,popupHeight:Math.max(48,Math.min(256,above?box.top+y-24:below)),above});
   }
   setGroups(rows);
  };
  const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
  const mutation=new MutationObserver(queue);mutation.observe(target,{childList:true,subtree:true,characterData:true});
  const resize=typeof ResizeObserver==='undefined'?undefined:new ResizeObserver(queue);resize?.observe(host);resize?.observe(target);
  window.addEventListener('resize',queue);window.addEventListener('scroll',queue,true);
  document.fonts?.ready.then(()=>{if(!disposed)queue();});queue();
  return()=>{disposed=true;cancelAnimationFrame(frame);mutation.disconnect();resize?.disconnect();window.removeEventListener('resize',queue);window.removeEventListener('scroll',queue,true);delete host.dataset.limitRail;};
 },[holder,body,signature]);
 const group=groups.find(g=>g.key===opened),active=group?.entries.find(e=>e.warning.clientId===detail)||group?.entries[0];
 useEffect(()=>{
  const registry=typeof CSS==='undefined'?undefined:(CSS as any).highlights,HighlightClass=(globalThis as any).Highlight;
  if(registry&&HighlightClass){
   if(active)registry.set(name,new HighlightClass(active.range));else registry.delete(name);
   setTints([]);return()=>{registry.delete(name);};
  }
  const box=holder.current?.closest('.b-social-block-editor')?.getBoundingClientRect();
  setTints(active&&box?Array.from(active.range.getClientRects?.()||[]).filter(r=>r.height&&r.width).map(r=>({left:r.left-box.left,top:r.top-box.top,width:r.width,height:r.height})):[]);
 },[active,name,holder]);
 useEffect(()=>{
  const outside=(event:PointerEvent)=>{if(!overlay.current?.contains(event.target as Node))close();};
  document.addEventListener('pointerdown',outside);return()=>{clearTimer();document.removeEventListener('pointerdown',outside);};
 },[]);
 const enter=(g:Group)=>{clearTimer();if(opened!==g.key){setDetail(g.entries[0].warning.clientId);setPinned(false);}setOpened(g.key);};
 const leave=()=>{clearTimer();if(!pinned)timer.current=setTimeout(()=>{setOpened(undefined);setDetail(undefined);},150);};
 if(!groups.length)return null;
 return <div ref={overlay} className="b-social-limit-annotations" role="group" aria-label="Ограничения выбранных площадок для текущего текста" onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}}}>
  <style>{`.b-social-block-editor .b-editorjs-block::highlight(${name}) { background-color:rgba(251,80,80,.17); }`}</style>
  {tints.map((style,i)=><span key={i} className="b-social-limit-tint" style={style} aria-hidden="true"/>)}
  {groups.flatMap(g=>g.entries.map(e=><span key={e.warning.clientId} aria-hidden="true" className="b-social-limit-path" data-active={active?.warning.clientId===e.warning.clientId||undefined} style={{left:e.x,top:e.y,width:Math.max(0,g.x-e.x),height:e.height}}/>))}
  {groups.map(g=>{
   const expanded=opened===g.key,networks=[...new Set(g.entries.map(e=>e.warning.platform))];
   return <div key={g.key} className="b-social-limit-group" style={{left:g.x,top:g.y-12}} onMouseEnter={()=>enter(g)} onMouseLeave={leave} onBlur={event=>{if(!pinned&&!event.currentTarget.contains(event.relatedTarget as Node))leave();}}>
    <button type="button" className="b-social-limit-marker" aria-label={g.entries.map(e=>e.warning.label+': '+e.warning.accountName+', лишних символов '+e.warning.excess).join('; ')} aria-expanded={expanded} aria-controls={expanded?name+'-details':undefined}
     onFocus={()=>enter(g)} onClick={()=>{if(expanded&&pinned)close();else{enter(g);setPinned(true);}}}>
     <span className="b-social-limit-warning" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M7.1 2.5a1 1 0 0 1 1.8 0l5.5 9.5a1 1 0 0 1-.9 1.5h-11a1 1 0 0 1-.9-1.5l5.5-9.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/><path d="M8 5.5V9M8 11v.1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg></span>
     <span className="b-social-limit-networks" aria-hidden="true">{networks.slice(0,3).map(platform=><span key={platform} className="b-social-limit-network" data-platform={platform}><PlatformIcon identifier={platform} size={15}/></span>)}{networks.length>3&&<span className="b-social-limit-more">+{networks.length-3}</span>}</span>
    </button>
    {expanded&&<section id={name+'-details'} className="b-social-limit-details" aria-label="Ограничения длины текста" style={{left:g.popupX-g.x,top:g.popupY-g.y+12,width:g.popupWidth,maxHeight:g.popupHeight,transform:g.above?'translateY(-100%)':undefined}}>
     {g.entries.map(e=><button type="button" className="b-social-limit-detail" key={e.warning.clientId} aria-pressed={active?.warning.clientId===e.warning.clientId} onMouseEnter={()=>setDetail(e.warning.clientId)} onFocus={()=>setDetail(e.warning.clientId)} onClick={()=>setDetail(e.warning.clientId)}>
      <span className="b-social-limit-detail-heading"><span className="b-social-limit-network" data-platform={e.warning.platform}><PlatformIcon identifier={e.warning.platform} size={15}/></span><strong>{e.warning.label}</strong><span>{e.warning.accountName}</span></span>
      <span>{e.warning.message}</span>
     </button>)}
    </section>}
   </div>;
  })}
 </div>;
}
