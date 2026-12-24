'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mark, Node, mergeAttributes } from '@tiptap/react';
import type { Editor, Extensions } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { OrderedList } from '@tiptap/extension-list';
import Link from '@tiptap/extension-link';
import { BttyIcon, BttyIconName } from './icons';

// Opt-in schema additions for SOCIAL only. Native/ARTICLE editor schemas stay intact.
const Italic = Mark.create({name:'italic', parseHTML:()=>[{tag:'em'},{tag:'i'}], renderHTML:()=>['em',0]});
const Strike = Mark.create({name:'strike', parseHTML:()=>[{tag:'s'},{tag:'del'}], renderHTML:()=>['s',0]});
const Code = Mark.create({name:'code', code:true, excludes:'_', parseHTML:()=>[{tag:'code'}], renderHTML:()=>['code',0]});
const Spoiler = Mark.create({name:'spoiler', parseHTML:()=>[{tag:'tg-spoiler'},{tag:'span[data-btty-spoiler]'}], renderHTML:()=>['tg-spoiler',0]});
const Quote = Node.create({name:'blockquote', group:'block', content:'block+', defining:true, parseHTML:()=>[{tag:'blockquote'}], renderHTML:()=>['blockquote',0]});
const CodeBlock = Node.create({
  name:'codeBlock', group:'block', content:'text*', marks:'', code:true, defining:true,
  parseHTML:()=>[{tag:'pre',preserveWhitespace:'full'}],
  renderHTML:({HTMLAttributes})=>['pre',mergeAttributes(HTMLAttributes),['code',0]],
  addKeyboardShortcuts(){return {
    'Mod-Enter':()=>this.editor.commands.exitCode(),
    ArrowDown:()=>this.editor.commands.command(({state,commands})=>{
      const {empty,$from}=state.selection;
      return empty && $from.parent.type===this.type && $from.parentOffset===$from.parent.content.size && $from.after()==state.doc.content.size ? commands.exitCode() : false;
    }),
  };},
});

function safeLink(value:string):string|null {
  const raw=value.trim();
  if(!raw) return '';
  if(/[\u0000-\u0020\u007f]/.test(raw)) return null;
  const url=/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {const parsed=new URL(url); return ['https:','http:','mailto:'].includes(parsed.protocol) ? parsed.href : null;} catch{return null;}
}

export const socialSelectionExtensions:Extensions = [Italic,Strike,Code,Spoiler,Quote,CodeBlock,OrderedList,
  Link.configure({openOnClick:false,autolink:false,linkOnPaste:false,defaultProtocol:'https',protocols:['http','https','mailto'],
    isAllowedUri:(url,ctx)=>safeLink(url)!==null && ctx.defaultValidate(url),
    HTMLAttributes:{target:'_blank',rel:'noopener noreferrer nofollow'},
  }),
];

const tools:{name:string;label:string;icon:BttyIconName;group?:boolean}[]=[
  {name:'bulletList',label:'Маркированный список',icon:'bullet'},
  {name:'orderedList',label:'Нумерованный список',icon:'ordered'},
  {name:'bold',label:'Полужирный',icon:'bold',group:true},
  {name:'italic',label:'Курсив',icon:'italic'},
  {name:'underline',label:'Подчёркнутый',icon:'underline'},
  {name:'strike',label:'Зачёркнутый',icon:'strike'},
  {name:'link',label:'Ссылка',icon:'link',group:true},
  {name:'blockquote',label:'Цитата',icon:'quote',group:true},
  {name:'spoiler',label:'Спойлер',icon:'spoiler',group:true},
  {name:'code',label:'Моноширинный текст',icon:'codeBlock'},
  {name:'codeBlock',label:'Предформатированный блок',icon:'inlineCode'},
];

export function renderSocialSelectionToolbar(editor:Editor) {return <SocialSelectionToolbar editor={editor}/>;}

function SocialSelectionToolbar({editor}:{editor:Editor}) {
  const panel=useRef<HTMLDivElement>(null);
  const range=useRef<{from:number;to:number}|null>(null);
  const dismissed=useRef(false), focusFirst=useRef(false);
  const [anchor,setAnchor]=useState<{left:number;top:number;bottom:number}|null>(null);
  const [position,setPosition]=useState({left:8,top:8});
  const [,redraw]=useState(0);
  const [linkOpen,setLinkOpen]=useState(false), [url,setUrl]=useState(''), [error,setError]=useState('');

  useEffect(()=>{
    let frame=0;
    const editorElement=editor.view.dom;
    const update=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        if(editor.isDestroyed) return;
        const {selection}=editor.state;
        const inToolbar=!!panel.current?.contains(document.activeElement);
        if(!editor.isEditable || dismissed.current || !(selection instanceof TextSelection) || selection.empty || (!editor.isFocused&&!inToolbar)) {
          setAnchor(null);setLinkOpen(false);return;
        }
        range.current={from:selection.from,to:selection.to};
        const start=editor.view.coordsAtPos(selection.from), end=editor.view.coordsAtPos(selection.to);
        const bounds=editorElement.getBoundingClientRect();
        if(end.bottom<0 || start.top>window.innerHeight || bounds.bottom<0 || bounds.top>window.innerHeight) {setAnchor(null);return;}
        setAnchor({left:(start.left+end.right)/2,top:Math.max(0,start.top),bottom:Math.min(window.innerHeight,end.bottom)});
        redraw(n=>n+1);
      });
    };
    const selection=()=>{dismissed.current=false;update();};
    // Restoring focus after Escape must not reopen the dismissed toolbar.
    const focus=()=>update();
    const outside=(event:PointerEvent)=>{
      if(panel.current?.contains(event.target as globalThis.Node))return;
      setLinkOpen(false);
      if(!editorElement.contains(event.target as globalThis.Node)){dismissed.current=true;setAnchor(null);}
    };
    const keyboard=(event:KeyboardEvent)=>{
      if(event.altKey&&event.key==='F10'&&!editor.state.selection.empty&&editor.isEditable){event.preventDefault();dismissed.current=false;focusFirst.current=true;update();}
    };
    editor.on('selectionUpdate',selection);editor.on('transaction',update);editor.on('focus',focus);editor.on('blur',update);
    editorElement.addEventListener('keydown',keyboard);
    window.addEventListener('resize',update);window.addEventListener('scroll',update,true);document.addEventListener('pointerdown',outside);
    update();
    return ()=>{cancelAnimationFrame(frame);editor.off('selectionUpdate',selection);editor.off('transaction',update);editor.off('focus',focus);editor.off('blur',update);editorElement.removeEventListener('keydown',keyboard);window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);document.removeEventListener('pointerdown',outside);};
  },[editor]);

  useLayoutEffect(()=>{
    if(!anchor||!panel.current)return;
    const {width,height}=panel.current.getBoundingClientRect();
    setPosition({left:Math.max(8,Math.min(window.innerWidth-width-8,anchor.left-width/2)),top:Math.max(8,Math.min(window.innerHeight-height-8,anchor.top-height-10>=8 ? anchor.top-height-10 : anchor.bottom+10))});
    if(focusFirst.current){focusFirst.current=false;panel.current.querySelector<HTMLButtonElement>('button')?.focus();}
  },[anchor,linkOpen,error]);

  function apply(name:string){
    if(editor.isDestroyed||!editor.isEditable||!range.current)return;
    const chain=editor.chain().focus().setTextSelection(range.current);
    if(name==='link'){setUrl(editor.getAttributes('link').href||'');setError('');setLinkOpen(!linkOpen);return;}
    setLinkOpen(false);
    if(name==='bulletList')chain.toggleBulletList().run();
    else if(name==='orderedList')chain.toggleOrderedList().run();
    else if(name==='blockquote')chain.toggleWrap('blockquote').run();
    else if(name==='codeBlock')chain.toggleNode('codeBlock','paragraph').run();
    else chain.toggleMark(name).run();
  }
  function saveLink(event:React.FormEvent){
    event.preventDefault();
    const href=safeLink(url);
    if(href===null){setError('Введите ссылку http, https или mailto.');return;}
    if(editor.isDestroyed||!editor.isEditable||!range.current)return;
    const chain=editor.chain().focus().setTextSelection(range.current);
    if(href)chain.setLink({href}).run();else chain.unsetLink().run();
    setLinkOpen(false);
  }
  if(!anchor||editor.isDestroyed||!editor.isEditable)return null;
  return createPortal(<div ref={panel} className="btty b-pmp b-social-selection-toolbar" style={{left:position.left,top:position.top}}
    onKeyDown={event=>{
      if(event.key==='Escape'){event.preventDefault();setLinkOpen(false);editor.commands.focus();dismissed.current=true;setAnchor(null);return;}
      if((event.target as HTMLElement).tagName!=='BUTTON'||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      const buttons=Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('[role="toolbar"] button')||[]);
      const index=buttons.indexOf(event.target as HTMLButtonElement);if(index<0)return;
      event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length]?.focus();
    }}>
    <div role="toolbar" aria-label="Форматирование выделенного текста" className="b-social-selection-tools">
      {tools.map(tool=><button type="button" key={tool.name} title={tool.label} aria-label={tool.label} aria-pressed={editor.isActive(tool.name)} data-group={tool.group||undefined}
        onMouseDown={event=>event.preventDefault()} onClick={()=>apply(tool.name)}><BttyIcon name={tool.icon}/></button>)}
    </div>
    {linkOpen&&<form className="b-social-selection-link" onSubmit={saveLink}>
      <label><span className="sr-only">Адрес ссылки</span><input autoFocus value={url} placeholder="https://" onChange={event=>{setUrl(event.target.value);setError('');}} aria-invalid={!!error}/></label>
      <button type="submit">Применить</button>
      <button type="button" aria-label="Убрать ссылку" title="Убрать ссылку" onClick={()=>{if(!editor.isDestroyed&&editor.isEditable&&range.current)editor.chain().focus().setTextSelection(range.current).unsetLink().run();setLinkOpen(false);}}>×</button>
      {error&&<span role="alert">{error}</span>}
    </form>}
  </div>,document.body);
}
