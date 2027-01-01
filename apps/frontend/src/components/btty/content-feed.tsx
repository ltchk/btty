'use client';
import './content-feed.css';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { contentSections } from './navigation';
import { readLibrary } from './social-post-actions';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { errorText, useBtty, useBttyData } from './api';
import { Catalog } from './catalog';
import { ContentBoard } from './content-board';
import { articleExcerpt } from './case-overview';
import { socialTextContent } from './social-text-limits';
import { CreateControl, PlatformBadge } from './home';
import { CardWorkflow, PostMenu } from './post-menu';
import {telegramActionLabel} from './telegram-action-label';
import { PostMediaViewer } from './post-media-viewer';
import { DocumentTile, documentSize, type PostDocument } from './post-document';
import { publicationResult } from './publication-result';
import { Dialog } from './dialog';
import { BttyIcon } from './icons';
import { SocialToolIcon } from './social-tool-icons';
import { defaultZone, localInput, zonedISO } from './time';
import { resolveScheduleTime } from './schedule-time';
import { LoadState } from './ui';

const views = {board:'Доска',day:'День',week:'Неделя',month:'Месяц',instagram:'Сетка Instagram'};
type View = keyof typeof views;
const columns = {draft:'Черновик',review:'Согласование',scheduled:'Ожидающие',published:'Опубликованные',errors:'Ошибки'};
export type Column = keyof typeof columns;
const statuses:Record<string,[Column,string]> = {
  DRAFT:['draft','Черновик'], CHANGES_REQUESTED:['draft','В работе'],
  IN_REVIEW:['review','На согласовании'], APPROVED:['review','Согласовано'],
  READY:['scheduled','Ожидает публикации'], EXECUTING:['scheduled','Публикуется'],
  SENT:['published','Опубликовано'], FAILED_SAFE:['errors','Ошибка отправки'],
  UNKNOWN:['errors','Результат неизвестен'], BLOCKED:['errors','Отправка остановлена'],
  DELETED:['draft','Удалено в Telegram'],
};
export type Post = {
  id:string;contentItemId:string;caseId:string|null;date:string;status:string;title:string;
  materialVersion:number;individualSchedule:boolean;partialCount?:number|null;completedAt?:string|null;
  publicationId:string; revisionId:string; removalId:string|null; version:number; shareId:string|null; removalPending:boolean;
  body:string;format:string;formatKey:string;channelName:string|null;integrationId:string|null;
  platformKey:string|null;author:string;rubric:string|null;remoteUrl:string|null;errorCode:string|null;
  media:{id:string;mime:string;document?:PostDocument;fileInfo?:PostDocument}[];
  telegramActions?:{action:'pin'|'comment';outcome:string;errorCode?:string}[];
  telegramSettings?:{disable_sound?:boolean;send_in_circle?:boolean;telegramMode?:string;bttyVideoCovers?:Record<string,string>};
};
type Account = {integrationId:string;name:string;picture?:string;platformKey:string;telegramBot?:boolean};
type Filters = Record<'account'|'format'|'status'|'rubric'|'author',string[]>;
const emptyFilters:Filters = {account:[],format:[],status:[],rubric:[],author:[]};
const statusOptions:Record<string,string> = {
  published:'Опубликованные',scheduled:'Ожидают публикацию',errors:'Ошибки',
  draft:'Черновики',DELETED:'Удалено',CHANGES_REQUESTED:'В работе',review:'На согласовании',
};
const statusFilter = (post:Post) => ['DELETED','CHANGES_REQUESTED'].includes(post.status) ? post.status : statuses[post.status][0];
const formats:Record<string,string> = {post:'Посты',story:'Истории',short_video:'Reels/Shorts/Clips',video:'Видео',carousel:'Карусель'};
const weekDays = ['пн','вт','ср','чт','пт','сб','вс'];
// Federal holidays under Article 112 of the Russian Labour Code, in local calendar dates.
const holidays = new Set(['01-01','01-02','01-03','01-04','01-05','01-06','01-07','01-08',
  '02-23','03-08','05-01','05-09','06-12','11-04']);
const isHoliday = (day:string) => holidays.has(day.slice(5));
const asDate = (day:string) => new Date(day+'T00:00:00Z');
const iso = (date:Date) => date.toISOString().slice(0,10);
const shift = (day:string,delta:number) => iso(new Date(asDate(day).getTime()+delta*86400000));
const monday = (day:string) => shift(day,-((asDate(day).getUTCDay()+6)%7));
const monthStart = (day:string,delta=0) => {
  const d = asDate(day);
  d.setUTCMonth(d.getUTCMonth()+delta,1);
  return iso(d);
};
const daysFrom = (day:string,count:number) => Array.from({length:count},(_,i)=>shift(day,i));
const dateLabel = (day:string,options:Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('ru-RU',{...options,timeZone:'UTC'}).format(asDate(day)).replace(/\sг\.$/,'');
const heading = (day:string,view:View) => {
  if (view==='board' || view==='instagram') return views[view];
  const full = {day:'numeric',month:'long',year:'numeric'} as const;
  if (view==='week') return dateLabel(monday(day),full)+' – '+dateLabel(shift(monday(day),6),full);
  return dateLabel(day,view==='month' ? {month:'long',year:'numeric'} : {...full,weekday:'short'});
};
function PeriodButtons({label,move}:{label:string;move:(delta:number)=>void}) {
  return <div className="b-feed-period">
    <button aria-label="Назад" onClick={()=>move(-1)}><SocialToolIcon name="arrowLeft"/></button>
    <button aria-label="Вперёд" onClick={()=>move(1)}><SocialToolIcon name="arrowRight"/></button>
    {label}
  </div>;
}

function CardText({text,href,view,channel}:{
  text:string;href:string;view:View;channel?:string|null;
}) {
  const preview=useRef<HTMLSpanElement>(null);
  const [expanded,setExpanded]=useState(false);
  const [overflow,setOverflow]=useState(false);
  useEffect(()=>{
    const element=preview.current;
    if (!element || expanded || view!=='day') return;
    const measure=()=>setOverflow(element.scrollHeight>element.clientHeight);
    measure();
    if (typeof ResizeObserver==='undefined') return;
    const observer=new ResizeObserver(measure);
    observer.observe(element);
    return ()=>observer.disconnect();
  },[text,expanded,view]);
  return <>
    <Link href={href} className="b-feed-post" draggable={view==='day' || view==='instagram'}
      aria-label={text || channel || 'Открыть публикацию'}>
      {text && <span ref={preview} data-collapsed={!expanded}>{text}</span>}
    </Link>
    {view==='day' && overflow && !expanded && <button type="button" className="b-feed-show-full"
      onClick={()=>setExpanded(true)}>Показать полностью</button>}
  </>;
}

const Card=React.memo(function Card({post,account,view,zone,reload,showDate}:{post:Post;account?:Account;view:View;zone:string;reload:()=>Promise<void>;showDate:boolean}) {
  const {backendUrl} = useVariables();
  const [viewerId,setViewerId]=useState<string>();
  const [showStatus,setShowStatus]=useState(false);
  const [failedPicture,setFailedPicture] = useState(false);
  const [column,label] = statuses[post.status];
  const result=publicationResult(post);
  const hasError=column==='errors' || post.status==='SENT' && result.failed;
  const status=post.partialCount ? 'Опубликовано частично' : label;
  const errorMessage=hasError && ((post.platformKey==='telegram'?'Telegram: ':'')+
    (result.message || result.title)+' ID поста: '+post.contentItemId+'.');
  const wall = localInput(post.date,zone);
  const channel = post.channelName || account?.name;
  const path = post.caseId ? '/btty/cases/'+post.caseId : '/btty/content/'+post.contentItemId;
  const query = new URLSearchParams();
  if (post.status==='READY') query.set('dispatch',post.id);
  else if (post.individualSchedule) query.set('publication',post.publicationId);
  if (view==='board' && ['READY','DRAFT'].includes(post.status)) query.set('view','board');
  const href = query.size ? path+'?'+query : path;
  const media = post.media.filter(m=>m.mime.startsWith('image/') || m.mime.startsWith('video/') ||
    (m.document || m.mime.startsWith('audio/')) && view!=='instagram');
  const src = (id:string) => backendUrl+'/btty/v1/content/'+post.contentItemId+'/asset-versions/'+id+'/download';
  const text = (view==='day' ? socialTextContent(post.body,post.format,post.platformKey || '') :
    articleExcerpt(post.body,post.format)) || post.title;
  const actions=post.telegramActions?.map(a=>telegramActionLabel(a)) || [];
  const tooltip = [status,post.errorCode && errorText(422,post.errorCode),...actions].filter(Boolean).join(' · ');
  const author = post.author.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
  return <article className="b-feed-card" data-trash={!!post.removalId} data-status={column}
    data-error={hasError||undefined} aria-label={post.removalId?'Корзина':status}>
    <header>
      {view==='day' && channel && <span className="b-home-avatar" title={channel}>
        {account?.picture && !failedPicture
          ? <img src={account.picture} onError={()=>setFailedPicture(true)} alt={channel}/>
          : channel.slice(0,2).toUpperCase()}
        {post.platformKey && <span className="b-home-avatar-badge"><PlatformBadge platform={post.platformKey}/></span>}
        {hasError && <span className="b-feed-avatar-error" aria-hidden="true">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 2.4a1.15 1.15 0 0 1 2 0L14.2 12a1.15 1.15 0 0 1-1 1.7H2.8a1.15 1.15 0 0 1-1-1.7Z M8 5.2v4 M8 11.4v.1"/>
          </svg>
        </span>}
      </span>}
      {view==='day' && post.telegramSettings?.disable_sound && <svg className="b-feed-silent" role="img"
        aria-label="Без звука" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 9a1 1 0 0 1 1-1h3l5-4a1 1 0 0 1 1.6.8v14.4a1 1 0 0 1-1.6.8l-5-4H3a1 1 0 0 1-1-1Z M17 9l5 6m0-6-5 6"/>
      </svg>}
      <time dateTime={post.date}>{view==='day' ? wall.slice(11).replace(/^0/,'') : wall.slice(11)}
        {(showDate || hasError && view==='day') && <small>{dateLabel(wall.slice(0,10),{day:'numeric',month:'long'})}</small>}
      </time>
      {view!=='board' && !post.removalId && (hasError ?
        <button type="button" className="b-feed-error-status" aria-label={status} title={tooltip} onClick={()=>setShowStatus(true)}/> :
        <span role="img" aria-label={status} title={tooltip} tabIndex={0} className="b-feed-dot"/>)}
      <PostMenu post={post} href={href} telegram={!!account?.telegramBot} zone={zone} reload={reload}
        compact={view==='week'||view==='month'}/>
    </header>
    {hasError && view!=='instagram' && <div className="b-feed-error">{errorMessage}</div>}
    {showStatus && <Dialog title="Статус публикации" className="b-post-dialog" close={()=>setShowStatus(false)}>
      <div className="b-feed-error">{errorMessage}</div>
    </Dialog>}
    <CardText key={post.revisionId} text={text} href={href} view={view} channel={channel}/>
    {media.length>0 && <div className="b-feed-attachments">
      {media.map((file,index)=>file.document || file.mime.startsWith('audio/') && file.fileInfo ?
        <DocumentTile key={file.id} file={(file.document || file.fileInfo)!}/> :
        <button key={file.id} type="button" className="b-feed-media-button"
          aria-label={(file.mime.startsWith('video/')?'Открыть видео ':'Открыть фото ')+(index+1)}
          onClick={()=>setViewerId(file.id)}>
          {file.mime.startsWith('video/') ?
            <video src={src(file.id)} muted playsInline preload="metadata" draggable={false}
              poster={post.telegramSettings?.bttyVideoCovers?.[file.id] && src(post.telegramSettings.bttyVideoCovers[file.id])}/> :
            <img alt="" src={src(file.id)} loading="lazy" draggable={false}/>}
          {view==='day' && file.mime==='image/gif' && <small className="b-feed-gif-size">
            Gif{file.fileInfo && ' '+documentSize(file.fileInfo.byteSize).replace('B','b')}
          </small>}
        </button>)}
    </div>}
    {viewerId && <PostMediaViewer files={media.map(file=>({...file,path:src(file.id),
      poster:post.telegramSettings?.bttyVideoCovers?.[file.id] && src(post.telegramSettings.bttyVideoCovers[file.id])}))}
      initialId={viewerId} close={()=>setViewerId(undefined)}/>}
    {view!=='instagram' && <footer>
      {view!=='day' && post.platformKey && <span title={channel || undefined}><PlatformBadge platform={post.platformKey}/></span>}
      {view==='day' && author && <span className="b-feed-author" title={post.author}>{author}</span>}
      {!post.caseId && <Link href={path+'?tab=discussion'} draggable={view!=='month' && view!=='week'}
        title="Обсуждение" aria-label="Обсуждение"><SocialToolIcon name="discussion"/></Link>}
    </footer>}
    {view!=='instagram' && <CardWorkflow post={post} zone={zone}
      telegram={!!account?.telegramBot} compact={view!=='day'} reload={reload}/>}
  </article>;
});

function FilterButton({label,items,selected,change,multiple}:{
  label:string;items:string[][];selected:string[];change:(values:string[])=>void;multiple:string;
}) {
  const [open,setOpen]=useState(false);
  const [search,setSearch]=useState('');
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!open) return;
    const close=(e:PointerEvent)=>{if (!root.current?.contains(e.target as Node)) setOpen(false);};
    document.addEventListener('pointerdown',close);
    return ()=>document.removeEventListener('pointerdown',close);
  },[open]);
  const name=selected.length>1 ? selected.length+' '+multiple : items.find(([id])=>id===selected[0])?.[1] || label;
  const clear=()=>{change([]);setOpen(false);};
  return <div ref={root} className="b-feed-choice" data-active={!!selected.length}
    onKeyDown={e=>{if(e.key==='Escape')setOpen(false);}}>
    <button aria-expanded={open} onClick={()=>{setSearch('');setOpen(!open);}}>{name}</button>
    {!!selected.length && <button aria-label={'Снять фильтр «'+name+'»'} onClick={clear}><BttyIcon name="close"/></button>}
    {open && <div className="b-feed-options">
      <input placeholder="Поиск" aria-label="Поиск" value={search} onChange={e=>setSearch(e.target.value)}/>
      <label><input type="checkbox" checked={!selected.length} onChange={clear}/>Все</label>
      {items.filter(([,text])=>text.toLowerCase().includes(search.toLowerCase())).map(([id,text])=>
        <label key={id}><input type="checkbox" checked={selected.includes(id)}
          onChange={e=>change(e.target.checked ? [...selected,id] : selected.filter(value=>value!==id))}/>{text}</label>)}
    </div>}
  </div>;
}

function FilterBar({posts,accounts,values,change,hold,setHold,all,view,byHour,setByHour}:{
  posts:Post[];accounts:Account[];values:Filters;change:(v:Filters)=>void;hold:boolean;setHold:(v:boolean)=>void;
  all:boolean;view:View;byHour:boolean;setByHour:(v:boolean)=>void;
}) {
  const options = (key:'author'|'rubric') => Array.from(new Set(posts.map(p=>p[key]).filter(Boolean)))
    .map(name=>[name!,name!]);
  const select = (key:keyof Filters,label:string,items:string[][],multiple:string) =>
    <FilterButton label={label} items={items} multiple={multiple} selected={values[key]}
      change={next=>change({...values,[key]:next})}/>;
  const toggle=(label:string,value:boolean,set:(next:boolean)=>void)=>
    <label className="b-feed-switch"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{label}</label>;
  return <div className="b-feed-filters">
    {select('account','Все аккаунты',accounts.map(a=>[a.integrationId,a.name]),'аккаунта')}
    {select('format','Все публикации',Object.entries(formats),'типа публикаций')}
    {all && select('status','Все статусы',Object.entries(statusOptions),'статуса')}
    {select('rubric','Все рубрики',options('rubric'),'рубрики')}
    {select('author','Все авторы',options('author'),'автора')}
    {all && view==='day' && toggle('Не обновлять календарь',hold,setHold)}
    {all && view==='week' && toggle('По часам',byHour,setByHour)}
  </div>;
}

function Calendar({month,today,range,posts,loading,changeMonth,openMonth,choose,selectStatus}:{
  month:string;today:string;range:string[];posts:Post[];changeMonth:(m:string)=>void;
  loading:boolean;
  openMonth:()=>void;choose:(d:string)=>void;selectStatus:(group:Column)=>void;
}) {
  const [collapsed,setCollapsed] = useState(false);
  // Keep the last complete month visible while its replacement is being fetched.
  const previous = useRef<{month:string;posts:Post[];range:string[]} | null>(null);
  useLayoutEffect(()=>{
    if (!loading) previous.current = {month,posts,range};
  },[loading,month,posts,range]);
  const shown = loading && previous.current ? previous.current : {month,posts,range};
  const days = daysFrom(monday(shown.month),42);
  const totals:Partial<Record<Column,number>> = {};
  const counts = new Map<string,Partial<Record<Column,number>>>();
  for (const post of shown.posts) {
    const key = post.date.slice(0,10);
    const group = statuses[post.status][0];
    if (key.slice(0,7)===shown.month.slice(0,7)) totals[group]=(totals[group]||0)+1;
    if (!days.includes(key)) continue;
    const current = counts.get(key) || {};
    current[group] = (current[group] || 0) + 1;
    counts.set(key,current);
  }
  return <aside className="b-feed-calendar" aria-busy={loading}>
    <button className="b-feed-calendar-title" aria-expanded={!collapsed} onClick={()=>setCollapsed(!collapsed)}>
      <BttyIcon name="calendar"/>Календарь<BttyIcon name="down"/>
    </button>
    {!collapsed && <>
      <div className="b-feed-period">
        <button aria-label="Предыдущий месяц" onClick={()=>changeMonth(monthStart(month,-1))}><SocialToolIcon name="arrowLeft"/></button>
        <button onClick={openMonth}>{dateLabel(shown.month,{month:'long',year:'numeric'})}</button>
        <button aria-label="Следующий месяц" onClick={()=>changeMonth(monthStart(month,1))}><SocialToolIcon name="arrowRight"/></button>
      </div>
      <div className="b-feed-days" data-week={shown.range.length===7} data-month={shown.range.length===days.length && shown.range[0]===days[0]}>
        {weekDays.map(d=><span key={d}>{d}</span>)}
        {days.map(d=><button key={d} data-outside={d.slice(0,7)!==shown.month.slice(0,7)}
          aria-label={dateLabel(d,{day:'numeric',month:'long',year:'numeric'})}
          data-weekend={asDate(d).getUTCDay()%6===0} aria-pressed={shown.range.includes(d)} onClick={()=>choose(d)}>
          <span data-selected={today===d} data-holiday={isHoliday(d)}>{Number(d.slice(8))}</span>
          <div>{Object.entries(counts.get(d)||{}).map(([key,n])=>
            <small key={key} data-status={key} title={columns[key as Column]}>{n}</small>)}</div>
        </button>)}
      </div>
      <div className="b-feed-totals">
        {Object.keys(columns).filter(key=>totals[key as Column]).map(key=>
          <button key={key} data-status={key} title={columns[key as Column]} aria-label={columns[key as Column]+': '+totals[key as Column]} onClick={()=>selectStatus(key as Column)}>
            {totals[key as Column]}
          </button>)}
      </div>
    </>}
  </aside>;
}

const minutes = (post:Post,zone:string) => {
  const [hours,minutes]=localInput(post.date,zone).slice(11).split(':').map(Number);
  return hours*60+minutes;
};

type Destination = {date:string;hour?:number;index:number};

function movedTime(post:Post,{date,hour,index}:Destination,rows:Post[],zone:string) {
  const original=minutes(post,zone);
  const current=hour===undefined ? original : hour*60+original%60;
  const previous=index ? minutes(rows[index-1],zone) : undefined;
  const next=index<rows.length ? minutes(rows[index],zone) : undefined;
  let time=current;
  if (previous!==undefined && next!==undefined) {
    time=Math.floor((previous+next)/2);
  } else if (previous!==undefined && current<=previous) {
    time=Math.min(previous+30,1439);
  } else if (next!==undefined && current>=next) {
    time=Math.max(next-30,0);
  }
  if (hour!==undefined) time=Math.max(hour*60,Math.min(hour*60+59,time));
  const clock=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');
  return resolveScheduleTime(date+'T'+clock,zone);
}

type Gesture = {
  post:Post;pointer:number;capture:Element;tile:HTMLDivElement;box:DOMRect;
  startX:number;startY:number;x:number;y:number;active:boolean;frame:number;
  target?:Destination;
};

function destinationAt(grid:HTMLElement,x:number,y:number):Destination|undefined {
  const cell=document.elementFromPoint(x,y)?.closest<HTMLElement>('section[data-date]');
  if (!cell || !grid.contains(cell)) return;
  const rows=Array.from(cell.querySelectorAll<HTMLElement>('[data-grid-card]:not([data-moving=true]) > article'));
  const index=rows.filter(row=>{
    const box=row.getBoundingClientRect();
    return y>=box.top+box.height/2;
  }).length;
  return {date:cell.dataset.date!,hour:cell.dataset.hour===undefined ? undefined : Number(cell.dataset.hour),index};
}

function CalendarGrid({range,day,today,zone,view,byHour,posts,card,choose,reload,focus,focusRef}:{
  range:string[];day:string;today:string;zone:string;view:'week'|'month';byHour:boolean;
  posts:Post[];card:(post:Post)=>React.ReactNode;choose:(day:string)=>void;reload:()=>Promise<void>;
  focus:string|null;focusRef:React.RefObject<HTMLDivElement|null>;
}) {
  const {request,role}=useBtty();
  const writable=role==='ADMIN'||role==='SUPERADMIN';
  const grid=useRef<HTMLDivElement>(null);
  const gesture=useRef<Gesture|undefined>(undefined);
  const suppressClick=useRef(false);
  const [drag,setDrag]=useState<{id:string;height:number;target?:Destination}>();
  const [pending,setPending]=useState<{post:Post;target:Destination}>();
  const [error,setError]=useState('');
  const grouped=useMemo(()=>{
    const cells=new Map<string,Post[]>();
    for (const post of [...posts].reverse()) {
      const key=localInput(post.date,zone).slice(0,byHour ? 13 : 10);
      const rows=cells.get(key) || [];
      rows.push(post);
      cells.set(key,rows);
    }
    return cells;
  },[posts,zone,byHour]);

  function stop() {
    const current=gesture.current;
    if (!current) return;
    gesture.current=undefined;
    cancelAnimationFrame(current.frame);
    if (current.active) {
      current.tile.style.removeProperty('--b-left');
      current.tile.style.removeProperty('--b-top');
      current.tile.style.removeProperty('--b-width');
      setDrag(undefined);
    }
    if (current.capture.hasPointerCapture(current.pointer)) current.capture.releasePointerCapture(current.pointer);
  }

  useEffect(()=>{
    const cancel=(e:KeyboardEvent)=>{if (e.key==='Escape') stop();};
    window.addEventListener('keydown',cancel);
    window.addEventListener('blur',stop);
    return ()=>{
      window.removeEventListener('keydown',cancel);
      window.removeEventListener('blur',stop);
      stop();
    };
  },[]);

  function start(event:React.PointerEvent<HTMLDivElement>,post:Post) {
    if (!event.isPrimary || event.button!==0 || gesture.current ||
        (event.target as Element).closest('button,summary,footer')) return;
    const tile=event.currentTarget;
    const {pointerId,clientX:x,clientY:y}=event;
    const capture=event.target as Element;
    gesture.current={post,pointer:pointerId,capture,tile,box:tile.getBoundingClientRect(),
      startX:x,startY:y,x,y,active:false,frame:0};
    // Keep a normal click on the original link until the card actually moves.
    capture.setPointerCapture(pointerId);
  }

  function track(current:Gesture) {
    if (!grid.current || gesture.current!==current) return;
    const {x,y,startX,startY,tile,box}=current;
    tile.style.setProperty('--b-left',box.left+x-startX+'px');
    tile.style.setProperty('--b-top',box.top+y-startY+'px');
    const target=destinationAt(grid.current,x,y);
    const previous=current.target;
    if (previous?.date!==target?.date || previous?.hour!==target?.hour || previous?.index!==target?.index) {
      current.target=target;
      setDrag({id:current.post.id,height:box.height,target});
    }
    const scroller=grid.current.parentElement!;
    const area=scroller.getBoundingClientRect();
    const left=scroller.scrollLeft, top=window.scrollY;
    if (x>=area.left && x<=area.right) {
      scroller.scrollLeft+=x<area.left+28 ? -10 : x>area.right-28 ? 10 : 0;
      window.scrollBy(0,y<28 ? -12 : y>window.innerHeight-28 ? 12 : 0);
    }
    if (left!==scroller.scrollLeft || top!==window.scrollY) {
      current.frame=requestAnimationFrame(()=>track(current));
    }
  }

  function follow(event:React.PointerEvent<HTMLDivElement>) {
    const current=gesture.current;
    if (!current || current.pointer!==event.pointerId) return;
    current.x=event.clientX;
    current.y=event.clientY;
    if (!current.active) {
      if (Math.hypot(current.x-current.startX,current.y-current.startY)<4) return;
      current.active=true;
      suppressClick.current=true;
      current.tile.style.setProperty('--b-width',current.box.width+'px');
      setError('');
      setDrag({id:current.post.id,height:current.box.height});
    }
    cancelAnimationFrame(current.frame);
    track(current);
  }

  function finish(event:React.PointerEvent<HTMLDivElement>) {
    const current=gesture.current;
    if (!current || current.pointer!==event.pointerId) return;
    const target=current.active && grid.current && destinationAt(grid.current,event.clientX,event.clientY);
    stop();
    if (target) void move(current.post,target);
  }

  function rowsAt(date:string,hour?:number) {
    const key=hour===undefined ? date : date+'T'+String(hour).padStart(2,'0');
    return grouped.get(key) || [];
  }

  async function move(post:Post,target:Destination) {
    const rows=rowsAt(target.date,target.hour);
    if (pending || rows.findIndex(row=>row.id===post.id)===target.index) return;
    setError('');
    try {
      const others=rows.filter(row=>row.id!==post.id);
      const at=movedTime(post,target,others,zone);
      if (post.status==='READY' && Date.parse(at)<=Date.now()) throw new Error('Выберите время публикации в будущем.');
      setPending({post:{...post,date:at},target});
      const timing={at,timeZone:zone,key:crypto.randomUUID()};
      if (post.status==='READY') {
        await request('/dispatch/'+post.id+'/reschedule','POST',{...timing,expectedVersion:post.version});
      } else {
        await request('/catalog/posts/action','POST',{
          ...timing,action:'MOVE',publicationId:post.publicationId,revisionId:post.revisionId,
          expectedVersion:post.materialVersion,status:post.status,
        });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await reload();
      setPending(undefined);
    }
  }

  function cell(date:string,hour?:number) {
    const rows=pending ? rowsAt(date,hour).filter(row=>row.id!==pending.post.id) : rowsAt(date,hour);
    if (pending?.target.date===date && pending.target.hour===hour) rows.splice(pending.target.index,0,pending.post);
    const target=drag?.target;
    const over=target?.date===date && target.hour===hour;
    const others=drag ? rows.filter(row=>row.id!==drag.id) : rows;
    return <section key={date} data-date={date} data-hour={hour}
      data-outside={view==='month'&&date.slice(0,7)!==day.slice(0,7)}
      data-end={over && target.index===others.length}>
      {view==='month' && <button onClick={()=>choose(date)} data-today={date===today} data-holiday={isHoliday(date)}>
        {date.endsWith('-01') ? dateLabel(date,{day:'numeric',month:'short'}) : Number(date.slice(8))}
      </button>}
      {rows.map(post=>{
        const editable=writable && !pending && !post.caseId && !post.removalId && !post.removalPending &&
          ['DRAFT','CHANGES_REQUESTED','IN_REVIEW','APPROVED','READY'].includes(post.status);
        return <div key={post.id} ref={focus===post.id ? focusRef : undefined} data-grid-card={post.id}
          data-editable={editable} data-moving={drag?.id===post.id}
          data-before={over && others[target.index]?.id===post.id}
          onPointerDown={event=>{if (editable) start(event,post);}}
          onKeyDown={event=>{
            if (!editable || !event.altKey || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
            const next=range[range.indexOf(date)+(event.key==='ArrowLeft'?-1:1)];
            if (!next) return;
            event.preventDefault();
            const index=rowsAt(next,hour).filter(row=>minutes(row,zone)<minutes(post,zone)).length;
            void move(post,{date:next,hour,index});
          }}>{card(post)}</div>;
      })}
    </section>;
  }

  return <div ref={grid} className="b-feed-grid" data-view={view} data-hours={byHour}
    data-dragging={!!drag} aria-busy={!!pending}
    style={drag ? {'--b-gap':drag.height+'px'} as React.CSSProperties : undefined}
    onPointerDownCapture={()=>{suppressClick.current=false;}}
    onPointerMove={follow} onPointerUp={finish} onPointerCancel={stop} onLostPointerCapture={stop}
    onClickCapture={event=>{
      if (event.detail && suppressClick.current) {
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current=false;
      }
    }}>
    {error && <p role="alert">{error}</p>}
    {weekDays.map((name,i)=><button key={name} onClick={()=>choose(range[i])} disabled={view==='month'}
      data-holiday={view==='week' && isHoliday(range[i])}>
      {view==='week' ? dateLabel(range[i],{weekday:'short',day:'numeric',...(range[i].endsWith('-01')?{month:'short'}:{})}) : name}
    </button>)}
    {byHour ? <div className="b-feed-hours">
      {Array.from({length:24},(_,hour)=><React.Fragment key={hour}>
        <time>{String(hour).padStart(2,'0')}:00</time>
        {range.map(date=>cell(date,hour))}
      </React.Fragment>)}
    </div> : range.map(date=>cell(date))}
  </div>;
}

function Feed({params,toolbar}:{params:URLSearchParams;toolbar:HTMLElement|null}) {
  const section = params.get('section') || 'all';
  const all = section==='all';
  const zone = params.get('zone') || defaultZone();
  const today = localInput(new Date(),zone).slice(0,10);
  const [first,last] = (params.get('date') || '').split(',');
  const initialDay = first;

  const [day,setDay] = useState(/^\d{4}-\d{2}-\d{2}$/.test(initialDay) && !isNaN(+asDate(initialDay)) && iso(asDate(initialDay))===initialDay ? initialDay : today);
  const [month,setMonth] = useState(()=>monthStart(day));
  const [wholeMonth,setWholeMonth] = useState(()=>!!last && day===monthStart(day) && last===shift(monthStart(day,1),-1));
  const [view,setView] = useState<View>(Object.prototype.hasOwnProperty.call(views,params.get('view') || '') ? params.get('view') as View : 'day');
  const [filters,setFilters] = useState(emptyFilters);
  const [showFilters,setShowFilters] = useState(!all);
  const [hold,setHold] = useState(false);
  const [byHour,setByHour] = useState(false);
  const commands = useBttyData<{scope:string[]}>(section==='template' ? '/content/quick-commands' : null);
  const templates = commands.data?.scope ? readLibrary('btty.social.library.'+JSON.stringify(commands.data.scope)).templates : [];
  const [focus,setFocus] = useState(params.get('dispatch'));
  const [offset,setOffset] = useState(0);
  const focusRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const accounts = useBttyData<Account[]>('/content/capabilities');
  const calendarStart = view==='week' && monday(day)>shift(monday(monthStart(day)),35) ? monday(day) : monday(monthStart(day));
  const monthlyList = view==='day' && wholeMonth;
  const range = view==='week' ? daysFrom(monday(day),7) : view==='month' ? daysFrom(monday(monthStart(day)),42) :
    monthlyList || view==='board' ? [] : [day];
  const query = new URLSearchParams({offset:String(offset)});
  if(section==='trash') query.set('trash','true');
  if (all && view!=='instagram') {
    query.set('from',new Date(zonedISO(calendarStart+'T00:00',zone)).toISOString());
    query.set('to',new Date(zonedISO(shift(calendarStart,42)+'T00:00',zone)).toISOString());
  }
  const state = useBttyData<{rows:Post[]}>('/catalog/posts?'+query);
  const posts = (state.error ? [] : state.data?.rows || []).filter(p=>{
    if(section==='draft') return p.status==='DRAFT';
    if(section==='step') return ['IN_REVIEW','APPROVED','CHANGES_REQUESTED'].includes(p.status);
    if(section==='template') return templates.some(t=>t.id===p.contentItemId);
    return true;
  });
  const calendarQuery = new URLSearchParams({
    from:new Date(zonedISO(monday(month)+'T00:00',zone)).toISOString(),
    to:new Date(zonedISO(shift(monday(month),42)+'T00:00',zone)).toISOString(),
  });
  const separateCalendar=month!==monthStart(day) || calendarStart!==monday(month);
  const calendar = useBttyData<{rows:Post[]}>(all && separateCalendar ? '/catalog/posts?'+calendarQuery : null);
  const selected = posts.find(p=>p.id===focus);
  const pending = posts.some(p=>p.status==='EXECUTING' || p.status==='READY' && Date.parse(p.date)<=Date.now());
  useLayoutEffect(()=>{
    mainRef.current?.scrollTo?.(0,0);
  },[day,view,wholeMonth,offset]);
  useEffect(()=>{
    if (state.loading) return;
    const timer = setTimeout(()=>void state.reload(),pending ? 1000 : 30000);
    return ()=>clearTimeout(timer);
  },[state.loading,state.reload,pending]);
  useEffect(()=>{
    if (selected) focusRef.current?.scrollIntoView?.({block:'nearest'});
  },[selected?.id]);
  const choose = (next:string,nextView:View=view,showMonth=false) => {
    const date=showMonth ? next+','+shift(monthStart(next,1),-1) : next;
    if (!all) {
      window.location.assign('/btty/cases?view='+nextView+'&date='+next+'&zone='+encodeURIComponent(zone));
      return;
    }
    setWholeMonth(showMonth);
    setDay(next);
    setMonth(monthStart(next));
    setView(nextView);
    setOffset(0);
    setFocus(null);
    window.history.replaceState(null,'','/btty/cases?view='+nextView+'&date='+date+'&zone='+encodeURIComponent(zone));
  };
  const matches = (values:string[],value:string|null) => !values.length || values.includes(value||'');
  const filtered = (p:Post) => matches(filters.status,statusFilter(p)) &&
    matches(filters.account,p.integrationId) && matches(filters.format,p.formatKey) &&
    matches(filters.rubric,p.rubric) && matches(filters.author,p.author);
  const visible = posts.filter(filtered);
  const active = Object.values(filters).some(values=>values.length);
  const calendarState = separateCalendar ? calendar : state;
  const calendarPosts = separateCalendar ? calendar.data?.rows || [] : posts;
  const local = (p:Post) => localInput(p.date,zone).slice(0,10);
  const byDay = (d:string) => visible.filter(p=>local(p)===d);
  const monthRows = visible.filter(p=>local(p).slice(0,7)===day.slice(0,7));
  const dayRows = !all ? visible : monthlyList ? monthRows : byDay(day);
  const accountFor = (p:Post)=>accounts.data?.find(a=>a.integrationId===p.integrationId);
  const card = (p:Post)=><Card post={p} showDate={!all||monthlyList||view==='board'} view={view}
    zone={zone} reload={state.reload} account={accountFor(p)}/>;
  const cards = (rows:Post[])=>rows.map(p=><div key={p.id} ref={focus===p.id ? focusRef : undefined}>{card(p)}</div>);
  const boardColumns = view==='board' ? (Object.keys(columns) as Column[]).map(key=>({
    key,title:columns[key],
    entries:monthRows.filter(p=>statuses[p.status][0]===key).map(post=>({
      post,telegram:!!accountFor(post)?.telegramBot,card:card(post),
    })),
  })).filter(col=>col.entries.length || (!filters.status.length && col.key!=='errors')) : [];
  const instagram = accounts.data?.filter(a=>['instagram','instagram-standalone'].includes(a.platformKey));
  const controls = <div className="b-feed-controls">
    {!all ? <strong>{contentSections[section as keyof typeof contentSections]}</strong> :
      view==='board' || view==='instagram' ? <strong>{views[view]}</strong> :
      <PeriodButtons label={heading(day,monthlyList ? 'month' : view)}
        move={n=>choose(view==='month'||monthlyList ? monthStart(day,n) : shift(day,n*(view==='week'?7:1)),view,monthlyList)}/>}
    <div className="b-feed-views" role="group" aria-label="Вид публикаций">
      {Object.entries(views).map(([key,label])=><button key={key} aria-pressed={all && view===key}
        onClick={()=>choose(day,key as View)}>{label}</button>)}
    </div>
    {view!=='instagram' && <button className="b-feed-filter" data-active={active} aria-expanded={showFilters} onClick={()=>setShowFilters(!showFilters)}>
      <span aria-hidden="true"/>Фильтр
    </button>}
    <CreateControl/>
  </div>;
  return <section className="b-feed" aria-label="Контент">
    {toolbar ? createPortal(controls,toolbar) : controls}
    {showFilters && view!=='instagram' && <FilterBar posts={posts} accounts={accounts.data||[]} values={filters} change={setFilters} hold={hold} setHold={setHold} all={all} view={view} byHour={byHour} setByHour={setByHour}/>}
    <div className="b-feed-layout" data-list={!all}>
      <div className="b-feed-main" ref={mainRef} aria-busy={state.loading && !state.data}>
        <LoadState {...state}/>
        {view==='day' && <div className="b-feed-day">{cards(dayRows)}</div>}
        {view==='day' && !state.loading && !state.error && !dayRows.length && <div className="b-feed-empty">
          <BttyIcon name="cases"/><strong>{active ? 'Нет постов по вашему фильтру' : 'Нет постов'}</strong>
          {active ? <div><button onClick={()=>setFilters(emptyFilters)}>Сбросить фильтр</button> чтобы просмотреть все посты.</div> :
            <div><Link href="/btty/content/new?format=post">Создать пост</Link>, <Link href="/btty/content/new?format=short_video">reels</Link> или <Link href="/btty/content/new?format=story">историю</Link>.</div>}
        </div>}
        {view==='board' && <ContentBoard columns={boardColumns} reload={state.reload}/>}
        {(view==='week'||view==='month') && <CalendarGrid key={view+day+byHour}
          view={view} byHour={view==='week'&&byHour} range={range} day={day} today={today} zone={zone}
          posts={visible} card={card} choose={date=>choose(date,'day')} focus={focus} focusRef={focusRef}
          reload={async()=>{
            await state.reload();
            if (separateCalendar) await calendar.reload();
          }}/>}
        {view==='instagram' && instagram && (instagram.length ? <div className="b-feed-instagram">
          {cards(visible.filter(p=>p.integrationId && instagram.some(a=>a.integrationId===p.integrationId) && p.media.length>0))}
        </div> : <div className="b-feed-empty">
          <BttyIcon name="media"/><strong>Нет Instagram Business аккаунтов</strong>
          <Link href="/btty/channels">Подключите аккаунт Instagram Business для отображения сетки постов.</Link>
        </div>)}
        {(offset>0 || posts.length===200) && <div className="b-feed-paging">
          {offset>0 && <button onClick={()=>setOffset(offset-200)}>Назад</button>}
          {posts.length===200 && <button onClick={()=>setOffset(offset+200)}>Далее</button>}
        </div>}
      </div>
      {all && <Calendar month={month} today={today} range={range} loading={calendarState.loading && !calendarState.data}
        posts={calendarPosts.filter(p=>hold||filtered(p)).map(p=>({...p,date:local(p)}))}
        changeMonth={setMonth} openMonth={()=>choose(month,'month')}
        choose={d=>choose(d,'day')}
        selectStatus={group=>{
          setFilters({...filters,status:[group]});
          setHold(true);
          setShowFilters(true);
          choose(month,view==='day'||view==='instagram' ? 'day' : view,view==='day'||view==='instagram');
        }}/> }
    </div>
  </section>;
}

function FeedLocation() {
  const search = useSearchParams();
  const [toolbar,setToolbar] = useState<HTMLElement|null>(null);
  useLayoutEffect(()=>setToolbar(document.getElementById('btty-feed-tools')),[]);
  const params = new URLSearchParams(search?.toString());
  if (params.has('filter') || params.has('new')) return <Catalog/>;
  const zone = params.get('zone');
  if (zone) {
    try { new Intl.DateTimeFormat('ru-RU',{timeZone:zone}); }
    catch { params.delete('zone'); }
  }
  const section = params.get('section');
  if (!section || !Object.prototype.hasOwnProperty.call(contentSections,section)) params.delete('section');
  if (params.has('section') && section!=='all') params.delete('view');
  return <Feed key={(params.get('section') || 'all')+':'+(params.get('dispatch') || '')} params={params} toolbar={toolbar}/>;
}

export function ContentFeed() {
  return <React.Suspense fallback={null}><FeedLocation/></React.Suspense>;
}
