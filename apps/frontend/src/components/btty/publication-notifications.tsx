'use client';
import './publication-notifications.css';
import React, {useEffect, useState} from 'react';
import Link from 'next/link';
import {useFetch} from '@gitroom/helpers/utils/custom.fetch';
import {useBttyData} from './api';
import {BttyIcon} from './icons';
import {Dialog} from './dialog';
import {publicationResult} from './publication-result';
import {articleExcerpt} from './case-overview';
import {defaultZone, localInput} from './time';
import type {Post} from './content-feed';

type Preferences = {success:boolean;failure:boolean;system:boolean};
type State = {settings:Preferences;read:string[];cleared:string[]};
type SystemNote = {createdAt:string;content:string};
const initial:State={settings:{success:true,failure:true,system:true},read:[],cleared:[]};
const categories={all:'Все',system:'Системные',content:'Контент'};
type Category=keyof typeof categories;

function notificationTime(date:string,zone:string) {
  const wall=localInput(date,zone);
  const time=wall.slice(11).replace(/^0/,'');
  if (wall.slice(0,10)===localInput(new Date(),zone).slice(0,10)) return time;
  return new Intl.DateTimeFormat('ru-RU',{timeZone:zone,weekday:'short'}).format(new Date(date))+' '+time;
}

function loadState(key:string):State {
  try {
    const data=JSON.parse(localStorage.getItem(key) || 'null');
    if (!data || !Array.isArray(data.read) || !Array.isArray(data.cleared)) return initial;
    return {
      settings:{success:data.settings?.success!==false,failure:data.settings?.failure!==false,system:data.settings?.system!==false},
      read:data.read,cleared:data.cleared,
    };
  } catch {
    return initial;
  }
}

function Settings({name,value,save,close}:{
  name:string;value:Preferences;save:(value:Preferences)=>void;close:()=>void;
}) {
  const [draft,setDraft]=useState(value);
  const fields:Record<keyof Preferences,string>={
    success:'Публикация опубликована',
    failure:'Публикация не опубликована или завершилась с ошибкой',
    system:'Системные уведомления',
  };
  return <Dialog title="Настройка уведомлений" close={close} className="b-post-dialog b-notification-settings">
    <form onSubmit={event=>{event.preventDefault();save(draft);}}>
      <strong>{name}</strong>
      {(Object.keys(fields) as (keyof Preferences)[]).map(field=><label key={field}>
        <input type="checkbox" checked={draft[field]} onChange={event=>setDraft({...draft,[field]:event.target.checked})}/>
        {fields[field]}
      </label>)}
      <button type="submit">Сохранить</button>
    </form>
  </Dialog>;
}

export function PublicationNotifications({userId,orgId,name}:{userId:string;orgId:string;name:string}) {
  const storageKey='btty.notifications.v1.'+userId+'.'+orgId;
  const fetch=useFetch();
  const posts=useBttyData<{rows:Post[]}>('/catalog/posts?results=true');
  const [store,setStore]=useState(()=>loadState(storageKey));
  const [open,setOpen]=useState(false);
  const [filter,setFilter]=useState<Category>('all');
  const [menu,setMenu]=useState(false);
  const [settings,setSettings]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [unread,setUnread]=useState(0);
  const [system,setSystem]=useState<SystemNote[]>([]);
  const [systemError,setSystemError]=useState(false);
  const [lastRead,setLastRead]=useState(0);
  const [storageError,setStorageError]=useState(false);
  const zone=defaultZone();

  useEffect(()=>{
    if (!open || !store.settings.system) return;
    let active=true;
    setSystemError(false);
    void fetch('/notifications/list').then(async response=>{
      if (!response.ok) throw new Error();
      const data=await response.json();
      if (!active) return;
      setSystem(data.notifications || []);
      setLastRead(Date.parse(data.lastReadNotifications) || 0);
      setUnread(0);
    }).catch(()=>{if(active)setSystemError(true);});
    return ()=>{active=false;};
  },[open,store.settings.system,fetch]);

  useEffect(()=>{
    if (!store.settings.system || open) return;
    let active=true;
    void fetch('/notifications').then(response=>response.json()).then(data=>{
      if (active) setUnread(data.total || 0);
    }).catch(()=>{if(active)setSystemError(true);});
    return ()=>{active=false;};
  },[fetch,open,store.settings.system]);

  useEffect(()=>{
    if (posts.loading) return;
    const timer=setTimeout(()=>void posts.reload(),30000);
    return ()=>clearTimeout(timer);
  },[posts.loading,posts.reload]);

  function save(next:State) {
    setStore(next);
    try {
      localStorage.setItem(storageKey,JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  const results=(posts.data?.rows || []).filter(post=>post.status!=='DELETED').map(post=>{
    const result=publicationResult(post);
    const date=post.completedAt || post.date;
    const id=post.id+':'+date;
    const day=localInput(post.date,zone).slice(0,10);
    const href='/btty/cases?view=day&date='+day+'&zone='+encodeURIComponent(zone)+'&dispatch='+encodeURIComponent(post.id);
    return {id,date,href,kind:'content' as const,unread:!store.read.includes(id),enabled:result.failed?store.settings.failure:store.settings.success,
      title:result.title,message:result.message,preview:open ? articleExcerpt(post.body,post.format)||post.title : '',failed:result.failed};
  });
  const notices=system.map(note=>({
    id:'system:'+note.createdAt,date:note.createdAt,kind:'system' as const,unread:Date.parse(note.createdAt)>lastRead,
    enabled:store.settings.system,title:'Системные',message:note.content,preview:'',failed:false,href:undefined,
  }));
  const items=[...results,...notices].filter(item=>item.enabled && !store.cleared.includes(item.id))
    .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const count=(key:Category)=>items.filter(item=>item.unread && (key==='all' || item.kind===key)).length;
  const total=count('content')+(store.settings.system && !open?unread:0);
  const visible=items.filter(item=>filter==='all'||item.kind===filter);

  function clear() {
    const cleared=[...results,...notices].map(item=>item.id);
    save({...store,read:[],cleared:[...new Set([...store.cleared,...cleared])].slice(-400)});
    setConfirm(false);
    setFilter('all');
  }
  function dismiss() {
    setMenu(false);
    setOpen(false);
  }
  const header=<>
    <button type="button" className="b-notifications-clear" disabled={!items.length} onClick={()=>setConfirm(true)}>Удалить все</button>
    <button type="button" className="b-notifications-gear" aria-label="Настройки уведомлений" onClick={()=>setSettings(true)}>
      <BttyIcon name="settings"/>
    </button>
  </>;
  return <>
    <button type="button" className="b-pmp-bell b-notification-toggle" aria-label="Уведомления" aria-expanded={open} onClick={()=>{setOpen(true);void posts.reload();}}>
      <BttyIcon name="bell"/>
      {total>0 && <span className="b-notification-count">{total}</span>}
    </button>
    {open && <Dialog title="Уведомления" close={dismiss} className="b-post-dialog b-notifications" headerAction={header}>
      <div className="b-notifications-body">
        <div className="b-notifications-filter">
          <button type="button" aria-expanded={menu} onClick={()=>setMenu(!menu)}>{categories[filter]}<BttyIcon name="down"/></button>
          {menu && <div>{(Object.keys(categories) as Category[]).map(key=>
            <button type="button" key={key} onClick={()=>{setFilter(key);setMenu(false);}}>
              {categories[key]}{count(key)>0 && <span>{count(key)}</span>}
            </button>)}</div>}
        </div>
        {(posts.error || systemError || storageError) && <p role="alert">{posts.error || (systemError?'Не удалось загрузить системные уведомления.':'Не удалось сохранить настройки уведомлений.')}</p>}
        {!visible.length && !posts.loading && !posts.error && !systemError && <div className="b-notifications-empty">
          <strong>Нет уведомлений</strong>
          {filter!=='all' && <button type="button" onClick={()=>setFilter('all')}>Сбросьте фильтры</button>}
        </div>}
        {visible.map(item=>{
          const content=<>
            <span className="b-notification-project"><span>{name.slice(0,2).toUpperCase()}</span>{name}
              {item.unread && <i aria-label="Новое уведомление"/>}</span>
            <span className="b-notification-title">{item.title}
              <time dateTime={item.date} title={new Date(item.date).toLocaleString('ru-RU',{timeZone:zone})}>
                {notificationTime(item.date,zone)}
              </time>
            </span>
            {item.message && <span className="b-notification-message">{item.message}</span>}
            {item.preview && <span className="b-notification-text">{item.preview}</span>}
          </>;
          return item.href ? <Link className="b-notification" data-error={item.failed} key={item.id} href={item.href}
            onClick={()=>{save({...store,read:[...new Set([...store.read,item.id])].slice(-200)});dismiss();}}>{content}</Link>
            : <div key={item.id} className="b-notification">{content}</div>;
        })}
      </div>
    </Dialog>}
    {settings && <Settings name={name} value={store.settings} close={()=>setSettings(false)}
      save={value=>{save({...store,settings:value});setSettings(false);}}/>}
    {confirm && <Dialog title="Удалить все уведомления?" className="b-post-dialog b-notification-confirm" close={()=>setConfirm(false)}>
      <div className="b-notification-actions">
        <button type="button" onClick={()=>setConfirm(false)}>Отмена</button>
        <button type="button" onClick={clear}>Удалить все</button>
      </div>
    </Dialog>}
  </>;
}
