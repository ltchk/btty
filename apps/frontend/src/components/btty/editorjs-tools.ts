import {cleanBlockHtml,SocialBlock,editorJsHtmlRules} from './editorjs-content';
import {referenceIcons} from './reference-icons';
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
   el.contentEditable=String(!this.readOnly);el.dataset.placeholder='Напишите текст публикации…';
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
