'use client';
import React from 'react';

// Preferences belong to the active SOCIAL revision and go through the existing
// protected save/approval hash. This UI grants no provider/dispatch capability.
const fields:Record<string,[string,string,string][]>={
 telegram:[['pin','Закрепить','Работает только для Telegram и VK'],['disable_sound','Отправить без звука','Работает только для Telegram'],['send_in_circle','Отправить в круге','Работает только для Telegram']],
 vk:[['vkontakte_carousel','Карусель','Работает только для VK с фото'],['disable_commenting','Отключить комментарии','Работает только для Instagram и VK'],['pin','Закрепить','Работает только для Telegram и VK'],['mark_as_ads','Рекламный пост','Работает только для ВК'],['donut_checkbox','VK Donut','Работает только для ВК']],
 instagram:[['photo_to_square','Фото в квадрат','Автоматически добавит поля к фотографии, чтобы сделать их квадратными, работает только для Instagram'],['disable_commenting','Отключить комментарии','Работает только для Instagram и VK'],['is_trial_reel','Пробные публикации Reels','Работает только для Instagram']],
};
export const hasSocialPlatformSettings=(platform:string)=>Object.prototype.hasOwnProperty.call(fields,platform);
export function SocialPlatformSettings({platform,settings={},disabled,onChange}:{platform:string;settings?:Record<string,any>;disabled?:boolean;onChange:(settings:Record<string,any>)=>void}){
 const rows=fields[platform];
 if(!rows)return null;
 return <section className="b-social-platform-settings" aria-label="Настройки публикации"><h3>Настройки</h3><fieldset disabled={disabled}>{rows.map(([key,title,description])=><label key={key} className="b-social-setting-row"><input type="checkbox" checked={settings[key]===true} onChange={event=>onChange({...settings,[key]:event.target.checked})}/><span className="b-social-setting-check" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7"/></svg></span><span>{title}<small>{description}</small></span></label>)}</fieldset></section>;
}
