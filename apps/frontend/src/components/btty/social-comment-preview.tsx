import React from 'react';

function CommentText({text}: {text:string}) {
  const parts = text.split(/(?<![\p{L}\p{N}_/#])(#[\p{L}\p{N}_]+)/gu);
  return <>{parts.map((part,index)=>index%2
    ? <span key={index} className="b-comment-hashtag">{part}</span>
    : part)}</>;
}

export function FirstCommentPreview({platform,name,picture,text,date}: {
  platform: 'vk'|'instagram'|'threads';
  name: string;
  picture?: string;
  text?: string;
  date?: string;
}) {
  if (!text?.trim()) return null;
  const avatar = picture
    ? <img className="b-comment-avatar" src={picture} alt=""/>
    : <span className="b-comment-avatar" aria-hidden="true">{name.trim().slice(0,2)}</span>;
  return <div className="b-first-comment-preview" role="group" aria-label="Первый комментарий">
    {avatar}
    {platform==='threads' ? <div className="b-comment-text">{text}</div> :
      <div className="b-comment-body">
        {platform==='vk' && <div className="b-comment-author">{name} · Автор</div>}
        <div className="b-comment-text">
          {platform==='instagram' && <><strong>{name}</strong>{' '}</>}
          <CommentText text={text}/>
        </div>
        <div className="b-comment-actions">
          <span>{date}</span><span>Ответить</span>
          {platform==='vk' && <span>Поделиться</span>}
        </div>
      </div>}
    {platform==='instagram' && <svg className="b-comment-like" viewBox="0 0 24 24" aria-hidden="true">
      <use href="/btty-preview/instagram/icons.svg#ico-preview-inst-like"/>
    </svg>}
  </div>;
}
