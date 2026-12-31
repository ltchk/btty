'use client';
import './post-menu.css';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { useBtty, useBttyData } from './api';
import { BttyIcon } from './icons';
import { SocialToolIcon } from './social-tool-icons';
import { Dialog } from './dialog';
import { LoadState, dateText } from './ui';
import { localInput } from './time';
import { TelegramPreview } from './telegram-preview';
import { RichPreview } from './content';
import { PostPlanning, readLibrary, readPostSchedule, rubricColors, type Rubric, type PostSchedule } from './social-post-actions';
import { HomeMenu } from './home';
import type { Post } from './content-feed';

const titles = {
  publish:'Опубликовать сейчас?', rubric:'Рубрики', share:'Поделиться', preview:'Предпросмотр',
  history:'История изменений', stats:'Статистика', remove:'Вы уверены, что хотите удалить пост?',
};
type Action = keyof typeof titles;
type Removal = 'BOTH'|'SOCIAL'|'PLATFORM';
const removal:Record<Removal,string> = {
  BOTH:'Удалить везде в социальных сетях и Бэтти',
  SOCIAL:'Удалять только в социальных сетях',
  PLATFORM:'Удалять только в Бэтти',
};
const labels:Record<string,string> = {
  SUBMIT:'На согласовании', APPROVE:'Согласовано', REVOKE:'Черновик',
  DISPATCH_REQUESTED:'Ожидает публикации', DISPATCH_SENT:'Опубликовано', DISPATCH_UNKNOWN:'Результат неизвестен',
  TELEGRAM_PART_SENT:'Опубликована часть', DISPATCH_FAILED_SAFE:'Ошибка отправки', DISPATCH_BLOCKED:'Отправка остановлена', CANCEL:'Планирование отменено',
  PUBLISH_NOW:'Опубликовать сейчас', CARD_RUBRIC:'Обновлена рубрика', TELEGRAM_DELETED:'Удалено в Telegram',
  CARD_MOVED:'Изменена дата публикации', RESCHEDULE:'Изменена дата публикации',
  CARD_SHARE:'Изменён доступ по ссылке', CARD_REMOVED:'Удалено в Бэтти', CARD_RESTORED:'Восстановлено в Бэтти',
};

function History({post,zone}:{post:Post;zone:string}) {
  const state=useBttyData('/content/'+post.contentItemId+'/history?limit=100');
  const revisions=state.data?.revisions?.filter((r:any)=>r.publicationId===post.publicationId) || [];
  const events=state.data?.events?.filter((e:any)=>e.publicationId===post.publicationId && labels[e.action] &&
    (!e.details.commandId || e.details.commandId===post.id || post.id===post.publicationId && e.details.revisionId===post.revisionId) &&
    (!e.details.cardId || e.details.cardId===post.id)) || [];
  const rows=[
    ...revisions.map((r:any)=>({id:r.id,at:r.createdAt,label:r.number===1?'Создан черновик':'Редакция '+r.number,color:'draft'})),
    ...events.map((e:any)=>({id:e.id,at:e.createdAt,label:e.action==='DISPATCH_UNKNOWN' && e.details.messageIds?.length ? 'Опубликовано частично' : labels[e.action],color:e.action==='DISPATCH_SENT'?'published':'scheduled',
      detail:e.details.messageIds?.length && ['DISPATCH_UNKNOWN','TELEGRAM_PART_SENT'].includes(e.action)
        ? 'Сообщений — '+e.details.messageIds.length+' · № '+e.details.messageIds.join(', ')
        : e.action==='RESCHEDULE' ? dateText(e.details.command.scheduledAt,zone) :
        ['DISPATCH_REQUESTED','CARD_MOVED'].includes(e.action) ? dateText(e.details.scheduledAt,zone) : e.details.rubric?.name})),
  ].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  return <div className="b-post-history">
    <LoadState {...state}/>
    {rows.map(row=><div key={row.id} data-status={row.color}>
      <time>{localInput(row.at,zone).slice(11)}</time>
      <span>{row.label}<small>{row.detail || dateText(row.at,zone)}</small></span>
    </div>)}
  </div>;
}

function Stats({post}:{post:Post}) {
  const state=useBttyData<{views:string|null}>(post.status==='SENT' ? '/catalog/posts/'+post.id+'/metrics' : null);
  const views=state.data?.views;
  return <div className="b-post-stats">
    <LoadState {...state}/>
    <div><span>{post.channelName}<small>{post.platformKey==='telegram'?'Telegram':post.platformKey}</small></span>
      <strong>{views || '—'}</strong>
    </div>
    <footer><span>Просмотры</span><span>Реакции</span><span>Комментарии</span></footer>
    <small>{post.status!=='SENT' ? 'Статистика доступна после публикации.' :
      views ? 'Telegram не передаёт реакции и комментарии через бота.' : 'Статистика недоступна для этой публикации.'}</small>
  </div>;
}

function Preview({post}:{post:Post}) {
  const {backendUrl}=useVariables();
  const [device,setDevice]=useState<'mobile'|'desktop'>('mobile');
  const assetUrl=(id:string)=>backendUrl+'/btty/v1/content/'+post.contentItemId+'/asset-versions/'+id+'/download';
  const media=post.media.map(m=>({...m,path:assetUrl(m.id)+'?filename='+m.id+(m.mime==='video/mp4'?'.mp4':'.image'),
    poster:post.telegramSettings?.bttyVideoCovers?.[m.id] && assetUrl(post.telegramSettings.bttyVideoCovers[m.id])}));
  return <div className="b-post-preview" data-preview-mode={device}>
    {post.platformKey==='telegram' ? <>
      <div className="b-post-device">
        <button aria-pressed={device==='mobile'} onClick={()=>setDevice('mobile')}>Телефон</button>
        <button aria-pressed={device==='desktop'} onClick={()=>setDevice('desktop')}>Компьютер</button>
      </div>
      <TelegramPreview name={post.channelName || 'Telegram'} body={post.body} format={post.format}
        timestamp={post.date} media={media} device={device} views={null} settings={post.telegramSettings}/>
    </> : <><RichPreview body={post.body} format={post.format}/>
      {media.map((file,i)=>file.document ? null : post.media[i].mime==='video/mp4'
        ? <video key={file.id} src={file.path} controls/> : <img key={file.id} src={file.path} alt=""/>)}
    </>}
  </div>;
}

function Rubrics({choose}:{choose:(rubric:Rubric|null)=>void}) {
  const commands=useBttyData<{scope:string[]}>('/content/quick-commands');
  const key=commands.data?.scope ? 'btty.social.library.'+JSON.stringify(commands.data.scope) : '';
  const [editing,setEditing]=useState<number>();
  const [name,setName]=useState('');
  const [color,setColor]=useState(rubricColors[0]);
  const [error,setError]=useState('');
  const library=readLibrary(key);
  const start=(index:number)=>{
    setEditing(index);
    setName(library.rubrics[index]?.name || '');
    setColor(library.rubrics[index]?.color || rubricColors[0]);
  };
  if (editing!==undefined) return <form className="b-post-rubrics" onSubmit={event=>{
    event.preventDefault();
    const item={name:name.trim(),color};
    if (!item.name || !key) return;
    if (library.rubrics.some((r,i)=>i!==editing && r.name.toLowerCase()===item.name.toLowerCase())) {
      setError('Такая рубрика уже есть.');
      return;
    }
    library.rubrics[editing]=item;
    try { localStorage.setItem(key,JSON.stringify(library)); }
    catch { setError('Не удалось сохранить рубрику.'); return; }
    choose(item);
  }}>
    <input required aria-label="Название рубрики" value={name} onChange={e=>setName(e.target.value)} maxLength={60}/>
    <div>{rubricColors.map(c=><button type="button" aria-label={c} key={c} aria-pressed={c===color}
      style={{background:c}} onClick={()=>setColor(c)}/>)}</div>
    {error && <p role="alert">{error}</p>}
    <footer><button type="button" onClick={()=>setEditing(undefined)}>Отменить</button>
      <button type="submit" disabled={!name.trim()}>Сохранить</button></footer>
  </form>;
  return <div className="b-post-rubrics">
    <LoadState {...commands}/>
    <button onClick={()=>choose(null)}>Без рубрики</button>
    {library.rubrics.map((r,i)=><div key={r.name}>
      <button onClick={()=>choose(r)}><span style={{background:r.color}}>{r.name}</span></button>
      <button title="Редактировать" aria-label={'Редактировать '+r.name} onClick={()=>start(i)}><BttyIcon name="edit"/></button>
    </div>)}
    <button aria-label="Создать" disabled={!key} onClick={()=>start(library.rubrics.length)}><BttyIcon name="plus"/></button>
  </div>;
}

type ReviewAction = 'SUBMIT'|'APPROVE'|'REVOKE';
type CardRequest = ReturnType<typeof useBtty>['request'];

export async function reviewCard(request:CardRequest, post:Post, purpose:ReviewAction, telegram:boolean, useSavedPlan=false) {
  const path='/content/'+post.contentItemId;
  const item=await request(path);
  const pub=item.publications.find((p:any)=>p.id===post.publicationId);
  if (pub?.revisionId!==post.revisionId || pub.integrationId!==post.integrationId ||
      pub.version!==post.version || pub.editorialStatus!==post.status) {
    throw new Error('Публикация изменилась. Обновите страницу.');
  }
  const settings=item.common?.content?.settings;
  const saved = useSavedPlan ? settings?.bttyCardSchedules?.[pub.clientId] ?? settings?.bttySchedule : undefined;
  const plan = readPostSchedule(saved);
  if (saved && (!plan || plan.repeat || plan.deleteAt)) {
    throw new Error('Проверьте дату и время публикации в редакторе.');
  }
  if (telegram && purpose==='APPROVE') {
    const recipientKey='telegram:'+post.integrationId;
    if (pub.deliveryConfig?.mode!=='TELEGRAM' || pub.deliveryConfig.recipientKey!==recipientKey) {
      await request(path+'/publications/'+pub.id+'/target','PATCH',{
        expectedVersion:pub.version,expectedDeliveryVersion:pub.deliveryVersion,integrationId:pub.integrationId,
        target:{mode:'TELEGRAM',recipientKey},
      });
    }
  }
  const selection={kind:'SELECTED',publicationIds:[pub.id]};
  const preview=await request('/review/preview','POST',{purpose,selection});
  const member=preview.members[0];
  if (preview.members.length!==1 || member.snapshot.revisionId!==post.revisionId ||
      member.snapshot.integrationId!==post.integrationId ||
      (purpose==='APPROVE' && telegram && member.snapshot.target?.mode!=='TELEGRAM')) {
    throw new Error('Проверьте выбранный канал.');
  }
  await request('/review/confirm','POST',{token:preview.token,key:crypto.randomUUID()});
  return {selection,hash:member.hash,plan};
}

export async function sendCard(request:CardRequest, post:Post, timing:PostSchedule|{when:'NOW'|'ON_APPROVAL';timeZone:string}) {
  const {selection,hash,plan}=await reviewCard(request,post,'APPROVE',true,timing.when==='ON_APPROVAL');
  // The card date can be the last edit time. Only an explicit future plan delays delivery.
  const schedule = timing.when!=='ON_APPROVAL' ? timing :
    plan && Date.parse(plan.at)>Date.now() ? plan : {when:'NOW',timeZone:timing.timeZone};
  const dispatch=await request('/review/preview','POST',{purpose:'DISPATCH',selection,schedule});
  if (dispatch.members.length!==1 || dispatch.members[0].hash!==hash) throw new Error('Публикация изменилась.');
  const submitted=await request('/dispatch/telegram/confirm','POST',{token:dispatch.token,key:crypto.randomUUID()});
  return submitted.commands[0];
}

export function CardWorkflow({post,telegram,zone,reload,compact}:{
  post:Post;telegram:boolean;zone:string;reload:()=>Promise<void>;compact:boolean;
}) {
  const {request,role}=useBtty();
  const [planning,setPlanning]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const approved=post.status==='APPROVED';
  const review=post.status==='IN_REVIEW'||(compact && approved);
  const sendOnApproval=review && telegram && !post.caseId;
  const draft=post.status==='DRAFT'||post.status==='CHANGES_REQUESTED';
  if (!['ADMIN','SUPERADMIN'].includes(role) || post.removalId || !post.integrationId ||
      (!review && (!draft || compact))) return null;

  async function run(work:()=>Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await reload();
      setBusy(false);
    }
  }
  const submit=():void=>{
    if (sendOnApproval) void run(()=>sendCard(request,post,{when:'ON_APPROVAL',timeZone:zone}));
    else void run(()=>reviewCard(request,post,review?'APPROVE':'SUBMIT',telegram));
  };
  return <div className="b-feed-workflow">
    <div className="b-feed-workflow-actions">
      <button disabled={busy||approved&&!sendOnApproval} title={approved&&!sendOnApproval?'Согласовано':undefined} onClick={submit}>
        <SocialToolIcon name={review?'check':'arrowRight'}/>{review?'Согласовать':'Согласование'}
      </button>
      {draft && <HomeMenu label="Действия согласования" summary="down">
        <button disabled={busy} onClick={submit}>Согласование</button>
        {telegram && <button disabled={busy} onClick={()=>setPlanning(true)}>Запланировать</button>}
        <button disabled={busy} onClick={()=>void run(()=>reviewCard(request,post,'REVOKE',telegram))}>Сохранить в черновик</button>
      </HomeMenu>}
    </div>
    {error && <span role="alert">{error}</span>}
    {planning && <PostPlanning zone={zone} telegram close={()=>setPlanning(false)} save={plan=>{
      setPlanning(false);
      void run(()=>sendCard(request,post,plan));
    }}/>}
  </div>;
}

export function PostMenu({post,href,zone,telegram,reload,compact}:{
  post:Post;href:string;zone:string;telegram:boolean;reload:()=>Promise<void>;compact:boolean;
}) {
  const {request,role}=useBtty();
  const {backendUrl}=useVariables();
  const router=useRouter();
  const trigger=useRef<HTMLButtonElement>(null);
  const popup=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false);
  const [action,setAction]=useState<Action>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [copied,setCopied]=useState(false);
  const [scope,setScope]=useState<Removal>('BOTH');
  const writable=role==='ADMIN'||role==='SUPERADMIN';
  const published=post.status==='SENT';
  const trash=!!post.removalId;
  const command=post.id!==post.publicationId;
  const editable=!command && !trash && !post.removalPending;
  const scheduled=command && post.status==='READY' && telegram && !trash && !post.removalPending;
  const shareUrl=post.shareId ? new URL(backendUrl+'/btty-share/'+post.shareId,window.location.origin).href :
    new URL(href,window.location.origin).href;
  const blocked=post.removalPending || ['UNKNOWN','EXECUTING'].includes(post.status);
  const selected={publicationId:post.publicationId,revisionId:post.revisionId,...(command?{commandId:post.id}:{})};
  useEffect(()=>{
    if (!open || !trigger.current || !popup.current) return;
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
  },[open]);
  function choose(key:Action) {
    setOpen(false);
    setError('');
    setCopied(false);
    setScope(published?'BOTH':'PLATFORM');
    setAction(key);
    trigger.current?.focus({preventScroll:true});
  }
  async function submit(work:()=>Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await work(); }
    catch (e) {setError((e as Error).message);}
    finally {setBusy(false);}
  }
  async function change(input:object) {
    await request('/catalog/posts/action','POST',{...selected,...input,key:crypto.randomUUID()});
    await reload();
    if (action!=='share') setAction(undefined);
  }
  async function duplicate() {
    setOpen(false);
    const path='/content/'+post.contentItemId;
    const item=await request(path);
    const source=item.publications.find((p:any)=>p.id===post.publicationId);
    if (source?.revisionId!==post.revisionId) throw new Error('Публикация изменилась. Обновите страницу.');
    const copy=await request(path+'/duplicate','POST',{expectedVersion:item.version},crypto.randomUUID());
    router.push('/btty/content/'+copy.id);
  }
  async function publish() {
    const result=scheduled
      ? await request('/dispatch/'+post.id+'/publish-now','POST',{expectedVersion:post.version,key:crypto.randomUUID()})
      : await sendCard(request,post,{when:'NOW',timeZone:zone});
    setAction(undefined);
    const date=localInput(result.scheduledAt,zone).slice(0,10);
    window.location.assign('/btty/cases?view=day&date='+date+'&zone='+encodeURIComponent(zone)+'&dispatch='+result.id);
  }
  const option=(key:Action,icon:React.ReactNode,label=titles[key])=>
    <button role="menuitem" onClick={()=>choose(key)}>{icon}{label}</button>;
  const cancel=()=>setAction(undefined);
  const confirm=(work:()=>Promise<void>)=><footer>
    <button disabled={busy} onClick={cancel}>Отменить</button>
    <button disabled={busy} onClick={()=>void submit(work)}>Подтвердить</button>
  </footer>;
  return <>
    <button className="b-post-menu-toggle" ref={trigger} aria-haspopup="menu" aria-expanded={open}
      aria-label="Действия с публикацией" disabled={busy} onClick={()=>{setOpen(!open);setError('')}}>
      <BttyIcon name="more"/>
    </button>
    {open && createPortal(<div className="btty b-pmp b-post-menu" data-published={published} data-compact={compact} role="menu" ref={popup}
      onBlur={e=>{if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget!==trigger.current) setOpen(false)}}
      onKeyDown={e=>{
        if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}
        if(['ArrowDown','ArrowUp'].includes(e.key)) {
          e.preventDefault();
          const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]'));
          const index=items.indexOf(document.activeElement as HTMLElement);
          items[(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
        }
      }}>
      {writable && (editable || scheduled) && telegram && option('publish',<SocialToolIcon name="sendNow"/>,'Опубликовать сейчас')}
      {writable && (editable || scheduled) && <Link role="menuitem" href={href} onClick={()=>setOpen(false)}><BttyIcon name="edit"/>Редактировать</Link>}
      {writable && <button role="menuitem" onClick={()=>void submit(duplicate)}><SocialToolIcon name="copy"/>Дублировать</button>}
      {writable && !trash && option('rubric',<SocialToolIcon name="tag"/>,'Обновить рубрику')}
      {!trash && post.remoteUrl && <a href={post.remoteUrl} role="menuitem" target="_blank" rel="noopener noreferrer" onClick={()=>setOpen(false)}>
        <BttyIcon name="focus"/>Перейти к посту
      </a>}
      {option('share',<BttyIcon name="link"/>)}
      {option('preview',<BttyIcon name="eye"/>)}
      {option('history',<BttyIcon name="history"/>)}
      {!trash && option('stats',<SocialToolIcon name="stats"/>)}
      {writable && !trash && !blocked && option('remove',<SocialToolIcon name="trash"/>,'Удалить')}
      {writable && trash && <button role="menuitem" onClick={()=>{
        setOpen(false);
        void submit(()=>change({action:'RESTORE',removalId:post.removalId}));
      }}><BttyIcon name="history"/>Восстановить</button>}
    </div>,document.body)}
    {error && !action && <span role="alert">{error}</span>}
    {action && <Dialog title={titles[action]} close={cancel} busy={busy} className="b-post-dialog">
      <div className="b-post-dialog-body" data-action={action}>
        {action==='publish' && <><p>Вы уверены, что хотите опубликовать пост прямо сейчас?</p>{confirm(publish)}</>}
        {action==='remove' && <>
          {published ? <div className="b-post-removal">
            {Object.entries(removal).map(([value,label])=><label key={value}>
              <input type="radio" name="remove-post" checked={scope===value} disabled={busy} onChange={()=>setScope(value as Removal)}/>
              {label}
            </label>)}
          </div> : <p>Удалить пост из Бэтти?</p>}
          {confirm(()=>change({action:'REMOVE',scope}))}
        </>}
        {action==='rubric' && <Rubrics choose={rubric=>void submit(()=>change({action:'RUBRIC',rubric}))}/>}
        {action==='share' && <div className="b-post-share">
          <label>Ссылка<input readOnly value={shareUrl}/></label>
          <button title="Скопировать в буфер обмена" aria-label="Скопировать в буфер обмена" onClick={()=>void submit(async()=>{
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
          })}><SocialToolIcon name="copy"/></button>
          {writable && !trash && <label><input type="checkbox" checked={!!post.shareId} disabled={busy} onChange={event=>{
            const enabled=event.target.checked;
            setCopied(false);
            void submit(()=>change({action:'SHARE',enabled}));
          }}/>Открыть доступ всем к просмотру публикации по ссылке</label>}
          {copied && <span role="status">Ссылка скопирована</span>}
        </div>}
        {action==='preview' && <Preview post={post}/>}
        {action==='history' && <History post={post} zone={zone}/>}
        {action==='stats' && <Stats post={post}/>}
        {error && <p role="alert">{error}</p>}
      </div>
    </Dialog>}
  </>;
}
