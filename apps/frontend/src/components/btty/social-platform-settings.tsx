'use client';
import React,{useEffect,useRef} from 'react';
import {BttyIcon} from './icons';

type Target={platformKey:string;settings?:Record<string,any>};
type Field={key:string;title:string;description:string;platforms:string[]};
// One visible preference per key; apply only to compatible selected revisions.
const fields:Field[]=[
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
export const hasSocialPlatformSettings=(platform:string)=>fields.some(field=>field.platforms.includes(platform));
function Preference({field,targets,onChange}:{field:Field;targets:Target[];onChange:(key:string,platforms:string[],value:boolean)=>void}){
 const input=useRef<HTMLInputElement>(null);
 const values=targets.filter(t=>field.platforms.includes(t.platformKey)).map(t=>t.settings?.[field.key]===true);
 const checked=values.every(Boolean),mixed=values.some(Boolean)&&!checked;
 useEffect(()=>{if(input.current)input.current.indeterminate=mixed;},[mixed]);
 return <label className="b-social-setting-row"><input ref={input} type="checkbox" checked={checked} aria-checked={mixed?'mixed':checked} onChange={event=>onChange(field.key,field.platforms,event.target.checked)}/><span className="b-social-setting-check" aria-hidden="true"><svg viewBox="0 0 16 16"><path d={mixed?'M3 8h10':'m3 8 3 3 7-7'}/></svg></span><span>{field.title}<small>{field.description}</small></span></label>;
}
export function SocialPlatformSettings({targets,disabled,onChange,onClose}:{targets:Target[];disabled?:boolean;onChange:(key:string,platforms:string[],value:boolean)=>void;onClose:()=>void}){
 const rows=fields.filter(field=>targets.some(target=>field.platforms.includes(target.platformKey)));
 if(!rows.length)return null;
 return <section className="b-social-platform-settings" aria-label="Настройки публикации"><header><h5>Настройки</h5><button type="button" className="b-social-settings-close" aria-label="Закрыть настройки" onClick={onClose}><BttyIcon name="editorClose"/></button></header><fieldset disabled={disabled}>{rows.map(field=><Preference key={field.key} field={field} targets={targets} onChange={onChange}/>)}</fieldset></section>;
}
