import React from 'react';
import {act, render, screen, fireEvent, cleanup, waitFor, within} from '@testing-library/react';
import {SocialEditor} from './content-editor';
import {sameSocialMedia,socialFormatLabel} from './social-workspace';
import {fileFromUrl} from './social-url-upload';
import {socialLinkState} from './social-link-preview';
import {readSocialVersions} from './social-versions';
import {hashtagCount,typographPost} from './social-post-tools';

const mockAccounts = [
  {integrationId:'tg-one', platformKey:'telegram',name:'Редакция',status:'VERIFIED',formats:['post','story','short_video']},
  {integrationId:'tg-two', platformKey:'telegram',name:'Новости',status:'VERIFIED',formats:['post']},
];
let mockRole = 'ADMIN';
let mockLoaded: any;
let mockPendingEditors:(()=>void)[]|undefined;
let mockFeedback: {error?:string;message?:string} = {};
const mockRequest = jest.fn();
const mockCommands = {scope:['test','editor'],prompts:{
  hashtags:'Подбери хэштеги',generate:'Напиши пост',shorter:'Сократи',surprise:'Удиви',
  expand:'Расширь',expressive:'Сделай выразительнее',rewrite:'Перепиши',
}};
jest.mock('next/link', () => ({__esModule:true,default:({children,href,...p}:any)=><a href={href} {...p}>{children}</a>}));
jest.mock('next/navigation', () => ({useRouter:()=>({push:jest.fn(),refresh:jest.fn()})}));
jest.mock('@gitroom/react/helpers/variable.context', () => ({useVariables:()=>({backendUrl:'/api'})}));
jest.mock('./api', () => ({useBtty:()=>({request:mockRequest,run:async(fn:any)=>fn(),busy:false,role:mockRole,...mockFeedback}),useBttyData:(path:string)=>({data:path === '/content/quick-commands' ? mockCommands : path === '/content/capabilities' ? mockAccounts : path === '/content/loaded-social' ? mockLoaded : undefined,loading:false,error:'',reload:jest.fn()})}));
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
jest.mock('@gitroom/frontend/components/new-launch/editor', () => ({Editor:({value,onChange,pictures,setImages,readOnly,textEditor,mediaActions,informationOverride,extraTools,renderAttachment}:any)=>{
  // Match Tiptap's initial-content lifecycle: a changed value prop alone does
  // not replace its document. This catches hydration hidden by controlled mocks.
  const [document, setDocument] = require('react').useState(value);
  const editor = textEditor?.({onFiles:()=>{},registerCommands:()=>{}});
  require('react').useEffect(()=>{
    setDocument(value);
    if(mockPendingEditors && editor?.props.onReady) mockPendingEditors.push(editor.props.onReady);
    else editor?.props.onReady?.();
  },[editor?.key,!!editor]);
  // Native media callbacks may retain the closure from before a text/settings
  // update. They must still address the same version by its stable key.
  const retainedMediaChange = require('react').useRef(setImages).current;
  require('react').useEffect(()=>setImages(pictures.map((m:any)=>({...m,chosen:false,selected:false}))),[]);
  return <div>
    {editor && <textarea aria-label="Текст публикации" value={document} readOnly={readOnly} onChange={e=>{setDocument(e.target.value);onChange(e.target.value);}}/>}
    {mediaActions?.({upload:()=>{},paste:async()=>{}})}{informationOverride}{extraTools}
    <span data-testid="media-count">{pictures.length}</span>
    {pictures.map((file:any)=><div key={file.id}>{renderAttachment?.(file)}</div>)}
    <output data-testid="annotation-warnings">{JSON.stringify(editor?.props.limitWarnings||[])}</output>
    <button type="button" disabled={readOnly} onClick={()=>retainedMediaChange([...pictures,{id:'native-media-'+pictures.length,path:'/sample.jpg'}])}>Добавить тестовое фото</button>
    {pictures.length>0 && <button type="button" disabled={readOnly} onClick={()=>setImages([])}>Удалить тестовое фото</button>}
  </div>;
}}));
const version=(index=1)=>within(screen.getByLabelText('Версия поста '+index,{selector:'section'}));
const text=(index=1)=>version(index).getByLabelText('Текст публикации') as HTMLTextAreaElement;
const pick=(name:string,index=1)=>fireEvent.click(version(index).getByLabelText('Аккаунт: '+name,{selector:'button'}));
const add=()=>fireEvent.click(screen.getByText('Версия поста',{selector:'button'}));
const body=(value:string,index=1)=>fireEvent.change(text(index),{target:{value}});
const visibleLimitMessages=()=>Array.from(document.querySelectorAll('.b-social-text-limit-messages > p')).map(e=>e.textContent);
const accountDescription=(name:string)=>(version().getByLabelText('Аккаунт: '+name,{selector:'button'}).getAttribute('aria-describedby')||'').split(' ').map(id=>document.getElementById(id)?.textContent).filter(Boolean);
beforeEach(()=>{
  globalThis.ResizeObserver=class {observe(){} unobserve(){} disconnect(){}} as any;
  Object.defineProperty(globalThis.crypto,'randomUUID',{configurable:true,value:()=>Math.random().toString(36)});
  mockLoaded=undefined;
  mockPendingEditors=undefined;
  mockFeedback={};
  mockRequest.mockResolvedValue({});
});
afterEach(()=>{
 cleanup();mockRole='ADMIN';mockRequest.mockReset();
 for(const key of Object.keys(localStorage)) if(key.startsWith('btty.social.backup.v1.')) localStorage.removeItem(key);
 localStorage.removeItem('btty.social.quick-commands.'+JSON.stringify(mockCommands.scope));
 localStorage.removeItem('btty.social.library.'+JSON.stringify(mockCommands.scope));
});

test('photo actions, full screen and file properties survive draft recovery',()=>{
 const first=render(<SocialEditor/>);
 pick('Редакция');
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
 fireEvent.click(version().getByRole('button',{name:'Увеличить'}));
 const viewer=screen.getByRole('dialog',{name:'Просмотр вложений'});
 expect(within(viewer).getByRole('link',{name:'Открыть оригинал'}).getAttribute('href')).toBe('/sample.jpg');
 fireEvent.keyDown(viewer,{key:'Escape'});
 const menu=()=>fireEvent.click(version().getByRole('button',{name:'Действия с файлом'}));
 menu();
 const items=within(screen.getByRole('menu',{name:'Действия с файлом'})).getAllByRole('menuitem');
 expect(items.map(item=>item.textContent)).toEqual(['Заголовок и описание','Удалить']);
 fireEvent.click(screen.getByRole('menuitem',{name:'Заголовок и описание'}));
 fireEvent.change(screen.getByLabelText('Заголовок'),{target:{value:'Тестовое фото'}});
 fireEvent.change(screen.getByLabelText('Описание'),{target:{value:'Подпись'}});
 fireEvent.click(within(screen.getByRole('dialog')).getByText('Сохранить'));
 first.unmount();
 render(<SocialEditor/>);
 menu();
 fireEvent.click(screen.getByRole('menuitem',{name:'Заголовок и описание'}));
 expect((screen.getByLabelText('Заголовок') as HTMLInputElement).value).toBe('Тестовое фото');
 expect((screen.getByLabelText('Описание') as HTMLTextAreaElement).value).toBe('Подпись');
 fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});
 menu();
 fireEvent.click(screen.getByRole('menuitem',{name:'Удалить'}));
 expect(version().getByTestId('media-count').textContent).toBe('0');
});

test('Telegram warns about a separate text message only for a long caption',()=>{
 render(<SocialEditor/>);
 pick('Редакция');
 const notice='Медиафайлы будут публиковаться отдельно от текста, т.к. текст более 1024 символов при размещении в Telegram.';
 body('А'.repeat(1025));
 expect(version().queryByText(notice)).toBeNull();
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
 expect(version().getByText(notice)).toBeTruthy();
 body('А'.repeat(1024));
 expect(version().queryByText(notice)).toBeNull();
 body('А'.repeat(4096));
 expect(version().getByText(notice)).toBeTruthy();
 body('А'.repeat(4097));
 expect(version().queryByText(notice)).toBeNull();
});

test('editor opening waits for all text fields before showing the restored workspace',()=>{
 render(<SocialEditor/>);body('Первая версия');add();body('Вторая версия',2);cleanup();
 mockPendingEditors=[];
 const {container}=render(<SocialEditor/>);
 const page=container.querySelector('.b-social-page')!;
 expect(page.getAttribute('aria-busy')).toBe('true');
 expect(mockPendingEditors).toHaveLength(2);
 act(()=>mockPendingEditors![0]());
 expect(page.getAttribute('data-opening')).toBe('true');
 act(()=>mockPendingEditors![1]());
 expect(page.getAttribute('data-opening')).toBe('false');
 expect(text().value).toBe('Первая версия');
 expect(text(2).value).toBe('Вторая версия');
 add();
 expect(page.getAttribute('data-opening')).toBe('false');
});

test('editor opening in Story does not wait for a text field',()=>{
 const {container}=render(<SocialEditor initialFormat="story"/>);
 expect(container.querySelector('.b-social-page')?.getAttribute('aria-busy')).toBe('false');
 expect(screen.queryByLabelText('Текст публикации')).toBeNull();
 expect(screen.getByText('В черновик',{selector:'button'})).toBeTruthy();
});

test('draft backup allows reload without a warning and restores the latest text',()=>{
 const first=render(<SocialEditor/>);
 body('Ранняя редакция');
 body('Текст перед обновлением');
 const unload=new Event('beforeunload',{cancelable:true});
 expect(window.dispatchEvent(unload)).toBe(true);
 expect(unload.defaultPrevented).toBe(false);
 first.unmount();
 render(<SocialEditor/>);
 expect(text().value).toBe('Текст перед обновлением');
 expect(screen.getByRole('button',{name:'Откат'})).toBeTruthy();
 expect(mockRequest).not.toHaveBeenCalled();
});

test('draft backup preserves the reload guard if browser storage cannot save the post',()=>{
 const storage=jest.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('Storage unavailable');});
 try {
   render(<SocialEditor/>);body('Несохранённый текст');
   expect(screen.getByText('Резервная копия недоступна. Сохраните пост в черновик.')).toBeTruthy();
   const unload=new Event('beforeunload',{cancelable:true});
   expect(window.dispatchEvent(unload)).toBe(false);
   expect(unload.defaultPrevented).toBe(true);
 } finally {storage.mockRestore();}
});

test('draft backup restores all unsaved versions, channels, uploaded media and schedule, then rolls back',()=>{
 const first=render(<SocialEditor/>);
 body('<p>Первый <strong>пост</strong></p>');
 pick('Редакция');
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
 add();body('Вторая версия',2);pick('Новости',2);
 fireEvent.click(screen.getByText('Запланировать',{selector:'button:not([role])'}));
 fireEvent.click(within(screen.getByLabelText('Планирование',{selector:'[role=dialog]'})).getByText('Сохранить',{selector:'button'}));
 const date=screen.getByRole('button',{name:/\d{2}\.\d{2}\.\d{4}/}).textContent!;
 first.unmount();
 render(<SocialEditor/>);
 expect(screen.getByText('Резервная копия восстановлена!')).toBeTruthy();
 expect(text().value).toBe('<p>Первый <strong>пост</strong></p>');
 expect(text(2).value).toBe('Вторая версия');
 expect(version().getByTestId('media-count').textContent).toBe('1');
 expect(version(2).getByRole('button',{name:'Аккаунт: Новости'}).getAttribute('aria-pressed')).toBe('true');
 expect(screen.getByRole('button',{name:date})).toBeTruthy();
 expect(screen.getByText('Не сохранено')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Откат'}));
 expect(text().value).toBe('');
 expect(screen.queryByRole('region',{name:'Версия поста 2'})).toBeNull();
 expect(screen.queryByRole('button',{name:date})).toBeNull();
 expect(screen.queryByText('Не сохранено')).toBeNull();
 cleanup();render(<SocialEditor/>);
 expect(screen.queryByRole('button',{name:'Откат'})).toBeNull();
 expect(mockRequest).not.toHaveBeenCalled();
});

test('draft backup respects the material revision and restores the server version on rollback',()=>{
 mockLoaded={id:'loaded-social',type:'SOCIAL',version:1,formatKey:'post',title:'Материал',
   common:{content:{body:'С сервера',format:'html'}},publications:[]};
 const open=()=>render(<SocialEditor contentId="loaded-social"/>);
 open();body('Незавершённое изменение');cleanup();
 render(<SocialEditor/>);expect(text().value).toBe('');cleanup();
 mockLoaded={...mockLoaded,version:2,common:{content:{body:'Новая редакция',format:'html'}}};
 open();expect(text().value).toBe('Новая редакция');cleanup();
 mockLoaded={...mockLoaded,version:1,common:{content:{body:'С сервера',format:'html'}}};
 open();expect(text().value).toBe('Незавершённое изменение');
 fireEvent.click(screen.getByRole('button',{name:'Откат'}));
 expect(text().value).toBe('С сервера');
 expect(mockRequest).not.toHaveBeenCalled();
});

test('draft backup dismissal keeps the post, and manual saving clears the recovery copy',async()=>{
 mockRequest.mockImplementation(async(path:string,method:string,data:any)=>{
   if(path==='/content' && method==='POST')return {id:'post'};
   if(method==='PATCH'){mockLoaded={id:'post',version:2,formatKey:'post',title:'Текст',common:{content:data.common},publications:[]};return {};}
   return mockLoaded || {id:'post',version:1,publications:[]};
 });
 render(<SocialEditor/>);body('До сохранения');cleanup();
 render(<SocialEditor/>);
 fireEvent.click(screen.getByRole('button',{name:'Закрыть уведомление'}));
 expect(text().value).toBe('До сохранения');
 cleanup();render(<SocialEditor/>);
 expect(screen.getByRole('button',{name:'Откат'})).toBeTruthy();
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
 await waitFor(()=>expect(screen.queryByText('Не сохранено')).toBeNull());
 cleanup();render(<SocialEditor/>);
 expect(text().value).toBe('');
 expect(screen.queryByRole('button',{name:'Откат'})).toBeNull();
});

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
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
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
 fireEvent.click(version(2).getByText('Добавить тестовое фото',{selector:'button'}));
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
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
 add();pick('Новости',2);
 fireEvent.click(version().getByRole('button',{name:'Story',exact:true}));
 expect(version().queryByLabelText('Текст публикации')).toBeNull();
 expect(version().getByRole('button',{name:'Загрузить'})).toBeTruthy();
 expect(document.querySelector('.b-story-caption')).toBeNull();
 expect(version().getByTestId('media-count').textContent).toBe('1');
 expect(version(2).getByRole('button',{name:'Story — не поддерживается аккаунтом'})).toHaveProperty('disabled',false);
 expect(version(2).getByLabelText('Post',{selector:'button'}).getAttribute('aria-pressed')).toBe('true');
 expect([...document.querySelectorAll('.b-social-preview-frame')].map(e=>e.getAttribute('data-format'))).toEqual(['story','post']);
 fireEvent.click(version().getByLabelText('Post',{selector:'button'}));
 expect(text().value).toBe('Содержание');
});

test('duplicate inserts an independent copy of the chosen version below it without moving channels',()=>{
 render(<SocialEditor/>);pick('Редакция');body('Первый текст');
 expect(screen.queryByRole('button',{name:'Дублировать версию 1'})).toBeNull();
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
 add();pick('Новости',2);body('История',2);
 fireEvent.click(version(2).getByRole('button',{name:/Story/}));
 const story=version(2).getByRole('button',{name:'Загрузить'});
 fireEvent.click(version().getByRole('button',{name:'Дублировать версию 1'}));
 expect(text(2).value).toBe('Первый текст');
 expect(version(3).getByRole('button',{name:'Загрузить'})).toBe(story);
 expect(version(2).getByLabelText('Post',{selector:'button'}).getAttribute('aria-pressed')).toBe('true');
 expect(version(2).getByTestId('media-count').textContent).toBe('1');
 expect(version(2).getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('false');
 expect(version().getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('true');
 body('Копия',2);
 fireEvent.click(version(2).getByText('Добавить тестовое фото',{selector:'button'}));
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

test('post actions show server errors and save status directly above the buttons and clear them on edit',()=>{
 const editor=render(<SocialEditor/>);
 const actions=screen.getByText('В черновик',{selector:'button'}).closest('footer')!;
 mockFeedback={error:'Не удалось сохранить черновик.'};
 editor.rerender(<SocialEditor/>);
 expect(actions.previousElementSibling?.querySelector('[role="alert"]')?.textContent).toBe(mockFeedback.error);
 mockFeedback={message:'Черновик сохранён'};
 editor.rerender(<SocialEditor/>);
 expect(actions.previousElementSibling?.querySelector('[role="status"]')?.textContent).toBe(mockFeedback.message);
 body('Продолжаю редактировать');
 expect(screen.queryByText('Черновик сохранён')).toBeNull();
});

test('post actions save a rubric and a reusable template through the protected copy API',async()=>{
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(path==='/content' && method==='POST')return {id:'post'};
   if(method==='PATCH'){saved=data;return {};}
   if(path==='/content/post/duplicate')return {id:'saved-template'};
   return {id:'post',title:'Текст',version:2,formatKey:'post',common:{content:saved?.common},publications:[]};
 });
 render(<SocialEditor/>);body('Текст');
 const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name,exact:true}));
 click('Выбрать рубрику');click('Создать рубрику');
 fireEvent.change(screen.getByRole('textbox',{name:'Название'}),{target:{value:'Сад'}});
 fireEvent.click(screen.getByRole('radio',{name:'Цвет 3'}));
 click('Сохранить');
 expect(screen.getByRole('button',{name:'Выбрать рубрику',expanded:true})).toBeTruthy();
 click('Сад');
 expect(screen.getByRole('button',{name:'Убрать рубрику'})).toBeTruthy();
 fireEvent.click(screen.getByLabelText('Действия с черновиком',{selector:'summary'}));
 fireEvent.click(screen.getByRole('menuitem',{name:'Сохранить в шаблон'}));
 await waitFor(()=>expect(mockRequest).toHaveBeenCalledWith('/content/post/duplicate','POST',
   {expectedVersion:2,title:'Шаблон · Текст'},expect.any(String)));
 expect(saved.common.settings.bttyRubric).toEqual({name:'Сад',color:'#fbc156'});
 cleanup();render(<SocialEditor/>);
 click('Выбрать рубрику');click('Сад');
 click('Убрать рубрику');
 click('Выбрать рубрику');
 expect(screen.getByRole('button',{name:'Сад',pressed:false})).toBeTruthy();
 click('Редактировать Сад');
 fireEvent.change(screen.getByRole('textbox',{name:'Название'}),{target:{value:'Деревья'}});
 click('Сохранить');
 click('Деревья');
 cleanup();render(<SocialEditor/>);
 click('Откат');
 click('Выбрать рубрику');click('Редактировать Деревья');click('Удалить рубрику');
 click('Отменить');
 expect(screen.getByRole('textbox',{name:'Название'})).toHaveProperty('value','Деревья');
 click('Удалить рубрику');click('Подтвердить');
 click('Выбрать рубрику');
 expect(screen.queryByRole('button',{name:'Деревья'})).toBeNull();
 click('Выбрать рубрику');
 fireEvent.click(screen.getByLabelText('Действия с черновиком',{selector:'summary'}));
 expect(screen.getByRole('menuitem',{name:'Из шаблона «Текст»'})).toBeTruthy();
});

test('dragging a rubric moves neighboring rows before release and only saves the final order',()=>{
 const key='btty.social.library.'+JSON.stringify(mockCommands.scope);
 const rubrics=['Сад','Деревья','Цветы'].map(name=>({name,color:'#80868e'}));
 localStorage.setItem(key,JSON.stringify({rubrics,templates:[]}));
 render(<SocialEditor/>);
 fireEvent.click(screen.getByRole('button',{name:'Выбрать рубрику'}));
 const handles=screen.getAllByRole('button',{name:/^Переместить /});
 const [first,second,third]=handles.map(handle=>handle.parentElement!);
 const handle=handles[0];
 handle.setPointerCapture=jest.fn();
 first.getBoundingClientRect=()=>({height:50} as DOMRect);
 first.parentElement!.getBoundingClientRect=()=>({top:50,bottom:250} as DOMRect);
 const pointer=(type:string,clientY:number)=>fireEvent(handle,Object.assign(
   new MouseEvent(type,{bubbles:true,clientY}),{pointerId:1,isPrimary:true}));
 pointer('pointerdown',100);
 pointer('pointermove',180);
 expect(first.style.transform).toBe('translateY(80px)');
 expect(second.style.transform).toBe('translateY(-50px)');
 expect(third.style.transform).toBe('translateY(-50px)');
 expect(JSON.parse(localStorage.getItem(key)!).rubrics).toEqual(rubrics);
 pointer('lostpointercapture',180);
 expect(first.style.transform).toBe('');
 expect(JSON.parse(localStorage.getItem(key)!).rubrics).toEqual(rubrics);
 pointer('pointerdown',100);
 pointer('pointermove',180);
 pointer('pointerup',180);
 expect(JSON.parse(localStorage.getItem(key)!).rubrics).toEqual([rubrics[1],rubrics[2],rubrics[0]]);
 expect(screen.getAllByRole('button',{name:/^Переместить /})).toEqual([handles[1],handles[2],handles[0]]);
});

test('post planning keeps the editor open until the scheduled action is pressed',async()=>{
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(path==='/content' && method==='POST')return {id:'post'};
   if(method==='PATCH'){saved=data;return {};}
   return {id:'post',title:'Текст',version:2,formatKey:'post',common:{content:saved?.common},
     publications:(saved?.destinations||[]).map((d:any)=>({...d,kind:'STANDALONE',id:d.clientId,content:d.overrides}))};
 });
 render(<SocialEditor/>);body('Текст');pick('Редакция');
 fireEvent.click(screen.getByText('Запланировать',{selector:'button:not([role])'}));
 const dialog=within(screen.getByLabelText('Планирование',{selector:'[role=dialog]'}));
 const today=dialog.getByRole('button',{current:'date',hidden:true});
 const tomorrow=dialog.getAllByRole('button',{hidden:true}).find(b=>!b.hasAttribute('disabled') &&
   (b.getAttribute('aria-label')||'')>(today.getAttribute('aria-label')||'') && /^\d/.test(b.getAttribute('aria-label')||''));
 if(tomorrow){
   fireEvent.click(tomorrow);
   expect(today.getAttribute('aria-pressed')).toBe('false');
   expect(today.getAttribute('aria-current')).toBe('date');
 }
 fireEvent.click(dialog.getByLabelText('Следующий месяц',{selector:'button'}));
 const day=dialog.getAllByRole('button',{hidden:true}).find(b=>/^\d{4}-\d{2}-\d{2}$/.test(b.getAttribute('aria-label')||'') && !b.hasAttribute('disabled'))!;
 fireEvent.click(day);
 fireEvent.change(dialog.getByLabelText('Часы'),{target:{value:'12'}});
 fireEvent.change(dialog.getByLabelText('Минуты'),{target:{value:'30'}});
 fireEvent.click(dialog.getByRole('checkbox',{name:'Удалить публикацию по расписанию'}));
 const deletion=within(dialog.getByRole('group',{name:'Дата удаления'}));
 fireEvent.click(deletion.getByLabelText(day.getAttribute('aria-label')!,{selector:'button'}));
 expect(dialog.getByText('Сохранить',{selector:'button'}).hasAttribute('disabled')).toBe(true);
 fireEvent.click(deletion.getByLabelText('Часы вперёд',{selector:'button'}));
 expect(dialog.getByText('Сохранить',{selector:'button'}).hasAttribute('disabled')).toBe(false);
 fireEvent.click(dialog.getByRole('checkbox',{name:'Повторяющиеся публикации'}));
 expect(dialog.queryByRole('group',{name:'Дата удаления'})).toBeNull();
 fireEvent.change(dialog.getByLabelText('Интервал'),{target:{value:'2'}});
 fireEvent.change(dialog.getByLabelText('Единица времени'),{target:{value:'week'}});
 fireEvent.click(dialog.getByRole('radio',{name:'После'}));
 fireEvent.change(dialog.getByLabelText('Повторов'),{target:{value:'3'}});
 fireEvent.click(dialog.getByText('Сохранить',{selector:'button'}));
 expect(screen.queryByRole('region',{name:'Согласование'})).toBeNull();
 expect(screen.queryByRole('dialog',{name:'Планирование'})).toBeNull();
 expect(saved).toBeUndefined();
 const label=day.getAttribute('aria-label')!.split('-').reverse().join('.')+' 12:30';
 fireEvent.click(screen.getByText(label,{selector:'button'}));
 const reopened=within(screen.getByLabelText('Планирование',{selector:'[role=dialog]'}));
 expect((reopened.getByLabelText('Повторов') as HTMLInputElement).value).toBe('3');
 fireEvent.click(reopened.getByRole('button',{name:'Закрыть'}));
 fireEvent.click(screen.getByText('Запланировать',{selector:'button:not([role])'}));
 await screen.findByLabelText('Согласование',{selector:'section'});
 expect(saved.common.settings.bttySchedule.at).toContain(day.getAttribute('aria-label')+'T12:30');
 expect(saved.common.settings.bttySchedule.repeat).toEqual({unit:'week',interval:2,count:3});
 expect(saved.common.settings.bttySchedule.deleteAt).toBeUndefined();
 expect(mockRequest.mock.calls.some(([path])=>path.includes('/dispatch/confirm'))).toBe(false);
 fireEvent.click(screen.getByText('Вернуться к публикации',{selector:'button'}));
 fireEvent.click(screen.getByRole('button',{name:'Убрать дату'}));
 expect(screen.queryByRole('button',{name:label})).toBeNull();
 fireEvent.click(screen.getByText('Опубликовать',{selector:'button:not([role])'}));
 await screen.findByLabelText('Согласование',{selector:'section'});
 expect(saved.common.settings.bttySchedule).toBeUndefined();
 expect(mockRequest.mock.calls.some(([path])=>path.includes('/dispatch/confirm'))).toBe(false);
});

test('post planning works without an account and keeps the unsaved text when clearing the date',()=>{
 render(<SocialEditor/>);body('Черновик без каналов');
 fireEvent.click(screen.getByText('Запланировать',{selector:'button:not([role])'}));
 const dialog=within(screen.getByLabelText('Планирование',{selector:'[role=dialog]'}));
 fireEvent.click(dialog.getByText('Сохранить',{selector:'button'}));
 expect(screen.getByRole('button',{name:'Убрать дату'})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'Опубликовать'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Убрать дату'}));
 expect(screen.getByText('Опубликовать',{selector:'button:not([role])'})).toBeTruthy();
 expect(text().value).toBe('Черновик без каналов');
 expect(mockRequest.mock.calls.some(([path])=>path.includes('/review/')||path.includes('/dispatch/'))).toBe(false);
});

test('post planning shows both scheduled actions and leaves the post open when accounts are missing',()=>{
 render(<SocialEditor/>);body('Без аккаунтов');
 fireEvent.click(screen.getByText('Запланировать',{selector:'button:not([role])'}));
 fireEvent.click(within(screen.getByLabelText('Планирование',{selector:'[role=dialog]'})).getByText('Сохранить',{selector:'button'}));
 const arrow=screen.getByLabelText('Действия публикации',{selector:'summary'});
 const schedule=screen.getByText('Запланировать',{selector:'button:not([role])'});
 const message='Пожалуйста, выберите аккаунты для публикации.';
 fireEvent.click(schedule);
 expect(screen.getByText(message).closest('.b-social-delivery-notice')).toBeTruthy();
 for(const name of ['Запланировать','Согласование']){
   fireEvent.click(arrow);
   const menu=within(screen.getByRole('menu',{name:'Действия публикации'}));
   expect(menu.getAllByRole('menuitem').map(item=>item.textContent)).toEqual(['Запланировать','Согласование']);
   fireEvent.click(menu.getByRole('menuitem',{name}));
   expect(arrow.parentElement).toHaveProperty('open',false);
   expect(screen.getByText(message).closest('.b-social-delivery-notice')).toBeTruthy();
   expect(text().value).toBe('Без аккаунтов');
   expect(screen.getByRole('button',{name:'Убрать дату'})).toBeTruthy();
 }
 expect(mockRequest).not.toHaveBeenCalled();
 pick('Редакция');
 expect(screen.queryByText(message)).toBeNull();
 body('а'.repeat(5000));
 fireEvent.click(schedule);
 expect(document.querySelector('.b-social-delivery-notice')?.textContent).toContain('Лишних символов — 904.');
 expect(mockRequest).not.toHaveBeenCalled();
 body('Исправленный текст');
 expect(document.querySelector('.b-social-delivery-notice')).toBeNull();
});

test.each(['Опубликовать','Запланировать','Из меню'])('publish opens the exact test preview for an approved post with %s and waits for confirmation',async(action)=>{
 const publication={id:'approved',clientId:'client',kind:'STANDALONE',integrationId:'tg-one',platformKey:'telegram',
   formatKey:'post',content:{body:'Текст',format:'html'},editorialStatus:'APPROVED',activeApprovalId:'approval',deliveryConfig:{mode:'FAKE'}};
 mockLoaded={id:'loaded-social',type:'SOCIAL',version:2,formatKey:'post',title:'Текст',publications:[publication],
   common:{content:{body:'',format:'html',settings:{bttyPostVersions:[['client']]}}}};
 mockRequest.mockImplementation(async(path:string)=>{
   if(path==='/review/preview')return {members:[{publicationId:publication.id,contentItemId:mockLoaded.id,
     snapshot:{integrationId:'tg-one',revisionId:'revision'},version:1}]};
   if(path.endsWith('/revisions/revision'))return publication.content;
   return mockLoaded;
 });
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(text().value).toBe('Текст'));
 const scheduled=action!=='Опубликовать';
 if(scheduled){
   fireEvent.click(screen.getByText('Запланировать',{selector:'button:not([role])'}));
   fireEvent.click(within(screen.getByLabelText('Планирование',{selector:'[role=dialog]'})).getByText('Сохранить',{selector:'button'}));
   expect(mockRequest.mock.calls.some(([path])=>path.includes('/review/'))).toBe(false);
 }
 if(action==='Из меню'){
   fireEvent.click(screen.getByLabelText('Действия публикации',{selector:'summary'}));
   fireEvent.click(screen.getByRole('menuitem',{name:'Запланировать'}));
 }else fireEvent.click(screen.getByText(action,{selector:'button:not([role])'}));
 const preview=await screen.findByLabelText('Подтвердить тестовую отправку',{selector:'[role=dialog]'},{timeout:10000});
 expect(preview.textContent?.includes('Сейчас')).toBe(!scheduled);
 expect(mockRequest).toHaveBeenCalledWith('/review/preview','POST',expect.objectContaining({purpose:'DISPATCH',
   schedule:expect.objectContaining({when:scheduled ? 'SCHEDULE' : 'NOW'})}));
 expect(mockRequest.mock.calls.some(([path])=>path.includes('/dispatch/confirm'))).toBe(false);
});

test.each(['wordpress','youtube'])('the shared field reads the saved %s title even when the body has a heading',async platformKey=>{
 const account={integrationId:platformKey,platformKey,name:platformKey,status:'VERIFIED',formats:['post']};
 mockAccounts.push(account);
 try{
   const content={body:'<h2>Раздел</h2>',format:'html',settings:{title:'Сохранённый заголовок'}};
   mockLoaded={id:'loaded-social',type:'SOCIAL',title:'Материал',version:1,formatKey:'post',
     common:{content:{body:'',format:'html'}},publications:[{...account,id:'p',clientId:'c',formatKey:'post',kind:'STANDALONE',content}]};
   render(<SocialEditor contentId="loaded-social"/>);
   const field=await screen.findByRole('textbox',{name:'Заголовок публикации'});
   expect(field).toHaveProperty('value','Сохранённый заголовок');
   expect(text().value).toBe('<h2>Раздел</h2>');
   add();pick(platformKey,2);
   expect(version(2).getByRole('textbox',{name:'Заголовок публикации'})).toHaveProperty('value','Сохранённый заголовок');
 } finally {mockAccounts.pop();}
});

test('one title above the body follows WordPress and YouTube in the same version and survives saving',async()=>{
 const channels=['wordpress','youtube'];
 mockAccounts.push(...channels.map(platformKey=>({integrationId:platformKey,platformKey,name:platformKey,status:'VERIFIED',formats:['post'],
   wordpressSite:platformKey==='wordpress'?{geocoderAddress:true,locations:['Одинцово'],seo:true}:undefined})));
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(method==='POST' && path==='/content')return {id:'new-social'};
   if(method==='PATCH'){saved=data;return {};}
   return {id:'new-social',type:'SOCIAL',version:saved?2:1,formatKey:'post',title:'Черновик',
     common:{content:saved?.common},publications:(saved?.destinations||[]).map((d:any)=>({...d,kind:'STANDALONE',id:d.clientId,content:d.overrides}))};
 });
 const field=()=>version().getByRole('textbox',{name:'Заголовок публикации'}) as HTMLInputElement;
 try{
   render(<SocialEditor/>);body('Текст');pick('Редакция');
   expect(version().queryByRole('textbox',{name:'Заголовок публикации'})).toBeNull();
   pick('wordpress');
   expect(field().compareDocumentPosition(text()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
   fireEvent.change(field(),{target:{value:'Первый заголовок'}});
   expect(document.querySelector('.b-social-wordpress h1')?.textContent).toBe('Первый заголовок');
   expect(document.querySelector('.b-wordpress-label')?.textContent).toBe('Wordpress');
   pick('youtube');
   expect(field().value).toBe('Первый заголовок');
   expect(field().maxLength).toBe(100);
   fireEvent.change(field(),{target:{value:'Общий заголовок'}});
   expect(document.querySelector('.b-youtube-title')?.textContent).toBe('Общий заголовок');
   expect(document.querySelector('.b-social-wordpress h1')?.textContent).toBe('Общий заголовок');
   pick('wordpress');
   expect(document.querySelector('.b-wordpress-label')).toBeNull();
   expect(field().value).toBe('Общий заголовок');
   pick('wordpress');
   const seo=version().getByRole('textbox',{name:'SEO-заголовок'});
   expect(seo).toHaveProperty('placeholder','Общий заголовок');
   fireEvent.change(seo,{target:{value:'SEO для статьи'}});
   fireEvent.change(version().getByRole('textbox',{name:'Метаописание'}),{target:{value:'Описание'}});
   fireEvent.change(version().getByRole('textbox',{name:'Адрес для геокодера'}),{target:{value:'Знаменское'}});
   fireEvent.change(version().getByRole('combobox',{name:'Локация'}),{target:{value:'Одинцово'}});
   expect(field().value).toBe('Общий заголовок');
   fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
   await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
   for(const destination of saved.destinations){
     expect(destination.overrides.body).toBe('Текст');
     if(destination.platformKey==='telegram')expect(destination.overrides.settings.title).toBeUndefined();
     else expect(destination.overrides).toMatchObject({title:'Общий заголовок',settings:{title:'Общий заголовок'}});
     if(destination.platformKey==='wordpress')expect(destination.overrides.settings).toMatchObject({
       type:'posts',status:'draft',bttyWordpress:{seoTitle:'SEO для статьи',metaDescription:'Описание',geocoderAddress:'Знаменское',location:'Одинцово'}});
     else expect(destination.overrides.settings.bttyWordpress).toBeUndefined();
   }
   cleanup();mockLoaded=await mockRequest('/content/new-social');
   render(<SocialEditor contentId="loaded-social"/>);
   await waitFor(()=>expect(field().value).toBe('Общий заголовок'),{timeout:10000});
   expect(version().getByRole('textbox',{name:'SEO-заголовок'})).toHaveProperty('value','SEO для статьи');
   expect(version().getByRole('combobox',{name:'Локация'})).toHaveProperty('value','Одинцово');
   expect(text().value).toBe('Текст');
   pick('wordpress');pick('youtube');
   expect(version().queryByRole('textbox',{name:'Заголовок публикации'})).toBeNull();
   pick('youtube');
   expect(field().value).toBe('Общий заголовок');
 } finally {mockAccounts.splice(-channels.length);}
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


test('editing a sibling preserves missing media, explicit empty media and removal of inherited media',async()=>{
 const inherited=[{assetVersionId:'old-photo',cover:true}];
 const publications=mockAccounts.map((account,index)=>({
   ...account,kind:'STANDALONE',id:'p'+index,clientId:'c'+index,formatKey:'post',
   overrides:index ? {media:[]} : {},
   content:{body:'Текст '+index,format:'html',media:[]},
 }));
 mockLoaded={id:'loaded-social',type:'SOCIAL',title:'Материал',version:1,formatKey:'post',
   common:{content:{body:'',format:'html',media:[],settings:{bttyPostVersions:[['c0'],['c1']]}}},publications};
 mockRequest.mockResolvedValue(mockLoaded);
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(text(2).value).toBe('Текст 1'));
 body('Новый текст',2);
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 const saved=mockRequest.mock.calls.find(([,method])=>method==='PATCH')![2];
 expect(saved.destinations[0].overrides).not.toHaveProperty('media');
 expect(saved.destinations[1].overrides.media).toEqual([]);
 cleanup();
 mockLoaded.common.content.media=inherited;
 publications[0].content.media=inherited;
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(version().getByTestId('media-count').textContent).toBe('1'));
 fireEvent.click(version().getByText('Удалить тестовое фото',{selector:'button'}));
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 const removed=mockRequest.mock.calls.filter(([,method])=>method==='PATCH').pop()![2];
 expect(removed.destinations[0].overrides.media).toEqual([]);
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
 fireEvent.click(version(2).getByLabelText('Story',{selector:'button'}));
 fireEvent.click(version(2).getByText('Добавить тестовое фото',{selector:'button'}));
 add();fireEvent.click(version(3).getByLabelText('Post',{selector:'button'}));body('Третий',3);
 const save=async()=>{
   fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
   await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy(),{timeout:10000});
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
 expect(version(2).getByLabelText('Story',{selector:'button'}).getAttribute('aria-pressed')).toBe('true');
 expect(version(2).getByTestId('media-count').textContent).toBe('1');
 expect(version(3).getByTestId('media-count').textContent).toBe('1');
 expect(document.querySelectorAll('.b-social-preview-item')).toHaveLength(0);
 fireEvent.click(version(2).getByLabelText('Post',{selector:'button'}));
 expect(text(2).value).toBe('История');
 fireEvent.click(version(2).getByLabelText('Story',{selector:'button'}));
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
 fireEvent.click(version(2).getByLabelText('Post',{selector:'button'}));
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
 fireEvent.click(version().getByLabelText('Написать первый комментарий',{selector:'button'}));
 fireEvent.change(version().getByRole('textbox',{name:'Первый комментарий'}),{target:{value:'Комментарий'}});
 fireEvent.click(version().getByLabelText('Добавить геопозицию',{selector:'button'}));
 const location=within(screen.getByLabelText('Геопозиция',{selector:'[role=dialog]'}));
 fireEvent.change(location.getByRole('textbox',{name:'Найти место'}),{target:{value:'Москва'}});
 fireEvent.click(location.getByText('Сохранить',{selector:'button'}));
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
 fireEvent.click(version().getByLabelText('Story',{selector:'button'}));
 expect(version().queryByRole('textbox')).toBeNull();
 expect(version().queryByRole('region',{name:'Превью ссылки'})).toBeNull();
 expect(version().queryByLabelText('Хэштегов: 1')).toBeNull();
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 expect(saved.destinations.map((d:any)=>[d.integrationId,d.overrides.body])).toEqual([[null,'Текст #сад https://example.org/'],['tg-one','']]);
 cleanup();mockLoaded=await mockRequest('/content/new-social');
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(version().getByRole('button',{name:'Загрузить'})).toBeTruthy());
 expect(screen.queryByRole('region',{name:'Версия поста 2'})).toBeNull();
 fireEvent.click(version().getByLabelText('Post',{selector:'button'}));
 expect(text().value).toBe('Текст #сад https://example.org/');
 expect(version().getByRole('region',{name:'Превью ссылки'})).toBeTruthy();
 expect(version().getByLabelText('Хэштегов: 1')).toBeTruthy();
 expect(version().getByRole('textbox',{name:'Первый комментарий'})).toHaveProperty('value','Комментарий');
 expect(version().getByRole('region',{name:'Геопозиция'}).textContent).toContain('Москва');
 fireEvent.click(version().getByRole('button',{name:'Изменить геопозицию'}));
 expect(screen.getByRole('textbox',{name:'Найти место'})).toHaveProperty('value','Москва');
 fireEvent.change(screen.getByRole('textbox',{name:'Найти место'}),{target:{value:'Казань'}});
 fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Закрыть'}));
 expect(version().getByRole('region',{name:'Геопозиция'}).textContent).toContain('Москва');
 fireEvent.click(version().getByRole('button',{name:'Удалить поле «Геопозиция»'}));
 expect(version().queryByRole('region',{name:'Геопозиция'})).toBeNull();
 fireEvent.click(version().getByRole('button',{name:'Удалить поле «Первый комментарий»'}));
 expect(version().queryByRole('textbox',{name:'Первый комментарий'})).toBeNull();
});

test('location search saves a selected point per version and restores the map without a new lookup',async()=>{
 const previousFetch=globalThis.fetch;
 const settings=jest.replaceProperty(process,'env',{...process.env,
   NEXT_PUBLIC_BTTY_PHOTON_URL:'https://search.example.org/api/',
   NEXT_PUBLIC_BTTY_TILE_URL:'https://tiles.example.org/{z}/{x}/{y}.png'});
 const lookup=jest.fn().mockResolvedValue({ok:true,json:async()=>({features:[
   {properties:{name:'Ошибочная точка'},geometry:{type:'Point',coordinates:[40,100]}},
   {properties:{street:'Садовая',housenumber:'15',city:'Москва'},geometry:{type:'Point',coordinates:[37.61,55.75]}},
   {properties:{name:'Садовая',osm_value:'bus_stop',city:'Москва'},geometry:{type:'Point',coordinates:[37.62,55.76]}},
 ]})});
 globalThis.fetch=lookup;
 try {
   render(<SocialEditor/>);
   fireEvent.click(version().getByLabelText('Добавить геопозицию',{selector:'button'}));
   const dialog=within(screen.getByLabelText('Геопозиция',{selector:'[role=dialog]'}));
   const input=dialog.getByRole('combobox',{name:'Найти место'});
   fireEvent.change(input,{target:{value:'Садовая 15'}});
   const option=await dialog.findByRole('option',{name:/Садовая, 15 Москва/});
   expect(dialog.getAllByRole('option')).toHaveLength(2);
   expect(dialog.getByRole('option',{name:/Садовая Остановка, Москва/})).toBeTruthy();
   expect(new URL(lookup.mock.calls[0][0]).searchParams.get('q')).toBe('Садовая 15');
   fireEvent.click(option);
   fireEvent.click(dialog.getByText('Сохранить',{selector:'button'}));
   expect(version().getByRole('img',{name:'Метка · Садовая, 15'})).toBeTruthy();
   add();
   fireEvent.click(version(2).getByRole('button',{name:'Удалить поле «Геопозиция»'}));
   fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
   await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
   const saved=mockRequest.mock.calls.find(call=>call[1]==='PATCH')?.[2];
   expect(saved.common.settings.bttyEditorFields[0].locationPoint).toEqual({lat:55.75,lon:37.61,zoom:16,address:'Москва'});
   expect(saved.common.settings.bttyEditorFields[1]).toBeNull();
   cleanup();
   mockLoaded={id:'loaded-social',type:'SOCIAL',version:2,formatKey:'post',title:'Черновик',
     common:{content:saved.common},publications:saved.destinations.map((d:any)=>({...d,kind:'STANDALONE',id:d.clientId,content:d.overrides}))};
   render(<SocialEditor contentId="loaded-social"/>);
   await screen.findByRole('img',{name:'Метка · Садовая, 15'});
   expect(lookup).toHaveBeenCalledTimes(1);
 } finally {
   settings.restore();
   globalThis.fetch=previousFetch;
 }
});

test('location previews follow the platform and device, and stay hidden in Story',async()=>{
 const channels=['vk','instagram','threads','max','wordpress','youtube','tiktok','odnoklassniki'];
 mockAccounts.push(...channels.map(platformKey=>({integrationId:platformKey,platformKey,name:platformKey,status:'VERIFIED',formats:['post','story']})));
 const settings=jest.replaceProperty(process,'env',{...process.env,NEXT_PUBLIC_BTTY_TILE_URL:'https://tiles.example.org/{z}/{x}/{y}.png'});
 try {
   const ids=mockAccounts.map(a=>a.integrationId);
   const fields={location:'Тестовое место',locationPoint:{lat:55.75,lon:37.61,zoom:15}};
   mockLoaded={id:'loaded-social',type:'SOCIAL',version:2,formatKey:'post',title:'Черновик',
     common:{content:{body:'Текст',format:'html',settings:{bttyPostVersions:[ids],bttyEditorFields:[fields]}}},
     publications:mockAccounts.map(a=>({...a,id:a.integrationId,clientId:a.integrationId,kind:'STANDALONE',
       formatKey:'post',content:{body:'Текст',format:'html'}}))};
   render(<SocialEditor contentId="loaded-social"/>);
   const preview=within(await screen.findByRole('complementary',{name:'Предпросмотр публикации'}));
   const cards=Array.from(document.querySelectorAll('.b-social-preview-item'));
   expect(cards).toHaveLength(10);
   expect(cards.filter(card=>card.querySelector('.b-social-location-map')).map(card=>card.getAttribute('aria-label')?.split(' · ')[1]))
     .toEqual(['Редакция','Новости','odnoklassniki']);
   expect(cards.filter(card=>card.textContent?.includes(fields.location)).map(card=>card.getAttribute('aria-label')?.split(' · ')[1]))
     .toEqual(['vk','instagram','odnoklassniki']);
   expect(preview.getAllByRole('img',{name:'Метка · Тестовое место'})).toHaveLength(3);
   expect(preview.queryByRole('button',{name:'Приблизить'})).toBeNull();
   expect(document.querySelector('.b-inst-header .b-inst-location')?.textContent).toBe(fields.location);
   expect(document.querySelector('.b-vk-location-widget')?.textContent).toContain('Геолокация');
   fireEvent.click(preview.getByRole('button',{name:'Настольный'}));
   expect(document.querySelector('.b-vk-location-widget')).toBeNull();
   expect(document.querySelector('.b-vk-header .b-vk-location-header')?.textContent).toBe(fields.location);
   fireEvent.click(version().getByRole('button',{name:/^Story/}));
   expect(preview.queryByRole('img',{name:'Метка · Тестовое место'})).toBeNull();
   expect(preview.queryByText(fields.location)).toBeNull();
 } finally {
   settings.restore();
   mockAccounts.splice(-channels.length);
 }
});

test('first comment is separate from the post and appears only on VK, Instagram and Threads',()=>{
 const channels=['vk','instagram','threads','max','wordpress','youtube','tiktok','odnoklassniki'];
 mockAccounts.push(...channels.map(platformKey=>({integrationId:platformKey,platformKey,name:platformKey,status:'VERIFIED',formats:['post']})));
 try {
   render(<SocialEditor/>);
   fireEvent.click(version().getByRole('checkbox',{name:'Все'}));
   body('Публикация');
   fireEvent.click(version().getByLabelText('Написать первый комментарий',{selector:'button'}));
   const comment='Первая строка\n#сад <b>текст</b>';
   fireEvent.change(version().getByRole('textbox',{name:'Первый комментарий'}),{target:{value:comment}});
   const cards=Array.from(document.querySelectorAll('.b-social-preview-item'));
   expect(cards).toHaveLength(10);
   const previews=cards.filter(card=>card.textContent?.includes(comment));
   expect(previews.map(card=>card.getAttribute('aria-label')?.split(' · ')[1])).toEqual(['vk','instagram','threads']);
   expect(previews[0].textContent).toContain('Автор');
   expect(previews[1].textContent).toContain('Ответить');
   expect(text().value).toBe('Публикация');
   fireEvent.click(version().getByRole('button',{name:'Удалить поле «Первый комментарий»'}));
   expect(document.querySelectorAll('.b-first-comment-preview')).toHaveLength(0);
 } finally {
   mockAccounts.splice(-channels.length);
 }
});

test('default hashtags follow real text without opening AI or making requests',()=>{
 render(<SocialEditor/>);
 const badge=()=>version().queryByRole('button',{name:'Подобрать хэштеги'});
 const ai=version().getByRole('button',{name:'AI · Быстрые команды'});
 expect(ai.getAttribute('aria-expanded')).toBe('false');
 expect(badge()).toBeNull();
 body('<p><br></p>');
 expect(badge()).toBeNull();
 body('<p>Я</p>');
 expect(badge()).toBeTruthy();
 expect(ai.getAttribute('aria-expanded')).toBe('true');
 fireEvent.click(ai);
 expect(ai.getAttribute('aria-expanded')).toBe('false');
 expect(version().queryByRole('group',{name:'Быстрые команды'})).toBeNull();
 body('<p>Я продолжил писать</p>');
 expect(badge()).toBeNull();
 fireEvent.click(ai);
 expect(ai.getAttribute('aria-expanded')).toBe('true');
 expect(badge()).toBeTruthy();
 fireEvent.click(version().getByRole('button',{name:'Настройки быстрых команд'}));
 expect(screen.getByRole('dialog',{name:'Настройки быстрых команд'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Закрыть'}));
 body('');
 expect(badge()).toBeNull();
 expect(ai.getAttribute('aria-expanded')).toBe('false');
 expect(mockRequest).not.toHaveBeenCalled();
});

test('saved quick buttons appear automatically in new posts and respect the project and user scope',()=>{
 const scope=mockCommands.scope;
 const other=['test','another-user'];
 const buttons=()=>[...document.querySelectorAll('.b-social-quick-command')].map(button=>button.textContent);
 try {
   render(<SocialEditor/>);
   fireEvent.click(version().getByRole('button',{name:'AI · Быстрые команды'}));
   fireEvent.click(version().getByRole('button',{name:'Настройки быстрых команд'}));
   const dialog=within(screen.getByRole('dialog'));
   fireEvent.change(dialog.getByLabelText('Переместить «Сделать короче»'),{target:{value:'hashtags'}});
   fireEvent.click(dialog.getByText('Сохранить',{selector:'button'}));
   cleanup();
   render(<SocialEditor/>);
   expect(buttons()).toEqual([]);
   body('Текст');
   expect(buttons()).toEqual(['Подобрать хэштеги','Сделать короче']);
   add();
   expect(buttons()).toEqual(['Подобрать хэштеги','Сделать короче','Подобрать хэштеги','Сделать короче']);
   body('',2);
   expect(buttons()).toEqual(['Подобрать хэштеги','Сделать короче']);
   cleanup();
   mockCommands.scope=other;
   render(<SocialEditor/>);
   body('Текст');
   expect(buttons()).toEqual(['Подобрать хэштеги']);
   expect(mockRequest).not.toHaveBeenCalled();
 } finally {
   mockCommands.scope=scope;
 }
});

test('AI is first, sends only the selected version and inserts hashtags inline on confirmation',async()=>{
 render(<SocialEditor/>);
 const button = (n:number,name:string)=>version(n).getByRole('button',{name,exact:true});
 const ai = 'AI · Быстрые команды';
 expect(version().getByRole('group',{name:'Инструменты публикации'}).firstElementChild).toBe(button(1,ai));
 fireEvent.click(button(1,ai));
 expect(button(1,'Настройки быстрых команд')).toBeTruthy();
 expect(version().queryByRole('button',{name:'Подобрать хэштеги'})).toBeNull();
 body('<p>Первый пост</p>');
 add();
 body('<p><strong>Сад</strong> и яблони. #Сад</p>',2);
 mockRequest.mockResolvedValueOnce({text:'#Яблони'});
 fireEvent.click(button(2,'Подобрать хэштеги'));
 const badge=button(2,'Подобрать хэштеги');
 expect(within(badge).getByRole('status',{name:'Подготовка результата'})).toBeTruthy();
 expect(badge.querySelector('svg')).toBeNull();
 expect(badge.getAttribute('aria-expanded')).toBe('false');
 expect(version(2).queryByRole('button',{name:'Настройки быстрых команд'})).toBeNull();
 expect(mockRequest).toHaveBeenCalledWith('/content/quick-command','POST',{command:'hashtags',text:'Сад и яблони. #Сад'});
 expect(await version(2).findByText('#Яблони')).toBeTruthy();
 expect(badge.getAttribute('aria-expanded')).toBe('true');
 expect(badge.querySelector('svg')).toBeTruthy();
 expect(within(badge).queryByRole('status')).toBeNull();
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(text(2).value).toBe('<p><strong>Сад</strong> и яблони. #Сад</p>');
 fireEvent.click(button(2,'Подобрать хэштеги'));
 expect(mockRequest).toHaveBeenCalledTimes(1);
 fireEvent.click(button(2,'Нравится'));
 expect(button(2,'Нравится').getAttribute('aria-pressed')).toBe('true');
 mockRequest.mockResolvedValueOnce({text:'#Яблони #Уход'});
 fireEvent.click(button(2,'Переписать'));
 expect(await version(2).findByText('#Яблони #Уход')).toBeTruthy();
 expect(button(2,'Нравится').getAttribute('aria-pressed')).toBe('false');
 fireEvent.click(button(2,'Добавить'));
 expect(text(2).value).toBe('<p><strong>Сад</strong> и яблони. #Сад</p><p>#Яблони #Уход</p>');
 expect(button(2,'Подобрать хэштеги')).toBeTruthy();
 expect(text().value).toBe('<p>Первый пост</p>');
 fireEvent.click(button(1,ai));
 expect(button(1,ai).getAttribute('aria-expanded')).toBe('false');
 expect(version().queryByRole('group',{name:'Быстрые команды'})).toBeNull();
 expect(button(2,ai).getAttribute('aria-expanded')).toBe('true');
 expect(button(2,'Подобрать хэштеги')).toBeTruthy();
 fireEvent.click(button(1,ai));
 expect(button(1,'Настройки быстрых команд')).toBeTruthy();
 expect(button(1,'Подобрать хэштеги')).toBeTruthy();
 fireEvent.click(button(2,'Story'));
 expect(version(2).queryByRole('button',{name:ai})).toBeNull();
});

test('closing a pending hashtag result ignores its late answer',async()=>{
 render(<SocialEditor/>);
 body('<p>Яблони</p>');
 let finish!:(value:{text:string})=>void;
 const delayed=new Promise<{text:string}>(resolve=>{finish=resolve;});
 mockRequest.mockReturnValueOnce(delayed);
 const click=(name:string)=>fireEvent.click(version().getByRole('button',{name,exact:true}));
 click('Подобрать хэштеги');
 click('Закрыть результат');
 await act(async()=>finish({text:'#Яблони'}));
 expect(version().queryByText('#Яблони')).toBeNull();
 expect(text().value).toBe('<p>Яблони</p>');
});

test('quick settings persist custom prompts, visibility and actions after moving a command',async()=>{
 const click=(name:string)=>fireEvent.click(screen.queryByLabelText(name,{selector:'button'}) ||
   screen.getByText(name,{selector:'button'}));
 const input=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
 render(<SocialEditor/>);
 click('AI · Быстрые команды');
 click('Настройки быстрых команд');
 click('Добавить группу');
 input('Название группы 2','Сад');
 click('Создать команду в группе Сад');
 input('Имя','Новый пост');
 input('Промпт','Напиши про яблони');
 fireEvent.click(screen.getByLabelText('Показывать только если в посте нет текста'));
 fireEvent.click(screen.getByLabelText('Добавить в конец'));
 click('Сохранить');
 const row=screen.getByText('Новый пост',{selector:'button'}).parentElement!;
 const transfer={setData:jest.fn(),effectAllowed:''};
 fireEvent.dragStart(row,{dataTransfer:transfer});
 fireEvent.drop(screen.getByLabelText('Название группы 1').closest('.b-social-quick-group')!,{dataTransfer:transfer});
 click('Сохранить');
 cleanup();
 render(<SocialEditor/>);
 mockRequest.mockResolvedValueOnce({text:'Яблони цветут.'});
 click('Новый пост');
 expect(mockRequest).toHaveBeenLastCalledWith('/content/quick-command','POST',{command:'custom',text:'',prompt:'Напиши про яблони'});
 await screen.findByText('Яблони цветут.');
 click('Добавить');
 expect(text().value).toBe('<p>Яблони цветут.</p>');
 expect(screen.queryByRole('button',{name:'Новый пост'})).toBeNull();
 click('Настройки быстрых команд');
 fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Подобрать хэштеги'}));
 input('Промпт','Сделай теги для сада');
 click('Сохранить');
 click('Сохранить');
 mockRequest.mockResolvedValueOnce({text:'#Сад'});
 click('Подобрать хэштеги');
 expect(mockRequest).toHaveBeenLastCalledWith('/content/quick-command','POST',{command:'hashtags',text:'Яблони цветут.',prompt:'Сделай теги для сада'});
 await screen.findByText('#Сад');
});

test('hashtags and typography preserve links and code',()=>{
 expect(hashtagCount('#сад #дерево_1 #Tree3 https://example.org/#link #')).toBe(3);
 expect(typographPost('<p>"Лес" - это... <code>"тест"</code> <a href="https://example.org/">"ссылка"</a></p>'))
   .toBe('<p>«Лес» — это… <code>"тест"</code> <a href="https://example.org/">"ссылка"</a></p>');
});

test('format labels belong to the selected type and the platform, independent of channel selection',()=>{
 const names=['vk','instagram','tiktok','youtube','telegram','ok','threads'];
 const labels=(format:string)=>names.map(platformKey=>socialFormatLabel({platformKey},format));
 expect(labels('story')).toEqual(['Story','Story',undefined,undefined,'Story','Story',undefined]);
 expect(labels('short_video')).toEqual(['Клип','Reels','Reels','Shorts',undefined,undefined,undefined]);
 expect(labels('post').every(label=>!label)).toBe(true);
 expect(socialFormatLabel({platformKey:'youtube',status:'UNAVAILABLE'},'short_video')).toBeUndefined();
 render(<SocialEditor/>);add();
 fireEvent.click(version(2).getByLabelText('Story',{selector:'button'}));
 expect(version(2).getByRole('button',{name:'Аккаунт: Редакция'}).querySelector('.b-social-format-label')?.textContent).toBe('Story');
 expect(version().queryByText('Story',{selector:'.b-social-format-label'})).toBeNull();
 expect(version(2).queryByLabelText('Дополнительные инструменты')).toBeNull();
 expect(version(2).queryByRole('button',{name:'Вставить эмодзи'})).toBeNull();
 expect(version().getByRole('button',{name:'Вставить эмодзи'})).toBeTruthy();
});

test('the extra tools keep independent draft attachments and do not change the body',async()=>{
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(method==='POST' && path==='/content')return {id:'new-social'};
   if(method==='PATCH'){saved=data;return {};}
   return {id:'new-social',type:'SOCIAL',version:saved?2:1,formatKey:'post',title:'Черновик',
     common:{content:saved?.common},publications:[]};
 });
 render(<SocialEditor/>);body('Пост');
 const open=(name:RegExp)=>{
   fireEvent.click(version().getByTitle('Дополнительные инструменты'));
   fireEvent.click(version().getByRole('menuitem',{name}));
 };
 open(/^Опрос/);
 fireEvent.change(version().getByLabelText('Вопрос'),{target:{value:'Какой цвет?'}});
 fireEvent.click(version().getByText('Добавить вариант ответа',{selector:'button'}));
 expect(version().getByLabelText('Вариант 3')).toBeTruthy();
 open(/^Прикрепить ссылку/);
 fireEvent.change(version().getByLabelText('Адрес ссылки'),{target:{value:'https://example.org/'}});
 open(/^Прикрепить кнопку/);
 fireEvent.change(version().getByLabelText('Текст кнопки'),{target:{value:'Открыть'}});
 open(/^Репост/);
 fireEvent.change(version().getByLabelText('Ссылка на публикацию'),{target:{value:'https://example.org/post'}});
 open(/^Загрузить файл по ссылке/);
 expect(version().getByLabelText('Ссылка на файл')).toBeTruthy();
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 expect(saved.common.body).toBe('Пост');
 expect(saved.common.settings.bttyEditorFields[0].poll.options).toHaveLength(3);
 expect(saved.common.settings.bttyEditorFields[0].link).toBe('https://example.org/');
 cleanup();mockLoaded=await mockRequest('/content/new-social');
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(version().getByLabelText('Вопрос')).toHaveProperty('value','Какой цвет?'));
 expect(version().getByLabelText('Текст кнопки')).toHaveProperty('value','Открыть');
 expect(version().getByLabelText('Ссылка на публикацию')).toHaveProperty('value','https://example.org/post');
 expect(version().getByLabelText('Адрес ссылки')).toHaveProperty('value','https://example.org/');
 fireEvent.click(version().getByRole('button',{name:'Reels/Shorts/Clips'}));
 expect(version().getByTitle('Дополнительные инструменты')).toBeTruthy();
 fireEvent.click(version().getByRole('button',{name:'Удалить поле «Опрос»'}));
 expect(version().queryByLabelText('Вопрос')).toBeNull();
});

test('poll options, quiz answers and settings survive reordering, deletion and reopening',async()=>{
 let saved:any;
 mockRequest.mockImplementation(async(path:string,method='GET',data:any)=>{
   if(method==='POST' && path==='/content')return {id:'new-social'};
   if(method==='PATCH'){saved=data;return {};}
   return {id:'new-social',type:'SOCIAL',version:saved?2:1,formatKey:'post',title:'Опрос',
     common:{content:saved?.common},publications:(saved?.destinations||[]).map((d:any)=>({...d,kind:'STANDALONE',id:d.clientId,content:d.overrides}))};
 });
 render(<SocialEditor/>);pick('Редакция');pick('Новости');body('Что выбрать?');
 fireEvent.click(version().getByTitle('Дополнительные инструменты'));
 fireEvent.click(version().getByRole('menuitem',{name:'Опрос'}));
 const poll=()=>within(version().getByLabelText('Опрос',{selector:'section'}));
 const check=(name:RegExp)=>fireEvent.click(poll().getByLabelText(name,{selector:'input[type=checkbox]'}));
 for (const [name,value] of [['Вопрос','Какой цвет?'],['Вариант 1','Красный'],['Вариант 2','Синий']]) {
   fireEvent.change(poll().getByLabelText(name),{target:{value}});
 }
 check(/Анонимное голосование/);check(/несколько ответов/);check(/Викторина/);check(/Результаты будут видны/);
 check(/Правильный ответ 2/);
 fireEvent.keyDown(poll().getByLabelText('Переместить вариант 2',{selector:'button'}),{key:'ArrowUp'});
 expect(poll().getByLabelText('Вариант 1')).toHaveProperty('value','Синий');
 expect(poll().getByLabelText('Правильный ответ 1')).toHaveProperty('checked',true);
 expect(screen.getAllByRole('region',{name:'Предпросмотр опроса'})).toHaveLength(2);
 expect([...document.querySelectorAll('.b-telegram-poll li')].map(e=>e.textContent)).toEqual(['Синий','Красный','Синий','Красный']);
 fireEvent.click(poll().getByLabelText('Удалить вариант 2',{selector:'button'}));
 expect(poll().queryByLabelText('Вариант 2')).toBeNull();
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
 await waitFor(()=>expect(screen.getByText('Сохранено')).toBeTruthy());
 expect(saved.common.settings.bttyEditorFields[0].poll).toEqual({question:'Какой цвет?',options:['Синий'],
   anonymous:true,multiple:true,quiz:true,correct:[0],hideResults:true});
 cleanup();mockLoaded=await mockRequest('/content/new-social');
 render(<SocialEditor contentId="loaded-social"/>);
 await waitFor(()=>expect(poll().getByLabelText('Вариант 1')).toHaveProperty('value','Синий'));
 expect(poll().getByLabelText('Правильный ответ 1')).toHaveProperty('checked',true);
 expect(poll().getByRole('checkbox',{name:/Результаты будут видны/})).toHaveProperty('checked',true);
 fireEvent.click(poll().getByLabelText('Удалить вариант 1',{selector:'button'}));
 expect(poll().queryByLabelText('Вариант 1')).toBeNull();
 fireEvent.click(poll().getByText('Добавить вариант ответа',{selector:'button'}));
 expect(poll().getByLabelText('Правильный ответ 1')).toHaveProperty('checked',false);
});

test('Telegram bot · create, edit, reorder and duplicate a keyboard, then recover the draft',()=>{
 const bot={...mockAccounts[0],integrationId:'test-bot',name:'Тестовый бот',telegramBot:true};
 mockAccounts.push(bot);
 try {
   const first=render(<SocialEditor/>);
   pick(bot.name);
   body('Пост');
   fireEvent.click(version().getByTitle('Дополнительные инструменты'));
   fireEvent.click(version().getByRole('menuitem',{name:/Прикрепить кнопку/}));
   const fill=(name:string,url:string)=>{
     fireEvent.change(version().getByLabelText('Название'),{target:{value:name}});
     fireEvent.change(version().getByLabelText('Ссылка'),{target:{value:url}});
     fireEvent.click(version().getByRole('button',{name:'Сохранить',exact:true}));
   };
   fireEvent.click(version().getByRole('button',{name:'Добавить ряд кнопок'}));
   fill('Первая','https://telegram.org/');
   fireEvent.click(version().getByRole('button',{name:'Добавить кнопку в ряд 1'}));
   fill('Вторая','https://telegram.org/faq');
   fireEvent.keyDown(version().getByRole('button',{name:'Вторая',exact:true}),{key:'ArrowLeft',altKey:true});
   const names=()=>[...document.querySelectorAll('.b-telegram-inline-button')].map(e=>e.textContent);
   expect(names()).toEqual(['Вторая','Первая']);
   fireEvent.click(version().getByRole('button',{name:'Добавить ряд кнопок'}));
   fill('Третья','https://telegram.org/blog');
   fireEvent.click(version().getByRole('button',{name:'Изменить кнопку «Третья»'}));
   fill('Блог','https://telegram.org/blog');
   first.unmount();
   render(<SocialEditor/>);
   expect(names()).toEqual(['Вторая','Первая','Блог']);
   add();
   fireEvent.click(version().getByRole('button',{name:'Дублировать версию 1'}));
   fireEvent.click(version().getByRole('button',{name:'Изменить кнопку «Блог»'}));
   fireEvent.click(version().getByRole('button',{name:'Удалить кнопку'}));
   expect(names()).toEqual(['Вторая','Первая']);
   expect(version(2).getByText('Блог')).toBeTruthy();
 } finally { mockAccounts.pop(); }
});

test('poll, button and repost previews follow the selected account and disappear in Story',()=>{
 mockLoaded={id:'loaded-social',type:'SOCIAL',version:1,formatKey:'post',title:'Опрос',
   common:{content:{body:'Текст',format:'html',settings:{bttyPostVersions:[[]],bttyEditorFields:[{
     poll:{question:'Выбор',options:['А','Б'],hideResults:true},
     button:{label:'Читать',url:'https://example.org/'},repost:'https://example.org/post',
   }]}}},publications:[]};
 render(<SocialEditor contentId="loaded-social"/>);pick('Редакция');
 const preview=within(screen.getByRole('region',{name:'Предпросмотр Telegram'}));
 expect(preview.getByText('Читать')).toBeTruthy();
 expect(preview.getByTitle('https://example.org/post')).toBeTruthy();
 expect(preview.getByText('Нет голосов')).toBeTruthy();
 expect(preview.getByRole('article',{name:'Опрос Telegram'}).textContent).toContain('Выбор');
 fireEvent.click(version().getByLabelText('Story',{selector:'button'}));
 expect(screen.queryByRole('region',{name:'Предпросмотр опроса'})).toBeNull();
 expect(screen.queryByText('Читать')).toBeNull();
});

test('explicit link previews use only safe URL schemes and leave body links intact',()=>{
 const body='https://example.org/';
 expect(socialLinkState(body,{bttyAttachedLink:'https://example.com/'}).url).toBe('https://example.com/');
 expect(socialLinkState(body,{bttyAttachedLink:'javascript:alert(1)'}).url).toBe(body);
 expect(socialLinkState(body,{bttyAttachedLink:'https://user:pass@example.com/'}).url).toBe(body);
});

test('the URL upload rejects local, credentialed and non-HTTPS locations before any request',async()=>{
 const original=globalThis.fetch;
 const fetchMock=jest.fn();
 globalThis.fetch=fetchMock;
 try {
   for(const url of ['https://localhost/a.png','https://127.0.0.1/a.png','https://[::1]/a.png','https://a:b@example.org/file','http://example.org/a.png']) {
     await expect(fileFromUrl(url,new AbortController().signal)).rejects.toThrow();
   }
   expect(fetchMock).not.toHaveBeenCalled();
 } finally {globalThis.fetch=original;}
});

test('URL upload checks the file signature across chunks and uses a credential-free request',async()=>{
 const original=globalThis.fetch;
 const response=(parts:number[][],size='0')=>({
   ok:true,headers:{get:(key:string)=>key==='content-type'?'image/png':size},
   body:{getReader:()=>({
     read:async()=>parts.length?{value:new Uint8Array(parts.shift()!),done:false}:{done:true},
     cancel:async()=>{},
   })},
 });
 const fetchMock=jest.fn().mockResolvedValueOnce(response([[137,80,78],[71,13,10,26,10,0,0,0,0]]))
   .mockResolvedValueOnce(response([[60,104,116,109,108,62]]))
   .mockResolvedValueOnce(response([],'31457281'));
 globalThis.fetch=fetchMock;
 const url='https://example.org/photo.png', signal=new AbortController().signal;
 try {
   const file=await fileFromUrl(url,signal);
   expect(file.type).toBe('image/png');
   expect(file.size).toBe(12);
   expect(fetchMock).toHaveBeenCalledWith(url,expect.objectContaining({credentials:'omit',redirect:'error',mode:'cors'}));
   await expect(fileFromUrl(url,signal)).rejects.toThrow('Содержимое файла');
   await expect(fileFromUrl(url,signal)).rejects.toThrow('Файл слишком большой');
 } finally {globalThis.fetch=original;}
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
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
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
 fireEvent.click(screen.getByText('В черновик',{selector:'button'}));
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
  expect(screen.queryByRole('button',{name:'Запланировать'})).toBeNull();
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
 fireEvent.click(version().getByText('Добавить тестовое фото',{selector:'button'}));
 expect(version(2).getByTestId('media-count').textContent).toBe('0');
 expect(text().value).toBe('Правка до выбора фото');
 expect(version().getByTestId('media-count').textContent).toBe('1');
});

test('the mobile panel toggle opens the selected panel and returns to the editor',()=>{
  const original = window.matchMedia;
  window.matchMedia = jest.fn(query=>({matches:query==='(max-width:820px)'} as MediaQueryList));
  try {
    render(<><div id="b-social-top-actions"/><SocialEditor/></>);
    pick('Редакция');
    body('Текст на телефоне');
    const page = document.querySelector('.b-social-page')!;
    const toggle = (action:string) => fireEvent.click(screen.getByRole('button',{name:action+' правую панель'}));
    expect(page.getAttribute('data-mobile-pane')).toBe('editor');
    toggle('Развернуть');
    expect(page.getAttribute('data-mobile-pane')).toBe('preview');
    expect(page.getAttribute('data-side-collapsed')).toBe('false');
    fireEvent.click(screen.getByRole('button',{name:'Обсуждение',exact:true}));
    toggle('Свернуть');
    expect(page.getAttribute('data-mobile-pane')).toBe('editor');
    toggle('Развернуть');
    expect(page.getAttribute('data-side-mode')).toBe('discussion');
    expect(page.getAttribute('data-mobile-pane')).toBe('preview');
    toggle('Свернуть');
    expect(text().value).toBe('Текст на телефоне');
    expect(mockRequest).not.toHaveBeenCalled();
  } finally {
    window.matchMedia = original;
  }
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
