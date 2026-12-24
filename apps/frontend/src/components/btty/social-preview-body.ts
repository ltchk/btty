// Presentation-only transformation of a detached document. The original body
// and its snapshot remain unchanged; RichPreview still renders safe React nodes.
export function linkifiedPreviewBody(body:string,format:string,plainMarks=false){
  const doc=new DOMParser().parseFromString(format==='html'?body:'','text/html');
  if(format!=='html')doc.body.textContent=body;
  if(plainMarks){
    for(const element of Array.from(doc.body.querySelectorAll('b,strong,em,i,u,s,del,code,span,tg-spoiler')))element.replaceWith(...Array.from(element.childNodes));
    for(const element of Array.from(doc.body.querySelectorAll('pre,blockquote'))){const paragraph=doc.createElement('p');paragraph.textContent=element.textContent;element.replaceWith(paragraph);}
  }
  const walker=doc.createTreeWalker(doc.body,4),nodes:Node[]=[];let node:Node|null;
  while((node=walker.nextNode()))nodes.push(node);
  for(const node of nodes){
    if(node.parentElement?.closest('a,code,pre,script,style,textarea'))continue;
    const text=node.textContent||'',matches=Array.from(text.matchAll(/https?:\/\/[^\s<>"']+/gi));
    if(!matches.length)continue;
    const fragment=doc.createDocumentFragment();let offset=0;
    for(const match of matches){
      const raw=match[0].replace(/[.,;!]+$/,'');
      let url:URL;try{url=new URL(raw);if(url.username||url.password)continue;}catch{continue;}
      fragment.append(doc.createTextNode(text.slice(offset,match.index)));
      const anchor=doc.createElement('a');anchor.href=url.href;anchor.textContent=raw;fragment.append(anchor);
      offset=match.index!+raw.length;
    }
    fragment.append(doc.createTextNode(text.slice(offset)));node.parentNode?.replaceChild(fragment,node);
  }
  return doc.body.innerHTML;
}
