'use client';
import React,{useEffect,useRef,useState} from 'react';
import {htmlToSocialBlocks,socialBlocksToHtml,cleanBlockHtml,SocialBlock} from './editorjs-content';
import {socialBlockTools,blockFormatTool,markTool,decorateEditorJsUi,positionSocialBlockMenu,positionSocialInlineToolbar} from './editorjs-tools';
import {socialClipboardHtml,pasteSocialBlocks,bindSocialBlockSelection} from './editorjs-paste';
import {SocialTextLimitAnnotations} from './social-text-limit-annotations';
import type {SocialTextWarning} from './social-text-limit-preview';
import {articleTool,articleToolbox,type ArticleControls} from './editorjs-article';
import {articleBlocks,articleMediaIds,type ArticleBlock,type ArticlePart} from './wordpress-article';
import {Dialog} from './dialog';

type ArticleEditor=Pick<ArticleControls,'media'|'upload'|'uploadPdf'|'reorder'> & {
 remove:(ids:string[])=>void;
 parts:ArticlePart[];
 change:(body:string,parts:ArticlePart[])=>void;
};

type ImageDialogProps=Parameters<NonNullable<ArticleControls['editImage']>>[0];

function ImageDialog({value,featured,save,close}:ImageDialogProps & {close:()=>void}){
 const [fields,setFields]=useState(value);
 const field=(key:keyof typeof fields,label:string)=><label>
  <textarea rows={1} placeholder=" " value={fields[key]} maxLength={4000}
   onChange={event=>setFields({...fields,[key]:event.target.value})}/>
  <span>{label}</span>
 </label>;
 return <Dialog title="Сведения об изображении" close={close}>
  <div className="b-social-quick-form b-article-image-form">
   {featured && <strong>Изображение записи</strong>}
   {field('alt','Атрибут alt')}
   {field('title','Заголовок')}
   {field('caption','Подпись к изображению')}
   {field('description','Описание')}
   <footer>
    <button type="button" onClick={close}>Отмена</button>
    <button type="button" onClick={()=>{save(fields);close();}}>Сохранить</button>
   </footer>
  </div>
 </Dialog>;
}

export function SocialBlockEditor({value,onChange,readOnly,onFiles,flushRef,registerCommands,limitWarnings=[],limitBody=value,onReady,article}:{
 limitBody?:string;
 article?:ArticleEditor;
 value:string;onChange:(html:string)=>void;readOnly?:boolean;onFiles:(files:File[])=>void;
 flushRef:React.MutableRefObject<(()=>void)|undefined>;registerCommands:(commands?:{focus:()=>void;insertText:(text:string)=>void})=>void;
 limitWarnings?:SocialTextWarning[];onReady?:()=>void;
}){
 const holder=useRef<HTMLDivElement>(null),instance=useRef<any>(undefined);
 const latest=useRef({onChange,readOnly,onFiles,onReady,article});latest.current={onChange,readOnly,onFiles,onReady,article};
 const [error,setError]=useState(false);
 const [image,setImage]=useState<ImageDialogProps>();
 useEffect(()=>{
  const target=holder.current!;let disposed=false,ready=false,last='',editor:any;
  let releaseSelection:(()=>void)|undefined;
  const articleData=new WeakMap<HTMLElement,ArticleBlock>();
  let placed=articleMediaIds(article?.parts||[]);
  const collect=()=>{
   const blocks:SocialBlock[]=[],parts:ArticlePart[]=[];
   for(const el of Array.from(target.querySelectorAll<HTMLElement>('.b-editorjs-block,.b-article-block'))){
    const block=articleData.get(el);
    if(block)parts.push({after:blocks.length,block:structuredClone(block)});
    else blocks.push({type:'paragraph',data:{tag:el.dataset.bttyTag,text:el.innerHTML,...(el.hasAttribute('start')?{start:el.getAttribute('start')!}:{})}});
   }
   const html=socialBlocksToHtml(blocks);
   return {html,parts,signature:article?JSON.stringify([html,parts]):html};
  };
  const publish=()=>{
   if(!ready||disposed||latest.current.readOnly)return;
   const {html,parts,signature}=collect();
   if(signature===last)return;
   last=signature;
   if(latest.current.article){
    const remaining=articleMediaIds(parts);
    const removed=Array.from(placed).filter(id=>!remaining.has(id));
    placed=remaining;
    if(removed.length)latest.current.article.remove(removed);
    latest.current.article.change(html,parts);
   }else latest.current.onChange(html);
  };
  flushRef.current=publish;
  let savedRange:Range|undefined;
  let positionFrame=0;
  const queuePosition=()=>{
   cancelAnimationFrame(positionFrame);
   positionFrame=requestAnimationFrame(()=>{
    if(disposed)return;
    positionSocialBlockMenu(target);
    positionSocialInlineToolbar(target,savedRange);
   });
  };
  const selection=()=>{const current=window.getSelection();if(current?.rangeCount){const range=current.getRangeAt(0),start=range.startContainer instanceof Element?range.startContainer:range.startContainer.parentElement;if(target.contains(range.commonAncestorContainer)&&start?.closest('.b-editorjs-block'))savedRange=range.cloneRange();}queuePosition();};
  document.addEventListener('selectionchange',selection);
  window.addEventListener('resize',queuePosition);window.addEventListener('scroll',queuePosition,true);
  registerCommands({focus:()=>{if(ready)editor.caret.setToLastBlock('end');},insertText:text=>{
   if(!ready||disposed||latest.current.readOnly)return;
   if(!savedRange?.startContainer.isConnected){editor.caret.setToLastBlock('end');selection();}
   if(!savedRange||!target.contains(savedRange.commonAncestorContainer))return;
   const start=savedRange.startContainer;((start instanceof Element?start:start.parentElement)?.closest('.b-editorjs-block') as HTMLElement)?.focus();
   const node=document.createTextNode(text);savedRange.deleteContents();savedRange.insertNode(node);savedRange.setStartAfter(node);savedRange.collapse(true);
   const current=window.getSelection();current?.removeAllRanges();current?.addRange(savedRange);publish();
  }});
  const uiObserver=new MutationObserver(()=>{decorateEditorJsUi(target);queuePosition();});uiObserver.observe(target,{childList:true,subtree:true});
  const onInput=()=>publish();target.addEventListener('input',onInput,true);
  const onPaste=(event:ClipboardEvent)=>{
   if(!ready||latest.current.readOnly){event.preventDefault();return;}
   if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement){event.stopPropagation();return;}
   const files=Array.from(event.clipboardData?.files||[]);
   if(files.length){event.preventDefault();event.stopPropagation();latest.current.onFiles(files);return;}
   const text=event.clipboardData?.getData('text/plain')||'',html=socialClipboardHtml(text,event.clipboardData?.getData('text/html')||'');
   if(html!==null){
    event.preventDefault();event.stopPropagation();
    const selection=window.getSelection(),range=selection?.rangeCount?selection.getRangeAt(0):undefined;
    const node=range?.startContainer,root=(node instanceof Element?node:node?.parentElement)?.closest('.b-editorjs-block');
    if(root?.getAttribute('data-btty-tag')==='pre')document.execCommand('insertText',false,text||new DOMParser().parseFromString(html,'text/html').body.textContent||'');
    else if(!range||!pasteSocialBlocks(editor,target,range,html,!!latest.current.article)){
     const blocks=htmlToSocialBlocks(html);
     document.execCommand('insertHTML',false,blocks.length===1&&blocks[0].type==='paragraph'?blocks[0].data.text:cleanBlockHtml(html));
    }
    publish();if(selection?.rangeCount)savedRange=selection.getRangeAt(0).cloneRange();queuePosition();
   }
  };
  target.addEventListener('paste',onPaste,true);
  void import('@editorjs/editorjs').then(async({default:EditorJS})=>{
   if(disposed)return;
   const blockControls={article:!!article,articleTools:article?articleToolbox():undefined,
    roots:()=>Array.from(target.querySelectorAll<HTMLElement>('.b-editorjs-block')),canEdit:()=>ready&&!disposed&&!latest.current.readOnly,changed:()=>{publish();selection();}};
   const tools:any={
    ...socialBlockTools(blockControls),
    ...(article?{article:{class:articleTool({
     ...blockControls,media:()=>latest.current.article?.media()||[],
     editImage:setImage,
     reorder:ids=>latest.current.article?.reorder?.(ids),
     upload:(files,complete)=>latest.current.article?.upload(files,complete),
     uploadPdf:file=>latest.current.article!.uploadPdf(file),
    },articleData),inlineToolbar:false,tunes:false}}:{}),
    listBullet:blockFormatTool('ul','Маркированный список','bullet',blockControls),
    listNumber:blockFormatTool('ol','Нумерованный список','ordered',blockControls),
    quoteBlock:blockFormatTool('blockquote','Цитата','quote',blockControls),
    preBlock:blockFormatTool('pre','Блок кода','inlineCode',blockControls),
    underline:markTool('u','Подчёркнутый','underline'),strike:markTool('s','Зачёркнутый','strike'),
    spoiler:markTool('tg-spoiler','Спойлер','spoiler'),inlineCode:markTool('code','Моноширинный','codeBlock'),
   };
   editor=new EditorJS({holder:target,tools,defaultBlock:'paragraph',minHeight:180,autofocus:false,readOnly:!!latest.current.readOnly,
    inlineToolbar:['listBullet','listNumber','bold','italic','underline','strike','link','quoteBlock','spoiler','inlineCode','preBlock'],
    data:{blocks:article?articleBlocks(value,article.parts):htmlToSocialBlocks(value)},onChange:publish,
    i18n:{messages:{ui:{blockTunes:{toggler:{'Click to tune':'Настройки блока','or drag to move':'или перетащите'}},inlineToolbar:{converter:{'Convert to':'Преобразовать'}},toolbar:{toolbox:{Add:'Добавить блок'}}},toolNames:{Text:'Текст',Heading:'Заголовок',List:'Список',Quote:'Цитата',Code:'Код',Link:'Ссылка',Bold:'Жирный',Italic:'Курсив'},tools:{link:{'Add a link':'Вставьте ссылку'}}}},
   } as any);
   instance.current=editor;await editor.isReady;
   if(disposed){editor.destroy?.();return;}
   releaseSelection=bindSocialBlockSelection(target,editor,blockControls.canEdit,blockControls.changed);
   const toolbar=article&&target.querySelector('.ce-toolbar');
   if(toolbar)uiObserver.observe(toolbar,{attributes:true,attributeFilter:['style','class']});
   last=collect().signature;
   decorateEditorJsUi(target);ready=true;queuePosition();
  }).catch(()=>{if(!disposed)setError(true);}).finally(()=>{if(!disposed)latest.current.onReady?.();});
  return()=>{disposed=true;ready=false;releaseSelection?.();cancelAnimationFrame(positionFrame);uiObserver.disconnect();if(flushRef.current===publish)flushRef.current=undefined;registerCommands(undefined);document.removeEventListener('selectionchange',selection);window.removeEventListener('resize',queuePosition);window.removeEventListener('scroll',queuePosition,true);target.removeEventListener('input',onInput,true);target.removeEventListener('paste',onPaste,true);if(editor)void editor.isReady.then(()=>editor.destroy?.()).catch(()=>{});if(instance.current===editor)instance.current=undefined;};
 },[]);
 useEffect(()=>{let active=true;const editor=instance.current;if(editor)void editor.isReady.then(()=>{if(active&&editor.readOnly.isEnabled!==!!readOnly)return editor.readOnly.toggle(!!readOnly);}).catch(()=>{});return()=>{active=false;};},[readOnly]);
 return <div className="b-social-block-editor" data-article={!!article}>
  {error&&<p role="alert">Не удалось загрузить Editor.js. Исходный текст остаётся в материале; обновите страницу перед редактированием.</p>}
  <div ref={holder} aria-label="Текст публикации"/>
  {!error&&<SocialTextLimitAnnotations holder={holder} body={limitBody} warnings={limitWarnings}/>}
  {error&&<div className="b-editorjs-fallback" dangerouslySetInnerHTML={{__html:cleanBlockHtml(value)}}/>}
  {image&&<ImageDialog {...image} close={()=>setImage(undefined)}/>}
 </div>;
}
