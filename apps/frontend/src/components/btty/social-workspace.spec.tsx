import React from 'react';
import {render, screen, fireEvent, cleanup, waitFor, within} from '@testing-library/react';
import {SocialEditor} from './content-editor';
import {sameSocialMedia} from './social-workspace';
import {readSocialVersions} from './social-versions';
import {hashtagCount,typographPost} from './social-post-tools';

const mockAccounts = [
  {integrationId:'tg-one', platformKey:'telegram',name:'Редакция',status:'VERIFIED',formats:['post','story','short_video']},
  {integrationId:'tg-two', platformKey:'telegram',name:'Новости',status:'VERIFIED',formats:['post']},
];
let mockRole = 'ADMIN';
let mockLoaded: any;
const mockRequest = jest.fn();
jest.mock('next/link', () => ({__esModule:true,default:({children,href,...p}:any)=><a href={href} {...p}>{children}</a>}));
jest.mock('next/navigation', () => ({useRouter:()=>({push:jest.fn(),refresh:jest.fn()})}));
jest.mock('@gitroom/react/helpers/variable.context', () => ({useVariables:()=>({backendUrl:'/api'})}));
jest.mock('./api', () => ({useBtty:()=>({request:mockRequest,run:async(fn:any)=>fn(),busy:false,role:mockRole}),useBttyData:(path:string)=>({data:path === '/content/capabilities' ? mockAccounts : path === '/content/loaded-social' ? mockLoaded : undefined,loading:false,error:'',reload:jest.fn()})}));
jest.mock('./ui', () => ({
  ...jest.requireActual('./ui'),
  Action:({children,secondary,loading,...p}:any)=><button {...p}>{children}</button>,
  WriteOnly:({children}:any)=>mockRole === 'ADMIN' ? children : null,
  LoadState:()=>null,
}));
jest.mock('./native-locale', () => ({BttyNativeLocale:({children}:any)=>children}));
jest.mock('./account-avatar', () => ({AccountAvatar:({name}:any)=><span>{name.slice(0,1)}</span>}));
jest.mock('@gitroom/frontend/components/new-launch/store', () => ({useLaunchStore:(select:any)=>select({locked:false})}));
jest.mock('@gitroom/frontend/components/new-launch/providers/show.all.providers', () => ({Providers:[]}));
jest.mock('@gitroom/frontend/components/new-launch/providers/high.order.provider', () => ({getProviderSettingsMeta:()=>({maximumCharacters:4096})}));
jest.mock('@gitroom/frontend/components/launches/helpers/use.integration', () => ({IntegrationContext:require('react').createContext({})}));
jest.mock('@gitroom/frontend/components/launches/general.preview.component', () => ({GeneralPreviewComponent:()=> {
  const context=require('react').useContext(require('@gitroom/frontend/components/launches/helpers/use.integration').IntegrationContext);
  return <div data-testid="live-preview">{context.integration.name}:{context.value[0].content}</div>;
}}));
jest.mock('@gitroom/react/helpers/video.or.image', () => ({VideoOrImage:({src}:any)=><img src={src} alt="Медиа"/>}));
jest.mock('@gitroom/frontend/components/new-launch/editor', () => ({Editor:({value,onChange,pictures,setImages,readOnly,textEditor,mediaActions,informationOverride}:any)=>{
  // Match Tiptap's initial-content lifecycle: a changed value prop alone does
  // not replace its document. This catches hydration hidden by controlled mocks.
  const [document, setDocument] = require('react').useState(value);
  const editor = textEditor?.({onFiles:()=>{},registerCommands:()=>{}});
  require('react').useEffect(()=>setDocument(value),[editor?.key,!!editor]);
  // Native media callbacks may retain the closure from before a text/settings
  // update. They must still address the same version by its stable key.
  const retainedMediaChange = require('react').useRef(setImages).current;
  require('react').useEffect(()=>setImages(pictures.map((m:any)=>({...m,chosen:false,selected:false}))),[]);
  return <div>
    {editor && <textarea aria-label="Текст публикации" value={document} readOnly={readOnly} onChange={e=>{setDocument(e.target.value);onChange(e.target.value);}}/>}
    {mediaActions?.({upload:()=>{},paste:async()=>{}})}{informationOverride}
    <span data-testid="media-count">{pictures.length}</span>
    <output data-testid="annotation-warnings">{JSON.stringify(editor?.props.limitWarnings||[])}</output>
    <button type="button" disabled={readOnly} onClick={()=>retainedMediaChange([...pictures,{id:'native-media-'+pictures.length,path:'/sample.jpg'}])}>Добавить тестовое фото</button>
  </div>;
}}));
const version=(index=1)=>within(screen.getByRole('region',{name:'Версия поста '+index}));
const text=(index=1)=>version(index).getByLabelText('Текст публикации') as HTMLTextAreaElement;
const pick=(name:string,index=1)=>fireEvent.click(version(index).getByRole('button',{name:'Аккаунт: '+name,exact:true}));
const add=()=>fireEvent.click(screen.getByRole('button',{name:'Версия поста',exact:true}));
const body=(value:string,index=1)=>fireEvent.change(text(index),{target:{value}});
const visibleLimitMessages=()=>Array.from(document.querySelectorAll('.b-social-text-limit-messages > p')).map(e=>e.textContent);
const accountDescription=(name:string)=>(version().getByRole('button',{name:'Аккаунт: '+name,exact:true}).getAttribute('aria-describedby')||'').split(' ').map(id=>document.getElementById(id)?.textContent).filter(Boolean);
beforeEach(()=>{
  globalThis.ResizeObserver=class {observe(){} unobserve(){} disconnect(){}} as any;
  Object.defineProperty(globalThis.crypto,'randomUUID',{configurable:true,value:()=>Math.random().toString(36)});
  mockLoaded=undefined;
  mockRequest.mockResolvedValue({});
});
afterEach(()=>{cleanup();mockRole='ADMIN';mockRequest.mockReset();});

test('the footer and annotations follow only the channels in their editor',()=>{
 render(<SocialEditor/>);body('а'.repeat(5000));pick('Редакция');pick('Новости');
 const message='Вы превысили максимальную длину текста для Telegram. Лишних символов — 904.';
 expect(visibleLimitMessages()).toEqual([message]);
 expect(accountDescription('Редакция')).toContain(message);
 expect(accountDescription('Новости')).toContain(message);
 expect(JSON.parse(version().getByTestId('annotation-warnings').textContent!)).toHaveLength(2);
 pick('Новости');add();pick('Новости',2);
 body('а'.repeat(490));
 expect(visibleLimitMessages()).toEqual([message]);
 expect(accountDescription('Редакция')).not.toContain(message);
 expect(text(2).value).toHaveLength(5000);
 expect(JSON.parse(version().getByTestId('annotation-warnings').textContent!)).toEqual([]);
 expect(JSON.parse(version(2).getByTestId('annotation-warnings').textContent!)).toHaveLength(1);
 body('а'.repeat(4000),2);
 expect(visibleLimitMessages()).toEqual([]);
 expect(mockRequest).not.toHaveBeenCalled();
});

test('select all transfers channels into this version and clearing it does not restore old selections',()=>{
 render(<SocialEditor/>);body('Текст');pick('Новости');
 const all=version().getByRole('checkbox',{name:'Все'});
 expect(all).toHaveProperty('checked',false);
 fireEvent.click(all);
 expect(all).toHaveProperty('checked',true);
 expect([...document.querySelectorAll('.b-telegram-channel')].map(e=>e.textContent)).toEqual(['Новости','Редакция']);
 pick('Редакция');add();
 fireEvent.click(version(2).getByRole('checkbox',{name:'Все'}));
 expect(version(2).getByRole('checkbox',{name:'Все'})).toHaveProperty('checked',true);
 expect(version(2).getByRole('button',{name:'Аккаунт: Новости'}).getAttribute('aria-pressed')).toBe('true');
 expect([...document.querySelectorAll('.b-telegram-channel')].map(e=>e.textContent)).toEqual(['Редакция','Новости']);
 expect(version().getByRole('button',{name:'Аккаунт: Новости'}).getAttribute('aria-pressed')).toBe('false');
 fireEvent.mouseEnter(version(2).getByRole('button',{name:'Аккаунт: Новости'}).parentElement!);
 expect(screen.getByRole('tooltip').textContent).toBe('Новости');
 fireEvent.mouseLeave(version(2).getByRole('button',{name:'Аккаунт: Новости'}).parentElement!);
 fireEvent.click(version(2).getByRole('checkbox',{name:'Все'}));
 expect(document.querySelectorAll('.b-social-preview-item')).toHaveLength(0);
 expect(version().getByRole('button',{name:'Аккаунт: Новости'}).getAttribute('aria-pressed')).toBe('false');
 expect(text().value).toBe('Текст');
 expect(text(2).value).toBe('Текст');
});

test('the account tooltip shows only its full name even when it has a warning',()=>{
 render(<SocialEditor/>);body('а'.repeat(5000));pick('Новости');
 const account=version().getByRole('button',{name:'Аккаунт: Новости'});
 fireEvent.mouseEnter(account);
 expect(screen.getByRole('tooltip').textContent).toBe('Новости');
 expect(accountDescription('Новости')[0]).toContain('904');
 fireEvent.mouseLeave(account);
 expect(screen.queryByRole('tooltip')).toBeNull();
 fireEvent.focus(account);
 expect(screen.getByRole('tooltip').textContent).toBe('Новости');
 fireEvent.keyDown(account,{key:'Escape'});
 expect(screen.queryByRole('tooltip')).toBeNull();
});

test('one editor serves several accounts and the right column follows selection order',()=>{
 render(<SocialEditor/>);
 const input=text();body('Общий текст');pick('Новости');pick('Редакция');
 expect(text()).toBe(input);
 expect(screen.queryAllByRole('tab')).toHaveLength(0);
 expect(screen.queryByRole('tablist')).toBeNull();
 const cards=()=>[...document.querySelectorAll('.b-telegram-post')].map(e=>[e.querySelector('header')?.textContent,e.querySelector('.b-preview')?.textContent]);
 expect(cards()).toEqual([['Новости','Общий текст'],['Редакция','Общий текст']]);
 body('Изменённый текст');
 expect(cards()).toEqual([['Новости','Изменённый текст'],['Редакция','Изменённый текст']]);
 pick('Новости');
 expect(cards()).toEqual([['Редакция','Изменённый текст']]);
 expect(text()).toBe(input);
});

test('adding a version keeps the scroll position and moving a channel preserves both drafts',()=>{
 render(<SocialEditor/>);pick('Редакция');body('Первый текст');
 fireEvent.click(version().getByRole('button',{name:'Добавить тестовое фото'}));
 const scroll = jest.fn();
 const previous = HTMLElement.prototype.scrollIntoView;
 HTMLElement.prototype.scrollIntoView = scroll;
 try { add(); } finally { HTMLElement.prototype.scrollIntoView = previous; }
 expect(scroll).not.toHaveBeenCalled();
 expect(text(2).value).toBe('Первый текст');
 expect(version(2).getByTestId('media-count').textContent).toBe('1');
 expect(version(2).getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('false');
 expect(document.querySelectorAll('.b-social-preview-frame')).toHaveLength(1);
 pick('Редакция',2);body('Другая версия',2);
 fireEvent.click(version(2).getByRole('button',{name:'Добавить тестовое фото'}));
 expect(text().value).toBe('Первый текст');
 expect(version().getByTestId('media-count').textContent).toBe('1');
 expect(version(2).getByTestId('media-count').textContent).toBe('2');
 expect([...document.querySelectorAll('.b-telegram-body')].map(e=>e.textContent)).toEqual(['Другая версия']);
 expect(version().getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('false');
 pick('Редакция');
 expect([...document.querySelectorAll('.b-telegram-body')].map(e=>e.textContent)).toEqual(['Первый текст']);
 expect(text(2).value).toBe('Другая версия');
 expect(mockRequest).not.toHaveBeenCalled();
});

test('format and settings are scoped to a version',()=>{
 render(<SocialEditor/>);pick('Редакция');body('Содержание');
 fireEvent.click(version().getByRole('button',{name:'Добавить тестовое фото'}));
 add();pick('Новости',2);
 fireEvent.click(version().getByRole('button',{name:'Story',exact:true}));
 expect(version().queryByLabelText('Текст публикации')).toBeNull();
 expect(version().getByRole('button',{name:'Загрузить'})).toBeTruthy();
 expect(document.querySelector('.b-story-caption')).toBeNull();
 expect(version().getByTestId('media-count').textContent).toBe('1');
 expect(version(2).getByRole('button',{name:'Story — не поддерживается аккаунтом'})).toHaveProperty('disabled',false);
 expect(version(2).getByRole('button',{name:'Post'}).getAttribute('aria-pressed')).toBe('true');
 expect([...document.querySelectorAll('.b-social-preview-frame')].map(e=>e.getAttribute('data-format'))).toEqual(['story','post']);
 fireEvent.click(version().getByRole('button',{name:'Post'}));
 expect(text().value).toBe('Содержание');
});

test('duplicate inserts an independent copy of the chosen version below it without moving channels',()=>{
 render(<SocialEditor/>);pick('Редакция');body('Первый текст');
 expect(screen.queryByRole('button',{name:'Дублировать версию 1'})).toBeNull();
 fireEvent.click(version().getByRole('button',{name:'Добавить тестовое фото'}));
 add();pick('Новости',2);body('История',2);
 fireEvent.click(version(2).getByRole('button',{name:/Story/}));
 const story=version(2).getByRole('button',{name:'Загрузить'});
 fireEvent.click(version().getByRole('button',{name:'Дублировать версию 1'}));
 expect(text(2).value).toBe('Первый текст');
 expect(version(3).getByRole('button',{name:'Загрузить'})).toBe(story);
 expect(version(2).getByRole('button',{name:'Post'}).getAttribute('aria-pressed')).toBe('true');
 expect(version(2).getByTestId('media-count').textContent).toBe('1');
 expect(version(2).getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('false');
 expect(version().getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('true');
 body('Копия',2);
 fireEvent.click(version(2).getByRole('button',{name:'Добавить тестовое фото'}));
 expect(text().value).toBe('Первый текст');
 expect(version().getByTestId('media-count').textContent).toBe('1');
 expect(version(3).queryByLabelText('Текст публикации')).toBeNull();
 expect(document.querySelectorAll('.b-social-preview-frame')).toHaveLength(2);
 fireEvent.click(version(3).getByRole('button',{name:'Дублировать версию 3'}));
 expect(version(4).getByRole('button',{name:'Story'}).getAttribute('aria-pressed')).toBe('true');
 fireEvent.click(version(4).getByRole('button',{name:'Post'}));
 expect(text(4).value).toBe('История');
});

test('removing a version is immediate and leaves the other editor mounted',()=>{
 render(<SocialEditor/>);pick('Редакция');body('Первый');add();pick('Новости',2);body('Второй',2);
 const second=text(2);
 fireEvent.click(version().getByRole('button',{name:'Удалить версию 1'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(screen.queryByRole('button',{name:'Удалить версию 1'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Дублировать версию 1'})).toBeNull();
 expect(text()).toBe(second);
 expect(text().value).toBe('Второй');
 expect(document.querySelectorAll('.b-social-preview-frame')).toHaveLength(1);
 expect(version().getByRole('button',{name:'Аккаунт: Редакция'})).toHaveProperty('disabled',false);
});

test('read-only role can inspect versions but cannot alter recipients/content/formats',()=>{
  mockRole='USER';render(<SocialEditor/>);
  expect(version().getByRole('checkbox',{name:'Все'})).toHaveProperty('disabled',true);
  expect((screen.getByRole('button',{name:'Аккаунт: Редакция'}) as HTMLButtonElement).disabled).toBe(true);
  expect(text().readOnly).toBe(true);
  expect((screen.getByRole('button',{name:'Post',exact:true}) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByRole('button',{name:'В черновик'})).toBeNull();
  expect(mockRequest).not.toHaveBeenCalled();
});

test('draft with no accounts uses only BTTY content API, without fabricated WordPress/MASTER targets',async()=>{
  let saved:any;
  mockRequest.mockImplementation(async(path:string,method='GET',body:any)=>{
    if(method==='POST' && path==='/content') return {id:'new-social'};
    if(method==='PATCH'){saved=body;return {};}
    return {id:'new-social',type:'SOCIAL',version:saved?2:1,publications:[]};
  });
  render(<SocialEditor/>);
  expect(screen.queryByLabelText('Название материала')).toBeNull();
  fireEvent.change(text(),{target:{value:'Свободный черновик'}});
  fireEvent.click(screen.getByRole('button',{name:'В черновик',exact:true}));
  await waitFor(()=>expect(saved?.common.body).toBe('Свободный черновик'));
  expect(saved.destinations).toEqual([]);
  expect(mockRequest.mock.calls.some(([path])=>!path.startsWith('/content'))).toBe(false);
  expect(mockRequest.mock.calls.find(([path,method])=>path==='/content' && method==='POST')?.[2]).toEqual({type:'SOCIAL',format:'post',title:'Свободный черновик'});
});


test('multiple drafts without channels keep their order, media and format across saves and reopening',async()=>{
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(method==='POST' && path==='/content')return {id:'new-social'};
   if(method==='POST' && path.endsWith('/assets'))return {revision:{id:'frozen-'+data.mediaId,mime:'image/jpeg'}};
   if(method==='PATCH'){saved=data;return {};}
   return {id:'new-social',type:'SOCIAL',version:saved?2:1,formatKey:saved?.format,title:'Черновик',
     common:{content:saved?.common},publications:(saved?.destinations||[]).map((d:any)=>({...d,kind:'STANDALONE',id:d.clientId,content:d.overrides})).reverse()};
 });
 render(<SocialEditor/>);body('Первый');add();body('История',2);
 fireEvent.click(version(2).getByRole('button',{name:'Story'}));
 fireEvent.click(version(2).getByRole('button',{name:'Добавить тестовое фото'}));
 add();fireEvent.click(version(3).getByRole('button',{name:'Post'}));body('Третий',3);
 const save=async()=>{
   fireEvent.click(screen.getByRole('button',{name:'В черновик'}));
   await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 };
 await save();
 expect(saved.common.body).toBe('Первый');
 expect(saved.destinations.map((d:any)=>[d.platformKey,d.integrationId,d.overrides.body]))
   .toEqual([[null,null,'История'],[null,null,'Третий']]);
 expect(mockRequest.mock.calls.filter(([p,m])=>p.endsWith('/assets')&&m==='POST')).toHaveLength(1);
 const ids=saved.destinations.map((d:any)=>d.clientId);
 cleanup();mockLoaded=await mockRequest('/content/new-social');
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(text(3).value).toBe('Третий'));
 expect(text().value).toBe('Первый');
 expect(version(2).queryByLabelText('Текст публикации')).toBeNull();
 expect(version(2).getByRole('button',{name:'Story'}).getAttribute('aria-pressed')).toBe('true');
 expect(version(2).getByTestId('media-count').textContent).toBe('1');
 expect(version(3).getByTestId('media-count').textContent).toBe('1');
 expect(document.querySelectorAll('.b-social-preview-item')).toHaveLength(0);
 fireEvent.click(version(2).getByRole('button',{name:'Post'}));
 expect(text(2).value).toBe('История');
 fireEvent.click(version(2).getByRole('button',{name:'Story'}));
 body('Продолжение',3);await save();
 expect(saved.destinations.map((d:any)=>d.clientId)).toEqual(ids);
 pick('Редакция');await save();
 expect(saved.destinations.map((d:any)=>d.integrationId)).toEqual(['tg-one',null]);
 expect(saved.common.body).toBe('История');
 expect(saved.destinations[1].overrides.body).toBe('Продолжение');
 cleanup();mockLoaded=await mockRequest('/content/new-social');
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(text(3).value).toBe('Продолжение'));
 expect(text().value).toBe('Первый');
 fireEvent.click(version(2).getByRole('button',{name:'Post'}));
 expect(text(2).value).toBe('История');
 expect(document.querySelectorAll('.b-social-preview-item')).toHaveLength(1);
});

test('Story saves its media without the original post text and restores the post on return',async()=>{
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(method==='POST' && path==='/content')return {id:'new-social'};
   if(method==='POST' && path.endsWith('/assets'))return {revision:{id:'photo',mime:'image/jpeg'}};
   if(method==='PATCH'){saved=data;return {};}
   return {id:'new-social',type:'SOCIAL',version:saved?2:1,formatKey:saved?.format,title:'Черновик',
     common:{content:saved?.common},publications:(saved?.destinations||[]).map((d:any)=>({...d,kind:'STANDALONE',id:d.clientId,content:d.overrides})).reverse()};
 });
 render(<SocialEditor/>);pick('Редакция');body('Текст #сад https://example.org/');
 expect(version().getByRole('region',{name:'Превью ссылки'})).toBeTruthy();
 fireEvent.click(version().getByRole('button',{name:'Написать первый комментарий'}));
 fireEvent.change(version().getByRole('textbox',{name:'Первый комментарий'}),{target:{value:'Комментарий'}});
 fireEvent.click(version().getByRole('button',{name:'Добавить геопозицию'}));
 fireEvent.change(version().getByRole('textbox',{name:'Геопозиция'}),{target:{value:'Москва'}});
 fireEvent.click(version().getByRole('button',{name:'Добавить тестовое фото'}));
 fireEvent.click(version().getByRole('button',{name:'Story'}));
 expect(version().queryByRole('textbox')).toBeNull();
 expect(version().queryByRole('region',{name:'Превью ссылки'})).toBeNull();
 expect(version().queryByLabelText('Хэштегов: 1')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'В черновик'}));
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 expect(saved.destinations.map((d:any)=>[d.integrationId,d.overrides.body])).toEqual([[null,'Текст #сад https://example.org/'],['tg-one','']]);
 cleanup();mockLoaded=await mockRequest('/content/new-social');
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(version().getByRole('button',{name:'Загрузить'})).toBeTruthy());
 expect(screen.queryByRole('region',{name:'Версия поста 2'})).toBeNull();
 fireEvent.click(version().getByRole('button',{name:'Post'}));
 expect(text().value).toBe('Текст #сад https://example.org/');
 expect(version().getByRole('region',{name:'Превью ссылки'})).toBeTruthy();
 expect(version().getByLabelText('Хэштегов: 1')).toBeTruthy();
 expect(version().getByRole('textbox',{name:'Первый комментарий'})).toHaveProperty('value','Комментарий');
 expect(version().getByRole('textbox',{name:'Геопозиция'})).toHaveProperty('value','Москва');
 fireEvent.click(version().getByRole('button',{name:'Удалить поле «Первый комментарий»'}));
 expect(version().queryByRole('textbox',{name:'Первый комментарий'})).toBeNull();
});

test('hashtags and typography preserve links and code',()=>{
 expect(hashtagCount('#сад #дерево_1 #Tree3 https://example.org/#link #')).toBe(3);
 expect(typographPost('<p>"Лес" - это... <code>"тест"</code> <a href="https://example.org/">"ссылка"</a></p>'))
   .toBe('<p>«Лес» — это… <code>"тест"</code> <a href="https://example.org/">"ссылка"</a></p>');
});

test('save and reopen keep group order, even when both editors have identical text',async()=>{
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(method==='POST' && path==='/content')return {id:'new-social'};
   if(method==='PATCH'){saved=data;return {};}
   return {id:'new-social',type:'SOCIAL',version:saved?2:1,formatKey:'post',title:'Текст',
     common:{content:saved?.common},publications:(saved?.destinations||[]).map((d:any)=>({...d,kind:'STANDALONE',id:d.clientId,content:d.overrides})).reverse()};
 });
 render(<SocialEditor/>);body('Текст');pick('Новости');pick('Редакция');add();pick('Новости',2);
 fireEvent.click(screen.getByRole('button',{name:'В черновик'}));
 await waitFor(()=>expect(saved?.destinations).toHaveLength(2));
 const rows=saved.destinations;
 expect(rows.map((d:any)=>d.overrides.body)).toEqual(['Текст','Текст']);
 expect(rows[0].clientId).not.toBe(rows[1].clientId);
 expect(saved.common.settings.bttyPostVersions).toEqual([[rows[0].clientId],[rows[1].clientId]]);
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 cleanup();
 mockLoaded=await mockRequest('/content/new-social');
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(text(2).value).toBe('Текст'));
 expect(version().getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('true');
 expect(version().getByRole('button',{name:'Аккаунт: Новости'}).getAttribute('aria-pressed')).toBe('false');
 expect(version(2).getByRole('button',{name:'Аккаунт: Новости'}).getAttribute('aria-pressed')).toBe('true');
 body('Только второй',2);expect(text().value).toBe('Текст');
});

test('moving the only saved channel keeps its identity and the unassigned text on reopen',async()=>{
 mockLoaded={id:'loaded-social',type:'SOCIAL',version:1,formatKey:'post',title:'Текст',
   common:{content:{body:'',format:'html'}},publications:[{clientId:'saved-channel',id:'p-one',
     integrationId:'tg-one',platformKey:'telegram',formatKey:'post',kind:'STANDALONE',content:{body:'Исходный',format:'html'}}]};
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(method==='PATCH') {
     saved=data;
     mockLoaded={...mockLoaded,version:2,common:{content:data.common},
       publications:data.destinations.map((d:any)=>({...d,kind:'STANDALONE',id:'p-one',content:d.overrides}))};
   }
   return mockLoaded;
 });
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(text().value).toBe('Исходный'));
 fireEvent.click(version().getByRole('checkbox',{name:/Закрепить/}));
 add();body('Сокращённый',2);pick('Редакция',2);
 fireEvent.click(screen.getByRole('button',{name:'В черновик'}));
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 expect(saved.destinations).toHaveLength(1);
 expect(saved.destinations[0].clientId).toBe('saved-channel');
 expect(saved.destinations[0].overrides.settings.pin).toBe(true);
 expect(saved.common.settings.bttyPostVersions).toEqual([[],['saved-channel']]);
 cleanup();
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(text(2).value).toBe('Сокращённый'));
 expect(text().value).toBe('Исходный');
 expect(document.querySelectorAll('.b-social-preview-item')).toHaveLength(1);
});

test('cold opening waits for hydration before mounting native initial-content editor',async()=>{
  const view=render(<SocialEditor contentId="loaded-social"/>);
  expect(screen.queryByLabelText('Текст публикации')).toBeNull();
  mockLoaded={id:'loaded-social',type:'SOCIAL',title:'Сохранённый материал',version:1,formatKey:'post',common:{content:{body:'Текст с сервера',format:'text',media:[]}},publications:[]};
  view.rerender(<SocialEditor contentId="loaded-social"/>);
  await waitFor(()=>expect(text().value).toBe('Текст с сервера'));
  expect(mockRequest).not.toHaveBeenCalled();
});


test('native sortable mount echoes do not dirty a saved item; media reorder and metadata edits remain significant',async()=>{
  mockLoaded={id:'loaded-social',type:'SOCIAL',title:'Сохранённый',version:1,formatKey:'post',common:{content:{body:'Текст',format:'text',media:[{assetVersionId:'frozen-one'}]}},publications:[]};
  render(<SocialEditor contentId="loaded-social"/>);
  await waitFor(()=>expect(text().value).toBe('Текст'));
  expect(screen.queryByText('Не сохранено')).toBeNull();
  const photos=[{id:'one',path:'/old.image',frozen:true},{id:'two',path:'/two.image',frozen:true}];
  expect(sameSocialMedia(photos,photos.map(p=>({...p,chosen:false,selected:false})))).toBe(true);
  expect(sameSocialMedia(photos,[...photos].reverse())).toBe(false);
  expect(sameSocialMedia(photos,[{...photos[0],alt:'Новое описание'},photos[1]])).toBe(false);
});


test('a retained media callback only updates its own editor after a text change',()=>{
 render(<SocialEditor/>);pick('Редакция');add();pick('Новости',2);
 body('Правка до выбора фото');
 fireEvent.click(version().getByRole('button',{name:'Добавить тестовое фото'}));
 expect(version(2).getByTestId('media-count').textContent).toBe('0');
 expect(text().value).toBe('Правка до выбора фото');
 expect(version().getByTestId('media-count').textContent).toBe('1');
});

test('header mode/collapse actions preserve the editor document and recipients without writing',()=>{
  render(<><div id="b-social-top-actions"/><SocialEditor/></>);
  pick('Редакция');pick('Новости');
  fireEvent.change(text(),{target:{value:'Текст перед переключением панели'}});
  fireEvent.click(screen.getByRole('button',{name:'Свернуть правую панель'}));
  expect(document.querySelector('.b-social-page')?.getAttribute('data-side-collapsed')).toBe('true');
  fireEvent.click(screen.getByRole('button',{name:'Обсуждение',exact:true}));
  expect(document.querySelector('.b-social-page')?.getAttribute('data-side-mode')).toBe('discussion');
  expect((document.querySelector('.b-social-preview-content') as HTMLElement).hidden).toBe(true);
  fireEvent.click(screen.getByRole('group',{name:'Правая панель редактора'}).querySelector('button')!);
  expect(document.querySelector('.b-social-page')?.getAttribute('data-side-mode')).toBe('preview');
  expect(document.querySelector('.b-social-page')?.getAttribute('data-side-collapsed')).toBe('false');
  expect(text().value).toBe('Текст перед переключением панели');
  expect(screen.getAllByRole('button',{name:/Аккаунт:/}).every(b=>b.getAttribute('aria-pressed')==='true')).toBe(true);
  expect(mockRequest).not.toHaveBeenCalled();
});


test('removing the final account preserves its current draft, without exposing COMMON',()=>{
  render(<SocialEditor/>);pick('Редакция');
  fireEvent.change(text(),{target:{value:'Не терять при снятии аккаунта'}});
  fireEvent.click(screen.getByRole('button',{name:'Добавить тестовое фото'}));
  pick('Редакция');
  expect(screen.queryAllByRole('tab')).toHaveLength(0);
  expect(text().value).toBe('Не терять при снятии аккаунта');
  expect(screen.getByTestId('media-count').textContent).toBe('1');
  pick('Новости');
  expect(text().value).toBe('Не терять при снятии аккаунта');
  expect(screen.getByTestId('media-count').textContent).toBe('1');
});

test('cold opening a legacy inherited version materializes its resolved content rather than sparse overrides',async()=>{
  mockLoaded={id:'loaded-social',type:'SOCIAL',title:'Материал',version:1,formatKey:'post',
    common:{content:{body:'Технический черновик',format:'html',media:[]}},
    publications:[{id:'p-one',clientId:'c-one',kind:'STANDALONE',integrationId:'tg-one',platformKey:'telegram',formatKey:'post',overrides:{},
      content:{body:'Сохранённая версия',format:'html',settings:{caption:'Индивидуально'},media:[{assetVersionId:'old-photo'}]}}]};
  render(<SocialEditor contentId="loaded-social"/>);
  await waitFor(()=>expect(text().value).toBe('Сохранённая версия'));
  expect(screen.getByTestId('media-count').textContent).toBe('1');
  add();pick('Новости',2);
  expect(text(2).value).toBe('Сохранённая версия');
  body('Новая копия',2);
  expect(text().value).toBe('Сохранённая версия');
  expect(screen.queryByRole('tab',{name:'Общий контент'})).toBeNull();
});

test('old account and format keys still restore the saved order after duplication',()=>{
 const publications=['one','two'].map(integrationId=>({kind:'STANDALONE',clientId:'copy-'+integrationId,
   integrationId,formatKey:'post',platformKey:'telegram',content:{body:integrationId,format:'html'}}));
 const settings={bttyPostVersions:[['["two","post"]'],['["one","post"]']]};
 const versions=readSocialVersions({publications,common:{content:{settings}}},id=>id);
 expect(versions.map(v=>v.content.body)).toEqual(['two','one']);
});

test('saved groups preserve account settings and split a channel with divergent content',()=>{
 const publications=['Первый','Первый','Второй'].map((body,i)=>({kind:'STANDALONE',clientId:'c'+i,formatKey:'post',platformKey:'telegram',content:{body,format:'html',settings:{pin:i===0}}}));
 const versions=readSocialVersions({publications,common:{content:{settings:{bttyPostVersions:[['c0','c1','c2']]}}}},id=>id);
 expect(versions.map(v=>v.content.body)).toEqual(['Первый','Второй']);
 expect(versions[0].targets.map(t=>t.settings.pin)).toEqual([true,false]);
 expect(readSocialVersions({publications},id=>id)).toHaveLength(3);
});

test('no recipients keeps the editable draft but leaves right preview empty with reference notice',()=>{
 render(<SocialEditor/>);
 fireEvent.change(text(),{target:{value:'Текст без аккаунта'}});
 expect(document.querySelector('.b-social-preview-frame')).toBeNull();
 expect(screen.getByText('Пожалуйста, выберите аккаунты для публикации.')).toBeTruthy();
 pick('Редакция');
 expect(text().value).toBe('Текст без аккаунта');
 expect(document.querySelector('.b-social-preview-frame')).toBeTruthy();
});


test('last empty recipient toggles without remounting the text editor; settings belong to its own revision',()=>{
 render(<SocialEditor/>);
 const original=text();
 pick('Редакция');expect(text()).toBe(original);
 fireEvent.click(screen.getByRole('checkbox',{name:/Отправить без звука/}));
 expect((screen.getByRole('checkbox',{name:/Отправить без звука/}) as HTMLInputElement).checked).toBe(true);
 pick('Редакция');expect(text()).toBe(original);
 expect(screen.queryByRole('checkbox',{name:/Отправить без звука/})).toBeNull();
 pick('Редакция');expect(text()).toBe(original);
 expect((screen.getByRole('checkbox',{name:/Отправить без звука/}) as HTMLInputElement).checked).toBe(false);
 expect(mockRequest).not.toHaveBeenCalled();
});


test('shared Telegram preferences apply to the selected channels of one version',()=>{
 render(<SocialEditor/>);pick('Редакция');
 fireEvent.click(screen.getByRole('checkbox',{name:/Закрепить/}));
 pick('Новости');
 expect(screen.getByRole('checkbox',{name:/Закрепить/}).getAttribute('aria-checked')).toBe('mixed');
 fireEvent.click(screen.getByRole('checkbox',{name:/Закрепить/}));
 expect((screen.getByRole('checkbox',{name:/Закрепить/}) as HTMLInputElement).checked).toBe(true);
 pick('Новости');expect((screen.getByRole('checkbox',{name:/Закрепить/}) as HTMLInputElement).checked).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Закрыть настройки'}));
 expect(screen.queryByRole('region',{name:'Настройки публикации'})).toBeNull();
 expect(mockRequest).not.toHaveBeenCalled();
});
