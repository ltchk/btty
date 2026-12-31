'use client';
import React, {useEffect, useRef, useState} from 'react';
import {Dialog} from './dialog';
import {SocialToolIcon} from './social-tool-icons';
import {SocialActionMenu,SocialNotice} from './social-workspace';
import {localInput} from './time';
import {resolveScheduleTime} from './schedule-time';
import {dateText} from './ui';

export const rubricColors = ['#80868e','#fa7c3d','#fbc156','#73c657','#fa9e2e','#ef61b6',
  '#fb5b68','#d63359','#aec22e','#a2cf4a','#9a8fc7','#3a91e9'];
export type Rubric = {name:string;color:string};
const repeatUnits = {day:'День',week:'Неделя',month:'Месяц',year:'Год'};
type RepeatRule = {interval:number;unit:keyof typeof repeatUnits;until?:string;count?:number};
export type PostSchedule = {when:'SCHEDULE';at:string;timeZone:string;deleteAt?:string;repeat?:RepeatRule};

const positive = (n:number)=>Number.isInteger(n) && n>0 && n<=999;
export function scheduleDetails(plan:PostSchedule) {
  if (plan.deleteAt) return 'Удалить публикацию · '+dateText(plan.deleteAt,plan.timeZone);
  const rule = plan.repeat;
  if (!rule) return '';
  const end = rule.count ? 'Повторов · '+rule.count : rule.until ? 'По '+rule.until.split('-').reverse().join('.') : 'Без окончания';
  return 'Повторять с интервалом · '+rule.interval+' '+repeatUnits[rule.unit].toLowerCase()+' · '+end;
}
type SavedTemplate = {id:string;title:string};
type PostLibrary = {rubrics:Rubric[];templates:SavedTemplate[]};

export function readRubric(value:unknown): Rubric|undefined {
  const rubric = value as Rubric;
  if (typeof rubric?.name==='string' && rubric.name.trim() && rubric.name.length<=60 && rubricColors.includes(rubric.color))
    return {name:rubric.name,color:rubric.color};
}

export function readPostSchedule(value:unknown): PostSchedule|undefined {
  const plan = value as PostSchedule;
  if (plan?.when!=='SCHEDULE' || typeof plan.at!=='string' || typeof plan.timeZone!=='string') return;
  try {
    const {at,timeZone,deleteAt,repeat} = plan;
    const valid = (value:string)=>typeof value==='string' &&
      Date.parse(resolveScheduleTime(localInput(value,timeZone),timeZone,value))===Date.parse(value);
    if (!valid(at)) return;
    if (deleteAt!==undefined) {
      if (repeat || !valid(deleteAt) || Date.parse(deleteAt)<=Date.parse(at)) return;
      return {when:'SCHEDULE',at,timeZone,deleteAt};
    }
    if (repeat!==undefined) {
      if (!repeat || !positive(repeat.interval) || !Object.prototype.hasOwnProperty.call(repeatUnits,repeat.unit)) return;
      if (repeat.count!==undefined && (!positive(repeat.count) || repeat.until!==undefined)) return;
      if (repeat.until!==undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(repeat.until) ||
        new Date(repeat.until).toISOString().slice(0,10)!==repeat.until || repeat.until<localInput(at,timeZone).slice(0,10))) return;
      return {when:'SCHEDULE',at,timeZone,repeat};
    }
    return {when:'SCHEDULE',at,timeZone};
  } catch {
    return;
  }
}

export function readLibrary(key:string):PostLibrary {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    return {
      rubrics: Array.isArray(data?.rubrics) ? data.rubrics.map(readRubric).filter(Boolean) : [],
      templates: Array.isArray(data?.templates) ? data.templates.filter((t:SavedTemplate)=>
        typeof t?.id==='string' && /^[a-z0-9-]+$/i.test(t.id) && typeof t.title==='string') : [],
    };
  } catch {
    return {rubrics:[],templates:[]};
  }
}

function RubricPicker({value,items,disabled,select,save}: {
  value?:Rubric;items:Rubric[];disabled:boolean;select:(rubric?:Rubric)=>void;save:(items:Rubric[])=>boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open,setOpen] = useState(false);
  const [editing,setEditing] = useState<Rubric>();
  const [confirming,setConfirming] = useState(false);
  const [name,setName] = useState('');
  const [color,setColor] = useState(rubricColors[0]);
  const [drag,setDrag] = useState<{
    pointer:number;from:number;to:number;startY:number;scrollTop:number;height:number;offset:number;
  }>();
  const all = value && !items.some(item=>item.name===value.name) ? [value,...items] : items;
  const duplicate = all.some(item=>item!==editing && item.name.toLowerCase()===name.trim().toLowerCase());
  const close = ()=>{setOpen(false);setEditing(undefined);setDrag(undefined);};
  useEffect(()=>{
    if (!open || confirming) return;
    const outside = (event:PointerEvent)=>{
      if (!root.current?.contains(event.target as Node)) close();
    };
    const position = ()=>{
      if (!root.current || !popup.current) return;
      const area = root.current.closest('.b-social-edit-area')?.getBoundingClientRect();
      const bounds = root.current.getBoundingClientRect();
      const right = area?.right ?? window.innerWidth;
      popup.current.style.left = Math.min(0,right-bounds.left-popup.current.offsetWidth-14)+'px';
      const below = (area?.bottom ?? window.innerHeight)-bounds.bottom;
      popup.current.dataset.above = String(below<popup.current.offsetHeight+2 && bounds.top>popup.current.offsetHeight+2);
    };
    position();
    document.addEventListener('pointerdown',outside);
    window.addEventListener('resize',position);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      window.removeEventListener('resize',position);
    };
  },[open,confirming,editing,items.length,duplicate]);
  const choose = (item?:Rubric)=>{
    if (item && !items.includes(item)) save(all);
    select(item);
    close();
    trigger.current?.focus();
  };
  const edit = (item?:Rubric)=>{
    const draft = item || {name:'',color:rubricColors[0]};
    setName(draft.name);
    setColor(draft.color);
    setEditing(draft);
  };
  const commit = (item?:Rubric)=>{
    const next = all.filter(entry=>entry!==editing);
    if (item) next.splice(editing?.name ? all.indexOf(editing) : next.length,0,item);
    if (!save(next)) return;
    if (value && value.name===editing?.name) select(item);
    setConfirming(false);
    setEditing(undefined);
    if (!item) close();
    trigger.current?.focus();
  };
  const move = (from:number,to:number)=>{
    if (from===to || to<0 || to>=all.length) return;
    const next = [...all];
    const [item] = next.splice(from,1);
    next.splice(to,0,item);
    save(next);
  };
  const startDrag = (event:React.PointerEvent<HTMLButtonElement>,index:number)=>{
    if (all.length<2 || !event.isPrimary || event.button!==0 || !popup.current) return;
    const row = event.currentTarget.parentElement!;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({pointer:event.pointerId,from:index,to:index,startY:event.clientY,
      scrollTop:popup.current.scrollTop,height:row.getBoundingClientRect().height,offset:0});
  };
  const dragRow = (event:React.PointerEvent<HTMLButtonElement>)=>{
    const list = popup.current;
    if (!list || drag?.pointer!==event.pointerId) return;
    const bounds = list.getBoundingClientRect();
    if (event.clientY<bounds.top+16) list.scrollTop-=8;
    if (event.clientY>bounds.bottom-16) list.scrollTop+=8;
    const offset = event.clientY-drag.startY+list.scrollTop-drag.scrollTop;
    const to = Math.max(0,Math.min(all.length-1,drag.from+Math.round(offset/drag.height)));
    setDrag({...drag,offset,to});
  };
  // Keep the captured handle mounted while the other rows make room for it.
  const rowOffset = (index:number)=>{
    if (!drag) return;
    if (index===drag.from) return drag.offset;
    if (index>drag.from && index<=drag.to) return -drag.height;
    if (index<drag.from && index>=drag.to) return drag.height;
  };
  const tag = (item:Rubric)=><span className="b-social-rubric-tag" style={{background:item.color}}>{item.name}</span>;
  return <div ref={root} className="b-social-rubric" onKeyDown={event=>{
    if (event.key==='Escape' && !confirming) {
      close();
      trigger.current?.focus();
    }
  }} onBlur={event=>{
    if (!confirming && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
  }}>
    <div className="b-social-split-action">
      <button ref={trigger} className="b-social-cta" type="button" aria-expanded={open} disabled={disabled}
        title={value?.name} onClick={()=>open ? close() : setOpen(true)}>
        {value ? tag(value) : 'Выбрать рубрику'}
      </button>
      {value && <button type="button" className="b-social-clear-date" disabled={disabled}
        aria-label="Убрать рубрику" title="Убрать рубрику" onClick={()=>choose()}>
        <SocialToolIcon name="quickPlus"/>
      </button>}
    </div>
    {open && <div ref={popup} className="b-social-rubric-popup">
      {editing ? <form onSubmit={event=>{
        event.preventDefault();
        if (name.trim() && !duplicate) commit({name:name.trim(),color});
      }}>
        <label><input maxLength={60} value={name} onChange={event=>setName(event.target.value)} placeholder=" "/>
          <span>Название</span>
        </label>
        {duplicate && <div role="alert">Такая рубрика уже есть</div>}
        <div className="b-social-rubric-colors" role="radiogroup" aria-label="Цвет рубрики">
          {rubricColors.map((shade,index)=><label key={shade} style={{background:shade}}>
            <input type="radio" name="rubric-color" aria-label={'Цвет '+(index+1)} checked={shade===color}
              onChange={()=>setColor(shade)}/>
          </label>)}
        </div>
        <footer>
          <button type="button" aria-label="Назад" onClick={()=>setEditing(undefined)}><SocialToolIcon name="arrowLeft"/></button>
          {editing.name && <button type="button" aria-label="Удалить рубрику" onClick={()=>setConfirming(true)}>
            <SocialToolIcon name="trash"/>
          </button>}
          <button type="submit" disabled={!name.trim() || duplicate}>Сохранить</button>
        </footer>
      </form> : <>
        {all.map((item,index)=><div className="b-social-rubric-row" key={item.name}
          data-dragging={drag?.from===index}
          style={{transform:drag ? 'translateY('+(rowOffset(index) || 0)+'px)' : undefined}}>
          <button type="button" aria-label={'Переместить '+item.name} disabled={all.length<2}
            onPointerDown={event=>startDrag(event,index)}
            onPointerMove={dragRow}
            onPointerUp={event=>{
              if (drag?.pointer!==event.pointerId) return;
              move(drag.from,drag.to);
              setDrag(undefined);
            }}
            onLostPointerCapture={()=>setDrag(undefined)}
            onKeyDown={event=>{
              if (event.key==='ArrowDown' || event.key==='ArrowUp') {
                event.preventDefault();
                move(index,index+(event.key==='ArrowDown'?1:-1));
              }
            }}><SocialToolIcon name="drag"/></button>
          <button type="button" aria-pressed={value?.name===item.name} onClick={()=>choose(item)}>{tag(item)}</button>
          <button type="button" aria-label={'Редактировать '+item.name} title="Редактировать" onClick={()=>edit(item)}>
            <SocialToolIcon name="pen"/>
          </button>
        </div>)}
        <button type="button" className="b-social-rubric-new" title="Создать рубрику" aria-label="Создать рубрику"
          onClick={()=>edit()}><SocialToolIcon name="quickPlus"/></button>
      </>}
    </div>}
    {confirming && <Dialog title="Удалить" close={()=>setConfirming(false)}>
      <div className="b-social-rubric-confirm">
        <p>Удалить рубрику «{editing?.name}»?</p>
        <footer>
          <button type="button" onClick={()=>setConfirming(false)}>Отменить</button>
          <button type="button" onClick={()=>commit()}>Подтвердить</button>
        </footer>
      </div>
    </Dialog>}
  </div>;
}

function PlanningCalendar({value,change,today,minimum,zone,label,onlyDate=false}:{
  value:string;change:(wall:string)=>void;today:string;minimum:string;zone:string;label:string;onlyDate?:boolean;
}) {
  const day = value.slice(0,10);
  const [month,setMonth] = useState(day.slice(0,7));
  const [hour,setHour] = useState(value.slice(11,13));
  const [minute,setMinute] = useState(value.slice(14,16));
  const select = (day:string,hour:string,minute:string)=>{
    setHour(hour);
    setMinute(minute);
    change(onlyDate ? day : day+'T'+(hour && hour.padStart(2,'0'))+':'+(minute && minute.padStart(2,'0')));
  };
  const start = new Date(month+'-01T00:00:00Z');
  const monday = start.getTime() - (start.getUTCDay()+6)%7*86400000;
  const days = Array.from({length:42},(_,i)=>new Date(monday+i*86400000).toISOString().slice(0,10));
  const heading = new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(start).replace(/\sг\.$/,'');
  const date = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'));
  const shift = (delta:number)=>setMonth(new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+delta,1)).toISOString().slice(0,7));
  const timeField = (label:string,value:string,set:(next:string)=>void,max:number)=>{
    const step = (delta:number)=>set(String((Number(value)+delta+max+1)%(max+1)).padStart(2,'0'));
    return <div className="b-social-plan-time">
      <button type="button" aria-label={label+' вперёд'} onClick={()=>step(1)}><SocialToolIcon name="arrowUp"/></button>
      <input inputMode="numeric" aria-label={label} value={value} maxLength={2}
        onChange={e=>{if (/^\d{0,2}$/.test(e.target.value) && Number(e.target.value)<=max) set(e.target.value);}}
        onBlur={()=>set(value.padStart(2,'0'))}
        onKeyDown={e=>{if (e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1);}}}/>
      <button type="button" aria-label={label+' назад'} onClick={()=>step(-1)}><SocialToolIcon name="arrowDown"/></button>
    </div>;
  };
  return <div role="group" aria-label={label} className="b-social-plan-picker">
      <div className="b-social-plan-month">
        <header>
          <button type="button" aria-label="Предыдущий месяц" disabled={month<=minimum.slice(0,7)} onClick={()=>shift(-1)}><SocialToolIcon name="arrowLeft"/></button>
          <span>{heading}</span>
          <button type="button" aria-label="Следующий месяц" onClick={()=>shift(1)}><SocialToolIcon name="arrowRight"/></button>
        </header>
        <div className="b-social-plan-grid">
          {['пн','вт','ср','чт','пт','сб','вс'].map(d=><span key={d}>{d}</span>)}
          {days.map(d=><button type="button" key={d} disabled={d<minimum||!d.startsWith(month)}
            aria-label={d} aria-current={d===today ? "date" : undefined} aria-pressed={d===day}
            onClick={()=>select(d,hour,minute)}><span>{Number(d.slice(8))}</span></button>)}
        </div>
      </div>
      {!onlyDate && <div className="b-social-plan-clock">
        <span>{date}</span>
        <div>{timeField('Часы',hour,h=>select(day,h,minute),23)}:{timeField('Минуты',minute,m=>select(day,hour,m),59)}</div>
        <small>{zone}</small>
      </div>}
  </div>;
}

export function PostPlanning({plan,zone,close,save,telegram}: {
  plan?:PostSchedule;zone:string;close:()=>void;save:(plan:PostSchedule)=>void;telegram?:boolean;
}) {
  const timeZone = plan?.timeZone || zone;
  const today = localInput(new Date(),timeZone).slice(0,10);
  const [wall,setWall] = useState(()=>localInput(plan && Date.parse(plan.at)>Date.now() ? plan.at : new Date(Date.now()+15*60000),timeZone));
  const [mode,setMode] = useState(telegram ? '' : plan?.deleteAt ? 'delete' : plan?.repeat ? 'repeat' : '');
  const [deletion,setDeletion] = useState(()=>plan?.deleteAt ? localInput(plan.deleteAt,timeZone) : '');
  const [unit,setUnit] = useState(plan?.repeat?.unit || 'day');
  const [interval,setIntervalValue] = useState(String(plan?.repeat?.interval ?? 1));
  const [end,setEnd] = useState(plan?.repeat?.until ? 'date' : plan?.repeat?.count ? 'count' : 'never');
  const [count,setCount] = useState(String(plan?.repeat?.count ?? 30));
  const [until,setUntil] = useState(plan?.repeat?.until || '');
  const day = wall.slice(0,10);
  const nextDay = new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const removeWall = deletion || nextDay+(wall.length===16 ? wall.slice(10) : 'T12:00');
  const resolve = (value:string,original?:string)=>{
    try {return resolveScheduleTime(value,timeZone,original);}
    catch {return undefined;}
  };
  const at = resolve(wall,plan?.at);
  const deleteAt = mode==='delete' ? resolve(removeWall,plan?.deleteAt) : undefined;
  const repeat:RepeatRule|undefined = mode==='repeat' ? {unit,interval:Number(interval),
    ...(end==='date' ? {until:until || nextDay} : end==='count' ? {count:Number(count)} : {})} : undefined;
  const reason = !at || Date.parse(at)<=Date.now() ? 'Выберите дату и время в будущем.'
    : mode==='delete' && (!deleteAt || Date.parse(deleteAt)<=Date.parse(at)) ? 'Укажите время удаления после публикации.'
    : repeat && (!positive(repeat.interval) || (end==='count' && !positive(Number(count)))) ? 'Укажите целое число от 1 до 999.'
    : repeat?.until && repeat.until<=day ? 'Выберите дату окончания после публикации.' : '';
  const toggle = (id:string,label:string)=><label className="b-social-plan-toggle">
    <input type="checkbox" checked={mode===id} onChange={e=>setMode(e.target.checked ? id : '')}/>{label}
  </label>;
  const numberField = (label:string,value:string,set:(next:string)=>void)=>
    <input type="number" min="1" max="999" step="1" aria-label={label} value={value}
      onChange={e=>set(e.target.value)}/>;
  return <Dialog title="Планирование" close={close}>
    <div className="b-social-post-plan">
      <PlanningCalendar label="Дата публикации" value={wall} change={setWall} today={today} minimum={today} zone={timeZone}/>
      {!telegram && <div className="b-social-plan-options">
        {toggle('delete','Удалить публикацию по расписанию')}
        {mode==='delete' && <PlanningCalendar label="Дата удаления" value={removeWall} change={setDeletion}
          today={today} minimum={day} zone={timeZone}/>}
        {toggle('repeat','Повторяющиеся публикации')}
        {repeat && <div className="b-social-plan-repeat">
          <span>Повторять с интервалом</span>
          <div>{numberField('Интервал',interval,setIntervalValue)}
            <select aria-label="Единица времени" value={unit} onChange={e=>setUnit(e.target.value as RepeatRule['unit'])}>
              {Object.entries(repeatUnits).map(([key,title])=><option key={key} value={key}>{title}</option>)}
            </select>
          </div>
          <span>Окончание</span>
          {Object.entries({never:'Никогда',date:'Дата',count:'После'}).map(([key,title])=><div key={key}>
            <label><input type="radio" name="repeat-end" checked={end===key} onChange={()=>setEnd(key)}/>{title}</label>
            {end===key && key==='date' && <PlanningCalendar onlyDate label="Дата окончания" value={until || nextDay}
              change={setUntil} today={today} minimum={nextDay} zone={timeZone}/>}
            {end===key && key==='count' && <label>Повторов {numberField('Повторов',count,setCount)}</label>}
          </div>)}
        </div>}
      </div>}
      {reason && <p role="alert">{reason}</p>}
      <button type="button" disabled={!!reason} onClick={()=>{
        if (at && !reason && Date.parse(at)>Date.now()) save({when:'SCHEDULE',at,timeZone,
          ...(deleteAt ? {deleteAt} : {}),...(repeat ? {repeat} : {})});
      }}>Сохранить</button>
    </div>
  </Dialog>;
}

export function SocialPostActions({scope,disabled,canUseTemplate,children,rubric,selectRubric,plan,zone,telegram,
  saveDraft,saveTemplate,useTemplate,selectPlan,schedule,publish,review,history,deliveryNotice,success}: {
  scope?:string[];disabled:boolean;canUseTemplate:boolean;children:React.ReactNode;telegram?:boolean;
  rubric?:Rubric;selectRubric:(rubric?:Rubric)=>void;plan?:PostSchedule;zone:string;
  saveDraft:()=>void;saveTemplate:(done:(template:SavedTemplate)=>void)=>void;useTemplate:(template:SavedTemplate)=>void;
  selectPlan:(plan?:PostSchedule)=>void;schedule:()=>void;publish:()=>void;review:()=>void;history?:()=>void;
  deliveryNotice?:string;success:boolean;
}) {
  const key = scope ? 'btty.social.library.'+JSON.stringify(scope) : '';
  const [library,setLibrary] = useState<PostLibrary>({rubrics:[],templates:[]});
  const [planning,setPlanning] = useState(false);
  const wall = plan && localInput(plan.at,plan.timeZone);
  const action = plan ? schedule : publish;
  const actionLabel = plan ? 'Запланировать' : 'Опубликовать';
  const notice = useRef<HTMLDivElement>(null);
  const [error,setError] = useState('');
  const feedback = deliveryNotice || error;
  useEffect(()=>{
    if(feedback) notice.current?.scrollIntoView?.({block:'nearest'});
  },[feedback]);
  useEffect(()=>{if (key) setLibrary(readLibrary(key));},[key]);
  const remember = (data:PostLibrary)=>{
    try {
      localStorage.setItem(key,JSON.stringify(data));
      setLibrary(data);
      setError('');
      return true;
    } catch {
      setError('Браузер не смог сохранить список рубрик и шаблонов.');
      return false;
    }
  };
  return <>
    <div className="b-social-version-row">
      {children}
      <RubricPicker disabled={disabled||!key} value={rubric} items={library.rubrics}
        select={selectRubric} save={rubrics=>remember({...library,rubrics})}/>
    </div>
    {feedback && <div className="b-social-delivery-notice" ref={notice}>
      <SocialNotice tone={success ? 'info' : 'danger'}>{feedback}</SocialNotice>
    </div>}
    <footer className="b-social-savebar">
      <div className="b-social-draft-group b-social-split-action">
        <button type="button" className="b-social-cta b-social-draft-cta" disabled={disabled} onClick={saveDraft}>В черновик</button>
        <SocialActionMenu disabled={disabled} label="Действия с черновиком" trigger={<SocialToolIcon name="arrowDown"/>}>
          <button type="button" role="menuitem" onClick={saveDraft}>Сохранить в черновик</button>
          <button type="button" role="menuitem" disabled={!key} onClick={()=>saveTemplate(template=>{
            remember({...library,templates:[template,...library.templates.filter(t=>t.id!==template.id)]});
          })}>Сохранить в шаблон</button>
          {canUseTemplate && library.templates.map(template=><button type="button" key={template.id} role="menuitem"
            onClick={()=>useTemplate(template)}>Из шаблона «{template.title}»</button>)}
          {history && <button type="button" role="menuitem" onClick={history}>История</button>}
        </SocialActionMenu>
      </div>
      <div className="b-social-publish-actions">
        {wall ? <div className="b-social-split-action b-social-scheduled-date">
          <button type="button" className="b-social-cta" disabled={disabled} onClick={()=>setPlanning(true)}>
            {wall.slice(0,10).split('-').reverse().join('.')} {wall.slice(11)}
          </button>
          <button type="button" className="b-social-clear-date" disabled={disabled} aria-label="Убрать дату"
            title="Убрать дату" onClick={()=>selectPlan()}><SocialToolIcon name="quickPlus"/></button>
        </div> : <button type="button" className="b-social-cta" disabled={disabled} onClick={()=>setPlanning(true)}>
          Запланировать
        </button>}
        <div className="b-social-split-action b-social-publish-group" data-scheduled={!!plan}>
          <button type="button" className="b-social-cta" disabled={disabled} onClick={action}>
            {actionLabel}
          </button>
          <SocialActionMenu disabled={disabled} below={!!plan} label="Действия публикации" trigger={<SocialToolIcon name="arrowDown"/>}>
            <button type="button" role="menuitem" onClick={action}><span className="b-social-publish-dot"/>{actionLabel}</button>
            <button type="button" role="menuitem" onClick={review}><SocialToolIcon name="arrowRight"/>Согласование</button>
          </SocialActionMenu>
        </div>
      </div>
      {planning && <PostPlanning plan={plan} zone={zone} telegram={telegram} close={()=>setPlanning(false)}
        save={next=>{setPlanning(false);selectPlan(next);}}/>}
    </footer>
  </>;
}
