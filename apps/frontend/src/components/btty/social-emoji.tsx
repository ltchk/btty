'use client';
import React, {useEffect, useRef, useState} from 'react';
import EmojiPicker, {Categories, EmojiStyle, SkinTones, Theme, type PickerProps} from 'emoji-picker-react';
import russian from 'emoji-picker-react/dist/data/emojis-ru.json';
import {SocialToolIcon} from './social-tool-icons';

const emojiData = russian as PickerProps['emojiData'];

function emojiIcon(path: string) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>;
}

const emojiCategories = [
  {category: Categories.SUGGESTED, name:'Часто используемые', icon:emojiIcon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2')},
  {category: Categories.SMILEYS_PEOPLE, name:'Смайлики и люди', icon:<SocialToolIcon name="smile"/>},
  {category: Categories.ANIMALS_NATURE, name:'Животные и природа', icon:emojiIcon('M4 13V4l5 4h6l5-4v9a8 7 0 0 1-16 0M8 12v1m8-1v1m-5 2h2l-1 1z')},
  {category: Categories.TRAVEL_PLACES, name:'Путешествия и места', icon:emojiIcon('m3 13 7-3 6-7q3-2 4 1 1 2-1 4l-5 5-2 8-2-1v-5l-4 3-3-1 2-2-2-1zM10 10 3 6l2-2 9 2')},
  {category: Categories.FOOD_DRINK, name:'Еда и напитки', icon:emojiIcon('M12 8C8 5 3 7 4 13q2 10 8 7 6 3 8-7c1-6-4-8-8-5ZM12 8q0-5 5-5-1 4-5 4M10 4l2 4')},
  {category: Categories.ACTIVITIES, name:'Мероприятия', icon:emojiIcon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8l4 3-1.5 5h-5L8 11zM12 8V3M8 11l-5-2m13 2 5-2M9.5 16 7 19m7.5-3 2.5 3')},
  {category: Categories.OBJECTS, name:'Объекты', icon:emojiIcon('M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8zM9 19h6m-5 2h4')},
  {category: Categories.SYMBOLS, name:'Символы', icon:emojiIcon('M12 20 4 12C-1 6 6 1 12 7c6-6 13-1 8 5z')},
  {category: Categories.FLAGS, name:'Флаги', icon:emojiIcon('M4 21V4c6-4 10 4 16 0v10c-6 4-10-4-16 0')},
];

const emojiStyles = [
  {value:EmojiStyle.APPLE, name:'Apple', icon:emojiIcon('M12 8C5 4 2 11 6 18q2 4 6 2 4 2 7-5-5-3 0-7-3-3-7 0ZM12 6q0-4 4-4-1 4-4 4')},
  {value:EmojiStyle.GOOGLE, name:'Google', icon:emojiIcon('M4 14a8 8 0 0 1 16 0zM8 7 6 4m10 3 2-3M9 11v.2m6-.2v.2')},
  {value:EmojiStyle.FACEBOOK, name:'Facebook', icon:emojiIcon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 21V9q0-3 4-3M9 12h6')},
  {value:EmojiStyle.TWITTER, name:'X', icon:emojiIcon('M4 4h5l11 16h-5zM20 4l-7 8M4 20l7-8')},
];

const emojiTones = [
  [SkinTones.NEUTRAL,'#ffcf11','Стандартный'],
  [SkinTones.LIGHT,'#fae3c3','Светлый'],
  [SkinTones.MEDIUM_LIGHT,'#e2cfa1','Средне-светлый'],
  [SkinTones.MEDIUM,'#dba373','Средний'],
  [SkinTones.MEDIUM_DARK,'#a88054','Средне-тёмный'],
  [SkinTones.DARK,'#5f4e43','Тёмный'],
] as const;

export function SocialEmoji({disabled,insert,comment}: {disabled:boolean; insert:(value:string)=>void; comment?:boolean}) {
  const [open,setOpen] = useState(false);
  const [style,setStyle] = useState(EmojiStyle.APPLE);
  const [tone,setTone] = useState(SkinTones.NEUTRAL);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(()=>{
    if (!open) return;
    const button = trigger.current;
    const popup = panel.current;
    if (!button || !popup) return;
    popup.querySelector('input')?.setAttribute('aria-label','Поиск эмодзи');
    popup.querySelector('[role=tablist]')?.setAttribute('aria-label','Категории эмодзи');
    const position = ()=>{
      const {top,bottom,right} = button.getBoundingClientRect();
      const {width,height} = popup.getBoundingClientRect();
      const below = bottom + 2.625;
      const above = top - height - 2.625;
      const y = below + height <= window.innerHeight - 8 ? below : above;
      popup.style.left = Math.max(8,Math.min(right-width,window.innerWidth-width-8))+'px';
      popup.style.top = Math.max(8,Math.min(y,window.innerHeight-height-8))+'px';
    };
    const dismiss = (event: Event)=>{
      if (event.target instanceof Node && !popup.contains(event.target) && !button.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent)=>{
      if (event.key!=='Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      button.focus({preventScroll:true});
    };
    position();
    window.addEventListener('resize',position);
    window.addEventListener('scroll',position,true);
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('focusin',dismiss,true);
    document.addEventListener('keydown',escape,true);
    return ()=>{
      window.removeEventListener('resize',position);
      window.removeEventListener('scroll',position,true);
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('focusin',dismiss,true);
      document.removeEventListener('keydown',escape,true);
    };
  },[open,tone]);

  const label = comment ? 'Вставить эмодзи в комментарий' : 'Вставить эмодзи';
  return <div className="b-social-emoji">
    <button ref={trigger} type="button" aria-label={label} title={label}
      aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(!open)}>
      <SocialToolIcon name="smile"/>
      {comment && <SocialToolIcon name="time"/>}
    </button>
    {open && <div ref={panel} className="b-social-emoji-panel" role="dialog" aria-label="Эмодзи">
      <EmojiPicker key={tone} emojiData={emojiData} categories={emojiCategories}
        theme={document.body.classList.contains('dark') ? Theme.DARK : Theme.LIGHT}
        width="100%" height="100%" searchPlaceholder="Поиск" searchClearButtonLabel="Очистить поиск"
        emojiStyle={style} defaultSkinTone={tone} skinTonesDisabled lazyLoadEmojis previewConfig={{showPreview:false}}
        onEmojiClick={({emoji})=>{setOpen(false);insert(emoji);}}/>
      <div className="b-social-emoji-options">
        <div role="group" aria-label="Стиль эмодзи">
          {emojiStyles.map(({value,name,icon})=><button type="button" key={value} title={name} aria-label={name}
            aria-pressed={style===value} onClick={()=>setStyle(value)}>{icon}</button>)}
        </div>
        <div role="group" aria-label="Оттенок кожи">
          {emojiTones.map(([value,color,name])=><button type="button" key={value} title={name} aria-label={name}
            aria-pressed={tone===value} style={{backgroundColor:color}} onClick={()=>setTone(value)}/>)}
        </div>
      </div>
    </div>}
  </div>;
}
