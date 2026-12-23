import React from 'react';
import {render, screen, fireEvent, cleanup, act} from '@testing-library/react';
import {SocialWorkspaceHeader, SocialHeaderControls} from './social-header';
jest.mock('next/link',()=>({__esModule:true,default:({children,href,...p}:any)=><a href={href} {...p}>{children}</a>}));
jest.mock('@gitroom/frontend/components/layout/set.timezone',()=>({getTimezone:()=> 'UTC'}));
afterEach(()=>{cleanup();jest.useRealTimers();});
test('project avatar/name and live clock replace save/theme controls in the SOCIAL header',()=>{
  jest.useFakeTimers();jest.setSystemTime(new Date('2026-12-23T12:15:00Z'));
  render(<SocialWorkspaceHeader project={{name:'Городские сады'}}/>);
  expect(screen.getByText('Городские сады')).toBeTruthy();
  expect(screen.getByText('ГС')).toBeTruthy();
  expect(screen.getByLabelText('Текущее время').textContent).toBe('12:15');
  act(()=>{jest.advanceTimersByTime(60000)});
  expect(screen.getByLabelText('Текущее время').textContent).toBe('12:16');
  expect(screen.queryByRole('button',{name:'Сохранить черновик'})).toBeNull();
  expect(screen.queryByRole('button',{name:/тему/})).toBeNull();
  expect(screen.getByRole('link',{name:'Закрыть редактор'}).getAttribute('href')).toBe('/btty/cases');
});
test('header controls keep the active mode on collapse and expose the matching icon/action',()=>{
  const mode=jest.fn(),collapse=jest.fn();
  const view=render(<SocialHeaderControls mode="preview" collapsed={false} onMode={mode} onCollapse={collapse}/>);
  expect(screen.getByRole('button',{name:'Предпросмотр'}).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button',{name:'Обсуждение'}));expect(mode).toHaveBeenCalledWith('discussion');
  fireEvent.click(screen.getByRole('button',{name:'Свернуть правую панель'}));expect(collapse).toHaveBeenCalledTimes(1);
  view.rerender(<SocialHeaderControls mode="discussion" collapsed onMode={mode} onCollapse={collapse}/>);
  expect(screen.getByRole('button',{name:'Обсуждение'}).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button',{name:'Развернуть правую панель'}).getAttribute('aria-expanded')).toBe('false');
});
