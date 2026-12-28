import DOMPurify from 'isomorphic-dompurify';

export type SocialBlock={type:string;data:{text:string;tag?:string;start?:string;caption?:string}};
const quoteCaptionClass='btty-quote-caption';
const tags=['p','br','strong','b','em','i','u','s','del','code','pre','blockquote','a','ul','ol','li','h1','h2','h3','h4','h5','h6','span','tg-spoiler'];
export const editorJsHtmlRules={...Object.fromEntries(tags.map(tag=>[tag,true])),a:{href:true,rel:true,target:true},span:{'data-btty-spoiler':true},ol:{start:true}};
export function cleanBlockHtml(html:string,clipboardTable=false):string{
 const allowedTags=clipboardTable?[...tags,'table','thead','tbody','tfoot','tr','th','td']:tags;
 const attrs=['href','rel','target','data-btty-spoiler','start'];
 if(clipboardTable)attrs.push('colspan','rowspan');
 const hasCaption=html.includes(quoteCaptionClass);
 if(hasCaption)attrs.push('class');
 const clean=DOMPurify.sanitize(html.replace(/<(\/?)(div|section|article)\b[^<>]*>/gi,'<$1p>'),{ALLOWED_TAGS:allowedTags,ALLOWED_ATTR:attrs,ALLOW_DATA_ATTR:false,ADD_URI_SAFE_ATTR:['start','data-btty-spoiler','target','rel','colspan','rowspan'],ADD_TAGS:['tg-spoiler'],ALLOWED_URI_REGEXP:/^(?:https?:|mailto:|\/|#)/i});
 if(!hasCaption)return clean;
 const template=document.createElement('template');
 template.innerHTML=clean;
 for(const el of Array.from(template.content.querySelectorAll('[class]'))){
  if(!el.matches('blockquote > span.btty-quote-caption:last-child'))el.removeAttribute('class');
  else el.className=quoteCaptionClass;
 }
 return template.innerHTML;
}
export function quoteCaptionField(root:HTMLElement){
 const field=root.nextElementSibling;
 return field instanceof HTMLInputElement&&field.classList.contains('b-quote-caption')?field:undefined;
}

export function socialBlockData(root:HTMLElement,text:string):SocialBlock['data']{
 const caption=quoteCaptionField(root)?.value;
 return {tag:root.dataset.bttyTag||'p',text,
  ...(root.hasAttribute('start')?{start:root.getAttribute('start')!}:{}),
  ...(caption?{caption}:{})};
}

// Keep the author's name editable separately and the exported quote readable as plain text.
function takeQuoteCaption(quote:Element){
 const caption=quote.lastElementChild;
 if(!caption?.matches('span.btty-quote-caption'))return;
 const separator=caption.previousSibling;
 if(separator instanceof Element&&separator.matches('br'))separator.remove();
 caption.remove();
 return caption.textContent?.replace(/^— /,'');
}
export const typeFor=(tag:string)=>tag==='ul'?'bulletList':tag==='ol'?'numberList':tag==='blockquote'?'quote':tag==='pre'?'codeBlock':/^h[1-6]$/.test(tag)?'heading':'paragraph';
export function htmlToSocialBlocks(html:string):SocialBlock[]{
 const doc=new DOMParser().parseFromString(cleanBlockHtml(html),'text/html');
 const blocks:SocialBlock[]=[];let inline=doc.createElement('p');
 const flush=()=>{if(inline.childNodes.length){blocks.push({type:'paragraph',data:{text:inline.innerHTML,tag:'p'}});inline=doc.createElement('p');}};
 for(const node of Array.from(doc.body.childNodes)){
  const el=node.nodeType===1?node as HTMLElement:null,tag=el?.tagName.toLowerCase();
  if(tag&&['p','ul','ol','blockquote','pre','h1','h2','h3','h4','h5','h6'].includes(tag)){
   flush();
   // Older drafts can contain a paragraph appended directly after the last li.
   if(tag==='ul'||tag==='ol'){
    const last=el!.querySelector(':scope > li:last-of-type');
    while(last?.nextSibling)inline.append(last.nextSibling);
    if(!inline.textContent?.trim()&&!inline.querySelector('br'))inline.replaceChildren();
   }
   const caption=tag==='blockquote'?takeQuoteCaption(el!):undefined;
   blocks.push({type:typeFor(tag),data:{text:el!.innerHTML,tag,...(el!.hasAttribute('start')?{start:el!.getAttribute('start')!}:{}),...(caption?{caption}:{})}});
   flush();
  }else if(node.nodeType!==3||node.textContent?.trim()||inline.childNodes.length)inline.append(node.cloneNode(true));
 }
 flush();
 return blocks.length?blocks:[{type:'paragraph',data:{text:'',tag:'p'}}];
}
export function socialBlocksToHtml(blocks:SocialBlock[]):string{
 const doc=document.implementation.createHTMLDocument('');
 const rendered=blocks.map(block=>{
  const tag=block.data.tag||({bulletList:'ul',numberList:'ol',quote:'blockquote',codeBlock:'pre',heading:'h3'} as Record<string,string>)[block.type]||'p';
  const el=doc.createElement(['p','ul','ol','blockquote','pre','h1','h2','h3','h4','h5','h6'].includes(tag)?tag:'p');
  el.innerHTML=cleanBlockHtml(block.data.text||'');
  if(tag==='blockquote'&&block.data.caption?.trim()){
   const caption=doc.createElement('span');
   caption.className=quoteCaptionClass;
   caption.textContent='— '+block.data.caption;
   if(el.textContent?.trim())el.append(doc.createElement('br'));
   el.append(caption);
  }
  if(tag==='ol'&&/^-?\d+$/.test(block.data.start||''))el.setAttribute('start',block.data.start!);
  return tag==='p'&&el.querySelector('p,ul,ol,blockquote,pre,h1,h2,h3,h4,h5,h6')?el.innerHTML:el.outerHTML;
 });
 return blocks.some(block=>block.data.caption?.trim()||new DOMParser().parseFromString(block.data.text||'','text/html').body.textContent?.trim())?rendered.join(''):'';
}
