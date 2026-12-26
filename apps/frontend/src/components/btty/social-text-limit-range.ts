import {socialTextBlock,socialTextIgnored,socialTextContent,splitSocialText} from './social-text-limits';

type Run={node:Text;start:number;end:number};
// Match the counter's semantic text while keeping positions in the original
// text nodes. No wrapping, cloning or replacing contenteditable children.
export function socialEditorTextMap(holder:HTMLElement,platform=''){
 const instagram=platform==='instagram'||platform==='instagram-standalone';
 let text='';const runs:Run[]=[];
 const newline=()=>{text+='\n';};
 const walk=(node:Node,inListItem=false)=>{
  if(node.nodeType===3){
   const value=node.textContent||'',start=text.length;
   text+=instagram?value.replace(/\u00a0/g,' '):value;
   if(value)runs.push({node:node as Text,start,end:text.length});
   return;
  }
  if(node.nodeType!==1)return;
  const el=node as HTMLElement,tag=el.dataset.bttyTag||el.tagName.toLowerCase();
  if(socialTextIgnored.has(tag))return;
  if(tag==='br'){text+=instagram&&inListItem?' ':'\n';return;}
  const start=text.length;
  for(const child of Array.from(el.childNodes)){
   const childTag=child instanceof HTMLElement?child.dataset.bttyTag||child.tagName.toLowerCase():'';
   if(!instagram&&socialTextBlock.test(childTag)&&text&&!text.endsWith('\n'))newline();
   walk(child,inListItem||tag==='li');
  }
  if(!instagram&&socialTextBlock.test(tag)&&(text.length===start||!text.endsWith('\n')))newline();
 };
 // Instagram keeps literal whitespace between <li> nodes. The native plain
 // renderer only inserts a break before subsequent paragraphs and at <br>.
 const roots=Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 for(const [index,root] of roots.entries()){
  if(instagram?index>0&&root.dataset.bttyTag==='p':text&&!text.endsWith('\n'))newline();
  walk(root);
 }
 return {text:text.replace(/\n+$/,''),runs};
}

// Align residual whitespace differences without matching unrelated text.
export function editorTextOffset(rendered:string,source:string,offset:number){
 if(rendered===source)return offset;
 let i=0,j=0;
 while(i<offset&&j<source.length){
  if(rendered[i]===source[j]||/\s/.test(rendered[i])&&/\s/.test(source[j])){i++;j++;}
  else if(source[j]==='\n')j++;
  else if(rendered[i]==='\n')i++;
  else return undefined;
 }
 return i===offset?j:undefined;
}

export function socialEditorLimitRange(holder:HTMLElement,body:string,platform:string,limit:number){
 const map=socialEditorTextMap(holder,platform),text=socialTextContent(body,'html',platform),parts=splitSocialText(text,limit,platform);
 if(!parts.after||!map.runs.length)return undefined;
 const index=editorTextOffset(text,map.text,parts.before.length);
 if(index===undefined)return undefined;
 const first=map.runs.find(r=>r.end>index),last=map.runs[map.runs.length-1];
 if(!first)return undefined;
 const offset=Math.max(0,index-first.start),range=document.createRange(),head=document.createRange();
 range.setStart(first.node,offset);range.setEnd(last.node,last.node.length);
 head.setStart(first.node,offset);head.setEnd(first.node,Math.min(first.node.length,offset+(first.node.data.codePointAt(offset)!>0xffff?2:1)));
 return {range,head};
}
