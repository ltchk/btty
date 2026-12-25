import {cleanBlockHtml,SocialBlock,editorJsHtmlRules} from './editorjs-content';
import {referenceIcons} from './reference-icons';
import type {API} from '@editorjs/editorjs';
const icon=(name:keyof typeof referenceIcons)=>{const i=referenceIcons[name];return `<svg viewBox="${i.viewBox}" fill="${i.fill}" width="20" height="20">${i.body}</svg>`;};
// Tools retain BTTY HTML semantics; Editor.js owns block ordering and selection.
export function blockTool(tag:string,title:string,defaultText=''){
 return class {
  static get toolbox(){return {title,icon:tag==='pre'?icon('inlineCode'):tag==='blockquote'?icon('quote'):tag==='ul'?icon('bullet'):tag==='ol'?icon('ordered'):icon('doc')};}
  static get isReadOnlySupported(){return true;}
  static get enableLineBreaks(){return ['pre','ul','ol','blockquote'].includes(tag);}
  static get sanitize(){return {text:editorJsHtmlRules,tag:false,start:false};}
  static get conversionConfig(){return {export:(data:SocialBlock['data'])=>['ul','ol'].includes(tag)?Array.from(new DOMParser().parseFromString(data.text,'text/html').querySelectorAll('li')).map(li=>li.innerHTML).join('<br>'):data.text,import:'text'};}
  element!:HTMLElement;data:SocialBlock['data'];readOnly:boolean;
  constructor({data,readOnly}:{data:SocialBlock['data'];readOnly:boolean}){this.data=data||{text:''};this.readOnly=readOnly;}
  render(){
   const actual=/^h[1-6]$/.test(this.data.tag||'')?this.data.tag!:tag;
   const el=document.createElement(actual==='p'?'div':actual);this.element=el;
   el.className='b-editorjs-block cdx-block';el.dataset.bttyTag=actual;
   el.setAttribute('role','textbox');el.setAttribute('aria-label',tag==='p'?'Текст публикации':title);el.setAttribute('aria-multiline','true');el.setAttribute('aria-readonly',String(this.readOnly));
   el.contentEditable=String(!this.readOnly);el.dataset.placeholder='Напишите текст';
   if(this.data.start&&actual==='ol')el.setAttribute('start',this.data.start);
   el.innerHTML=cleanBlockHtml(this.data.text||defaultText);
   if(['ul','ol'].includes(actual)&&!el.querySelector('li'))el.innerHTML='<li>'+el.innerHTML+'</li>';
   if(actual==='pre'&&this.data.tag!=='pre')el.textContent=el.textContent;
   return el;
  }
  save(){return {text:cleanBlockHtml(this.element.innerHTML),tag:this.element.dataset.bttyTag,...(this.element.hasAttribute('start')?{start:this.element.getAttribute('start')!}:{})};}
  merge(data:SocialBlock['data']){this.element.insertAdjacentHTML('beforeend',cleanBlockHtml(data.text||''));}
 };
}

type BlockFormat='ul'|'ol'|'blockquote'|'pre';
const blockNames:Record<BlockFormat,string>={ul:'bulletList',ol:'numberList',blockquote:'quote',pre:'codeBlock'};

function plainBlockText(root:HTMLElement){
 const copy=root.cloneNode(true) as HTMLElement;
 for(const br of Array.from(copy.querySelectorAll('br')))br.replaceWith('\n');
 for(const block of Array.from(copy.querySelectorAll('p,li,div,blockquote,h1,h2,h3,h4,h5,h6')))block.append('\n');
 const text=copy.textContent||'';
 return copy.lastElementChild?.matches('p,li,div,blockquote,h1,h2,h3,h4,h5,h6')?text.replace(/\n$/,''):text;
}

export function formattedBlockData(root:HTMLElement,tag:BlockFormat|'p'):SocialBlock['data']{
 const source=root.dataset.bttyTag;
 let text=cleanBlockHtml(root.innerHTML);
 if(tag==='pre'||source==='pre'){
  const escaped=document.createElement('div');escaped.textContent=plainBlockText(root);text=escaped.innerHTML;
 }else if(source==='ul'||source==='ol'){
  if(tag==='p')text=Array.from(root.children).map(li=>cleanBlockHtml(li.innerHTML)).join('<br>');
  else if(tag==='blockquote')text=`<${source}>${text}</${source}>`;
 }
 if((tag==='ul'||tag==='ol')&&source!=='ul'&&source!=='ol')text=`<li>${text}</li>`;
 return {text,tag,...(tag==='ol'&&source==='ol'&&root.hasAttribute('start')?{start:root.getAttribute('start')!}:{})};
}

// Inline controls use the public synchronous replacement API. Publishing the
// result in the same event keeps a following Save/account switch from racing
// an asynchronous conversion. Other blocks and their identifiers stay intact.
export function blockFormatTool(tag:BlockFormat,title:string,name:keyof typeof referenceIcons,controls:{roots:()=>HTMLElement[];canEdit:()=>boolean;changed:()=>void}){
 return class {
  static get isInline(){return true;}
  static get title(){return title;}
  api:API;button!:HTMLButtonElement;
  constructor({api}:{api:API}){this.api=api;}
  render(){const button=document.createElement('button');this.button=button;button.type='button';button.className='ce-inline-tool';button.title=title;button.setAttribute('aria-label',title);button.innerHTML=icon(name);return button;}
  surround(range:Range|null){
   if(!range||range.collapsed||!controls.canEdit())return;
   const selected=controls.roots().filter(root=>range.intersectsNode(root));
   if(!selected.length)return;
   const target=selected.every(root=>root.dataset.bttyTag===tag)?'p':tag;
   const rows=selected.map(root=>({root,block:this.api.blocks.getBlockByElement(root),data:formattedBlockData(root,target)}));
   const replaced:HTMLElement[]=[];
   for(const {block,data} of rows){
    if(!block||!controls.canEdit())return;
    const index=this.api.blocks.getBlockIndex(block.id),stretched=block.stretched;
    const next=this.api.blocks.insert(target==='p'?'paragraph':blockNames[target],data,undefined,index,false,true,block.id);
    next.stretched=stretched;
    const root=next.holder.querySelector<HTMLElement>('.b-editorjs-block');if(root)replaced.push(root);
   }
   if(replaced.length){
    const selection=window.getSelection(),nextRange=document.createRange();
    replaced[0].focus();nextRange.setStart(replaced[0],0);nextRange.setEnd(replaced[replaced.length-1],replaced[replaced.length-1].childNodes.length);
    selection?.removeAllRanges();selection?.addRange(nextRange);
    controls.changed();
   }
  }
  checkState(){
   const selection=window.getSelection(),range=selection?.rangeCount?selection.getRangeAt(0):null;
   const roots=range?controls.roots().filter(root=>range.intersectsNode(root)):[];
   const active=roots.length>0&&roots.every(root=>root.dataset.bttyTag===tag);
   this.button?.classList.toggle('ce-inline-tool--active',active);this.button?.setAttribute('aria-pressed',String(active));return active;
  }
 };
}

export function positionSocialInlineToolbar(holder:HTMLElement,range?:Range){
 if(!range||range.collapsed||!holder.contains(range.commonAncestorContainer))return;
 const panel=holder.querySelector<HTMLElement>('.ce-popover--inline.ce-popover--opened > .ce-popover__container');
 if(!panel||typeof range.getBoundingClientRect!=='function')return;
 const anchor=range.getBoundingClientRect(),box=panel.getBoundingClientRect();
 if(!box.width||!anchor.height)return;
 const left=Math.max(8,Math.min(window.innerWidth-box.width-8,anchor.left+anchor.width/2-box.width/2));
 panel.style.setProperty('--b-inline-left',left+'px');
 panel.style.setProperty('--b-inline-top',Math.max(8,anchor.top-box.height-10)+'px');
}
export function markTool(tag:string,title:string,name:keyof typeof referenceIcons){
 return class {
  static get isInline(){return true;}
  static get title(){return title;}
  static get sanitize(){return {[tag]:tag==='span'?{'data-btty-spoiler':true}:true};}
  button!:HTMLButtonElement;
  render(){const b=document.createElement('button');this.button=b;b.type='button';b.className='ce-inline-tool';b.title=title;b.setAttribute('aria-label',title);b.innerHTML=icon(name);return b;}
  surround(range:Range){
   if(!range||range.collapsed)return;
   const start=range.startContainer,owner=(start instanceof Element?start:start.parentElement)?.closest('.b-editorjs-block');
   const parent=(range.commonAncestorContainer instanceof Element?range.commonAncestorContainer:range.commonAncestorContainer.parentElement)?.closest(tag);
   if(parent&&parent.closest('.b-editorjs-block')){parent.replaceWith(...Array.from(parent.childNodes));}
   else{const mark=document.createElement(tag);mark.append(range.extractContents());range.insertNode(mark);range.selectNodeContents(mark);const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);}
   owner?.dispatchEvent(new Event('input',{bubbles:true}));
  }
  checkState(){const node=window.getSelection()?.anchorNode;const active=!!(node instanceof Element?node:node?.parentElement)?.closest(tag);this.button?.classList.toggle('ce-inline-tool--active',active);return active;}
 };
}

// Decorate public Editor.js UI nodes only; retain its commands/keyboard engine.
export function decorateEditorJsUi(holder:HTMLElement){
 const buttons:[string,string,keyof typeof referenceIcons][]=[['button[data-item-name="bold"]','Жирный','bold'],['button.ce-inline-tool--italic','Курсив','italic'],['button.ce-inline-tool--link','Ссылка','link']];
 for(const [selector,label,name] of buttons)for(const button of Array.from(holder.querySelectorAll(selector))){
  button.setAttribute('aria-label',label);button.setAttribute('title',label);
  const svg=button.querySelector('svg');if(svg&&svg.getAttribute('data-btty-reference')!==name)svg.outerHTML=icon(name).replace('<svg ',`<svg data-btty-reference="${name}" aria-hidden="true" `);
 }
 for(const input of Array.from(holder.querySelectorAll<HTMLInputElement>('input.ce-inline-tool-input,input.cdx-search-field__input'))){
  const label=input.classList.contains('ce-inline-tool-input')?'Ссылка':'Поиск блока';input.setAttribute('aria-label',label);input.placeholder=label==='Ссылка'?'Вставьте ссылку':label;
 }
}
