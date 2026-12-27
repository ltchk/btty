import {socialTextBlock,socialTextIgnored,socialTextContent,splitSocialText} from './social-text-limits';
import {layoutSocialPost,supportsSocialPostLayout,type SocialPostNode} from '@gitroom/helpers/utils/social-post-format';
import {socialTableText} from './wordpress-article';

type Run={node:Text;start:number;end:number};
// Match the counter's semantic text while keeping positions in the original
// text nodes. No wrapping, cloning or replacing contenteditable children.
function editorNode(node:Node):SocialPostNode{
 if(node instanceof Text)return {nodeName:'#text',value:node.data,source:node};
 if(!(node instanceof HTMLElement))return {nodeName:node.nodeName};
 const tagName=node.dataset.bttyTag||node.tagName.toLowerCase();
 return {nodeName:tagName,tagName,attrs:Array.from(node.attributes),childNodes:Array.from(node.childNodes,editorNode)};
}
export function socialEditorTextMap(holder:HTMLElement,platform=''){
 const roots=Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const tables=new Map<Text,HTMLElement>();
 if(supportsSocialPostLayout(platform)){
  const nodes=Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block,.b-article-block[data-kind="table"]')).map(root=>{
   if(!root.matches('.b-article-block'))return editorNode(root);
   const table=root.querySelector('table');
   if(!table)return editorNode(root);
   const rows=Array.from(table.rows,row=>Array.from(row.cells,cell=>cell.querySelector('textarea,input')?.value||''));
   const text=socialTableText({kind:'table',headings:table.dataset.headings==='true',rows});
   // Inputs have no DOM text nodes. A synthetic source keeps offsets aligned,
   // and the marker can anchor to the table when the limit falls inside it.
   const source=document.createTextNode(text);
   tables.set(source,table);
   return {nodeName:'p',tagName:'p',childNodes:[editorNode(source)]};
  });
  return {...layoutSocialPost(nodes,platform),tables};
 }
 let text='';const runs:Run[]=[];
 const newline=()=>{text+='\n';};
 const walk=(node:Node)=>{
  if(node.nodeType===3){
   const value=node.textContent||'',start=text.length;
   text+=value;
   if(value)runs.push({node:node as Text,start,end:text.length});
   return;
  }
  if(node.nodeType!==1)return;
  const el=node as HTMLElement,tag=el.dataset.bttyTag||el.tagName.toLowerCase();
  if(socialTextIgnored.has(tag))return;
  if(tag==='br'){newline();return;}
  const start=text.length;
  for(const child of Array.from(el.childNodes)){
   const childTag=child instanceof HTMLElement?child.dataset.bttyTag||child.tagName.toLowerCase():'';
   if(socialTextBlock.test(childTag)&&text&&!text.endsWith('\n'))newline();
   walk(child);
  }
  if(socialTextBlock.test(tag)&&(text.length===start||!text.endsWith('\n')))newline();
 };
 for(const root of roots){
  if(text&&!text.endsWith('\n'))newline();
  walk(root);
 }
 return {text:text.replace(/\n+$/,''),runs,tables};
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
 const firstTable=map.tables.get(first.node),lastTable=map.tables.get(last.node);
 if(firstTable){
  range.setStartBefore(firstTable);
  head.selectNode(firstTable);
 }else{
  range.setStart(first.node,offset);
  head.setStart(first.node,offset);head.setEnd(first.node,Math.min(first.node.length,offset+(first.node.data.codePointAt(offset)!>0xffff?2:1)));
 }
 if(lastTable)range.setEndAfter(lastTable);
 else range.setEnd(last.node,last.node.length);
 return {range,head};
}
