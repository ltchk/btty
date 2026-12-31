import React from 'react';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {ContentFeed} from './content-feed';

jest.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(location.search)}));
jest.mock('next/link',()=>({__esModule:true,default:({children}:{children:React.ReactNode})=>children}));
jest.mock('@gitroom/react/helpers/variable.context',()=>({useVariables:()=>({backendUrl:'/api'})}));
jest.mock('./api',()=>({useBtty:()=>({}),useBttyData:()=>({data:undefined,loading:false,reload:jest.fn()})}));
jest.mock('./navigation',()=>({contentSections:{all:'Все публикации'}}));
jest.mock('./catalog',()=>({Catalog:()=>null}));
jest.mock('./home',()=>({CreateControl:()=>null,PlatformBadge:()=>null}));
jest.mock('./post-menu',()=>({PostMenu:()=>null,CardWorkflow:()=>null}));
jest.mock('./case-overview',()=>({articleExcerpt:()=>''}));
jest.mock('./content-board',()=>({ContentBoard:()=>null}));
jest.mock('./social-post-actions',()=>({readLibrary:()=>({templates:[]})}));
jest.mock('./schedule-time',()=>({resolveScheduleTime:()=>undefined}));
jest.mock('./ui',()=>({LoadState:()=>null}));
afterEach(cleanup);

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
