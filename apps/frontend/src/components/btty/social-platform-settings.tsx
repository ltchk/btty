'use client';
import React,{useEffect,useId,useRef} from 'react';
import {BttyIcon} from './icons';

type Target={platformKey:string;formatKey?:string;settings?:Record<string,any>;clientId?:string;name?:string};
type SettingChange=(key:string,platforms:string[],value:boolean|string)=>void;
type Field={key:string;title:string;description:string;platforms:string[]};
// One visible preference per key; apply only to compatible selected revisions.
const fields:Field[]=[
 {key:'made_with_ai',title:'Отметить как созданное ИИ',description:'Работает для YouTube и Threads',platforms:['youtube','threads']},
 {key:'video_made_with_ai',title:'Отметить как созданное ИИ',description:'Работает только для TikTok',platforms:['tiktok','tiktok-business']},
 {key:'vkontakte_carousel',title:'Карусель',description:'Работает только для VK с фото',platforms:['vk']},
 {key:'photo_to_square',title:'Фото в квадрат',description:'Автоматически добавит поля к фотографии, чтобы сделать их квадратными, работает только для Instagram',platforms:['instagram']},
 {key:'disable_commenting',title:'Отключить комментарии',description:'Работает только для Instagram и VK',platforms:['instagram','vk']},
 {key:'pin',title:'Закрепить',description:'Работает только для Telegram и VK',platforms:['telegram','vk']},
 {key:'mark_as_ads',title:'Рекламный пост',description:'Работает только для ВК',platforms:['vk']},
 {key:'donut_checkbox',title:'VK Donut',description:'Работает только для ВК',platforms:['vk']},
 {key:'is_trial_reel',title:'Пробные публикации Reels',description:'Работает только для Instagram',platforms:['instagram']},
 {key:'disable_sound',title:'Отправить без звука',description:'Работает только для Telegram',platforms:['telegram']},
 {key:'send_in_circle',title:'Отправить в круге',description:'Работает только для Telegram',platforms:['telegram']},
];
const tiktokPlatforms=['tiktok','tiktok-business'];
const tiktokFields:Field[]=[
 {key:'comment',title:'Разрешить комментарий',description:'Работает только для TikTok',platforms:tiktokPlatforms},
 {key:'duet',title:'Разрешить дуэт',description:'Работает только для TikTok',platforms:tiktokPlatforms},
 {key:'stitch',title:'Разрешить сшивание',description:'Работает только для TikTok',platforms:tiktokPlatforms},
];
export const hasSocialPlatformSettings=(platform:string)=>platform==='wordpress'||fields.some(field=>field.platforms.includes(platform));
export const showsSocialPlatformSettings=(target:Target)=>hasSocialPlatformSettings(target.platformKey)&&!(target.formatKey==='story'&&['youtube','wordpress','threads',...tiktokPlatforms].includes(target.platformKey));
// Native DTO defaults only for newly selected TikTok revisions; no music or
// external lookup is enabled. Unknown privacy stays unselected until chosen.
export function socialPlatformDefaults(platform:string):Record<string,any>{
 if(platform==='wordpress')return {type:'posts',status:'publish'};
 return platform==='youtube'?{type:'public'}:tiktokPlatforms.includes(platform)?{comment:true,duet:false,stitch:false,autoAddMusic:'no',brand_content_toggle:false,brand_organic_toggle:false,content_posting_method:'DIRECT_POST'}:{};
}
function Preference({field,targets,onChange}:{field:Field;targets:Target[];onChange:SettingChange}){
 const input=useRef<HTMLInputElement>(null);
 const matching=targets.filter(t=>field.platforms.includes(t.platformKey));
 const values=matching.map(t=>t.settings?.[field.key]===true);
 const platforms=field.platforms.filter(platform=>matching.some(t=>t.platformKey===platform));
 const description=field.key==='made_with_ai'&&platforms.length===1
   ? 'Работает только для '+(platforms[0]==='youtube'?'YouTube':'Threads') : field.description;
 const checked=values.every(Boolean),mixed=values.some(Boolean)&&!checked;
 useEffect(()=>{if(input.current)input.current.indeterminate=mixed;},[mixed]);
 return <label className="b-social-setting-row"><input ref={input} type="checkbox" checked={checked} aria-checked={mixed?'mixed':checked} onChange={event=>onChange(field.key,field.key==='made_with_ai'?platforms:field.platforms,event.target.checked)}/><span className="b-social-setting-check" aria-hidden="true"><svg viewBox="0 0 16 16"><path d={mixed?'M3 8h10':'m3 8 3 3 7-7'}/></svg></span><span>{field.title}<small>{description}</small></span></label>;
}
function YoutubePrivacy({targets,onChange}:{targets:Target[];onChange:SettingChange}){
 const group=useId();
 const values=targets.filter(t=>t.platformKey==='youtube').map(t=>t.settings?.type||'public');
 const current=values.every(v=>v===values[0])?values[0]:undefined;
 return <div className="b-youtube-privacy" role="radiogroup" aria-label="YouTube доступ"><div>YouTube доступ</div>{[['public','Открытый доступ'],['private','Ограниченный доступ'],['unlisted','Доступ по ссылке']].map(([value,label])=><label className="b-social-setting-row" key={value}><input type="radio" name={group} value={value} checked={current===value} onChange={()=>onChange('type',['youtube'],value)}/><span className="b-social-setting-radio" aria-hidden="true"/><span>{label}</span></label>)}</div>;
}
function TiktokPrivacy({targets,onChange}:{targets:Target[];onChange:SettingChange}){
 const group=useId(),values=targets.filter(t=>tiktokPlatforms.includes(t.platformKey)).map(t=>t.settings?.privacy_level);
 const current=values.every(v=>v===values[0])?values[0]:undefined;
 return <div className="b-youtube-privacy" role="radiogroup" aria-label="Статус конфиденциальности TikTok"><div>Статус конфиденциальности TikTok</div>{[['PUBLIC_TO_EVERYONE','Общедоступный для всех'],['MUTUAL_FOLLOW_FRIENDS','Взаимные друзья-подписчики'],['SELF_ONLY','Только для себя']].map(([value,label])=><label className="b-social-setting-row" key={value}><input type="radio" name={group} value={value} checked={current===value} onChange={()=>onChange('privacy_level',tiktokPlatforms,value)}/><span className="b-social-setting-radio" aria-hidden="true"/><span>{label}</span></label>)}</div>;
}
function WordpressSettings({target,onChange}:{target:Target;onChange:(key:string,value:string)=>void}){
 const {title='',type='posts',status='publish'}=target.settings||{};
 return <div className="b-social-wordpress-settings" role="group" aria-label={target.name||'WordPress'}>
   <strong>{target.name||'WordPress'}</strong>
   <label>Заголовок<input value={title} onChange={event=>onChange('title',event.target.value)}/></label>
   <label>Тип материала<select value={type} onChange={event=>onChange('type',event.target.value)}>
     <option value="posts">Запись</option><option value="pages">Страница</option>
     {!['posts','pages'].includes(type)&&<option value={type}>{type}</option>}
   </select></label>
   <label>Статус<select value={status} onChange={event=>onChange('status',event.target.value)}>
     <option value="publish">Опубликовать</option><option value="draft">Черновик</option>
     <option value="pending">На проверку</option><option value="private">Приватная запись</option>
   </select></label>
 </div>;
}
export function SocialPlatformSettings({targets,disabled,onChange,onClose,onAccountChange,children}:{
 targets:Target[];disabled?:boolean;onChange:SettingChange;onClose:()=>void;
 onAccountChange?:(clientId:string,key:string,value:string)=>void;children?:React.ReactNode;
}){
 const visible=targets.filter(showsSocialPlatformSettings);
 const rows=fields.filter(field=>visible.some(target=>field.platforms.includes(target.platformKey)));
 const blogs=visible.filter(t=>t.platformKey==='wordpress');
 if(!rows.length&&!blogs.length&&!children)return null;
 return <section className="b-social-platform-settings" aria-label="Настройки публикации">
   <header><h5>Настройки</h5><button type="button" className="b-social-settings-close" aria-label="Закрыть настройки" onClick={onClose}><BttyIcon name="editorClose"/></button></header>
   <fieldset disabled={disabled}>
     {rows.map(field=><Preference key={field.key} field={field} targets={visible} onChange={onChange}/>)}
     {visible.some(t=>t.platformKey==='youtube')&&<YoutubePrivacy targets={visible} onChange={onChange}/>}
     {visible.some(t=>tiktokPlatforms.includes(t.platformKey))&&<>
       <TiktokPrivacy targets={visible} onChange={onChange}/>
       {tiktokFields.map(field=><Preference key={field.key} field={field} targets={visible} onChange={onChange}/>)}
     </>}
     {blogs.map((target,index)=><WordpressSettings key={target.clientId||index} target={target}
       onChange={(key,value)=>onAccountChange?.(target.clientId!,key,value)}/>)}
     {children}
   </fieldset>
 </section>;
}
