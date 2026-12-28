import {htmlToSocialBlocks, socialBlocksToHtml, type SocialBlock} from './editorjs-content';
import {postUrl, type Media} from './social-versions';

export const photoBackgrounds = {none:'Добавить фон',blue:'Без фона'};

export type ImageDetails = {alt:string; title:string; description:string; caption:string};
type Gallery = {
  kind:'gallery'; ids:string[]; videos:string[]; caption:string; border:boolean;
  background:keyof typeof photoBackgrounds; stretch:boolean;
  details?:Record<string,Omit<ImageDetails,'caption'> & {caption?:string}>;
};

export function imageDetails(block:Gallery,id:string):ImageDetails {
  const details=block.details?.[id];
  return {alt:details?.alt??'',title:details?.title??'',description:details?.description??'',
    caption:details?.caption??block.caption};
}

export function featuredImage(block?:ArticleBlock) {
  return block?.kind==='gallery' && block.ids.length===1 && !block.videos.length ? block.ids[0] : undefined;
}

export type CellAlignment = 'left'|'center'|'right';
export type VerticalCellAlignment = 'top'|'middle'|'bottom';
export type TableSpan = {
  row:number;column:number;width:number;height?:number;
  align?:CellAlignment;verticalAlign?:VerticalCellAlignment;backgroundColor?:string;
};
export function hasCellFormatting(span:TableSpan) {
  return !!(span.align||span.verticalAlign||span.backgroundColor);
}
export type ArticleBlock =
  | Gallery
  | {kind:'checklist'; items:{text:string; checked:boolean}[]}
  | {kind:'table'; rows:string[][]; headings:boolean; headerRows?:number; spans?:TableSpan[]; columnWidths?:number[]}
  | {kind:'file'; url:string; title:string; assetId?:string; download?:string}
  | {kind:'spoiler'; title:string; text:string}
  | {kind:'delimiter'};
export type ArticlePart = {after:number; block:ArticleBlock};
export type ArticleTable=Extract<ArticleBlock,{kind:'table'}>;

// Percentages keep the same proportions when the editor and preview have different widths.
export function tableColumnWidths(table:ArticleTable) {
  const count=table.rows[0].length;
  const widths=table.columnWidths;
  if(!widths||widths.length!==count||!widths.every(value=>Number.isFinite(value)&&value>0&&value<=100))
    return Array<number>(count).fill(100/count);
  const total=widths.reduce((sum,value)=>sum+value,0);
  return widths.map(value=>value*100/total);
}

export function tableSpansOverlap(a:TableSpan,b:TableSpan) {
  return a.row<b.row+(b.height??1)&&b.row<a.row+(a.height??1)&&
    a.column<b.column+b.width&&b.column<a.column+a.width;
}

export function newArticleBlock(kind:ArticleBlock['kind']):ArticleBlock {
  switch(kind) {
    case 'gallery': return {kind,ids:[],videos:[],caption:'',border:false,background:'none',stretch:false};
    case 'checklist': return {kind,items:[{text:'',checked:false}]};
    case 'table': return {kind,rows:[['',''],['','']],headings:false};
    case 'file': return {kind,url:'',title:''};
    case 'spoiler': return {kind,title:'',text:''};
    case 'delimiter': return {kind};
  }
}

// Keep placement independent of the media library order, including after a
// crop, removal, or conversion of temporary upload IDs to immutable versions.
export function remapArticle(parts:ArticlePart[], before:Media[], after:Media[], replace=false) {
  const ids = new Map(before.map((m,i)=>[m.id,replace ? after[i]?.id : after.find(p=>p.id===m.id)?.id]));
  const mapIds=(list:string[])=>list.map(id=>ids.get(id)).filter((id):id is string=>!!id);
  return parts.map(part=>{
    const block=part.block;
    if(block.kind!=='gallery')return part;
    const mapped:Gallery={...block,ids:mapIds(block.ids),videos:mapIds(block.videos)};
    if(block.details){
      mapped.details=Object.fromEntries(block.ids.flatMap(id=>{
        const next=ids.get(id);
        return next && block.details?.[id] ? [[next,block.details[id]]] : [];
      }));
    }
    return {...part,block:mapped};
  });
}

export function readArticleParts(value:unknown, media:Media[],pdfPath?:(id:string)=>string|undefined):ArticlePart[] {
  if(!Array.isArray(value)) return [];
  const parts:ArticlePart[]=[];
  const string=(input:unknown)=>typeof input==='string' ? input : '';
  for(const entry of value) {
    const b=entry?.block;
    if(!Number.isSafeInteger(entry?.after)||entry.after<0||!b) continue;
    let block:ArticleBlock;
    switch(b.kind) {
      case 'gallery': {
        const ids:string[]=Array.isArray(b.ids)?b.ids.filter((id:unknown)=>media.some(m=>m.id===id)):[];
        block={kind:b.kind,ids,videos:ids.filter((id:string)=>Array.isArray(b.videos)&&b.videos.includes(id)),
          caption:string(b.caption),border:b.border===true,stretch:b.stretch===true,
          background:!b.stretch&&['blue','gray','cream','dark'].includes(b.background)?'blue':'none'};
        if(b.details && typeof b.details==='object'){
          const details:NonNullable<Gallery['details']>={};
          for(const id of ids){
            const photo=b.details[id];
            if(!photo || block.videos.includes(id))continue;
            const {alt,title,description,caption}=photo;
            details[id]={alt:string(alt),title:string(title),description:string(description),
              ...(typeof caption==='string'?{caption}:{})};
          }
          if(Object.keys(details).length)block.details=details;
        }
        break;
      }
      case 'checklist':
        if(!Array.isArray(b.items)||!b.items.length) continue;
        block={kind:b.kind,items:b.items.map((item:any)=>({text:string(item?.text),checked:item?.checked===true}))};
        break;
      case 'table':
        if(!Array.isArray(b.rows)||!b.rows.length||!b.rows[0]?.length||
          !b.rows.every((row:unknown)=>Array.isArray(row)&&row.length===b.rows[0].length)) continue;
        block={kind:b.kind,rows:b.rows.map((row:unknown[])=>row.map(string)),headings:b.headings===true};
        if(Array.isArray(b.columnWidths)&&b.columnWidths.length===block.rows[0].length&&
          b.columnWidths.every((value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>0&&value<=100))
          block.columnWidths=b.columnWidths.slice();
        if(block.headings&&Number.isSafeInteger(b.headerRows)&&b.headerRows>1&&b.headerRows<=block.rows.length)
          block.headerRows=b.headerRows;
        if(Array.isArray(b.spans)){
          const spans:TableSpan[]=[];
          for(const span of b.spans){
            const {row,column,width,height=1}=span||{};
            if(![row,column,width,height].every(Number.isSafeInteger)||row<0||height<1||row+height>block.rows.length||
              column<0||width<1||column+width>block.rows[row].length)continue;
            const area:TableSpan={row,column,width,...(height>1?{height}:{})};
            if(span.align==='left'||span.align==='center'||span.align==='right')area.align=span.align;
            if(span.verticalAlign==='top'||span.verticalAlign==='middle'||span.verticalAlign==='bottom')area.verticalAlign=span.verticalAlign;
            if(typeof span.backgroundColor==='string'&&/^#[0-9a-f]{6}$/i.test(span.backgroundColor))
              area.backgroundColor=span.backgroundColor.toLowerCase();
            if(width*height===1&&!hasCellFormatting(area))continue;
            if(!spans.some(s=>tableSpansOverlap(s,area)))spans.push(area);
          }
          if(spans.length)block.spans=spans;
        }
        break;
      case 'file': {
        block={kind:b.kind,url:string(b.url),title:string(b.title)};
        if(typeof b.assetId==='string'&&/^[a-f0-9-]{36}$/i.test(b.assetId)){
          const download=pdfPath?.(b.assetId);
          if(download)block={...block,assetId:b.assetId,download};
        }
        break;
      }
      case 'spoiler': block={kind:b.kind,title:string(b.title),text:string(b.text)}; break;
      case 'delimiter': block={kind:b.kind}; break;
      default: continue;
    }
    parts.push({after:entry.after,block});
  }
  return parts;
}

export function articleBlocks(body:string, parts:ArticlePart[]) {
  const text=body ? htmlToSocialBlocks(body) : [];
  const blocks:(SocialBlock|{type:'article';data:ArticleBlock})[]=[];
  let index=0;
  for(const part of parts) {
    while(index<Math.min(part.after,text.length)) blocks.push(text[index++]);
    blocks.push({type:'article',data:part.block});
  }
  blocks.push(...text.slice(index));
  return blocks.length?blocks:htmlToSocialBlocks('');
}

export function isArticleVideo(media:Media) {
  return /\.mp4(?:[?#]|$)/i.test(media.path);
}

export function articleMediaIds(parts:ArticlePart[]) {
  return new Set(parts.flatMap(({block})=>block.kind==='gallery'?block.ids:[]));
}

// Other channels share the media list. Change only the slots belonging to
// the reordered gallery, keeping other blocks and their attachments in place.
export function reorderGalleryMedia(media:Media[],ids:string[]) {
  const members=new Map(media.filter(item=>ids.includes(item.id)).map(item=>[item.id,item]));
  if(members.size!==ids.length)return media;
  let index=0;
  return media.map(item=>members.has(item.id)?members.get(ids[index++])!:item);
}

export function articlePdfIds(parts:ArticlePart[]) {
  return [...new Set(parts.flatMap(({block})=>block.kind==='file'&&block.assetId?[block.assetId]:[]))];
}

export function wordpressArticleMedia(parts:ArticlePart[],media:{assetVersionId:string;cover:boolean}[]) {
  const cover=parts[0]?.after===0 ? featuredImage(parts[0].block) : undefined;
  return [...media.map(item=>({...item,cover:item.assetVersionId===cover})),
    ...articlePdfIds(parts).map(assetVersionId=>({assetVersionId,cover:false}))];
}

// Keep the attachment fields with the WordPress revision even when the
// article HTML is sanitized. Positions survive duplication of frozen assets.
export function wordpressPhotoDetails(parts:ArticlePart[],media:{assetVersionId:string}[]) {
  return parts.flatMap(({block})=>block.kind==='gallery' ? block.ids.flatMap(id=>{
    if(block.videos.includes(id))return [];
    const position=media.findIndex(item=>item.assetVersionId===id);
    const details=imageDetails(block,id);
    return position>=0 && Object.values(details).some(Boolean) ? [{position,...details}] : [];
  }) : []);
}

export function withArticleMedia(parts:ArticlePart[], media:Media[]):ArticlePart[] {
  const placed=articleMediaIds(parts);
  const unplaced=media.filter(m=>!placed.has(m.id)).map(m=>({
    after:0,block:{...newArticleBlock('gallery'),ids:[m.id],videos:isArticleVideo(m)?[m.id]:[]} as ArticleBlock,
  }));
  return [...unplaced,...parts];
}

const escape=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const lines=(value:string)=>escape(value).replace(/\n/g,'<br>');

// Store a rectangular grid for editing. Imported spans have their text in
// the first slot. A local merge retains the original cells for splitting.
export function tableFromElement(table:HTMLTableElement):ArticleTable|undefined {
  const rows:string[][]=[],spans:TableSpan[]=[];
  let headerRows=0,columns=0;
  for(const tr of Array.from(table.rows)){
    const cells=Array.from(tr.cells);
    const index=rows.length;
    const row:string[]=[];
    for(const span of spans){
      if(span.row+(span.height??1)<=index)continue;
      for(let j=span.column;j<span.column+span.width;j++)row[j]='';
    }
    if(!cells.length&&!row.length)continue;
    if(index===headerRows&&(tr.parentElement?.tagName==='THEAD'||cells.every(cell=>cell.tagName==='TH')))headerRows++;
    let column=0;
    for(const cell of cells){
      const field=cell.querySelector<HTMLInputElement|HTMLTextAreaElement>('textarea,input');
      const value=field?.value??cell.textContent?.trim()??'';
      const width=cell.colSpan,height=Math.min(cell.rowSpan||1,table.rows.length-tr.rowIndex);
      while(row[column]!==undefined)column++;
      if(column+width>10000||row.slice(column,column+width).some(v=>v!==undefined))return undefined;
      if(width>1||height>1)spans.push({row:index,column,width,...(height>1?{height}:{})});
      row[column]=value;
      for(let j=1;j<width;j++)row[column+j]='';
      column+=width;
    }
    columns=Math.max(columns,row.length);
    if(columns*(rows.length+1)>10000)return undefined;
    rows.push(row);
  }
  if(!rows.length)return undefined;
  for(const row of rows)for(let j=0;j<columns;j++)row[j]??='';
  return {kind:'table',rows,headings:headerRows>0,...(headerRows>1?{headerRows}:{}),...(spans.length?{spans}:{})};
}

export function tableCells(table:ArticleTable,row:number) {
  const cells:(Omit<TableSpan,'row'> & {height:number;value:string})[]=[];
  const values=table.rows[row];
  for(let column=0;column<values.length;){
    const span=table.spans?.find(s=>s.column===column&&s.row<=row&&s.row+(s.height??1)>row);
    const width=span?.width??1,height=span?.height??1;
    if(!span)cells.push({column,width,height,value:values[column]});
    else if(span.row===row){
      const value=table.rows.slice(row,row+height).flatMap(line=>line.slice(column,column+width)).filter(Boolean).join('\n');
      cells.push({column,width,height,value,align:span.align,verticalAlign:span.verticalAlign,backgroundColor:span.backgroundColor});
    }
    column+=width;
  }
  return cells;
}

export function socialTableText(table:ArticleTable) {
  const headerCount=table.headings?table.headerRows??1:0;
  const headings=headerCount?tableCells(table,headerCount-1):[];
  const text=table.rows.flatMap((row,index)=>{
    if(index<headerCount||!row.some(cell=>cell.trim()))return [];
    return [tableCells(table,index).map(({column,width,value})=>{
      const label=width===1?headings.find(cell=>cell.column===column)?.value.trim():undefined;
      return label?label+': '+(value.trim()||'—'):value.trim();
    }).filter(Boolean).join(' · ')];
  });
  const groups=table.rows.slice(0,Math.max(0,headerCount-1)).map((_,i)=>tableCells(table,i).map(cell=>cell.value.trim()).filter(Boolean).join(' · '));
  if(!text.length&&headings.length)text.push(headings.map(cell=>cell.value.trim()).filter(Boolean).join(' · '));
  return [...groups,...text].filter(Boolean).join('\n');
}

// Keep generated captions distinguishable from ordinary paragraphs so a
// reopened mixed draft has one editable table, even when WordPress is second.
export function socialArticleHtml(body:string,parts:ArticlePart[]) {
  if(!parts.some(part=>part.block.kind==='table'))return body;
  return articleBlocks(body,parts).map(entry=>{
    if(entry.type!=='article')return socialBlocksToHtml([entry as SocialBlock]);
    const block=entry.data as ArticleBlock;
    if(block.kind!=='table')return '';
    const text=socialTableText(block);
    return text?'<p class="btty-article-table-text">'+lines(text)+'</p>':'';
  }).join('');
}

export function wordpressArticleHtml(body:string, parts:ArticlePart[]) {
  if(!parts.length) return body;
  const render=(block:ArticleBlock)=>{
    switch(block.kind) {
      case 'gallery': {
        const classes=['btty-article-gallery','btty-bg-'+block.background,block.border?'btty-border':'',block.stretch?'btty-stretch':''].filter(Boolean).join(' ');
        const images=block.ids.map(id=>{
          const attrs='="https://btty-assets.invalid/'+escape(id)+'" data-btty-asset-version="'+escape(id)+'"';
          if(block.videos.includes(id))return '<a href'+attrs+'>Видео</a>';
          const {alt,title}=imageDetails(block,id);
          return '<img src'+attrs+' alt="'+escape(alt)+'"'+(title?' title="'+escape(title)+'"':'')+'>';
        }).join('');
        const captions=block.ids.some(id=>block.details?.[id]?.caption!==undefined)
          ? block.ids.map(id=>'<span>'+lines(block.details?.[id]?.caption??'')+'</span>').join('') : '';
        return '<p class="'+classes+'">'+images+'<span>'+lines(block.caption)+'</span>'+captions+'</p>';
      }
      case 'checklist': return '<ul class="btty-article-checklist">'+block.items.map(item=>
        '<li>'+(item.checked?'☑ ':'☐ ')+lines(item.text)+'</li>').join('')+'</ul>';
      case 'table': return '<table class="btty-article-table"><tbody>'+block.rows.map((_,i)=>{
        const tag=block.headings&&i<(block.headerRows??1)?'th':'td';
        return '<tr>'+tableCells(block,i).map(({width,height,value,align,verticalAlign,backgroundColor})=>{
          const classes=[align&&'has-text-align-'+align,verticalAlign&&'has-vertical-align-'+verticalAlign,
            backgroundColor&&'btty-cell-bg-'+backgroundColor.slice(1)].filter(Boolean).join(' ');
          return '<'+tag+(width>1?' colspan="'+width+'"':'')+(height>1?' rowspan="'+height+'"':'')+
            (classes?' class="'+classes+'"':'')+'>'+lines(value)+'</'+tag+'>';
        }).join('')+'</tr>';
      }).join('')+'</tbody></table>';
      case 'file': {
        if(block.assetId)return '<p class="btty-article-file"><a href="https://btty-assets.invalid/'+escape(block.assetId)+
          '" data-btty-asset-version="'+escape(block.assetId)+'">'+escape(block.title||'PDF')+'</a></p>';
        const url=postUrl(block.url);
        return '<p class="btty-article-file">'+(url?'<a href="'+escape(url)+'">'+escape(block.title||url)+'</a>':'')+'</p>';
      }
      case 'spoiler': return '<p class="btty-article-spoiler"><span>'+escape(block.title||'Показать текст')+'</span><span>'+lines(block.text)+'</span></p>';
      case 'delimiter': return '<hr class="btty-article-delimiter">';
    }
  };
  return articleBlocks(body,parts).map(b=>b.type==='article' ? render(b.data as ArticleBlock) :
    socialBlocksToHtml([b as SocialBlock])).join('');
}

export function sharedArticleText(html:string) {
  if(!html.includes('btty-article-')) return html;
  const template=document.createElement('template');
  template.innerHTML=html;
  for(const el of Array.from(template.content.children)) {
    if(Array.from(el.classList).some(name=>name.startsWith('btty-article-'))) el.remove();
  }
  return template.innerHTML;
}

// Editor fields have a 4,000 character limit per string. Keep the payload
// flat, and use media positions so a duplicated draft can rebind its assets.
export function articleFields(parts:ArticlePart[], pictures:Media[],pdfs:string[]=[]) {
  const indexed=remapArticle(parts,pictures,pictures.map((m,i)=>({...m,id:String(i)})),true)
    .map(part=>part.block.kind==='file'&&part.block.assetId ? {...part,block:{kind:'file',title:part.block.title,
      pdf:pdfs.indexOf(part.block.assetId)}} : part);
  return JSON.stringify(indexed).match(/[\s\S]{1,4000}/g);
}

export function readArticleFields(chunks:unknown, pictures:Media[],pdfs:string[]=[],pdfPath?:(id:string)=>string) {
  if(!Array.isArray(chunks)||!chunks.every(s=>typeof s==='string')) return [];
  try {
    const indexed=pictures.map((m,i)=>({...m,id:String(i)}));
    const parts=JSON.parse(chunks.join(''));
    if(!Array.isArray(parts))return [];
    for(const part of parts)if(part?.block?.kind==='file'){
      const position=part.block.pdf;
      part.block.assetId=Number.isInteger(position)&&position>=0?pdfs[position]:undefined;
    }
    return remapArticle(readArticleParts(parts,indexed,pdfPath),indexed,pictures,true);
  } catch {
    return [];
  }
}
