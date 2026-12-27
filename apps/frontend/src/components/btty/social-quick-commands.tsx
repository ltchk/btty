'use client';
import React, {useEffect, useState} from 'react';
import {Dialog} from './dialog';
import {useBtty,useBttyData} from './api';
import {BttyIcon} from './icons';
import {SocialToolIcon} from './social-tool-icons';

const quickLabels = {
  hashtags:'Подобрать хэштеги', generate:'Сгенерировать текст', shorter:'Сделать короче',
  surprise:'Удиви меня', expand:'Расширить концепцию', expressive:'Сделать выразительнее', rewrite:'Переписать текст',
};
type Preset = keyof typeof quickLabels;
const quickIcons = {
  bolt:'Молния', ai:'Звёзды', pen:'Перо', shorter:'Сокращение',
  surprise:'Звезда', idea:'Идея', rocket:'Ракета', hashtag:'Хэштег',
};
const presetIcons:Record<Preset,keyof typeof quickIcons> = {
  hashtags:'hashtag',generate:'ai',shorter:'shorter',surprise:'surprise',expand:'idea',expressive:'rocket',rewrite:'pen',
};
const previousIcons:Record<string,keyof typeof quickIcons> = {
  typograph:'pen',comment:'pen',smile:'surprise',location:'rocket',link:'idea',poll:'shorter',
};
const quickVisibility = {
  always:'Всегда видно', filled:'Показывать только если в посте есть текст', empty:'Показывать только если в посте нет текста',
};
const quickActions = {cursor:'Вставить в курсор',replace:'Заменить весь текст',append:'Добавить в конец'};
type QuickCommand = {
  id:string; name:string; prompt:string; icon:keyof typeof quickIcons;
  type:'button'|'console'; visibility:keyof typeof quickVisibility; action:keyof typeof quickActions;
};
type QuickGroup = {id:string; name:string; ids:string[]};
type QuickConfig = {groups:QuickGroup[]; commands:QuickCommand[]};
type QuickDefaults = {scope:string[]; prompts:Record<Preset,string>};
const quickStorage = 'btty.social.quick-commands';
const unavailableCommands = ['Сгенерировать медиа','Перевести видео'];
const isPreset = (id:string):id is Preset=>Object.prototype.hasOwnProperty.call(quickLabels,id);

function defaultQuickConfig(prompts:QuickDefaults['prompts']):QuickConfig {
  const commands:QuickCommand[] = (Object.keys(quickLabels) as Preset[]).map(id=>({
    id, name:quickLabels[id], prompt:prompts[id], icon:presetIcons[id],
    type:id==='generate'?'console':'button', visibility:id==='generate'?'always':'filled',
    action:id==='hashtags'?'append':'replace',
  }));
  return {commands,groups:[{id:'hashtags',name:quickLabels.hashtags,ids:['hashtags']}]};
}

function readQuickConfig(key:string, prompts:QuickDefaults['prompts']) {
  const defaults = defaultQuickConfig(prompts);
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (!saved) {
      // The first version stored only arrays of preset IDs.
      const legacy = JSON.parse(localStorage.getItem(quickStorage) || 'null');
      if (!Array.isArray(legacy) || !legacy.every(ids=>Array.isArray(ids) && ids.length && ids.every(isPreset))) return defaults;
      if (new Set(legacy.flat()).size!==legacy.flat().length) return defaults;
      return {...defaults,groups:legacy.map((ids:Preset[],index:number)=>({id:String(index),name:quickLabels[ids[0]],ids}))};
    }
    const {groups} = saved as QuickConfig;
    if (!Array.isArray(saved.commands) || !Array.isArray(groups)) return defaults;
    const commands:QuickCommand[] = saved.commands.map((c:QuickCommand)=>({
      ...c,icon:previousIcons[c.icon] || c.icon,
    }));
    if (!commands.every(c=>typeof c.id==='string' && typeof c.name==='string' && c.name.trim() &&
        typeof c.prompt==='string' && c.prompt.trim() && c.prompt.length<=4000 &&
        Object.keys(quickIcons).includes(c.icon) && Object.keys(quickVisibility).includes(c.visibility) &&
        Object.keys(quickActions).includes(c.action) && ['button','console'].includes(c.type))) return defaults;
    const ids = new Set(commands.map(c=>c.id));
    if (ids.size!==commands.length || !groups.every(g=>typeof g.id==='string' && typeof g.name==='string' &&
        Array.isArray(g.ids) && g.ids.every(id=>ids.has(id)))) return defaults;
    const placed = groups.flatMap(g=>g.ids);
    if (new Set(placed).size!==placed.length || new Set(groups.map(g=>g.id)).size!==groups.length) return defaults;
    return {groups,commands};
  } catch {
    return defaults;
  }
}

export function useSocialQuickCommands() {
  const {data,loading,error} = useBttyData<QuickDefaults>('/content/quick-commands');
  const key = data ? quickStorage+'.'+JSON.stringify(data.scope) : '';
  const [saved,setSaved] = useState<{key:string;config:QuickConfig}>();
  useEffect(()=>{
    if (data) setSaved({key,config:readQuickConfig(key,data.prompts)});
  },[key,data]);
  const save = (config:QuickConfig) => {
    try {
      localStorage.setItem(key,JSON.stringify(config));
      setSaved({key,config});
      return true;
    } catch {
      return false;
    }
  };
  return {config:saved?.key===key?saved.config:undefined, prompts:data?.prompts,scope:data?.scope,loading,error,save};
}

function QuickCommandForm({value,commit}: {value:QuickCommand;commit:(command:QuickCommand)=>void}) {
  const [draft,setDraft] = useState(value);
  const update = (patch:Partial<QuickCommand>)=>setDraft({...draft,...patch});
  const options = (key:'visibility'|'action',labels:Record<string,string>,title:string)=>
    <fieldset><legend>{title}</legend>
      <p>{key==='visibility'?'Выберите, когда показывать команду в редакторе.':'Выберите, что сделать с результатом команды.'}</p>
      {Object.entries(labels).map(([id,label])=><label key={id}>
        <input type="radio" name={key} checked={draft[key]===id} onChange={()=>update({[key]:id})}/>{label}
      </label>)}
    </fieldset>;
  return <div className="b-social-quick-form">
    <div role="group" aria-label="Иконка команды" className="b-social-quick-icons">
      {(Object.keys(quickIcons) as QuickCommand['icon'][]).map(icon=><button type="button" key={icon}
        aria-label={quickIcons[icon]} title={quickIcons[icon]} aria-pressed={draft.icon===icon}
        onClick={()=>update({icon})}><SocialToolIcon name={icon}/></button>)}
    </div>
    <div className="b-social-quick-fields">
      <label><span>Имя</span><input value={draft.name} maxLength={60} onChange={e=>update({name:e.target.value})}/></label>
      <label><span>Тип</span><select value={draft.type} onChange={e=>update({type:e.target.value as QuickCommand['type']})}>
        <option value="button">Кнопка</option><option value="console">Консоль</option>
      </select></label>
    </div>
    <label><span>Промпт</span><textarea value={draft.prompt} maxLength={4000} rows={3} onChange={e=>update({prompt:e.target.value})}/></label>
    {options('visibility',quickVisibility,'Видимость')}
    {options('action',quickActions,'Действие')}
    <footer><button type="button" disabled={!draft.name.trim() || !draft.prompt.trim()}
      onClick={()=>commit({...draft,name:draft.name.trim(),prompt:draft.prompt.trim()})}>Сохранить</button></footer>
  </div>;
}

function QuickSettings({settings,close}: {settings:ReturnType<typeof useSocialQuickCommands>; close:()=>void}) {
  const [draft,setDraft] = useState(settings.config!);
  const [editing,setEditing] = useState<{command:QuickCommand; group?:string}>();
  const [error,setError] = useState(false);
  const [drag,setDrag] = useState<{id:string;kind:'command'|'group'}>();
  const [over,setOver] = useState<string>();
  const inactive = draft.commands.filter(c=>!draft.groups.some(g=>g.ids.includes(c.id)));
  const move = (id:string,group?:string,before?:string)=>{
    if (before===id) return;
    const groups = draft.groups.map(g=>{
      const ids = g.ids.filter(item=>item!==id);
      if (g.id===group) ids.splice(before?ids.indexOf(before):ids.length,0,id);
      return {...g,ids};
    });
    setDraft({...draft,groups});
  };
  const reorder = (id:string,index:number)=>{
    const groups = draft.groups.filter(g=>g.id!==id);
    groups.splice(index,0,draft.groups.find(g=>g.id===id)!);
    setDraft({...draft,groups});
  };
  const stopDrag = ()=>{setDrag(undefined);setOver(undefined);};
  const startDrag = (event:React.DragEvent,id:string,kind:'command'|'group')=>{
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('text/plain',id);
    setDrag({id,kind});
  };
  const dropTarget = (group?:string,before?:string)=>({
    onDragOver:(event:React.DragEvent)=>{
      if (!drag || (drag.kind==='group' && (!group || before))) return;
      event.preventDefault();
      event.stopPropagation();
      setOver(before || group || 'inactive');
    },
    onDrop:(event:React.DragEvent)=>{
      if (!drag) return;
      event.preventDefault();
      event.stopPropagation();
      if (drag.kind==='command') move(drag.id,group,before);
      else if (group && drag.id!==group) reorder(drag.id,draft.groups.findIndex(g=>g.id===group));
      stopDrag();
    },
  });
  const create = (group:string)=>setEditing({group,command:{
    id:crypto.randomUUID(),name:'',prompt:'',icon:'bolt',type:'button',visibility:'always',action:'cursor',
  }});
  const commit = (command:QuickCommand)=>{
    const commands = editing?.group ? [...draft.commands,command] : draft.commands.map(c=>c.id===command.id?command:c);
    const groups = draft.groups.map(g=>g.id===editing?.group?{...g,ids:[...g.ids,command.id]}:g);
    setDraft({commands,groups});
    setEditing(undefined);
  };
  const row = (command:QuickCommand,group?:string)=>
    <div key={command.id} className="b-social-quick-row" draggable data-drop={over===command.id}
      onDragStart={e=>startDrag(e,command.id,'command')} onDragEnd={stopDrag} {...dropTarget(group,command.id)}>
      <button type="button" onClick={()=>setEditing({command})}>{command.name}</button>
      <label className="b-social-quick-move" title="Переместить">
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M2 5h12l-3-3M14 11H2l3 3"/>
        </svg>
        <select aria-label={'Переместить «'+command.name+'»'} value={group || ''}
          onChange={e=>move(command.id,e.target.value || undefined)}>
          <option value="">Неактивные команды</option>
          {draft.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
      <button type="button" title={group?'Убрать из группы':'Удалить'} aria-label={(group?'Убрать из группы ':'Удалить ')+command.name}
        onClick={()=>group ? move(command.id) : setDraft({...draft,commands:draft.commands.filter(c=>c.id!==command.id)})}>
        <SocialToolIcon name="trash"/>
      </button>
    </div>;
  return <Dialog title={editing?'Настройки':'Настройки быстрых команд'} close={editing?()=>setEditing(undefined):close}>
    {editing ? <QuickCommandForm value={editing.command} commit={commit}/> :
    <div className="b-social-quick-settings">
      <div>
        <strong>Группы</strong>
        {draft.groups.map((group,index)=><div className="b-social-quick-group" key={group.id} data-drop={over===group.id} {...dropTarget(group.id)}>
          <div className="b-social-quick-group-header">
            <button type="button" draggable title="Перетащить" aria-label={'Перетащить группу '+group.name}
              onDragStart={e=>startDrag(e,group.id,'group')} onDragEnd={stopDrag}
              onKeyDown={e=>{
                if (e.key!=='ArrowUp' && e.key!=='ArrowDown') return;
                e.preventDefault();
                reorder(group.id,Math.max(0,index+(e.key==='ArrowUp'?-1:1)));
              }}><SocialToolIcon name="drag"/></button>
            <input type="text" aria-label={'Название группы '+(index+1)} value={group.name} maxLength={60}
              onChange={e=>setDraft({...draft,groups:draft.groups.map(g=>g===group?{...g,name:e.target.value}:g)})}/>
            <button type="button" aria-label={'Удалить группу '+group.name} title="Удалить группу"
              onClick={()=>setDraft({...draft,groups:draft.groups.filter(g=>g!==group)})}><SocialToolIcon name="trash"/></button>
          </div>
          {group.ids.length ? group.ids.map(id=>row(draft.commands.find(c=>c.id===id)!,group.id)) :
            <small>Перетащите команды сюда</small>}
          <button type="button" className="b-social-quick-add" aria-label={'Создать команду в группе '+group.name}
            title="Создать команду" onClick={()=>create(group.id)}><SocialToolIcon name="quickPlus"/></button>
        </div>)}
        <button type="button" onClick={()=>setDraft({...draft,groups:[...draft.groups,{id:crypto.randomUUID(),name:'Новая группа',ids:[]}]})}>
          Добавить группу
        </button>
      </div>
      <div>
        <strong>Неактивные команды</strong>
        <div className="b-social-quick-group" data-drop={over==='inactive'} {...dropTarget()}>
          {unavailableCommands.map(label=><button type="button" key={label} disabled title="Для медиа и видео нужна отдельная модель">{label}</button>)}
          {inactive.map(c=>row(c))}
        </div>
      </div>
      {error && <p role="alert">Браузер не сохранил настройки. Проверьте доступ к локальному хранилищу.</p>}
      <footer>
        <button type="button" onClick={()=>setDraft(defaultQuickConfig(settings.prompts!))}>Сбросить настройки</button>
        <button type="button" disabled={draft.groups.some(g=>!g.name.trim())}
          onClick={()=>{if (settings.save(draft)) close(); else setError(true);}}>Сохранить</button>
      </footer>
    </div>}
  </Dialog>;
}

type QuickResult = {command:QuickCommand; body:string; text?:string; error?:string; enteringTopic?:boolean};

function quickHtml(text:string) {
  return text.split(/\n+/u).map(line=>{
    const block = document.createElement('p');
    block.textContent = line;
    return block.outerHTML;
  }).join('');
}

function QuickFeedback({text}: {text:string}) {
  const [rating,setRating] = useState<'up'|'down'>();
  const [copy,setCopy] = useState<'copied'|'failed'>();
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  };
  const label = copy==='copied' ? 'Скопировано' : copy==='failed' ? 'Не удалось скопировать' : 'Скопировать';
  return <div className="b-social-quick-feedback">
    <button type="button" aria-label={label} title={label} onClick={copyText}>
      <SocialToolIcon name={copy==='copied'?'poll':'copy'}/>
    </button>
    <button type="button" title="Нравится" aria-label="Нравится" aria-pressed={rating==='up'}
      onClick={()=>setRating(rating==='up'?undefined:'up')}><SocialToolIcon name="thumb"/></button>
    <button type="button" title="Не нравится" aria-label="Не нравится" aria-pressed={rating==='down'}
      onClick={()=>setRating(rating==='down'?undefined:'down')}><SocialToolIcon name="thumb"/></button>
    {copy==='failed' && <span role="alert">{label}</span>}
  </div>;
}

export function visibleQuickCommands(config:QuickConfig|undefined,text:string) {
  if(!config)return [];
  const filled=!!text.trim();
  return config.groups.flatMap(group=>group.ids.map(id=>config.commands.find(c=>c.id===id)!)
    .filter(c=>c.visibility==='always'||(c.visibility==='filled')===filled)
    .map(item=>({item,group:group.id})));
}

export function SocialQuickCommands({settings,expanded,visible,disabled,text,body,apply,insert}: {
  settings:ReturnType<typeof useSocialQuickCommands>; expanded:boolean; visible:ReturnType<typeof visibleQuickCommands>;
  disabled:boolean; text:string; body:string;
  apply:(html:string)=>void; insert:(text:string)=>void;
}) {
  const {request} = useBtty();
  const [configuring,setConfiguring] = useState(false);
  const [result,setResult] = useState<QuickResult>();
  const [topic,setTopic] = useState('');
  const current = result?.body===body ? result : undefined;
  const pending = !!current && current.text===undefined && !current.error;
  const showFrame = !!current && !pending;
  const command = current?.command;
  const action = command?.action;
  const next = current?.text ? (action==='append'?body:'')+quickHtml(current.text) : '';
  const run = async (item:QuickCommand) => {
    if (pending || disabled || (item.type==='console' && !topic.trim())) return;
    const input = item.type==='console' ? [text,topic].filter(s=>s.trim()).join('\n\n') : text.trim();
    const preset = isPreset(item.id) ? item.id : 'custom';
    const loading = {command:item,body};
    setResult(loading);
    try {
      const output = await request('/content/quick-command','POST',{
        command:preset,text:input || (preset==='custom'?'':'Пост пока пуст.'),
        ...(preset==='custom'||item.prompt!==settings.prompts?.[preset] ? {prompt:item.prompt} : {}),
      });
      setResult(value=>value===loading?{...loading,text:output.text}:value);
    } catch (error) {
      const message = error instanceof Error?error.message:'Не удалось получить ответ от Polza.ai.';
      setResult(value=>value===loading?{...loading,error:message}:value);
    }
  };
  if (!expanded) return null;
  if (!settings.config) return <div className="b-social-quick" role="status">{settings.error || 'Загрузка команд…'}</div>;
  const close = ()=>{setResult(undefined);setTopic('');};
  const actionLabel = action==='append'?'Добавить':action==='cursor'?'Вставить в курсор':body?'Заменить текст':'Вставить';
  const overLimit = action==='cursor'?body.length+next.length>100000:next.length>100000;
  return <div className="b-social-quick" role="group" aria-label="Быстрые команды">
    {(command?[{item:command,group:''}]:visible).map(({item,group},index)=><button type="button" key={item.id} className="b-social-quick-command"
      data-group-start={index>0 && visible[index-1].group!==group}
      aria-label={item.name} aria-busy={pending && command===item}
      disabled={disabled||pending} aria-expanded={showFrame && command===item}
      title={command===item ? item.name : item.type==='console' ? 'Указать тему для нового текста' : 'Применить команду к тексту публикации'}
      onClick={()=>{
        if (current) return;
        if (item.type==='console') setResult({command:item,body,text:'',enteringTopic:true});
        else void run(item);
      }}>
      {pending && command===item
        ? <span className="b-social-quick-loader" role="status" aria-label="Подготовка результата"/>
        : <SocialToolIcon name={item.icon}/>}
      {item.name}
    </button>)}
    {!current && <button type="button" disabled={disabled||pending} aria-label="Настройки быстрых команд" title="Настройки быстрых команд"
      onClick={()=>setConfiguring(true)}><BttyIcon name="settings"/></button>}
    {configuring && <QuickSettings settings={settings} close={()=>setConfiguring(false)}/>}
    {current && pending && <button type="button" aria-label="Закрыть результат" title="Закрыть" onClick={close}>
      <BttyIcon name="editorClose"/>
    </button>}
    {current && showFrame && <div className="b-social-quick-result">
      <button type="button" className="b-social-quick-close" title="Закрыть" aria-label="Закрыть результат" onClick={close}>
        <BttyIcon name="editorClose"/>
      </button>
      {current.error && <span role="alert">{current.error}</span>}
      {current.enteringTopic && <>
        <input aria-label="Тема поста" placeholder="О чём написать?" value={topic} maxLength={1000}
          onChange={event=>setTopic(event.target.value)}/>
        <button type="button" className="b-social-quick-apply" disabled={disabled||!topic.trim()} onClick={()=>void run(current.command)}>Написать</button>
      </>}
      {current.command.id==='hashtags' && current.text==='' && !current.enteringTopic && <span>Новых хэштегов нет.</span>}
      {current.text && <>
        <p role="status">{current.text}</p>
        {action==='replace' && body && <small>При замене останется только показанный текст без форматирования.</small>}
        {overLimit && <span role="alert">Превышен размер черновика.</span>}
        <div className="b-social-quick-footer">
          <QuickFeedback text={current.text}/>
          <button type="button" disabled={disabled} onClick={()=>void run(current.command)}>Переписать</button>
          <button type="button" className="b-social-quick-apply" disabled={disabled||overLimit}
            onClick={()=>{if (action==='cursor') insert(current.text!); else apply(next); close();}}>
            {actionLabel}
          </button>
        </div>
      </>}
      {(current.error || (current.command.id==='hashtags' && current.text==='' && !current.enteringTopic)) &&
        <button type="button" disabled={disabled} onClick={()=>void run(current.command)}>Переписать</button>}
    </div>}
  </div>;
}
