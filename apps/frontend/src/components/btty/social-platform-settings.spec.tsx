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
