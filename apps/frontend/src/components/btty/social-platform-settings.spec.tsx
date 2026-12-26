import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {SocialPlatformSettings} from './social-platform-settings';
afterEach(cleanup);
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
