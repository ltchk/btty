import type {API} from '@editorjs/editorjs';
import {cleanBlockHtml,htmlToSocialBlocks,socialBlocksToHtml,SocialBlock} from './editorjs-content';

// The article export may escape its tags for Markdown. Only unwrap a complete
// envelope and leave ordinary text, including standalone angle brackets, alone.
function unwrapArticle(text:string):string{
 const escaped=text.match(/^\s*\\<article_html>([\s\S]*)\\<\/article_html>\s*$/i);
 if(escaped)return escaped[1].replace(/\\<(?=\/?[a-z][\w-]*\b)/gi,'<');
 return text.match(/^\s*<article_html>([\s\S]*)<\/article_html>\s*$/i)?.[1]??text;
}

function cleanArticlePaste(source:string):string{
 // A template keeps pasted markup inert until it passes the existing allowlist.
 const template=document.createElement('template');
 template.innerHTML=source;
 for(const link of template.content.querySelectorAll('a[href]')){
  const href=link.getAttribute('href')!;
  const match=href.match(/^\[(https?:\/\/[^\s<>"\[\]]+)\]\(\1\)$/i);
  if(match)link.setAttribute('href',match[1]);
 }
 for(const summary of template.content.querySelectorAll('details > summary')){
  const paragraph=document.createElement('p');
  paragraph.append(...summary.childNodes);
  summary.replaceWith(paragraph);
 }
 return cleanBlockHtml(template.innerHTML);
}

export function socialClipboardHtml(text:string,html:string):string|null{
 const article=unwrapArticle(text);
 const source=/^\s*<(?:h[1-6]|p|ul|ol|blockquote|pre|details)\b[^>]*>/i.test(article)?article:html;
 if(!source)return null;
 // Older Editor.js copies wrap every block in a p. Unwrap only invalid pairs
 // before the HTML parser turns them into empty paragraphs around the block.
 const unwrapped=source.replace(/<p>\s*(<(h[1-6]|ul|ol|blockquote|pre)\b[^>]*>[\s\S]*?<\/\2>)\s*<\/p>/gi,'$1');
 return /<details\b|\bhref\s*=\s*["']\[/i.test(unwrapped)?cleanArticlePaste(unwrapped):cleanBlockHtml(unwrapped);
}

const meaningful=(html:string)=>{
 const doc=new DOMParser().parseFromString(html,'text/html');
 return !!doc.body.textContent||!!doc.body.querySelector('br');
};
const fragmentHtml=(range:Range)=>{const box=document.createElement('div');box.append(range.cloneContents());return cleanBlockHtml(box.innerHTML);};
const blockData=(root:HTMLElement,text:string):SocialBlock=>({type:({ul:'bulletList',ol:'numberList',blockquote:'quote',pre:'codeBlock'} as Record<string,string>)[root.dataset.bttyTag!]||(/^h[1-6]$/.test(root.dataset.bttyTag||'')?'heading':'paragraph'),data:{tag:root.dataset.bttyTag||'p',text,...(root.hasAttribute('start')?{start:root.getAttribute('start')!}:{})}});

export function bindSocialBlockSelection(holder:HTMLElement,api:Pick<API,'blocks'|'caret'>,canEdit:()=>boolean,changed:()=>void){
 const selected=()=>Array.from(holder.querySelectorAll<HTMLElement>('.ce-block--selected .b-editorjs-block'));
 const copy=(event:ClipboardEvent)=>{
  if(!event.clipboardData||(!holder.contains(event.target as Node)&&!holder.contains(document.activeElement)))return;
  const roots=selected();
  if(!roots.length)return;
  event.preventDefault();
  event.stopPropagation();
  event.clipboardData.setData('text/html',socialBlocksToHtml(roots.map(root=>blockData(root,root.innerHTML))));
  event.clipboardData.setData('text/plain',roots.map(root=>root.innerText??root.textContent).join('\n\n'));
 };
 const clear=(event:KeyboardEvent)=>{
  if((event.key!=='Backspace'&&event.key!=='Delete')||event.isComposing||!canEdit())return;
  if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)return;
  const roots=Array.from(holder.querySelectorAll<HTMLElement>('.ce-block--selected :is(.b-editorjs-block,.b-article-block)'));
  if(!roots.length)return;
  const blocks=roots.map(root=>api.blocks.getBlockByElement(root));
  const first=blocks[0];
  if(!first||blocks.some(block=>!block))return;
  const index=api.blocks.getBlockIndex(first.id);
  if(index<0)return;
  event.preventDefault();
  event.stopPropagation();
  for(const block of blocks.slice(1).reverse())api.blocks.delete(api.blocks.getBlockIndex(block!.id));
  const paragraph=api.blocks.insert('paragraph',{text:'',tag:'p'},undefined,index,true,true,first.id);
  api.caret.setToBlock(paragraph,'start');
  changed();
 };
 document.addEventListener('copy',copy,true);
 holder.addEventListener('keydown',clear,true);
 return ()=>{
  document.removeEventListener('copy',copy,true);
  holder.removeEventListener('keydown',clear,true);
 };
}

// Public synchronous Core operations keep a following Save/account switch from
// racing paste. Unselected blocks/IDs are retained; only the selected range is
// replaced. All DOM fragments pass through the existing HTML allowlist.
export function pasteSocialBlocks(api:Pick<API,'blocks'>,holder:HTMLElement,range:Range,html:string):boolean{
 if(!holder.contains(range.commonAncestorContainer))return false;
 const rootOf=(node:Node)=>(node instanceof Element?node:node.parentElement)?.closest<HTMLElement>('.b-editorjs-block');
 const first=rootOf(range.startContainer),last=rootOf(range.endContainer);
 if(!first||!last||first.dataset.bttyTag==='pre'||last.dataset.bttyTag==='pre')return false;
 const incoming=htmlToSocialBlocks(html);
 if(incoming.length===1&&incoming[0].type==='paragraph'&&first===last)return false;
 const firstBlock=api.blocks.getBlockByElement(first),lastBlock=api.blocks.getBlockByElement(last);
 if(!firstBlock||!lastBlock)return false;
 const from=api.blocks.getBlockIndex(firstBlock.id),to=api.blocks.getBlockIndex(lastBlock.id);
 if(from<0||to<from)return false;
 const before=range.cloneRange();before.selectNodeContents(first);before.setEnd(range.startContainer,range.startOffset);
 const after=range.cloneRange();after.selectNodeContents(last);after.setStart(range.endContainer,range.endOffset);
 const blank=(root:HTMLElement)=>root.dataset.bttyTag==='p'&&!root.textContent?.trim()&&root.querySelectorAll('br').length<=1;
 const prefix=blank(first)?'':fragmentHtml(before),suffix=blank(last)?'':fragmentHtml(after),rows:SocialBlock[]=[];
 if(meaningful(prefix)){
  if(first.dataset.bttyTag==='p'&&incoming[0].data.tag==='p')incoming[0].data.text=prefix+incoming[0].data.text;
  else rows.push(blockData(first,prefix));
 }
 rows.push(...incoming);
 const caretRow=rows.length-1,caretHtml=rows[caretRow].data.text;
 if(meaningful(suffix)){
  if(last.dataset.bttyTag==='p'&&rows[caretRow].data.tag==='p')rows[caretRow].data.text+=suffix;
  else rows.push(blockData(last,suffix));
 }
 api.blocks.insert(rows[0].type,rows[0].data,undefined,from,false,true,firstBlock.id);
 for(let index=to;index>from;index--)api.blocks.delete(index);
 for(let index=1;index<rows.length;index++)api.blocks.insert(rows[index].type,rows[index].data,undefined,from+index,false);
 const caretRoot=api.blocks.getBlockByIndex(from+caretRow)?.holder.querySelector<HTMLElement>('.b-editorjs-block');
 if(caretRoot){
  caretRoot.focus();
  const caret=document.createRange(),selection=window.getSelection();
  caret.selectNodeContents(caretRoot);caret.collapse(false);
  if(rows[caretRow].data.text!==caretHtml){
   let remaining=new DOMParser().parseFromString(caretHtml,'text/html').body.textContent?.length||0;
   const walker=document.createTreeWalker(caretRoot,NodeFilter.SHOW_TEXT);
   let node:Node|null;while((node=walker.nextNode())){if(remaining<=(node.textContent?.length||0)){caret.setStart(node,remaining);caret.collapse(true);break;}remaining-=node.textContent?.length||0;}
  }
  selection?.removeAllRanges();selection?.addRange(caret);
 }
 return true;
}
