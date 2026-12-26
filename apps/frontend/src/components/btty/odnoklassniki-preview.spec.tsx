import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {OdnoklassnikiPreview} from './odnoklassniki-preview';
import {threadsPreviewText} from './threads-preview-text';
import {SocialPlatformSettings,hasSocialPlatformSettings} from './social-platform-settings';
import {PlatformIcon} from '@gitroom/frontend/components/ui/platform.icon.component';
jest.mock('./content',()=>({RichPreview:({body,format}:any)=><span>{threadsPreviewText(body,format)}</span>}));
jest.mock('./social-link-preview',()=>({useSocialLinkPreviewData:(_body:string,settings:any)=>settings?.bttyLinkPreview?.enabled?{url:'https://example.com/',data:{title:'Название сайта',description:'Описание'},imageUrl:'/api/btty/v1/link-preview/images/fixture'}:{}}));
afterEach(cleanup);
const base={name:'Одноклассники',body:'<p>Первая строка</p><p>Вторая строка</p>',media:[],timestamp:'2026-12-26T09:00:00Z'};
test('Post has the reference feed/header/date/illustrative reactions with no invented settings',()=>{
 render(<OdnoklassnikiPreview {...base}/>);
 expect(screen.getByLabelText('Публикация Одноклассников')).toBeTruthy();
 expect(screen.getByText('26 дек')).toBeTruthy();expect(screen.getByText('Комментировать')).toBeTruthy();expect(screen.getByText('Класс')).toBeTruthy();
 expect(screen.getByLabelText('Пример реакций в макете Одноклассников').textContent).toContain('1');
 expect(hasSocialPlatformSettings('ok')).toBe(false);
});
test.each(['story','short_video'])('%s shows only inert standalone text and never converts or discards attachments',formatKey=>{
 const media=[{path:'/one.jpg'},{path:'/two.mp4'}],before=JSON.stringify(media);
 const {container,rerender}=render(<OdnoklassnikiPreview {...base} body={'<p>Текст</p><blockquote>Цитата</blockquote><script>bad()</script>'} media={media} formatKey={formatKey}/>);
 expect(container.querySelector('.b-ok-standalone')?.textContent).toBe('Текст\n\nЦитата');
 expect(container.querySelector('.b-ok-post,img,video,script')).toBeNull();
 rerender(<OdnoklassnikiPreview {...base} body="" media={media} formatKey={formatKey}/>);
 expect(screen.getByText('Предпросмотр недоступен!')).toBeTruthy();expect(JSON.stringify(media)).toBe(before);
});
test('show more expands only the read-only preview and preserves the original attachment order',()=>{
 const media=[{id:'one',path:'/first.jpg'},{id:'two',path:'/second.jpg'},{id:'three',path:'/third.jpg'}],before=JSON.stringify(media);
 const {container}=render(<OdnoklassnikiPreview {...base} media={media}/>);
 expect(container.querySelectorAll('.b-ok-media-item')).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:'Показать еще'}));
 expect([...container.querySelectorAll('.b-provider-photo-image')].map(e=>e.getAttribute('src'))).toEqual(media.map(e=>e.path));
 expect(screen.queryByRole('button')).toBeNull();expect(JSON.stringify(media)).toBe(before);
});
test('video stays silent/paused, uses real duration and clears metadata when the attachment changes',()=>{
 const {container,rerender}=render(<OdnoklassnikiPreview {...base} media={[{id:'one',path:'/one.mp4'}]}/>);
 const video=container.querySelector('video')!;expect(video.autoplay).toBe(false);expect(video.muted).toBe(true);
 Object.defineProperties(video,{duration:{value:5.9},videoWidth:{value:736},videoHeight:{value:554}});fireEvent.loadedMetadata(video);
 expect(container.querySelector('.b-ok-duration')?.textContent).toBe('00:05');
 expect(container.querySelector('.b-ok-media-item')?.getAttribute('data-square')).toBeNull();
 rerender(<OdnoklassnikiPreview {...base} media={[{id:'two',path:'/two.mp4'}]}/>);
 expect(container.querySelector('.b-ok-duration')).toBeNull();expect(container.querySelector('.b-ok-media-item')?.getAttribute('data-square')).toBe('true');
});
test('link preference hides only the card; source text and saved provider settings remain intact',()=>{
 const body='<p>https://example.com/</p>',settings={other:'keep',bttyLinkPreview:{enabled:true}};
 const {rerender}=render(<OdnoklassnikiPreview {...base} body={body} settings={settings}/>);
 expect(screen.getByLabelText('Превью ссылки')).toBeTruthy();
 rerender(<OdnoklassnikiPreview {...base} body={body} settings={{...settings,bttyLinkPreview:{enabled:false}}}/>);
 expect(screen.queryByLabelText('Превью ссылки')).toBeNull();expect(screen.getByText('https://example.com/')).toBeTruthy();expect(settings.other).toBe('keep');expect(body).toBe('<p>https://example.com/</p>');
});
test('OK contributes no fake preferences to a selected-platform union and has a local network icon',()=>{
 const onChange=jest.fn(),targets=[{platformKey:'ok',settings:{custom:'keep'}},{platformKey:'telegram',settings:{pin:false}}],before=JSON.stringify(targets);
 const {rerender}=render(<SocialPlatformSettings targets={[targets[0]]} onChange={onChange} onClose={()=>{}}/>);
 expect(screen.queryByRole('region')).toBeNull();
 rerender(<SocialPlatformSettings targets={targets} onChange={onChange} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('checkbox',{name:/Закрепить/}));expect(onChange).toHaveBeenLastCalledWith('pin',['telegram','vk'],true);expect(JSON.stringify(targets)).toBe(before);
 rerender(<PlatformIcon identifier="ok" size={16}/>);expect(screen.getByRole('img').getAttribute('src')).toBe('/btty-preview/odnoklassniki/icon.svg');
});
