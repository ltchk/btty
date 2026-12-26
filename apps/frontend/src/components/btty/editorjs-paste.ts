import type {API} from '@editorjs/editorjs';
import {cleanBlockHtml,htmlToSocialBlocks,SocialBlock} from './editorjs-content';

// Some sources copy rendered HTML, others copy the HTML source as plain text.
// Only an explicit block opening opts plain text into HTML interpretation.
export function socialClipboardHtml(text:string,html:string):string|null{
 const source=/^\s*<(?:h[1-6]|p|ul|ol|blockquote|pre)\b[^>]*>/i.test(text)?text:html;
 return source?cleanBlockHtml(source):null;
}

const meaningful=(html:string)=>{
 const doc=new DOMParser().parseFromString(html,'text/html');
 return !!doc.body.textContent||!!doc.body.querySelector('br');
};
const fragmentHtml=(range:Range)=>{const box=document.createElement('div');box.append(range.cloneContents());return cleanBlockHtml(box.innerHTML);};
const blockData=(root:HTMLElement,text:string):SocialBlock=>({type:({ul:'bulletList',ol:'numberList',blockquote:'quote',pre:'codeBlock'} as Record<string,string>)[root.dataset.bttyTag!]||(/^h[1-6]$/.test(root.dataset.bttyTag||'')?'heading':'paragraph'),data:{tag:root.dataset.bttyTag||'p',text,...(root.hasAttribute('start')?{start:root.getAttribute('start')!}:{})}});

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
 const prefix=fragmentHtml(before),suffix=fragmentHtml(after),rows:SocialBlock[]=[];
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
