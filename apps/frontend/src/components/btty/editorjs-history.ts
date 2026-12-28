import type {SocialBlock} from './editorjs-content';
import type {ArticleBlock,ArticlePart} from './wordpress-article';
import type {Media} from './social-versions';
import type {API} from '@editorjs/editorjs';
import {cleanBlockHtml,quoteCaptionField} from './editorjs-content';

type Caret = {
  index:number;
  field?:number;
  path?:number[];
  offset:number;
  end?:number;
};

export type EditorSnapshot = {
  blocks:(SocialBlock|{type:'article';data:ArticleBlock})[];
  parts:ArticlePart[];
  html:string;
  media:Media[];
  signature:string;
  caret?:Caret;
};

const historyRoots=(holder:HTMLElement)=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block,.b-article-block'));

// Keep the unchanged ends of the document mounted, including loaded images.
// Editor.js render() clears the holder before rebuilding it, collapsing its scroll height.
export function restoreEditorBlocks(api:API['blocks'],holder:HTMLElement,before:EditorSnapshot,after:EditorSnapshot){
  const old=before.blocks, next=after.blocks;
  const same=(first:number,second:number)=>JSON.stringify(old[first])===JSON.stringify(next[second]);
  let start=0,oldEnd=old.length,newEnd=next.length;
  while(start<oldEnd&&start<newEnd&&same(start,start))start++;
  while(oldEnd>start&&newEnd>start&&same(oldEnd-1,newEnd-1)){
    oldEnd--;
    newEnd--;
  }
  const roots=historyRoots(holder);
  for(let index=start;index<newEnd;index++){
    const block=next[index];
    if(index<oldEnd&&same(index,index))continue;
    const root=roots[index];
    if(index<oldEnd&&!('kind' in block.data)&&root?.dataset.bttyTag===block.data.tag){
      root.innerHTML=cleanBlockHtml(block.data.text);
      const caption=quoteCaptionField(root);
      if(caption)caption.value=block.data.caption||'';
      if(block.data.start)root.setAttribute('start',block.data.start);
      else root.removeAttribute('start');
      continue;
    }
    const existing=index<oldEnd?api.getBlockByIndex(index):undefined;
    api.insert(block.type,structuredClone(block.data),undefined,index,false,!!existing,existing?.id);
  }
  for(let index=oldEnd-1;index>=newEnd;index--)api.delete(index);
}

export function editorCaret(holder:HTMLElement):Caret|undefined {
  const active=document.activeElement;
  const selection=window.getSelection();
  const field=active instanceof HTMLTextAreaElement||active instanceof HTMLInputElement ? active : undefined;
  const node=field??selection?.focusNode;
  if(!node||!holder.contains(node))return;
  const roots=historyRoots(holder);
  const index=roots.findIndex(root=>root.contains(node)||quoteCaptionField(root)===node);
  if(index<0)return;
  const root=roots[index];
  if(field){
    const position=quoteCaptionField(root)===field?0:Array.from(root.querySelectorAll('textarea,input')).indexOf(field);
    return {index,field:position,offset:field.selectionStart??0,end:field.selectionEnd??0};
  }
  const path:number[]=[];
  for(let child:Node=node;child!==root;child=child.parentNode!){
    path.unshift(Array.from(child.parentNode!.childNodes).indexOf(child as ChildNode));
  }
  return {index,path,offset:selection!.focusOffset};
}

export function restoreEditorCaret(holder:HTMLElement,caret?:Caret) {
  const roots=historyRoots(holder);
  const root=roots[Math.min(caret?.index??0,roots.length-1)];
  if(!root)return;
  if(caret?.field!==undefined){
    const field=quoteCaptionField(root)??root.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('textarea,input')[caret.field];
    if(field){
      field.focus({preventScroll:true});
      if(field.selectionStart!==null)field.setSelectionRange(caret.offset,caret.end??caret.offset);
      return;
    }
  }
  if(!root.matches('.b-editorjs-block')){
    root.querySelector<HTMLElement>('textarea,button')?.focus({preventScroll:true});
    return;
  }
  if(document.activeElement!==root)root.focus({preventScroll:true});
  let node:Node=root;
  for(const index of caret?.path??[]){
    if(!node.childNodes[index])break;
    node=node.childNodes[index];
  }
  const length=node.nodeType===Node.TEXT_NODE?node.textContent!.length:node.childNodes.length;
  window.getSelection()?.collapse(node,Math.min(caret?.offset??length,length));
}

export class EditorHistory {
  private undo:EditorSnapshot[]=[];
  private redo:EditorSnapshot[]=[];
  private typing?:{key:string;time:number};
  constructor(public current:EditorSnapshot){}

  record(next:EditorSnapshot,inputType?:string){
    if(next.signature===this.current.signature)return false;
    const caret=next.caret;
    const key=caret&&inputType&&['insertText','deleteContentBackward','deleteContentForward'].includes(inputType)
      ? [caret.index,caret.field,inputType].join(':') : undefined;
    const time=Date.now();
    if(!key||this.typing?.key!==key||time-this.typing.time>1000){
      this.undo.push(this.current);
      if(this.undo.length>80)this.undo.shift();
    }
    this.typing=key?{key,time}:undefined;
    this.current=next;
    this.redo=[];
    return true;
  }

  breakTyping(){this.typing=undefined;}

  step(redo:boolean){
    this.breakTyping();
    const previous=(redo?this.redo:this.undo).pop();
    if(!previous)return;
    (redo?this.undo:this.redo).push(this.current);
    this.current=previous;
    return previous;
  }
}
