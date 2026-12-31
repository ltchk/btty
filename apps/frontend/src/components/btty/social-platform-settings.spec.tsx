import React from 'react';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {SocialPlatformSettings,socialPlatformDefaults,showsSocialPlatformSettings} from './social-platform-settings';
afterEach(cleanup);

test('a Telegram bot offers silent delivery and lets the user clear unsupported saved flags',()=>{
 const onChange=jest.fn();
 const panel=(settings:Record<string,boolean>)=><SocialPlatformSettings
   targets={[{platformKey:'telegram',telegramBot:true,settings}]} onChange={onChange} onClose={()=>{}}/>;
 const {rerender}=render(panel({}));
 expect(screen.getByRole('checkbox',{name:/Отправить без звука/})).toBeTruthy();
 expect(screen.queryByRole('checkbox',{name:/Закрепить/})).toBeNull();
 expect(screen.getByRole('checkbox',{name:/Отправить в круге/})).toBeTruthy();
 const saved={pin:true,send_in_circle:true};
 rerender(panel(saved));
 for(const [name,key] of [[/Закрепить/,'pin'],[/Отправить в круге/,'send_in_circle']] as const){
   const input=screen.getByRole('checkbox',{name}) as HTMLInputElement;
   expect(input.checked).toBe(true);
   if(key==='pin')expect(input.parentElement?.textContent).toContain('Снимите отметку');
   fireEvent.click(input);
   expect(onChange).toHaveBeenLastCalledWith(key,expect.arrayContaining(['telegram']),false);
 }
 expect(saved).toEqual({pin:true,send_in_circle:true});
});
test('Threads and WordPress use one settings panel and only the selected blog receives its fields',()=>{
 const onChange=jest.fn(),onAccountChange=jest.fn();
 const targets=[{platformKey:'youtube',settings:{made_with_ai:true}},{platformKey:'threads',settings:{}},
   {platformKey:'wordpress',name:'Блог',clientId:'blog',settings:{title:'Пост',type:'posts',status:'draft',tags:[1]}}];
 const {rerender}=render(<SocialPlatformSettings targets={targets} onChange={onChange} onAccountChange={onAccountChange} onClose={()=>{}}/>);
 const panel=screen.getByRole('region',{name:'Настройки публикации'});
 const ai=screen.getByRole('checkbox',{name:/Отметить как созданное ИИ/});
 expect(ai.getAttribute('aria-checked')).toBe('mixed');
 fireEvent.click(ai);
 expect(onChange).toHaveBeenLastCalledWith('made_with_ai',['youtube','threads'],true);
 expect(panel.contains(screen.getByRole('combobox',{name:'Статус'}))).toBe(true);
 expect(panel.querySelector('input:not([type="checkbox"]):not([type="radio"])')).toBeNull();
 fireEvent.change(screen.getByRole('combobox',{name:'Статус'}),{target:{value:'private'}});
 expect(onAccountChange).toHaveBeenLastCalledWith('blog','status','private');
 rerender(<SocialPlatformSettings targets={[targets[1]]} onChange={onChange} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('checkbox',{name:/Отметить как созданное ИИ/}));
 expect(onChange).toHaveBeenLastCalledWith('made_with_ai',['threads'],true);
 expect(screen.queryByRole('textbox',{name:'Заголовок'})).toBeNull();
});
test('WordPress site fields are account-specific and the primary category follows the selection',()=>{
 const site={categories:['Обрезка','Аварийные деревья'],locations:['Одинцово'],geocoderAddress:true,seo:true,postFormats:true};
 const targets=[
   {platformKey:'wordpress',name:'Блог',clientId:'blog',wordpressSite:site,settings:socialPlatformDefaults('wordpress')},
   {platformKey:'wordpress',name:'Другой сайт',clientId:'other',settings:{type:'pages',status:'publish'}},
 ];
 const panel=()=> <SocialPlatformSettings targets={targets} onChange={()=>{}} onClose={()=>{}}
   onAccountChange={(id,key,value)=>{
     const target=targets.find(t=>t.clientId===id)!;
     target.settings={...target.settings,[key]:value};
   }}/>;
 const {rerender}=render(panel());
 const blog=within(screen.getByRole('group',{name:'Блог'}));
 const other=within(screen.getByRole('group',{name:'Другой сайт'}));
 const field=(name:string)=>blog.getByRole('combobox',{name});
 expect(field('Тип материала')).toHaveProperty('value','posts');
 expect(field('Статус')).toHaveProperty('value','draft');
 expect(other.getByRole('combobox',{name:'Статус'})).toHaveProperty('value','publish');
 expect(other.queryByRole('textbox')).toBeNull();
 expect(other.queryByRole('checkbox')).toBeNull();
 const toggle=blog.getByRole('button',{name:'Рубрики'});
 expect(toggle.getAttribute('aria-expanded')).toBe('false');
 fireEvent.click(toggle);
 fireEvent.click(blog.getByRole('checkbox',{name:'Обрезка'}));
 rerender(panel());
 const search=blog.getByRole('searchbox',{name:'Поиск по рубрикам'});
 fireEvent.change(search,{target:{value:'ДЕРЕВ'}});
 expect(blog.queryByRole('checkbox',{name:'Обрезка'})).toBeNull();
 fireEvent.click(blog.getByRole('checkbox',{name:'Аварийные деревья'}));
 rerender(panel());
 fireEvent.keyDown(search,{key:'Escape'});
 expect(toggle.textContent).toBe('Обрезка, Аварийные деревья');
 expect(document.activeElement).toBe(toggle);
 fireEvent.change(field('Основная рубрика'),{target:{value:'Аварийные деревья'}});
 rerender(panel());
 expect(field('Основная рубрика')).toHaveProperty('value','Аварийные деревья');
 fireEvent.click(toggle);
 fireEvent.click(blog.getByRole('checkbox',{name:'Аварийные деревья'}));
 rerender(panel());
 expect(field('Основная рубрика')).toHaveProperty('value','Обрезка');
 expect(targets[0].settings.bttyWordpress).toMatchObject({categories:['Обрезка'],primaryCategory:'Обрезка'});
 fireEvent.change(field('Тип материала'),{target:{value:'pages'}});
 rerender(panel());
 expect(blog.queryByRole('checkbox')).toBeNull();
 expect(blog.queryByRole('combobox',{name:'Формат'})).toBeNull();
 expect(blog.getByRole('textbox',{name:'Адрес для геокодера'})).toBeTruthy();
 expect(targets[1].settings).toEqual({type:'pages',status:'publish'});
});
test('selected networks contribute a deduplicated union; shared changes target only compatible revisions',()=>{
 const onChange=jest.fn(),onClose=jest.fn();
 const targets=[{platformKey:'vk',settings:{pin:false}},{platformKey:'telegram',settings:{pin:true}},{platformKey:'telegram',settings:{pin:true}},{platformKey:'instagram',settings:{}}];
 const {rerender}=render(<SocialPlatformSettings targets={targets} onChange={onChange} onClose={onClose}/>);
 expect(screen.getAllByRole('checkbox')).toHaveLength(9);
 const pin=screen.getByRole('checkbox',{name:/Закрепить/}) as HTMLInputElement;
 expect(pin.indeterminate).toBe(true);expect(pin.getAttribute('aria-checked')).toBe('mixed');
 fireEvent.click(pin);expect(onChange).toHaveBeenLastCalledWith('pin',['telegram','vk'],true);
 fireEvent.click(screen.getByRole('checkbox',{name:/Отправить без звука/}));expect(onChange).toHaveBeenLastCalledWith('disable_sound',['telegram'],true);
 fireEvent.click(screen.getByRole('button',{name:'Закрыть настройки'}));expect(onClose).toHaveBeenCalledTimes(1);
 rerender(<SocialPlatformSettings targets={[targets[0]]} onChange={onChange} onClose={onClose}/>);
 expect(screen.getAllByRole('checkbox')).toHaveLength(5);expect(screen.queryByRole('checkbox',{name:/Отправить без звука/})).toBeNull();
});

test('TikTok uses native privacy/AI/interaction keys without overwriting existing provider settings',()=>{
 const targets=[{platformKey:'tiktok',formatKey:'post',settings:{privacy_level:'SELF_ONLY',comment:true,duet:false,title:'Сохранить',custom:'keep'}},{platformKey:'telegram',settings:{pin:true}}],before=JSON.stringify(targets),onChange=jest.fn();
 render(<SocialPlatformSettings targets={targets} onChange={onChange} onClose={()=>{}}/>);
 expect((screen.getByRole('radio',{name:'Только для себя'}) as HTMLInputElement).checked).toBe(true);
 fireEvent.click(screen.getByRole('radio',{name:'Взаимные друзья-подписчики'}));expect(onChange).toHaveBeenLastCalledWith('privacy_level',['tiktok','tiktok-business'],'MUTUAL_FOLLOW_FRIENDS');
 fireEvent.click(screen.getByRole('checkbox',{name:/Разрешить дуэт/}));expect(onChange).toHaveBeenLastCalledWith('duet',['tiktok','tiktok-business'],true);
 fireEvent.click(screen.getByRole('checkbox',{name:/Отметить как созданное ИИ/}));expect(onChange).toHaveBeenLastCalledWith('video_made_with_ai',['tiktok','tiktok-business'],true);
 expect(JSON.stringify(targets)).toBe(before);
});
test('TikTok Story hides settings; mixed native privacy stays unselected and read-only is respected',()=>{
 const targets=[{platformKey:'tiktok',formatKey:'story',settings:{privacy_level:'SELF_ONLY',stitch:true}}];
 expect(showsSocialPlatformSettings(targets[0])).toBe(false);
 const {rerender}=render(<SocialPlatformSettings targets={targets} onChange={()=>{}} onClose={()=>{}}/>);
 expect(screen.queryByRole('radiogroup')).toBeNull();
 rerender(<SocialPlatformSettings disabled targets={[{...targets[0],formatKey:'short_video'},{platformKey:'tiktok-business',settings:{privacy_level:'PUBLIC_TO_EVERYONE'}}]} onChange={()=>{}} onClose={()=>{}}/>);
 expect(screen.getAllByRole('radio').every(e=>!(e as HTMLInputElement).checked)).toBe(true);
 expect(screen.getByRole('checkbox',{name:/Разрешить сшивание/}).closest('fieldset')?.disabled).toBe(true);
 expect(targets[0].settings.stitch).toBe(true);
});
test('native defaults are independent, keep music off and do not assume public privacy',()=>{
 const one=socialPlatformDefaults('tiktok'),two=socialPlatformDefaults('tiktok-business');
 expect(one).toEqual({comment:true,duet:false,stitch:false,autoAddMusic:'no',brand_content_toggle:false,brand_organic_toggle:false,content_posting_method:'DIRECT_POST'});
 one.comment=false;expect(two.comment).toBe(true);expect(two.privacy_level).toBeUndefined();
 expect(socialPlatformDefaults('youtube')).toEqual({type:'public'});expect(socialPlatformDefaults('telegram')).toEqual({});
});
test('read-only disables preferences but the panel can be closed without changing revision data',()=>{
 const onChange=jest.fn(),onClose=jest.fn();
 render(<SocialPlatformSettings targets={[{platformKey:'telegram',settings:{pin:true}}]} disabled onChange={onChange} onClose={onClose}/>);
 expect((screen.getByRole('checkbox',{name:/Закрепить/}) as HTMLInputElement).checked).toBe(true);
 expect(screen.getByRole('checkbox',{name:/Закрепить/}).closest('fieldset')?.disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Закрыть настройки'}));expect(onClose).toHaveBeenCalled();expect(onChange).not.toHaveBeenCalled();
});

test('YouTube privacy and AI metadata use native keys and target only selected YouTube revisions',()=>{
 const onChange=jest.fn();
 const targets=[{platformKey:'youtube',formatKey:'post',settings:{type:'private',title:'Первое',tags:[{label:'Тег',value:'Тег'}]}},{platformKey:'youtube',formatKey:'short_video',settings:{type:'unlisted',title:'Второе'}},{platformKey:'telegram',settings:{pin:true}}];
 const before=JSON.stringify(targets);
 render(<SocialPlatformSettings targets={targets} onChange={onChange} onClose={()=>{}}/>);
 expect(screen.getAllByRole('radio').every(e=>!(e as HTMLInputElement).checked)).toBe(true);
 fireEvent.click(screen.getByRole('radio',{name:'Открытый доступ'}));
 expect(onChange).toHaveBeenLastCalledWith('type',['youtube'],'public');
 fireEvent.click(screen.getByRole('checkbox',{name:/Отметить как созданное ИИ/}));
 expect(onChange).toHaveBeenLastCalledWith('made_with_ai',['youtube'],true);
 expect(JSON.stringify(targets)).toBe(before);
});
test('Story hides YouTube settings without erasing them; other selected platform preferences remain',()=>{
 const youtube={platformKey:'youtube',formatKey:'story',settings:{type:'private',title:'Сохранённое название',made_with_ai:true}};
 const {rerender}=render(<SocialPlatformSettings targets={[youtube,{platformKey:'telegram',settings:{}}]} onChange={()=>{}} onClose={()=>{}}/>);
 expect(screen.queryByRole('radiogroup',{name:'YouTube доступ'})).toBeNull();
 expect(screen.getByRole('checkbox',{name:/Отправить без звука/})).toBeTruthy();
 rerender(<SocialPlatformSettings targets={[{...youtube,formatKey:'short_video'}]} onChange={()=>{}} onClose={()=>{}}/>);
 expect((screen.getByRole('radio',{name:'Ограниченный доступ'}) as HTMLInputElement).checked).toBe(true);
 expect((screen.getByRole('checkbox',{name:/Отметить как созданное ИИ/}) as HTMLInputElement).checked).toBe(true);
 expect(youtube.settings.title).toBe('Сохранённое название');
});
