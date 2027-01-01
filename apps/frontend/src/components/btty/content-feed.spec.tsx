import React from 'react';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {ContentFeed} from './content-feed';
import {PublicationNotifications} from './publication-notifications';

let mockRows:object[]=[];
let mockLoading=false;

jest.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(location.search)}));
jest.mock('next/link',()=>({__esModule:true,default:({children,onClick,href}:any)=>
  <a href={href} onClick={e=>{e.preventDefault();onClick?.();}}>{children}</a>}));
jest.mock('@gitroom/react/helpers/variable.context',()=>({useVariables:()=>({backendUrl:'/api'})}));
jest.mock('@gitroom/helpers/utils/custom.fetch',()=>({useFetch:()=>mockFetch}));
const mockFetch=async()=>({ok:true,json:async()=>({total:0,notifications:[]})});
jest.mock('./api',()=>({useBtty:()=>({}),errorText:()=> 'Подтверждение не получено.',
  useBttyData:(path:string)=>({data:!mockLoading && path?.startsWith('/catalog/posts?')?{rows:mockRows}:undefined,
    loading:mockLoading,reload:jest.fn()})}));
jest.mock('./navigation',()=>({contentSections:{all:'Все публикации'}}));
jest.mock('./catalog',()=>({Catalog:()=>null}));
jest.mock('./home',()=>({CreateControl:()=>null,PlatformBadge:()=>null}));
jest.mock('./post-menu',()=>({PostMenu:()=>null,CardWorkflow:()=>null}));
jest.mock('./case-overview',()=>({articleExcerpt:()=>''}));
jest.mock('./content-board',()=>({ContentBoard:()=>null}));
jest.mock('./social-post-actions',()=>({readLibrary:()=>({templates:[]})}));
jest.mock('./schedule-time',()=>({resolveScheduleTime:()=>undefined}));
jest.mock('./ui',()=>({LoadState:()=>null}));
afterEach(()=>{
  cleanup();
  mockRows=[];
  mockLoading=false;
  localStorage.clear();
});

test('calendar keeps the last month while loading and shows all four counters on a holiday',()=>{
  window.history.replaceState(null,'','/btty/cases?view=day&date=2027-01-02&zone=Europe%2FMoscow');
  mockRows=['FAILED_SAFE','SENT','DRAFT','READY'].map((status,i)=>({id:String(i),status,date:'2027-01-01T10:00:00Z'}));
  const {container,rerender}=render(<ContentFeed/>);
  const calendar=within(container.querySelector('.b-feed-calendar')!);
  const date=(day:number)=>calendar.getByRole('button',{name:day+' января 2027'});
  expect(date(1).querySelectorAll('small')).toHaveLength(4);
  expect(date(8).querySelector('span')?.dataset.holiday).toBe('true');
  expect(date(9).querySelector('span')?.dataset.holiday).toBe('false');
  mockLoading=true;
  fireEvent.click(calendar.getByRole('button',{name:'Следующий месяц'}));
  expect(date(1).querySelectorAll('small')).toHaveLength(4);
  mockLoading=false;
  rerender(<ContentFeed/>);
  expect(calendar.getByRole('button',{name:'23 февраля 2027'}).querySelector('span')?.dataset.holiday).toBe('true');
});

test('a partial delivery opens the correct card and clearing notifications leaves the post in the feed',async()=>{
  mockRows=[{id:'command',contentItemId:'material',status:'UNKNOWN',platformKey:'telegram',
    date:'2026-12-30T21:20:00Z',completedAt:'2026-12-30T21:21:00Z',partialCount:2,
    title:'Проверка',body:'Проверка',format:'text',author:'Автор',media:[],errorCode:'BTTY_UNKNOWN_EXTERNAL_RESULT'}];
  const bell=<PublicationNotifications userId="author" orgId="org" name="Проект"/>;
  render(bell);
  const open=()=>fireEvent.click(screen.getByRole('button',{name:'Уведомления'}));
  open();
  const note=await screen.findByText(/Опубликовано частично · 2 сообщения/);
  expect(note.textContent).toContain('Подтверждение не получено.');
  expect(note.closest('a')?.getAttribute('href')).toContain('date=2026-12-31');
  expect(note.closest('a')?.getAttribute('href')).toContain('dispatch=command');
  fireEvent.click(note);
  expect(screen.queryByRole('dialog')).toBeNull();
  open();
  fireEvent.click(screen.getByRole('button',{name:'Удалить все'}));
  fireEvent.click(within(screen.getByRole('dialog',{name:'Удалить все уведомления?'})).getByText('Удалить все'));
  cleanup();
  window.history.replaceState(null,'','/btty/cases?view=day&date=2026-12-31&zone=Europe%2FMoscow&dispatch=command');
  render(<>{bell}<ContentFeed/></>);
  open();
  expect(await screen.findByText('Нет уведомлений')).toBeTruthy();
  const card=screen.getByRole('article',{name:'Опубликовано частично'});
  expect(card.textContent).toContain('Подтверждение не получено.');
  fireEvent.click(within(card).getByRole('button',{name:'Опубликовано частично'}));
  expect(screen.getByRole('dialog',{name:'Статус публикации'}).textContent).toContain('ID поста: material');
});

test.each([['month','31'],['week','29']])('the sidebar switches %s to the clicked day', (view,day)=>{
  window.history.replaceState(null,'','/btty/cases?view='+view+'&date=2026-12-31&zone=Europe%2FMoscow');
  const {container}=render(<ContentFeed/>);
  const calendar=within(container.querySelector('.b-feed-calendar')!);
  fireEvent.click(calendar.getByRole('button',{name:day+' декабря 2026'}));
  expect(screen.getByRole('button',{name:'День'}).getAttribute('aria-pressed')).toBe('true');
  expect(calendar.getAllByRole('button',{pressed:true})).toHaveLength(1);
  expect(calendar.getByRole('button',{name:day+' декабря 2026',pressed:true})).toBeTruthy();
  expect(new URLSearchParams(location.search).get('date')).toBe('2026-12-'+day);
  expect(new URLSearchParams(location.search).get('view')).toBe('day');
});
