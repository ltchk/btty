import React from 'react';
import {render, screen, fireEvent, cleanup, waitFor} from '@testing-library/react';
import {SocialEditor} from './content-editor';
import {sameSocialMedia, independentSocialContent} from './social-workspace';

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
jest.mock('@gitroom/frontend/components/new-launch/editor', () => ({Editor:({value,onChange,pictures,setImages,readOnly,textEditor}:any)=>{
  // Match Tiptap's initial-content lifecycle: a changed value prop alone does
  // not replace its document. This catches hydration hidden by controlled mocks.
  const [document, setDocument] = require('react').useState(value);
  // Native media callbacks may retain the closure from before a text/settings
  // update. They must still address the same destination by stable clientId.
  const retainedMediaChange = require('react').useRef(setImages).current;
  require('react').useEffect(()=>setImages(pictures.map((m:any)=>({...m,chosen:false,selected:false}))),[]);
  return <div>
    <textarea aria-label="Текст публикации" value={document} readOnly={readOnly} onChange={e=>{setDocument(e.target.value);onChange(e.target.value);}}/>
    <span data-testid="media-count">{pictures.length}</span>
    <output data-testid="annotation-warnings">{JSON.stringify(textEditor?.({onFiles:()=>{},registerCommands:()=>{}})?.props.limitWarnings||[])}</output>
    <button type="button" disabled={readOnly} onClick={()=>retainedMediaChange([{id:'native-media',path:'/sample.jpg'}])}>Добавить тестовое фото</button>
  </div>;
}}));
const text=()=>screen.getByLabelText('Текст публикации') as HTMLTextAreaElement;
const pick=(name:string)=>fireEvent.click(screen.getByRole('button',{name:'Аккаунт: '+name,exact:true}));
const version=(name:string)=>fireEvent.click(screen.getByRole('tab',{name:new RegExp(name)}));
const visibleLimitMessages=()=>Array.from(document.querySelectorAll('.b-social-text-limit-messages > p')).map(e=>e.textContent);
const accountDescription=(name:string)=>(screen.getByRole('button',{name:'Аккаунт: '+name,exact:true}).getAttribute('aria-describedby')||'').split(' ').map(id=>document.getElementById(id)?.textContent).filter(Boolean);
beforeEach(()=>{
  globalThis.ResizeObserver=class {observe(){} unobserve(){} disconnect(){}} as any;
  Object.defineProperty(globalThis.crypto,'randomUUID',{configurable:true,value:()=>Math.random().toString(36)});
  mockLoaded=undefined;
  mockRequest.mockResolvedValue({});
});
afterEach(()=>{cleanup();mockRole='ADMIN';mockRequest.mockReset();});

test('visible text limit notices follow the open text; independent account errors remain accessible',()=>{
 render(<SocialEditor/>);fireEvent.change(text(),{target:{value:'а'.repeat(5000)}});pick('Редакция');pick('Новости');
 const message='Вы превысили максимальную длину текста для Telegram. Лишних символов — 904.';
 expect(visibleLimitMessages()).toEqual([message]);
 for(const name of ['Редакция','Новости']){
  const ids=screen.getByRole('button',{name:'Аккаунт: '+name,exact:true}).getAttribute('aria-describedby')?.split(' ')||[];
  expect(ids.some(id=>document.getElementById(id)?.textContent===message)).toBe(true);
 }
 version('Редакция');fireEvent.change(text(),{target:{value:'а'.repeat(490)}});
 expect(visibleLimitMessages()).toEqual([]);
 expect(accountDescription('Новости')).toContain(message);
 expect(accountDescription('Редакция')).not.toContain(message);
 version('Новости');expect(text().value).toHaveLength(5000);
 expect(visibleLimitMessages()).toEqual([message]);
 pick('Новости');expect(visibleLimitMessages()).toEqual([]);
 expect(text().value).toHaveLength(490);expect(mockRequest).not.toHaveBeenCalled();
});

test('inline markers recalculate the open text after shortening it while account notices and versions stay independent',()=>{
 render(<SocialEditor/>);fireEvent.change(text(),{target:{value:'а'.repeat(5000)}});pick('Редакция');pick('Новости');version('Редакция');
 const annotations=()=>JSON.parse(screen.getByTestId('annotation-warnings').textContent!);
 expect(annotations().map((w:any)=>w.count)).toEqual([5000,5000]);
 fireEvent.change(text(),{target:{value:'а'.repeat(4500)}});
 expect(annotations().map((w:any)=>[w.count,w.excess])).toEqual([[4500,404],[4500,404]]);
 expect(accountDescription('Новости')).toContain('Вы превысили максимальную длину текста для Telegram. Лишних символов — 904.');
 expect(visibleLimitMessages()).toEqual(['Вы превысили максимальную длину текста для Telegram. Лишних символов — 404.']);
 fireEvent.change(text(),{target:{value:'а'.repeat(4000)}});expect(annotations()).toEqual([]);expect(visibleLimitMessages()).toEqual([]);
 version('Новости');expect(text().value).toHaveLength(5000);expect(annotations()).toHaveLength(2);
 version('Редакция');expect(text().value).toHaveLength(4000);expect(mockRequest).not.toHaveBeenCalled();
});

test('inline guidance includes a selected account whose own saved text is below its limit',()=>{
 render(<SocialEditor/>);fireEvent.change(text(),{target:{value:'Короткая версия'}});pick('Новости');pick('Редакция');
 fireEvent.change(text(),{target:{value:'а'.repeat(4500)}});
 const warnings=JSON.parse(screen.getByTestId('annotation-warnings').textContent!);
 expect(warnings.map((w:any)=>[w.accountName,w.excess])).toEqual([['Новости',404],['Редакция',404]]);
 version('Новости');expect(text().value).toBe('Короткая версия');
 expect(JSON.parse(screen.getByTestId('annotation-warnings').textContent!)).toEqual([]);
 expect(mockRequest).not.toHaveBeenCalled();
});

test('recipient buttons and version tabs are independent; two accounts of one network keep individual text/media',()=>{
  render(<SocialEditor/>);
  fireEvent.change(text(),{target:{value:'Общий текст'}});
  pick('Редакция');
  expect(screen.queryByRole('tab',{name:'Общий контент'})).toBeNull();
  pick('Новости');
  version('Редакция');
  fireEvent.change(text(),{target:{value:'Только редакция'}});
  fireEvent.click(screen.getByRole('button',{name:'Добавить тестовое фото'}));
  version('Новости');
  expect(text().value).toBe('Общий текст');
  expect(screen.getByTestId('media-count').textContent).toBe('0');
  fireEvent.change(text(),{target:{value:'Только новости'}});
  version('Редакция');
  expect(text().value).toBe('Только редакция');
  expect(screen.getByTestId('media-count').textContent).toBe('1');
  version('Новости');
  expect(text().value).toBe('Только новости');
  expect(screen.queryByRole('tab',{name:'Общий контент'})).toBeNull();
  expect(screen.queryByRole('tab',{name:'Все',exact:true})).toBeNull();
  expect(screen.getByRole('button',{name:'Аккаунт: Редакция'}).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button',{name:'Аккаунт: Новости'}).getAttribute('aria-pressed')).toBe('true');
  expect(mockRequest).not.toHaveBeenCalled();
});

test('format switches preserve text/media, reflect active account capabilities, and do not alter another version',()=>{
  render(<SocialEditor/>);
  pick('Редакция');pick('Новости');version('Редакция');
  fireEvent.change(text(),{target:{value:'Содержание'}});
  fireEvent.click(screen.getByRole('button',{name:'Добавить тестовое фото'}));
  fireEvent.click(screen.getByRole('button',{name:'Story',exact:true}));
  expect(text().value).toBe('Содержание');
  expect(screen.getByTestId('media-count').textContent).toBe('1');
  expect(document.querySelector('.b-social-preview-frame')?.getAttribute('data-format')).toBe('story');
  version('Новости');
  const unsupported=screen.getByRole('button',{name:'Story — не поддерживается аккаунтом'});
  expect((unsupported as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(unsupported);
  expect(unsupported.getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByText('Аккаунт «Новости» не поддерживает формат «История».')).toBeNull();
  expect(document.querySelector('.b-social-preview-frame')?.getAttribute('data-format')).toBe('story');
  version('Редакция');
  expect(screen.getByRole('button',{name:'Story',exact:true}).getAttribute('aria-pressed')).toBe('true');
  expect(text().value).toBe('Содержание');
});

test('keyboard navigation only activates selected account versions and never exposes COMMON',()=>{
  render(<SocialEditor/>);pick('Редакция');pick('Новости');
  version('Редакция');
  fireEvent.keyDown(screen.getByRole('tab',{name:/Редакция/}),{key:'ArrowDown'});
  expect(screen.getByRole('tab',{name:/Новости/}).getAttribute('aria-selected')).toBe('true');
  expect(screen.getAllByRole('button',{name:/Аккаунт:/}).every(b=>b.getAttribute('aria-pressed')==='true')).toBe(true);
  pick('Новости');
  expect(screen.queryByRole('tab',{name:'Общий контент'})).toBeNull();
  expect(screen.getByRole('tab',{name:/Редакция/}).getAttribute('aria-selected')).toBe('true');
});

test('read-only role can inspect versions but cannot alter recipients/content/formats',()=>{
  mockRole='USER';render(<SocialEditor/>);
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


test('adding an account snapshots the active text/media, then both accounts remain independent',()=>{
  render(<SocialEditor/>);pick('Редакция');
  fireEvent.change(text(),{target:{value:'Первый текст'}});
  fireEvent.click(screen.getByRole('button',{name:'Добавить тестовое фото'}));
  pick('Новости');version('Новости');
  expect(text().value).toBe('Первый текст');
  expect(screen.getByTestId('media-count').textContent).toBe('1');
  fireEvent.change(text(),{target:{value:'Отдельная копия'}});
  version('Редакция');
  expect(text().value).toBe('Первый текст');
  version('Новости');
  expect(text().value).toBe('Отдельная копия');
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


test('retained native media callback survives a new destination object created by text editing',()=>{
  render(<SocialEditor/>);pick('Редакция');pick('Новости');version('Редакция');
  fireEvent.change(text(),{target:{value:'Правка до выбора фото'}});
  fireEvent.click(screen.getByRole('button',{name:'Добавить тестовое фото'}));
  version('Новости');expect(screen.getByTestId('media-count').textContent).toBe('0');
  version('Редакция');expect(text().value).toBe('Правка до выбора фото');
  expect(screen.getByTestId('media-count').textContent).toBe('1');
});

test('header mode/collapse actions preserve the editor document and recipients without writing',()=>{
  render(<><div id="b-social-top-actions"/><SocialEditor/></>);
  pick('Редакция');pick('Новости');version('Редакция');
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
  pick('Новости');
  expect(text().value).toBe('Сохранённая версия');
  fireEvent.change(text(),{target:{value:'Новая копия'}});
  version('Редакция');expect(text().value).toBe('Сохранённая версия');
  expect(screen.queryByRole('tab',{name:'Общий контент'})).toBeNull();
});

test('snapshot settings are not shared by reference across independent versions',()=>{
  const active={body:'Текст',format:'html',settings:{nested:{caption:'Исходный'}}};
  const copy=independentSocialContent(active);
  copy.settings.nested.caption='Изменённый';
  expect(active.settings.nested.caption).toBe('Исходный');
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


test('shared Telegram preferences persist across active tabs and update only selected compatible versions',()=>{
 render(<SocialEditor/>);pick('Редакция');
 fireEvent.click(screen.getByRole('checkbox',{name:/Закрепить/}));
 pick('Новости');
 expect(screen.getByRole('checkbox',{name:/Закрепить/}).getAttribute('aria-checked')).toBe('mixed');
 fireEvent.click(screen.getByRole('checkbox',{name:/Закрепить/}));
 version('Редакция');expect((screen.getByRole('checkbox',{name:/Закрепить/}) as HTMLInputElement).checked).toBe(true);
 version('Новости');expect((screen.getByRole('checkbox',{name:/Закрепить/}) as HTMLInputElement).checked).toBe(true);
 pick('Новости');expect((screen.getByRole('checkbox',{name:/Закрепить/}) as HTMLInputElement).checked).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Закрыть настройки'}));
 expect(screen.queryByRole('region',{name:'Настройки публикации'})).toBeNull();
 expect(mockRequest).not.toHaveBeenCalled();
});
