'use client';
import React,{useEffect,useRef,useState} from 'react';
import {htmlToSocialBlocks,socialBlocksToHtml,cleanBlockHtml,SocialBlock} from './editorjs-content';
import {blockTool,markTool,decorateEditorJsUi} from './editorjs-tools';

export function SocialBlockEditor({value,onChange,readOnly,onFiles,flushRef,registerCommands}:{value:string;onChange:(html:string)=>void;readOnly?:boolean;onFiles:(files:File[])=>void;flushRef:React.MutableRefObject<(()=>void)|undefined>;registerCommands:(commands?:{focus:()=>void;insertText:(text:string)=>void})=>void}){
 const holder=useRef<HTMLDivElement>(null),instance=useRef<any>(undefined);
 const latest=useRef({onChange,readOnly,onFiles});latest.current={onChange,readOnly,onFiles};
 const [error,setError]=useState(false);
 useEffect(()=>{
  const target=holder.current!;let disposed=false,ready=false,last='',editor:any;
  const publish=()=>{
   if(!ready||disposed||latest.current.readOnly)return;
   const blocks=Array.from(target.querySelectorAll<HTMLElement>('.b-editorjs-block')).map(el=>({type:'paragraph',data:{tag:el.dataset.bttyTag,text:el.innerHTML,...(el.hasAttribute('start')?{start:el.getAttribute('start')!}:{})}}));
   const html=socialBlocksToHtml(blocks);
   if(html!==last){last=html;latest.current.onChange(html);}
  };
  flushRef.current=publish;
  let savedRange:Range|undefined;
  const selection=()=>{const current=window.getSelection();if(current?.rangeCount&&target.contains(current.getRangeAt(0).commonAncestorContainer))savedRange=current.getRangeAt(0).cloneRange();};
  document.addEventListener('selectionchange',selection);
  registerCommands({focus:()=>{if(ready)editor.caret.setToLastBlock('end');},insertText:text=>{
   if(!ready||disposed||latest.current.readOnly)return;
   if(!savedRange?.startContainer.isConnected){editor.caret.setToLastBlock('end');selection();}
   if(!savedRange||!target.contains(savedRange.commonAncestorContainer))return;
   const start=savedRange.startContainer;((start instanceof Element?start:start.parentElement)?.closest('.b-editorjs-block') as HTMLElement)?.focus();
   const node=document.createTextNode(text);savedRange.deleteContents();savedRange.insertNode(node);savedRange.setStartAfter(node);savedRange.collapse(true);
   const current=window.getSelection();current?.removeAllRanges();current?.addRange(savedRange);publish();
  }});
  const uiObserver=new MutationObserver(()=>decorateEditorJsUi(target));uiObserver.observe(target,{childList:true,subtree:true});
  const onInput=()=>publish();target.addEventListener('input',onInput,true);
  const onPaste=(event:ClipboardEvent)=>{
   if(latest.current.readOnly){event.preventDefault();return;}
   const files=Array.from(event.clipboardData?.files||[]);
   if(files.length){event.preventDefault();event.stopPropagation();latest.current.onFiles(files);return;}
   const html=event.clipboardData?.getData('text/html');
   if(html){event.preventDefault();event.stopPropagation();document.execCommand('insertHTML',false,cleanBlockHtml(html));publish();}
  };
  target.addEventListener('paste',onPaste,true);
  void import('@editorjs/editorjs').then(async({default:EditorJS})=>{
   if(disposed)return;
   const tools:any={
    paragraph:{class:blockTool('p','Текст'),inlineToolbar:true},
    heading:{class:blockTool('h3','Заголовок'),inlineToolbar:true},
    bulletList:{class:blockTool('ul','Маркированный список','<li></li>'),inlineToolbar:true},
    numberList:{class:blockTool('ol','Нумерованный список','<li></li>'),inlineToolbar:true},
    quote:{class:blockTool('blockquote','Цитата'),inlineToolbar:true},
    codeBlock:{class:blockTool('pre','Блок кода'),inlineToolbar:false},
    underline:markTool('u','Подчёркнутый','underline'),strike:markTool('s','Зачёркнутый','strike'),
    spoiler:markTool('tg-spoiler','Спойлер','spoiler'),inlineCode:markTool('code','Моноширинный','inlineCode'),
   };
   editor=new EditorJS({holder:target,tools,defaultBlock:'paragraph',minHeight:180,autofocus:false,readOnly:!!latest.current.readOnly,
    inlineToolbar:['bold','italic','underline','strike','link','spoiler','inlineCode'],
    data:{blocks:htmlToSocialBlocks(value)},onChange:publish,
    i18n:{messages:{ui:{blockTunes:{toggler:{'Click to tune':'Настройки блока','or drag to move':'или перетащите'}},inlineToolbar:{converter:{'Convert to':'Преобразовать'}},toolbar:{toolbox:{Add:'Добавить блок'}}},toolNames:{Text:'Текст',Heading:'Заголовок',List:'Список',Quote:'Цитата',Code:'Код',Link:'Ссылка',Bold:'Жирный',Italic:'Курсив'},tools:{link:{'Add a link':'Вставьте ссылку'}},blockTunes:{delete:{Delete:'Удалить','Click to delete':'Нажмите для удаления'},moveUp:{'Move up':'Выше'},moveDown:{'Move down':'Ниже'}}}},
   } as any);
   instance.current=editor;await editor.isReady;
   if(disposed){editor.destroy?.();return;}
   last=socialBlocksToHtml(Array.from(target.querySelectorAll<HTMLElement>('.b-editorjs-block')).map(el=>({type:'paragraph',data:{tag:el.dataset.bttyTag,text:el.innerHTML,...(el.hasAttribute('start')?{start:el.getAttribute('start')!}:{})}})));
   decorateEditorJsUi(target);ready=true;
  }).catch(()=>{if(!disposed)setError(true);});
  return()=>{disposed=true;ready=false;uiObserver.disconnect();if(flushRef.current===publish)flushRef.current=undefined;registerCommands(undefined);document.removeEventListener('selectionchange',selection);target.removeEventListener('input',onInput,true);target.removeEventListener('paste',onPaste,true);if(editor)void editor.isReady.then(()=>editor.destroy?.()).catch(()=>{});if(instance.current===editor)instance.current=undefined;};
 },[]);
 useEffect(()=>{let active=true;const editor=instance.current;if(editor)void editor.isReady.then(()=>{if(active&&editor.readOnly.isEnabled!==!!readOnly)return editor.readOnly.toggle(!!readOnly);}).catch(()=>{});return()=>{active=false;};},[readOnly]);
 return <div className="b-social-block-editor">{error&&<p role="alert">Не удалось загрузить Editor.js. Исходный текст остаётся в материале; обновите страницу перед редактированием.</p>}<div ref={holder} aria-label="Текст публикации"/>{error&&<div className="b-editorjs-fallback" dangerouslySetInnerHTML={{__html:cleanBlockHtml(value)}}/>}</div>;
}
