import React,{useEffect,useRef,useState} from 'react';
import {formatSocialPost,tableCellColors} from '@gitroom/helpers/utils/social-post-format';
import {RichPreview} from './content';
import {socialBlocksToHtml,type SocialBlock} from './editorjs-content';
import {postUrl,type Media} from './social-versions';
import {articleBlocks,tableCells,tableColumnWidths,withArticleMedia,type ArticlePart,type ArticleBlock} from './wordpress-article';

function ArticleMedia({block,media}:{block:Extract<ArticleBlock,{ids:string[]}>;media:Media[]}) {
  const strip=useRef<HTMLDivElement>(null);
  const [view,setView]=useState({index:0,back:false,forward:true});
  const items=block.ids.map(id=>media.find(m=>m.id===id)).filter((m):m is Media=>!!m);
  const gallery=items.length>1;
  const sync=()=>{
    const row=strip.current;
    if(!row)return;
    const back=row.scrollLeft>1;
    const forward=row.scrollLeft+row.clientWidth<row.scrollWidth-1;
    const index=Array.from(row.children).findIndex(item=>
      (item as HTMLElement).offsetLeft+(item as HTMLElement).offsetWidth>row.scrollLeft+1);
    setView(old=>old.index===index&&old.back===back&&old.forward===forward?old:{index,back,forward});
  };
  useEffect(()=>{
    const row=strip.current;
    if(!row)return;
    sync();
    if(typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(sync);
    observer.observe(row);
    for(const item of Array.from(row.children))observer.observe(item);
    return ()=>observer.disconnect();
  },[block.ids,gallery]);
  if(!items.length)return null;
  const move=(step:number)=>{
    const row=strip.current;
    if(!row)return;
    const next=row.children[view.index+step] as HTMLElement|undefined;
    row.scrollTo({left:next?.offsetLeft??(step<0?0:row.scrollWidth),
      behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  };
  const current=items[gallery?view.index:0]??items[0];
  const caption=block.caption.trim()?block.caption:block.details?.[current.id]?.caption;
  const renderItem=(item:Media)=>{
    const details=block.details?.[item.id];
    return block.videos.includes(item.id)
      ? <video key={item.id} src={item.path} controls preload="metadata" playsInline/>
      : <img key={item.id} loading="lazy" decoding="async" src={item.path}
          alt={details?.alt??(block.caption||'Фото в статье')} title={details?.title||undefined}/>;
  };
  return <figure>
      <div className={'b-article-frame'+(gallery?' is-gallery':'')+(block.border?' has-border':'')+(block.stretch?' is-stretched':'')} data-background={block.background}>
        {gallery?<div className="b-article-strip" ref={strip} onScroll={sync} onLoadCapture={sync}
          onLoadedMetadataCapture={sync} role="group" aria-label="Галерея" tabIndex={0}>
          {items.map(renderItem)}
        </div>:renderItem(current)}
        {gallery&&<div className="b-article-media-actions">
          {view.back&&<button type="button" aria-label="Предыдущее фото" onClick={()=>move(-1)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
          </button>}
          {view.forward&&<button type="button" aria-label="Следующее фото" onClick={()=>move(1)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
          </button>}
        </div>}
      </div>
    {caption&&<figcaption>{caption}</figcaption>}
  </figure>;
}

function ArticlePreviewBlock({block,media}:{block:ArticleBlock;media:Media[]}) {
  switch(block.kind){
    case 'gallery': return <ArticleMedia block={block} media={media}/>;
    case 'checklist': return <ul className="b-article-checklist">{block.items.map((item,i)=>
      <li key={i}><input type="checkbox" disabled checked={item.checked}/>{item.text}</li>)}</ul>;
    case 'table': return <div className="b-article-table"><table>
      <colgroup>{tableColumnWidths(block).map((width,index)=><col key={index} style={{width:width+'%'}}/>)}</colgroup>
      <tbody>{block.rows.map((_,i)=>
      <tr key={i}>{tableCells(block,i).map(({column,width,height,value,align,verticalAlign,backgroundColor})=>{
        const Cell=block.headings&&i<(block.headerRows??1)?'th':'td';
        return <Cell key={column} colSpan={width>1?width:undefined} rowSpan={height>1?height:undefined}
          style={{textAlign:align,verticalAlign,...tableCellColors(backgroundColor)}}>{value}</Cell>;
      })}</tr>)}</tbody></table></div>;
    case 'spoiler': return <details><summary>{block.title||'Показать текст'}</summary>{block.text}</details>;
    case 'file': {
      if(block.assetId&&block.download)return <a className="b-article-file" href={block.download} download>{block.title||'PDF'}</a>;
      const url=postUrl(block.url);
      return url?<a className="b-article-file" href={url} target="_blank" rel="noopener noreferrer">{block.title||url}</a>:null;
    }
    case 'delimiter': return <hr/>;
  }
}

export function WordpressArticlePreview({body,format,media,parts}:{
  body:string;format:string;media:Media[];parts:ArticlePart[];
}) {
  const blocks=withArticleMedia(parts,media);
  const text=(html:string)=>{
    const post=formatSocialPost(html,format,'wordpress');
    return <RichPreview body={post.message} format={post.format}/>;
  };
  if(!blocks.length)return text(body);
  return <div className="b-article-preview">{articleBlocks(body,blocks).map((entry,index)=>
    entry.type==='article' ? <ArticlePreviewBlock key={index} block={entry.data as ArticleBlock} media={media}/> :
      <React.Fragment key={index}>{text(socialBlocksToHtml([entry as SocialBlock]))}</React.Fragment>)}</div>;
}
