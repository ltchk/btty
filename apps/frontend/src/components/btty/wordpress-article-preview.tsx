import React from 'react';
import {formatSocialPost} from '@gitroom/helpers/utils/social-post-format';
import {RichPreview} from './content';
import {socialBlocksToHtml,type SocialBlock} from './editorjs-content';
import {postUrl} from './social-versions';
import {articleBlocks,type ArticlePart,type ArticleBlock} from './wordpress-article';

function ArticlePreviewBlock({block}:{block:ArticleBlock}) {
  switch(block.kind){
    case 'checklist': return <ul className="b-article-checklist">{block.items.map((item,i)=>
      <li key={i}><input type="checkbox" disabled checked={item.checked}/>{item.text}</li>)}</ul>;
    case 'table': return <div className="b-article-table"><table><tbody>{block.rows.map((row,i)=>
      <tr key={i}>{row.map((cell,j)=>block.headings&&!i?<th key={j}>{cell}</th>:<td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>;
    case 'spoiler': return <details><summary>{block.title||'Показать текст'}</summary>{block.text}</details>;
    case 'file': {
      const url=postUrl(block.url);
      return url?<a className="b-article-file" href={url} target="_blank" rel="noopener noreferrer">{block.title||url}</a>:null;
    }
    case 'delimiter': return <hr/>;
  }
}

export function WordpressArticlePreview({body,format,parts}:{
  body:string;format:string;parts:ArticlePart[];
}) {
  const blocks=parts;
  const text=(html:string)=>{
    const post=formatSocialPost(html,format,'wordpress');
    return <RichPreview body={post.message} format={post.format}/>;
  };
  if(!blocks.length)return text(body);
  return <div className="b-article-preview">{articleBlocks(body,blocks).map((entry,index)=>
    entry.type==='article' ? <ArticlePreviewBlock key={index} block={entry.data as ArticleBlock}/> :
      <React.Fragment key={index}>{text(socialBlocksToHtml([entry as SocialBlock]))}</React.Fragment>)}</div>;
}
