'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { RichPreview } from './content';
import { linkifiedPreviewBody } from './social-preview-body';
import { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';

// MAX feed presentation measured from the owner's reference. Its mobile and
// desktop cards use the same geometry; no Telegram-only header/footer/entities.
export function MaxPreview({body,format='html',media}: {
  body:string;format?:string;media:{id?:string;path:string}[];
}) {
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const html=useMemo(()=>{
    if(!ready)return body;
    const post=formatSocialPost(body,format,'max');
    return linkifiedPreviewBody(post.message,post.format);
  },[body,format,ready]);
  return <section className="b-max-stage" aria-label="Предпросмотр MAX">
    <div className="b-max-label">Max</div>
    {!!(body||media.length)&&<article className="b-max-post" aria-label="Публикация MAX">
      {!!media.length&&<div className="b-max-media" data-count={media.length}>
        {media.map((item,index)=><div className="b-max-media-item" key={item.id||item.path+index}><VideoOrImage loading="lazy" src={item.path} autoplay={false}/></div>)}
      </div>}
      {!!body&&<div className="b-max-body"><RichPreview body={html} format={ready?'html':format}/></div>}
    </article>}
  </section>;
}
