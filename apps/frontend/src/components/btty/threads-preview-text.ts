import {parseFragment} from 'parse5';

const block=/^(address|article|aside|blockquote|div|dl|dt|dd|h[1-6]|li|ol|p|pre|section|ul)$/;
const ignored=new Set(['script','style','template','noscript','iframe','object','embed','svg']);

// Render semantic block boundaries as plain text in both SSR and the browser.
// Removing tags alone joins adjacent Editor.js list/quote/code blocks together.
export function threadsPreviewText(body:string,format='html'){
 if(format!=='html')return body.replace(/\n+$/,'');
 const walk=(node:any):string=>{
  if(node.nodeName==='#text')return node.value||'';
  if(node.tagName==='br')return '\n';
  if(ignored.has(node.tagName))return '';
  let text='';
  for(const child of node.childNodes||[]){
   if(block.test(child.tagName||'')&&text&&!text.endsWith('\n'))text+='\n';
   text+=walk(child);
  }
  return block.test(node.tagName||'')&&!text.endsWith('\n')?text+'\n':text;
 };
 return walk(parseFragment(body)).replace(/\n+$/,'');
}

// The reference colours excess Threads text; it does not truncate the source.
export function threadsPreviewParts(body:string,format='html'){
 const text=threadsPreviewText(body,format),points=Array.from(text);
 return {text,before:points.slice(0,500).join(''),after:points.slice(500).join('')};
}
