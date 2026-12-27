'use client';
import React, {useEffect, useRef, useState} from 'react';
import {Dialog} from './dialog';
import {SocialToolIcon} from './social-tool-icons';
import {SocialActionMenu,SocialNotice} from './social-workspace';
import {localInput} from './time';
import {resolveScheduleTime} from './schedule-time';
import {dateText} from './ui';

const rubricColors = ['#80868e','#fa7c3d','#fbc156','#73c657','#fa9e2e','#ef61b6',
  '#fb5b68','#d63359','#aec22e','#a2cf4a','#9a8fc7','#3a91e9'];
export type Rubric = {name:string;color:string};
export type PostSchedule = {when:'SCHEDULE';at:string;timeZone:string};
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
    const wall = localInput(plan.at,plan.timeZone);
    if (Date.parse(resolveScheduleTime(wall,plan.timeZone,plan.at))===Date.parse(plan.at))
      return {when:'SCHEDULE',at:plan.at,timeZone:plan.timeZone};
  } catch {
    return;
  }
}

function readLibrary(key:string):PostLibrary {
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

function RubricPicker({value,items,disabled,select}: {
  value?:Rubric;items:Rubric[];disabled:boolean;select:(rubric?:Rubric)=>void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open,setOpen] = useState(false);
  const [editing,setEditing] = useState(false);
  const [name,setName] = useState('');
  const [color,setColor] = useState(rubricColors[0]);
  const close = ()=>{setOpen(false);setEditing(false);};
  useEffect(()=>{
    if (!open) return;
    const outside = (event:PointerEvent)=>{
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[open]);
  const choose = (item?:Rubric)=>{select(item);close();};
  const all = value && !items.some(item=>item.name===value.name) ? [value,...items] : items;
  return <div ref={root} className="b-social-rubric" onKeyDown={event=>{
    if (event.key==='Escape') {close();root.current?.querySelector('button')?.focus();}
  }} onBlur={event=>{if (!event.currentTarget.contains(event.relatedTarget)) close();}}>
    <button className="b-social-cta" type="button" aria-expanded={open} disabled={disabled}
      onClick={()=>open ? close() : setOpen(true)}>
      {value && <span style={{background:value.color}}/>}{value?.name || 'Выбрать рубрику'}
    </button>
    {open && <div className="b-social-rubric-popup">
      {editing ? <form onSubmit={event=>{
        event.preventDefault();
        if (name.trim()) choose({name:name.trim(),color});
      }}>
        <label><input autoFocus maxLength={60} value={name} onChange={event=>setName(event.target.value)} placeholder=" "/>
          <span>Название</span>
        </label>
        <div className="b-social-rubric-colors" role="radiogroup" aria-label="Цвет рубрики">
          {rubricColors.map((shade,index)=><label key={shade} style={{background:shade}}>
            <input type="radio" name="rubric-color" aria-label={'Цвет '+(index+1)} checked={shade===color}
              onChange={()=>setColor(shade)}/>
          </label>)}
        </div>
        <footer>
          <button type="button" aria-label="Назад" onClick={()=>setEditing(false)}><SocialToolIcon name="arrowLeft"/></button>
          <button type="submit" disabled={!name.trim()}>Сохранить</button>
        </footer>
      </form> : <>
        {all.map(item=><button type="button" key={item.name} aria-pressed={value?.name===item.name}
          onClick={()=>choose(item)}><span style={{background:item.color}}/>{item.name}</button>)}
        {value && <button type="button" onClick={()=>choose()}>Убрать рубрику</button>}
        <button type="button" className="b-social-rubric-new" title="Создать рубрику" aria-label="Создать рубрику"
          onClick={()=>{setName('');setColor(rubricColors[0]);setEditing(true);}}><SocialToolIcon name="quickPlus"/></button>
      </>}
    </div>}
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

function PostPlanning({plan,zone,close,save}: {
  plan?:PostSchedule;zone:string;close:()=>void;save:(plan:PostSchedule)=>void;
}) {
  const timeZone = plan?.timeZone || zone;
  const today = localInput(new Date(),timeZone).slice(0,10);
  const [wall,setWall] = useState(()=>localInput(plan && Date.parse(plan.at)>Date.now() ? plan.at : new Date(Date.now()+15*60000),timeZone));
  const day = wall.slice(0,10);
  const resolve = (value:string,original?:string)=>{
    try {return resolveScheduleTime(value,timeZone,original);}
    catch {return undefined;}
  };
  const at = resolve(wall,plan?.at);
  const reason = !at || Date.parse(at)<=Date.now() ? 'Выберите дату и время в будущем.' : '';
  return <Dialog title="Планирование" close={close}>
    <div className="b-social-post-plan">
      <PlanningCalendar label="Дата публикации" value={wall} change={setWall} today={today} minimum={today} zone={timeZone}/>
      {reason && <p role="alert">{reason}</p>}
      <button type="button" disabled={!!reason} onClick={()=>{
        if (at && !reason && Date.parse(at)>Date.now()) save({when:'SCHEDULE',at,timeZone});
      }}>Сохранить</button>
    </div>
  </Dialog>;
}

export function SocialPostActions({scope,disabled,canUseTemplate,children,rubric,selectRubric,plan,zone,
  saveDraft,saveTemplate,useTemplate,selectPlan,schedule,publish,review,history}: {
  scope?:string[];disabled:boolean;canUseTemplate:boolean;children:React.ReactNode;
  rubric?:Rubric;selectRubric:(rubric?:Rubric)=>void;plan?:PostSchedule;zone:string;
  saveDraft:()=>void;saveTemplate:(done:(template:SavedTemplate)=>void)=>void;useTemplate:(template:SavedTemplate)=>void;
  selectPlan:(plan?:PostSchedule)=>void;schedule:()=>void;publish:()=>void;review:()=>void;history?:()=>void;
}) {
  const key = scope ? 'btty.social.library.'+JSON.stringify(scope) : '';
  const [library,setLibrary] = useState<PostLibrary>({rubrics:[],templates:[]});
  const [planning,setPlanning] = useState(false);
  const wall = plan && localInput(plan.at,plan.timeZone);
  const action = plan ? schedule : publish;
  const actionLabel = plan ? 'Запланировать' : 'Опубликовать';
  const [error,setError] = useState('');
  useEffect(()=>{if (key) setLibrary(readLibrary(key));},[key]);
  const remember = (data:PostLibrary)=>{
    try {
      localStorage.setItem(key,JSON.stringify(data));
      setLibrary(data);
      setError('');
    } catch {
      setError('Браузер не смог сохранить список рубрик и шаблонов.');
    }
  };
  const choose = (item?:Rubric)=>{
    if (item) remember({...library,rubrics:[item,...library.rubrics.filter(r=>r.name!==item.name)]});
    selectRubric(item);
  };
  return <>
    <div className="b-social-version-row">
      {children}
      <RubricPicker disabled={disabled||!key} value={rubric} items={library.rubrics} select={choose}/>
    </div>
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
          <SocialActionMenu disabled={disabled} label="Действия публикации" trigger={<SocialToolIcon name="arrowDown"/>}>
            <button type="button" role="menuitem" onClick={publish}><span className="b-social-publish-dot"/>{plan ? 'Опубликовать сейчас' : 'Опубликовать'}</button>
            <button type="button" role="menuitem" onClick={review}><SocialToolIcon name="arrowRight"/>Согласование</button>
          </SocialActionMenu>
        </div>
      </div>
      {planning && <PostPlanning plan={plan} zone={zone} close={()=>setPlanning(false)}
        save={next=>{setPlanning(false);selectPlan(next);}}/>}
      {error && <span role="alert">{error}</span>}
    </footer>
  </>;
}
