import React,{useState} from 'react';
import {formatSocialPost} from '@gitroom/helpers/utils/social-post-format';
import {RichPreview} from './content';
import {socialBlocksToHtml,type SocialBlock} from './editorjs-content';
import {postUrl,type Media} from './social-versions';
import {articleBlocks,withArticleMedia,type ArticlePart,type ArticleBlock} from './wordpress-article';

function ArticleMedia({block,media}:{block:Extract<ArticleBlock,{ids:string[]}>;media:Media[]}) {
  const [slide,setSlide]=useState(0);
  const items=block.ids.map(id=>media.find(m=>m.id===id)).filter((m):m is Media=>!!m);
  if(!items.length)return null;
  const move=(step:number)=>setSlide((slide+step+items.length)%items.length);
  const current=items[slide%items.length];
  const details=block.details?.[current.id];
  const caption=block.caption.trim()?block.caption:details?.caption;
  return <figure>
      <div className={'b-article-frame'+(block.border?' has-border':'')+(block.stretch?' is-stretched':'')} data-background={block.background}>
        {block.videos.includes(current.id)
          ? <video src={current.path} controls preload="metadata"/>
          : <img loading="lazy" decoding="async" src={current.path} alt={details?.alt??(block.caption||'Фото в статье')} title={details?.title||undefined}/>}
        {items.length>1&&<div className="b-article-media-actions">
          <button type="button" aria-label="Предыдущее фото" onClick={()=>move(-1)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
          </button>
          <span>{slide%items.length+1} / {items.length}</span>
          <button type="button" aria-label="Следующее фото" onClick={()=>move(1)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
          </button>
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
    case 'table': return <div className="b-article-table"><table><tbody>{block.rows.map((row,i)=>
      <tr key={i}>{row.map((cell,j)=>block.headings&&!i?<th key={j}>{cell}</th>:<td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>;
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
