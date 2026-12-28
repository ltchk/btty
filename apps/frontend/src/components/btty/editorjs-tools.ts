import {cleanBlockHtml,SocialBlock,editorJsHtmlRules,quoteCaptionField,socialBlockData} from './editorjs-content';
import {referenceIcons} from './reference-icons';
import type {API,BlockAPI} from '@editorjs/editorjs';
const icon=(name:keyof typeof referenceIcons)=>{const i=referenceIcons[name];return `<svg viewBox="${i.viewBox}" fill="${i.fill}" width="20" height="20">${i.body}</svg>`;};
import type {articleToolbox} from './editorjs-article';
type BlockControls={roots:()=>HTMLElement[];canEdit:()=>boolean;changed:()=>void;article?:boolean;articleTools?:ReturnType<typeof articleToolbox>};

function emptyItem(element:HTMLElement){
 return !element.textContent?.replace(/[\u200b\ufeff]/g,'').trim()&&!element.querySelector('ul,ol,img');
}

export function insertParagraphAfter(api:API,block:BlockAPI,controls?:Pick<BlockControls,'canEdit'|'changed'>,reuse=false){
 if(controls?.canEdit()===false)return;
 const index=api.blocks.getBlockIndex(block.id);
 if(index<0)return;
 const following=api.blocks.getBlockByIndex(index+1);
 const paragraph=reuse&&following?.holder.querySelector<HTMLElement>('.b-editorjs-block[data-btty-tag="p"]');
 if(paragraph&&emptyItem(paragraph)){
  api.caret.setToBlock(following,'start');
  return;
 }
 const next=api.blocks.insert('paragraph',{text:'',tag:'p'},undefined,index+1,true);
 api.caret.setToBlock(next,'start');
 controls?.changed();
}

function atEdge(element:HTMLElement,selection:Selection,start:boolean){
 const range=document.createRange();
 range.selectNodeContents(element);
 if(start)range.setEnd(selection.anchorNode!,selection.anchorOffset);
 else range.setStart(selection.anchorNode!,selection.anchorOffset);
 const fragment=range.cloneContents();
 return !fragment.textContent?.replace(/[\u200b\ufeff]/g,'')&&!fragment.querySelector('br');
}

function listItemAt(list:HTMLElement,selection:Selection){
 const node=selection.anchorNode!;
 const item=node===list?list.childNodes[selection.anchorOffset]||list.lastElementChild:
  (node instanceof Element?node:node.parentElement)?.closest('li');
 return item instanceof HTMLElement&&item.parentElement===list&&item.matches('li')?item:null;
}

function placeCaret(item:Element,selection:Selection,atEnd:boolean){
 selection.selectAllChildren(item);
 if(atEnd)selection.collapseToEnd();
 else selection.collapseToStart();
}

function moveToQuoteEnd(quote:HTMLElement){
 quote.focus({preventScroll:true});
 const selection=window.getSelection();
 if(!selection)return;
 // A quote can end in empty paragraphs left by Enter.
 const text=document.createTreeWalker(quote,NodeFilter.SHOW_TEXT);
 let last=text.lastChild();
 while(last&&!last.textContent?.trim())last=text.previousNode();
 if(last)selection.collapse(last,last.textContent!.length);
 else placeCaret(quote,selection,false);
}

function moveToNeighbor(event:KeyboardEvent,api:API,block:BlockAPI,up:boolean){
 const index=api.blocks.getBlockIndex(block.id);
 if(index<0)return;
 const neighbor=api.blocks.getBlockByIndex(index+(up?-1:1));
 if(!neighbor)return;
 event.preventDefault();
 api.caret.setToBlock(neighbor,up?'end':'start');
}

export function navigateCaption(event:KeyboardEvent,caption:HTMLInputElement|HTMLTextAreaElement,api:API,block:BlockAPI,quote?:HTMLElement){
 if(event.defaultPrevented||event.isComposing||event.shiftKey||event.altKey||event.ctrlKey||event.metaKey)return;
 if(caption.selectionStart!==caption.selectionEnd)return;
 const up=event.key==='ArrowUp';
 if(quote&&(up||event.key==='Backspace')&&caption.selectionStart===0){
  event.preventDefault();
  moveToQuoteEnd(quote);
  return;
 }
 if(!up&&event.key!=='ArrowDown')return;
 if(caption.selectionStart!==(up?0:caption.value.length))return;
 moveToNeighbor(event,api,block,up);
}

function removeItem(item:HTMLElement,selection:Selection,controls?:BlockControls){
 const previous=item.previousElementSibling;
 const neighbor=previous||item.nextElementSibling;
 if(!neighbor)return;
 item.remove();
 placeCaret(neighbor,selection,!!previous);
 controls?.changed();
}

function joinItems(first:HTMLElement,second:HTMLElement,selection:Selection,controls?:BlockControls){
 if(emptyItem(first))first.replaceChildren();
 const offset=first.childNodes.length;
 if(!emptyItem(second))first.append(...Array.from(second.childNodes));
 second.remove();
 selection.collapse(first,offset);
 controls?.changed();
}

function exitListItem(root:HTMLElement,item:HTMLElement,api:API,block:BlockAPI,index:number,controls?:BlockControls){
 const tag=root.dataset.bttyTag as 'ol'|'ul';
 const items=Array.from(root.children);
 const position=items.indexOf(item);
 const following=items.slice(position+1);
 const text=emptyItem(item)?'':cleanBlockHtml(item.innerHTML);
 const replace=position===0;
 // Keep the original list before the paragraph and continue its numbering
 // after the paragraph. Only the text at the caret loses its marker.
 if(!replace){
  item.remove();
  following.forEach(next=>next.remove());
 }
 const at=replace?index:index+1;
 const paragraph=api.blocks.insert('paragraph',{text,tag:'p'},undefined,at,true,replace,replace?block.id:undefined);
 if(following.length){
  const start=tag==='ol'?String((root as HTMLOListElement).start+position):undefined;
  api.blocks.insert(blockNames[tag],{tag,text:following.map(next=>next.outerHTML).join(''),start},undefined,at+1,false);
 }
 api.caret.setToBlock(paragraph,'start');
 controls?.changed();
}

function deleteQuoteLine(event:KeyboardEvent,root:HTMLElement,selection:Selection,controls?:BlockControls){
 const back=event.key==='Backspace';
 const node=selection.anchorNode!;
 // Chrome inserts a separate paragraph for Enter inside an existing quote.
 // Editor.js treats those paragraphs as inputs and moves focus instead of deleting one.
 const line=node===root?root.childNodes[selection.anchorOffset-(back?1:0)]:
  (node instanceof Element?node:node.parentElement)?.closest('p,div');
 if(!(line instanceof HTMLElement)||line.parentElement!==root||!line.matches('p,div'))return;
 const blank=(element:Node|null)=>element instanceof HTMLElement&&
  element.matches('p,div')&&emptyItem(element)&&element.querySelectorAll('br').length<=1;
 let remove:HTMLElement|undefined;
 if(blank(line))remove=line;
 else if(node!==root&&atEdge(line,selection,back)){
  const adjacent=back?line.previousSibling:line.nextSibling;
  if(adjacent instanceof HTMLElement&&blank(adjacent))remove=adjacent;
 }
 if(!remove||(!remove.previousSibling&&!remove.nextSibling))return;
 event.preventDefault();
 event.stopPropagation();
 const previous=remove.previousSibling;
 const next=remove.nextSibling;
 const offset=Array.from(root.childNodes).indexOf(remove);
 remove.remove();
 if(remove===line){
  const neighbor=previous??next;
  if(neighbor instanceof HTMLElement&&!neighbor.matches('br'))placeCaret(neighbor,selection,!!previous&&!blank(neighbor));
  else if(neighbor?.nodeType===Node.TEXT_NODE)selection.collapse(neighbor,previous?neighbor.textContent!.length:0);
  else selection.collapse(root,offset);
 }
 controls?.changed();
}

function handleBlockKey(event:KeyboardEvent,root:HTMLElement,api:API,block:BlockAPI,controls?:BlockControls,previousEnter?:HTMLElement){
 if(event.defaultPrevented||event.isComposing||event.shiftKey||event.altKey||event.ctrlKey||event.metaKey)return;
 const back=event.key==='Backspace',forward=event.key==='Delete';
 const vertical=event.key==='ArrowUp'||event.key==='ArrowDown';
 if(!back&&!forward&&event.key!=='Enter'&&!vertical)return;
 if(root.getAttribute('contenteditable')!=='true'||controls?.canEdit()===false)return;
 const selection=window.getSelection();
 if(!selection?.isCollapsed||!root.contains(selection.anchorNode))return;
 if(root.dataset.bttyTag==='blockquote'){
  if(back||forward)deleteQuoteLine(event,root,selection,controls);
  if(vertical){
   // Editor.js can still consider the caption to be the active input.
   // Leave movement within the quote to the browser's visual line navigation.
   event.stopPropagation();
   if(event.key==='ArrowUp'){
    if(atEdge(root,selection,true))moveToNeighbor(event,api,block,true);
    return;
   }
   const caption=quoteCaptionField(root);
   if(!caption)return;
   const remaining=selection.getRangeAt(0).cloneRange();
   remaining.setEnd(root,root.childNodes.length);
   if(remaining.toString().trim())return;
   event.preventDefault();
   caption.focus();
   caption.setSelectionRange(0,0);
  }
  return;
 }
 if(vertical)return;
 const index=api.blocks.getBlockIndex(block.id);
 if(index<0)return;
 if(root.dataset.bttyTag==='p'){
  if(!back||index===0||(!emptyItem(root)&&!atEdge(root,selection,true)))return;
  const previous=api.blocks.getBlockByIndex(index-1);
  const list=previous?.holder.querySelector('ul.b-editorjs-block,ol.b-editorjs-block');
  if(!previous||!list)return;
  // A paragraph following a list must never become loose text inside the list.
  event.preventDefault();
  event.stopPropagation();
  if(emptyItem(root)){
   api.blocks.delete(index);
   api.caret.setToBlock(previous,'end');
   // The Core can still have a removed li cached as its last input.
   if(list.lastElementChild)placeCaret(list.lastElementChild,selection,true);
   controls?.changed();
  }
  return;
 }
 const item=listItemAt(root,selection);
 if(!item)return;
 const empty=emptyItem(item);
 if(event.key==='Enter'&&!empty){
  // The browser splits a non-empty item on the first Enter. A second Enter
  // at the start of the new tail should extract it instead of inserting a blank li.
  const previous=item.previousElementSibling;
  const split=previous===previousEnter || (previousEnter===item && previous instanceof HTMLElement && emptyItem(previous));
  // Let the browser split the li, without Editor.js handling the same key
  // as a request to insert a separate block at the end of the list.
  event.stopPropagation();
  if(!split||!atEdge(item,selection,true))return atEdge(item,selection,false)?undefined:item;
  event.preventDefault();
  if(previous instanceof HTMLElement&&emptyItem(previous))previous.remove();
  exitListItem(root,item,api,block,index,controls);
  return;
 }
 // Editor.js treats each li as a separate input and otherwise only moves the caret.
 event.stopPropagation();
 if(empty){
  event.preventDefault();
  if(event.key!=='Enter'&&(item.previousElementSibling||item.nextElementSibling)){
   removeItem(item,selection,controls);
   return;
  }
  exitListItem(root,item,api,block,index,controls);
  return;
 }
 if(!atEdge(item,selection,back))return;
 const neighbor=back?item.previousElementSibling:item.nextElementSibling;
 if(neighbor instanceof HTMLElement&&neighbor.matches('li')){
  event.preventDefault();
  joinItems(back?neighbor:item,back?item:neighbor,selection,controls);
 }else if(back&&!item.previousElementSibling){
  event.preventDefault();
  const replace=!item.nextElementSibling;
  const paragraph=api.blocks.insert('paragraph',{text:cleanBlockHtml(item.innerHTML),tag:'p'},
   undefined,index,true,replace,replace?block.id:undefined);
  if(!replace)item.remove();
  api.caret.setToBlock(paragraph,'start');
  controls?.changed();
 }else if(forward){
  const next=api.blocks.getBlockByIndex(index+1);
  const paragraph=next?.holder.querySelector<HTMLElement>('.b-editorjs-block[data-btty-tag="p"]');
  if(!paragraph)return;
  event.preventDefault();
  if(emptyItem(paragraph)){
   api.blocks.delete(index+1);
   api.caret.setToBlock(block,'end');
   placeCaret(item,selection,true);
   controls?.changed();
  }
 }
}

// Tools retain BTTY HTML semantics; Editor.js owns block ordering and selection.
export function blockTool(tag:string,title:string,defaultText='',controls?:BlockControls){
 return class {
  static get toolbox(){return {title,icon:tag==='pre'?icon('inlineCode'):tag==='blockquote'?icon('quote'):tag==='ul'?icon('bullet'):tag==='ol'?icon('ordered'):icon('doc')};}
  static get isReadOnlySupported(){return true;}
  static get enableLineBreaks(){return ['pre','ul','ol','blockquote'].includes(tag);}
  // The caption is plain text, written only to input.value and textContent.
  static get sanitize(){return {text:editorJsHtmlRules,tag:false,start:false,caption:true};}
  static get conversionConfig(){
   // The WordPress toolbox already supplies the formats in renderSettings.
   if(controls?.article)return undefined;
   return {export:(data:SocialBlock['data'])=>['ul','ol'].includes(tag)?Array.from(new DOMParser().parseFromString(data.text,'text/html').querySelectorAll('li')).map(li=>li.innerHTML).join('<br>'):data.text,import:'text'};
  }
  element!:HTMLElement;data:SocialBlock['data'];readOnly:boolean;
  private readonly onBlockKeyDown:(event:KeyboardEvent)=>void;
  private previousEnter?:HTMLElement;
  private readonly writeBelow:()=>void;
  private readonly onCaptionKeyDown:(event:KeyboardEvent,caption:HTMLInputElement)=>void;
  constructor({data,readOnly,api,block}:{data:SocialBlock['data'];readOnly:boolean;api:API;block:BlockAPI}){
   this.data=data||{text:''};this.readOnly=readOnly;
   this.writeBelow=()=>insertParagraphAfter(api,block,controls,true);
   this.onCaptionKeyDown=(event,caption)=>{
    if(controls?.canEdit()!==false)navigateCaption(event,caption,api,block,this.element);
   };
   this.onBlockKeyDown=event=>{this.previousEnter=handleBlockKey(event,this.element,api,block,controls,this.previousEnter);};
   if(controls)this.renderSettings=()=>blockSettings(api,block,this.element,controls);
  }
  renderSettings?:()=>ReturnType<typeof blockSettings>;
  rendered(){
   if(tag!=='blockquote'||quoteCaptionField(this.element))return;
   const caption=document.createElement('input');
   caption.type='text';
   caption.className='b-quote-caption';
   caption.placeholder='Подпись';
   caption.setAttribute('aria-label','Подпись к цитате');
   caption.value=this.data.caption||'';
   caption.readOnly=this.readOnly;
   this.element.after(caption);
   if(this.readOnly)return;
   caption.onkeydown=event=>{
    event.stopPropagation();
    if(event.isComposing||event.defaultPrevented)return;
    if(event.key==='Enter'){
     event.preventDefault();
     this.writeBelow();
    }else this.onCaptionKeyDown(event,caption);
   };
   // Keep the click target outside the editable quote and its saved HTML.
   const below=document.createElement('button');
   below.type='button';
   below.className='b-quote-below';
   below.setAttribute('aria-label','Написать под цитатой');
   below.onclick=event=>{event.stopPropagation();this.writeBelow();};
   caption.after(below);
  }
  render(){
   const actual=/^h[1-6]$/.test(this.data.tag||'')?this.data.tag!:tag;
   const el=document.createElement(actual==='p'?'div':actual);this.element=el;
   el.className='b-editorjs-block cdx-block';el.dataset.bttyTag=actual;
   el.setAttribute('role','textbox');el.setAttribute('aria-label',tag==='p'?'Текст публикации':title);el.setAttribute('aria-multiline','true');el.setAttribute('aria-readonly',String(this.readOnly));
   el.setAttribute('contenteditable',String(!this.readOnly));el.dataset.placeholder='Напишите текст';
   if(this.data.start&&actual==='ol')el.setAttribute('start',this.data.start);
   el.innerHTML=cleanBlockHtml(this.data.text||defaultText);
   if(actual==='ul'||actual==='ol'){
    if(!el.querySelector('li'))el.innerHTML='<li>'+el.innerHTML+'</li>';
    el.addEventListener('pointerdown',()=>{this.previousEnter=undefined;});
   }
   if(actual==='p'||actual==='ul'||actual==='ol'||actual==='blockquote')el.addEventListener('keydown',this.onBlockKeyDown,true);
   if(actual==='pre'&&this.data.tag!=='pre')el.textContent=el.textContent;
   return el;
  }
  save(){return socialBlockData(this.element,cleanBlockHtml(this.element.innerHTML));}
  merge(data:SocialBlock['data']){
   const html=cleanBlockHtml(data.text||'');
   const last=this.element.lastElementChild;
   if((tag==='ul'||tag==='ol')&&last?.matches('li')&&data.tag!=='ul'&&data.tag!=='ol'){
    last.insertAdjacentHTML('beforeend',html);
   }else this.element.insertAdjacentHTML('beforeend',html);
  }
 };
}

type BlockFormat='ul'|'ol'|'blockquote'|'pre';
type BlockTag=BlockFormat|'p'|'h1'|'h2'|'h3';
const blockNames:Record<BlockTag,string>={p:'paragraph',h1:'heading',h2:'heading',h3:'heading',ul:'bulletList',ol:'numberList',blockquote:'quote',pre:'codeBlock'};

function plainBlockText(root:HTMLElement){
 const copy=root.cloneNode(true) as HTMLElement;
 for(const br of Array.from(copy.querySelectorAll('br')))br.replaceWith('\n');
 for(const block of Array.from(copy.querySelectorAll('p,li,div,blockquote,h1,h2,h3,h4,h5,h6')))block.append('\n');
 const text=copy.textContent||'';
 return copy.lastElementChild?.matches('p,li,div,blockquote,h1,h2,h3,h4,h5,h6')?text.replace(/\n$/,''):text;
}

export function formattedBlockData(root:HTMLElement,tag:BlockTag):SocialBlock['data']{
 const source=root.dataset.bttyTag;
 let text=cleanBlockHtml(root.innerHTML);
 if(tag==='pre'||source==='pre'){
  const escaped=document.createElement('div');escaped.textContent=plainBlockText(root);text=escaped.innerHTML;
 }else if(source==='ul'||source==='ol'){
  if(tag==='p'||tag.startsWith('h'))text=Array.from(root.children).map(li=>cleanBlockHtml(li.innerHTML)).join('<br>');
  else if(tag==='blockquote')text=`<${source}>${text}</${source}>`;
 }
 if((tag==='ul'||tag==='ol')&&source!=='ul'&&source!=='ol')text=`<li>${text}</li>`;
 return {text,tag,...(tag==='ol'&&source==='ol'&&root.hasAttribute('start')?{start:root.getAttribute('start')!}:{})};
}

const menuIcon=(path:string)=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const formats:{tag:BlockTag;title:string;icon:string}[]=[
 {tag:'h3',title:'Заголовок',icon:menuIcon('M5 4v16M19 4v16M5 12h14')},
 {tag:'ul',title:'Маркированный список',icon:icon('bullet')},
 {tag:'ol',title:'Нумерованный список',icon:icon('ordered')},
 {tag:'blockquote',title:'Цитата',icon:icon('quote')},
 {tag:'pre',title:'Блок кода',icon:icon('inlineCode')},
 {tag:'p',title:'Текст',icon:icon('menu')},
];

export function socialBlockTools(controls:BlockControls){
 // The complete menu comes from renderSettings. Suppress the built-in
 // conversion submenu and duplicate move/delete commands on these tools.
 return Object.fromEntries(formats.map(({tag,title})=>[blockNames[tag],{
  class:blockTool(tag,title,tag==='ul'||tag==='ol'?'<li></li>':'',controls),
  toolbox:!controls.article?false:tag==='h3'?['h1','h2','h3'].map(level=>({
   title:'Заголовок '+level.toUpperCase(),icon:formats[0].icon,data:{tag:level,text:''},
  })):{title,icon:formats.find(f=>f.tag===tag)!.icon},
  tunes:false,
  inlineToolbar:tag==='pre'?['listBullet','listNumber','quoteBlock','preBlock']:true,
 }]));
}

function blockSettings(api:API,block:BlockAPI,root:HTMLElement,controls:BlockControls){
 const current=!controls.article&&/^h[1-6]$/.test(root.dataset.bttyTag||'')?'h3':root.dataset.bttyTag;
 const index=api.blocks.getBlockIndex(block.id);
 const run=(action:(index:number)=>void)=>{
  const at=api.blocks.getBlockIndex(block.id);
  if(!controls.canEdit()||at<0||!root.isConnected)return;
  api.toolbar.close();
  action(at);
  controls.changed();
 };
 const change=(tag:BlockTag)=>run(at=>{
  const data=formattedBlockData(root,tag);
  const next=api.blocks.insert(blockNames[tag],data,undefined,at,false,true,block.id);
  next.stretched=block.stretched;
  api.caret.setToBlock(next,'end');
 });
 const move=(offset:number)=>run(at=>{
  const target=at+offset;
  if(target<0||target>=api.blocks.getBlocksCount())return;
  api.blocks.move(target,at);
  api.caret.setToBlock(block,'end');
 });
 const choices=controls.article ? [
  formats[5],
  ...(['h1','h2','h3'] as const).map(tag=>({...formats[0],tag,title:'Заголовок '+tag.toUpperCase()})),
  ...formats.slice(1,-1),
 ] : formats;
 const items=choices.filter(({tag})=>controls.article||tag!==current).map(({tag,title,icon})=>({
  name:controls.article&&tag.startsWith('h')?tag:blockNames[tag],title,icon,
  isActive:tag===current,onActivate:()=>tag===current?api.toolbar.close():change(tag),
 }));
 const insertions=(controls.articleTools||[]).map(({title,icon,data})=>({
  name:'insert-'+data.kind,title,icon,onActivate:()=>run(at=>{
   const replace=current==='p'&&emptyItem(root);
   api.blocks.insert('article',data,undefined,replace?at:at+1,true,replace,replace?block.id:undefined);
  }),
 }));
 return [
  ...items,
  ...insertions,
  {type:'separator' as const},
  {name:'move-up',title:'Переместить вверх',icon:menuIcon('M12 20V4m-7 7 7-7 7 7'),isDisabled:index<=0,onActivate:()=>move(-1)},
  {name:'move-down',title:'Переместить вниз',icon:menuIcon('M12 4v16m-7-7 7 7 7-7'),isDisabled:index>=api.blocks.getBlocksCount()-1,onActivate:()=>move(1)},
  {name:'delete',title:'Удалить блок',icon:menuIcon('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'),
   confirmation:{title:'Подтвердить удаление',onActivate:()=>run(at=>api.blocks.delete(at))}},
 ];
}

// Inline controls use the public synchronous replacement API. Publishing the
// result in the same event keeps a following Save/account switch from racing
// an asynchronous conversion. Other blocks and their identifiers stay intact.
export function blockFormatTool(tag:BlockFormat,title:string,name:keyof typeof referenceIcons,controls:BlockControls){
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
    const next=this.api.blocks.insert(blockNames[target],data,undefined,index,false,true,block.id);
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

export function positionSocialBlockMenu(holder:HTMLElement){
 const panel=holder.querySelector<HTMLElement>(':is(.ce-settings,.ce-toolbox) .ce-popover--opened > .ce-popover__container');
 const button=holder.querySelector<HTMLElement>('.ce-toolbar__settings-btn');
 if(!button)return;
 const host=holder.closest<HTMLElement>('.b-social-block-editor');
 if(host?.dataset.article==='true'){
  const toolbar=button.closest<HTMLElement>('.ce-toolbar');
  // The native toolbar stays at the last hovered block after the pointer leaves.
  if(toolbar){
   const y=toolbar.getBoundingClientRect().top;
   const overPhoto=Array.from(holder.querySelectorAll<HTMLElement>('.ce-block:has(.b-article-settings)')).some(block=>{
    const rect=block.getBoundingClientRect();
    return y>=rect.top-1&&y<rect.bottom;
   });
   toolbar.toggleAttribute('data-photo',overPhoto);
  }
  if(!panel)return;
  const editor=host.getBoundingClientRect();
  const area=host.closest('.b-social-edit-area')?.getBoundingClientRect();
  const block=holder.querySelector<HTMLElement>('.ce-block__content')?.getBoundingClientRect();
  const photo=panel.closest('.ce-settings')&&holder.querySelector<HTMLElement>('.ce-block--selected .b-article-settings');
  const anchor=(photo||button).getBoundingClientRect();
  const minLeft=Math.max(8,editor.left);
  const maxRight=Math.min(window.innerWidth-8,editor.right);
  const width=Math.min(252,maxRight-minLeft);
  const left=Math.max(minLeft,Math.min(photo?anchor.left:block?.left??anchor.left,maxRight-width));
  const topEdge=Math.max(8,(area?.top??0)+8);
  const bottomEdge=Math.min(window.innerHeight-8,area?.bottom??window.innerHeight);
  const below=anchor.bottom+6,above=anchor.top-6;
  const down=Math.max(0,bottomEdge-below),up=Math.max(0,above-topEdge);
  const limit=photo?272:420;
  const preferred=Math.min(limit,panel.scrollHeight||limit);
  const showBelow=down>=preferred||down>=up;
  const height=Math.min(limit,bottomEdge-topEdge,showBelow?down:up);
  panel.style.setProperty('--b-settings-width',width+'px');
  panel.style.setProperty('--b-settings-height',height+'px');
  panel.style.setProperty('--b-settings-left',left+'px');
  const top=showBelow?below:above-panel.offsetHeight;
  panel.style.setProperty('--b-settings-top',Math.max(topEdge,Math.min(top,bottomEdge-panel.offsetHeight))+'px');
  return;
 }
 if(!panel)return;
 if(window.innerWidth<=650)return;
 const anchor=button.getBoundingClientRect();
 const width=panel.offsetWidth,height=panel.offsetHeight;
 if(!width||!height)return;
 const left=Math.max(8,Math.min(anchor.left,window.innerWidth-width-8));
 const below=anchor.bottom+6;
 const top=below+height<=window.innerHeight-8?below:Math.max(8,anchor.top-height-6);
 panel.style.setProperty('--b-settings-left',left+'px');
 panel.style.setProperty('--b-settings-top',top+'px');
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
 for(const button of Array.from(holder.querySelectorAll('.ce-toolbar__settings-btn')))button.setAttribute('aria-label','Настройки блока');
 for(const button of Array.from(holder.querySelectorAll('.ce-toolbar__plus')))button.setAttribute('aria-label','Добавить блок');
 const buttons:[string,string,keyof typeof referenceIcons][]=[['button[data-item-name="bold"]','Жирный','bold'],['button.ce-inline-tool--italic','Курсив','italic'],['button.ce-inline-tool--link','Ссылка','link']];
 for(const [selector,label,name] of buttons)for(const button of Array.from(holder.querySelectorAll(selector))){
  button.setAttribute('aria-label',label);button.setAttribute('title',label);
  const svg=button.querySelector('svg');if(svg&&svg.getAttribute('data-btty-reference')!==name)svg.outerHTML=icon(name).replace('<svg ',`<svg data-btty-reference="${name}" aria-hidden="true" `);
 }
 for(const input of Array.from(holder.querySelectorAll<HTMLInputElement>('input.ce-inline-tool-input'))){
  input.setAttribute('aria-label','Ссылка');input.placeholder='Вставьте ссылку';
 }
 for(const menu of Array.from(holder.querySelectorAll<HTMLElement>('.ce-settings .ce-popover__items'))){
  menu.setAttribute('role','menu');
  menu.setAttribute('aria-label','Настройки блока');
 }
 for(const item of Array.from(holder.querySelectorAll<HTMLElement>('.ce-settings .ce-popover-item'))){
  item.setAttribute('role','menuitem');
  item.setAttribute('aria-disabled',String(item.classList.contains('ce-popover-item--disabled')));
 }
}
