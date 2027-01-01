'use client';
import React, {useEffect, useRef, useState} from 'react';
import {BttyIcon} from './icons';
import {postUrl, type Media, type SocialVersion, type PostAttachments} from './social-versions';
import {SocialToolIcon} from './social-tool-icons';
import {SocialEmoji} from './social-emoji';
import {LocationDialog, LocationMap} from './social-location';
import {SocialActionMenu} from './social-workspace';
import {SocialUrlUpload} from './social-url-upload';
import {TelegramButtons} from './telegram-buttons';
import {SocialPollEditor} from './social-poll';
import {SocialQuickCommands, visibleQuickCommands, type useSocialQuickCommands} from './social-quick-commands';

export function hashtagCount(text: string) {
  return text.match(/(?:^|[^\p{L}\p{N}_/#])#[\p{L}\p{N}_]+/gu)?.length ?? 0;
}

function typographText(text: string) {
  return text.split(/(https?:\/\/\S+)/i).map((part,i)=>i%2 ? part : part
    .replace(/"([^"\n]+)"/g,'«$1»')
    .replace(/ +-{1,2} +/g,' — ')
    .replace(/\.{3}(?!\.)/g,'…')
    .replace(/([,.;:!?]) +/g,'$1 ')
    .replace(/(^|\s)([а-яё]{1,2}) +(?=[а-яё])/gi,'$1$2\u00a0')).join('');
}

// Work on text nodes only. Keep URLs, code and link labels intact.
export function typographPost(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  let changed = false;
  for (let node=walker.nextNode(); node; node=walker.nextNode()) {
    if (node.parentElement?.closest('a,code,pre')) continue;
    const text = node.nodeValue || '';
    const next = typographText(text);
    if (next!==text) {
      node.nodeValue=next;
      changed=true;
    }
  }
  return changed ? doc.body.innerHTML : html;
}

function FirstComment({value,disabled,remove,change,telegram,style}: {
  telegram?:boolean;
  style?:SocialVersion['commentStyle'];
  value: string;
  disabled: boolean;
  remove: ()=>void;
  change: (value:string,style?:SocialVersion['commentStyle'])=>void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [spelling,setSpelling] = useState(false);
  const format=(type:NonNullable<SocialVersion['commentStyle']>['type'])=>{
    const input=field.current;
    if (!input || !value) return;
    const {selectionStart,selectionEnd}=input;
    const offset=selectionStart===selectionEnd ? 0 : selectionStart;
    const length=selectionStart===selectionEnd ? value.length : selectionEnd-offset;
    change(value,style?.type===type && style.offset===offset && style.length===length ? undefined : {type,offset,length});
    input.focus();
  };
  const hashtags = hashtagCount(value);

  const insertEmoji = (emoji:string) => {
    const input = field.current;
    if (!input) return;
    const {selectionStart:start,selectionEnd:end} = input;
    const next = value.slice(0,start)+emoji+value.slice(end);
    input.focus({preventScroll:true});
    if (next.length>input.maxLength) return;
    change(next);
    requestAnimationFrame(()=>field.current?.setSelectionRange(start+emoji.length,start+emoji.length));
  };

  return <section className="b-social-first-comment" aria-label="Первый комментарий">
    <header>
      <strong>Первый комментарий</strong>
      <button type="button" disabled={disabled} onClick={remove}
        aria-label="Удалить поле «Первый комментарий»" title="Удалить">
        <SocialToolIcon name="trash"/>
      </button>
    </header>
    <div className="b-social-comment-frame">
      <textarea ref={field} aria-label="Первый комментарий" disabled={disabled} maxLength={telegram?4096:2200}
        rows={1} placeholder="Написать комментарий" value={value} lang="ru" spellCheck={spelling}
        onChange={event=>change(event.target.value)}/>
      <div className="b-social-comment-tools">
        {telegram && (['bold','italic','underline','strikethrough'] as const).map((type,index)=>
          <button type="button" key={type} disabled={disabled || !value} aria-pressed={style?.type===type}
            aria-label={['Полужирный','Курсив','Подчёркнутый','Зачёркнутый'][index]+' · первый комментарий'}
            onMouseDown={event=>event.preventDefault()} onClick={()=>format(type)}>
            {[<b>Б</b>,<i>К</i>,<u>П</u>,<s>З</s>][index]}
          </button>)}
        <button type="button" disabled={disabled} title="Типограф" aria-label="Типограф комментария"
          onClick={()=>change(typographText(value))}>
          <SocialToolIcon name="typograph"/>
        </button>
        <button type="button" disabled={disabled} title="Проверка орфографии в браузере"
          aria-label="Проверка орфографии комментария" aria-pressed={spelling}
          onClick={()=>{setSpelling(!spelling);field.current?.focus({preventScroll:true});}}>
          <SocialToolIcon name="spelling"/>
        </button>
        <span title="Символы" aria-label={'Символов в комментарии: '+value.length}>
          <SocialToolIcon name="count"/>{value.length}
        </span>
        <span title="Хэштеги" aria-label={'Хэштегов в комментарии: '+hashtags}>
          <SocialToolIcon name="hashtag"/>{hashtags}
        </span>
        <SocialEmoji comment disabled={disabled} insert={insertEmoji}/>
      </div>
    </div>
  </section>;
}

export function SocialDraftFields({telegramOnly,commentOpen,removeComment,locationOpen,closeLocation,version,disabled,change}: {
  telegramOnly?:boolean;
  commentOpen: boolean;
  removeComment: ()=>void;
  locationOpen: boolean;
  closeLocation: ()=>void;
  version: SocialVersion;
  disabled: boolean;
  change: (fields: Pick<SocialVersion,'firstComment'|'commentStyle'|'location'|'locationPoint'>)=>void;
}) {
  return <>
    {commentOpen && <FirstComment value={version.firstComment||''} disabled={disabled}
      telegram={telegramOnly} style={version.commentStyle}
      remove={removeComment} change={(firstComment,commentStyle)=>change({firstComment,commentStyle})}/>}
    {locationOpen && <LocationDialog requirePoint={telegramOnly} value={version.location||''} point={version.locationPoint} disabled={disabled}
      close={closeLocation} save={(location,locationPoint)=>change({location,locationPoint})}/>}
    {version.location && <section className="b-social-location" aria-label="Геопозиция">
      <header>
        <strong>Геопозиция</strong>
        <button type="button" disabled={disabled} onClick={()=>change({location:undefined,locationPoint:undefined})}
          aria-label="Удалить поле «Геопозиция»" title="Удалить">
          <SocialToolIcon name="trash"/>
        </button>
      </header>
      <div className="b-social-location-card">
        {version.locationPoint && <LocationMap key={version.locationPoint.lat+':'+version.locationPoint.lon}
          point={version.locationPoint} name={version.location}/>}
        <div className="b-social-location-name">{!version.locationPoint && <SocialToolIcon name="location"/>}{version.location}</div>
      </div>
    </section>}
  </>;
}

const ratios = ['1:1','1.91:1','4:3','5:4','4:5','9:16','3:4','16:9'];

function PhotoFormat({photos,disabled,apply,close}: {
  photos: Media[];
  disabled: boolean;
  apply: (media: Media,file: File)=>void;
  close: ()=>void;
}) {
  const [selected,setSelected] = useState(photos[0]?.id);
  const [ratio,setRatio] = useState('1:1');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const photo = photos.find(p=>p.id===selected) || photos[0];
  const [w,h] = ratio.split(':').map(Number);
  const crop = () => {
    const img = image.current;
    if (!img?.naturalWidth || !photo) return;
    const scale = Math.min(img.naturalWidth/w,img.naturalHeight/h);
    const width = w*scale, height = h*scale;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width);
    canvas.height = Math.round(height);
    setBusy(true);
    const fail = () => {
      setBusy(false);
      setError('Не удалось обрезать фото. Исходный файл сохранён.');
    };
    try {
      canvas.getContext('2d')!.drawImage(img,(img.naturalWidth-width)/2,(img.naturalHeight-height)/2,
        width,height,0,0,canvas.width,canvas.height);
      canvas.toBlob(blob=>{
        if (!blob) return fail();
        apply(photo,new File([blob],crypto.randomUUID()+'.jpg',{type:'image/jpeg'}));
        close();
      },'image/jpeg',0.95);
    } catch {
      fail();
    }
  };
  return <section className="b-social-photo-format" aria-label="Формат фото">
    <header><strong>Формат фото</strong>
      <button type="button" disabled={busy} onClick={close} aria-label="Закрыть выбор формата"><BttyIcon name="editorClose"/></button>
    </header>
    {photo ? <>
      {photos.length>1 && <div className="b-social-photo-choices">{photos.map((p,index)=>
        <button type="button" key={p.id} disabled={busy} aria-label={'Фото '+(index+1)}
          aria-pressed={p.id===photo.id} onClick={()=>{setSelected(p.id);setError('');}}>
          <img loading="lazy" decoding="async" src={p.path} alt=""/>
        </button>)}</div>}
      <div className="b-social-format-options">{ratios.map(value=>
        <button type="button" key={value} disabled={busy} aria-pressed={value===ratio} onClick={()=>setRatio(value)}>{value}</button>)}</div>
      <img className="b-social-crop-preview" ref={image} alt="Предпросмотр обрезки" src={photo.path}
        style={{aspectRatio:w/h}} onError={()=>setError('Не удалось открыть фото.')}/>
      <button type="button" disabled={disabled||busy||!!error} onClick={crop}>Обрезать и загрузить копию</button>
      {error && <span role="alert">{error}</span>}
    </> : <span>Добавьте фото, чтобы выбрать формат.</span>}
  </section>;
}

const attachmentLabels = {
  poll:'Опрос', download:'Загрузить файл по ссылке', link:'Прикрепить ссылку',
  button:'Прикрепить кнопку', repost:'Репост',
};
const attachmentHints = {
  button:'Для Telegram (доступно только через бота)', repost:'Для Twitter, VK и Telegram',
};
type AttachmentProps = {
  attachments?: PostAttachments;
  change: (value: PostAttachments)=>void;
  disabled: boolean;
};

function AttachmentMenu({attachments={},change,disabled,openUpload,telegramOnly}: AttachmentProps & {openUpload?:()=>void;telegramOnly?:boolean}) {
  const actions = {
    poll:()=>change({...attachments,poll:attachments.poll ?? {question:'',options:['',''],...(telegramOnly?{anonymous:true}:{})}}),
    download:openUpload,
    link:()=>change({...attachments,link:attachments.link ?? ''}),
    button:()=>change({...attachments,button:attachments.button ?? {label:'',url:''}}),
    repost:()=>change({...attachments,repost:attachments.repost ?? ''}),
  };
  return <SocialActionMenu label="Дополнительные инструменты" trigger={<SocialToolIcon name="more"/>} disabled={disabled}>
    {(Object.keys(actions) as (keyof typeof actions)[]).filter(key=>actions[key]).map(key=>
      <button key={key} type="button" role="menuitem" disabled={disabled} onClick={actions[key]}>
        <SocialToolIcon name={key}/>
        <span>{attachmentLabels[key]}{(key==='button'||key==='repost') && <small>{attachmentHints[key]}</small>}</span>
      </button>)}
  </SocialActionMenu>;
}

function AttachmentPanel({title,disabled,remove,children}: {
  title:string; disabled:boolean; remove:()=>void; children:React.ReactNode;
}) {
  return <section className="b-social-draft-field b-social-attachment" aria-label={title}>
    <header><strong>{title}</strong>
      <button type="button" aria-label={'Удалить поле «'+title+'»'} title="Удалить" disabled={disabled} onClick={remove}>
        {['Опрос','Кнопки','Ссылка','Репост'].includes(title) ? <SocialToolIcon name="trash"/> : <BttyIcon name="editorClose"/>}
      </button>
    </header>
    {children}
  </section>;
}

function AttachmentUrl({label,value,disabled,change}: {
  label:string; value:string; disabled:boolean; change:(value:string)=>void;
}) {
  const invalid = !!value && !postUrl(value);
  return <>
    <input type="url" aria-label={label} placeholder="https://" value={value} aria-invalid={invalid}
      disabled={disabled} maxLength={2048} onChange={event=>change(event.target.value)}/>
    {invalid && <span role="alert">Укажите ссылку HTTP или HTTPS без логина и пароля.</span>}
  </>;
}

export function PostAttachmentFields({telegramOnly,attachments={},change,disabled,urlUpload,closeUpload,uploadFile}: AttachmentProps & {
  telegramOnly?:boolean;
  urlUpload:boolean; closeUpload:()=>void; uploadFile:(file:File)=>void;
}) {
  const {poll,button,link,repost} = attachments;
  const remove = (key:keyof PostAttachments) => {
    const next = {...attachments};
    delete next[key];
    change(next);
  };
  const draftNote = !telegramOnly && <small>Сохраняется в черновике. Отправка пока недоступна.</small>;
  return <>
    {poll && <AttachmentPanel title="Опрос" disabled={disabled} remove={()=>remove('poll')}>
      <SocialPollEditor telegram={telegramOnly} poll={poll} disabled={disabled} change={next=>change({...attachments,poll:next})}/>
      {draftNote}
    </AttachmentPanel>}
    {urlUpload && <AttachmentPanel title={attachmentLabels.download} disabled={disabled} remove={closeUpload}>
      <SocialUrlUpload upload={uploadFile} close={closeUpload} disabled={disabled}/>
    </AttachmentPanel>}
    {link!==undefined && <AttachmentPanel title="Ссылка" disabled={disabled} remove={()=>remove('link')}>
      <AttachmentUrl label="Адрес ссылки" value={link} disabled={disabled} change={value=>change({...attachments,link:value})}/>
      {!telegramOnly && <small>Превью ссылки сохраняется отдельно от текста.</small>}
    </AttachmentPanel>}
    {button && (telegramOnly || button.rows) && <AttachmentPanel title="Кнопки" disabled={disabled} remove={()=>remove('button')}>
      <TelegramButtons button={button} disabled={disabled} change={next=>change({...attachments,button:next})}/>
    </AttachmentPanel>}
    {button && !telegramOnly && !button.rows && <AttachmentPanel title="Кнопка" disabled={disabled} remove={()=>remove('button')}>
      <input aria-label="Текст кнопки" placeholder="Текст кнопки" value={button.label} maxLength={64} disabled={disabled}
        onChange={event=>change({...attachments,button:{...button,label:event.target.value}})}/>
      <AttachmentUrl label="Ссылка кнопки" value={button.url} disabled={disabled}
        change={url=>change({...attachments,button:{...button,url}})}/>
      {draftNote}
    </AttachmentPanel>}
    {repost!==undefined && <AttachmentPanel title="Репост" disabled={disabled} remove={()=>remove('repost')}>
      <AttachmentUrl label="Ссылка на публикацию" value={repost} disabled={disabled} change={value=>change({...attachments,repost:value})}/>
      {draftNote}
    </AttachmentPanel>}
  </>;
}

export function SocialPostTools({upload,pictures,disabled,commentOpen,toggleComment,hasLocation,openLocation,formatText,settingsOpen,toggleSettings,crop,
  attachments,changeAttachments,openUpload,quickCommands,text,body,replaceBody,insertText,article,telegramOnly}: {
  telegramOnly?:boolean;
  article?:boolean;
  quickCommands: ReturnType<typeof useSocialQuickCommands>;
  text: string;
  body: string;
  replaceBody: (html: string)=>void;
  insertText: (text: string)=>void;
  attachments?: PostAttachments;
  changeAttachments: (value: PostAttachments)=>void;
  openUpload:()=>void;
  upload: ()=>void;
  pictures: Media[];
  disabled: boolean;
  commentOpen: boolean;
  toggleComment: ()=>void;
  hasLocation: boolean;
  openLocation: ()=>void;
  formatText: ()=>void;
  settingsOpen?: boolean;
  toggleSettings: ()=>void;
  crop: (media: Media,file: File)=>void;
}) {
  const [formatOpen,setFormatOpen] = useState(false);
  const [quickOverride,setQuickOverride] = useState<boolean>();
  const visible=visibleQuickCommands(quickCommands.config,text);
  const expanded=quickOverride??(visible.length>0);
  const toggleQuickCommands=()=>{
    if(expanded)setQuickOverride(false);
    else setQuickOverride(visible.length?undefined:true);
  };
  const tools = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    // The shared uploader renders the media library action as a clickable div.
    const toolbar = tools.current?.parentElement;
    const library = toolbar?.querySelector<HTMLElement>('.b2:has([class~="maxMedia:hidden"]) > div');
    if (!library) return;
    const activate = (event: KeyboardEvent) => {
      if (event.key!=='Enter' && event.key!==' ') return;
      event.preventDefault();
      if (!disabled) (event.currentTarget as HTMLElement).click();
    };
    library.setAttribute('role','button');
    library.title='Вставить медиа из библиотеки';
    library.setAttribute('aria-label',library.title);
    library.setAttribute('aria-disabled',String(disabled));
    library.tabIndex = disabled ? -1 : 0;
    library.addEventListener('keydown',activate);
    return ()=>library.removeEventListener('keydown',activate);
  },[disabled]);
  const tool = (label: string,icon: React.ReactNode,action: ()=>void,active?:boolean) =>
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={action}>{icon}</button>;
  return <>
    <SocialQuickCommands settings={quickCommands} expanded={expanded} visible={visible} disabled={disabled}
      text={text} body={body} apply={replaceBody} insert={insertText}/>
    <div ref={tools} className="b-social-post-tools" role="group" aria-label="Инструменты публикации">
      <button type="button" aria-label="AI · Быстрые команды" title="Быстрые команды" aria-expanded={expanded}
        disabled={disabled} onClick={toggleQuickCommands}><SocialToolIcon name="ai"/></button>
      {!article && tool('Прикрепить файл',<SocialToolIcon name="attachment"/>,upload)}
      {tool('Выбрать формат',<SocialToolIcon name="photo"/>,()=>setFormatOpen(!formatOpen),formatOpen)}
      {tool(commentOpen?'Удалить первый комментарий':'Написать первый комментарий',
        <SocialToolIcon name="comment"/>,toggleComment,commentOpen)}
      {tool(hasLocation?'Изменить геопозицию':'Добавить геопозицию',
        <SocialToolIcon name="location"/>,openLocation,hasLocation)}
      {tool('Типограф · кавычки, тире и пробелы',<SocialToolIcon name="typograph"/>,formatText)}
      {settingsOpen!==undefined && tool('Настройки публикации',<BttyIcon name="settings"/>,toggleSettings,settingsOpen)}
      <AttachmentMenu telegramOnly={telegramOnly} attachments={attachments} change={changeAttachments} disabled={disabled} openUpload={article?undefined:openUpload}/>
    </div>
    {formatOpen && <PhotoFormat photos={pictures.filter(p=>!p.document && !p.mime?.startsWith('audio/') &&
      !p.mime?.startsWith('video/') && !/\.mp4(?:[?#]|$)/i.test(p.path))}
      disabled={disabled} apply={(media,file)=>{if(tools.current)crop(media,file);}} close={()=>setFormatOpen(false)}/>}
  </>;
}
