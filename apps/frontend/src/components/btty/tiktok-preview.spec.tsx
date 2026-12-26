import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {TiktokPreview} from './tiktok-preview';
afterEach(cleanup);
test('no attachment shows the observed unavailable state even with text; source is untouched',()=>{
 const body='<p>Только текст</p>',media:any[]=[];
 const {container}=render(<TiktokPreview name="Канал" body={body} media={media}/>);
 expect(screen.getByText('Предпросмотр недоступен!')).toBeTruthy();
 expect(container.querySelector('.b-tiktok-post')).toBeNull();
 expect(container.querySelector('video,img')).toBeNull();expect(media).toEqual([]);expect(body).toBe('<p>Только текст</p>');
});
test('media caption preserves block boundaries as inert text and never mutates media order',()=>{
 const media=[{id:'one',path:'/first.jpg'},{id:'two',path:'/second.mp4'}],before=JSON.stringify(media);
 const {container}=render(<TiktokPreview name="Имя" username="login" body={'<p>Первый</p><p><b>Второй</b></p><script>alert(1)</script>'} media={media}/>);
 expect(container.querySelector('.b-tiktok-caption')?.textContent).toBe('Первый\n\nВторой');
 expect(container.querySelector('.b-tiktok-caption b,script')).toBeNull();
 expect(container.querySelector('.b-tiktok-media img')?.getAttribute('src')).toBe('/first.jpg');
 expect(container.querySelector('.b-tiktok-login')?.textContent).toBe('login');expect(JSON.stringify(media)).toBe(before);
 expect(screen.queryByRole('button')).toBeNull();
});
test('native video is paused and muted; metadata ratio is reset for another attachment',()=>{
 const {container,rerender}=render(<TiktokPreview name="Канал" body="Описание" media={[{id:'one',path:'/one.mp4'}]}/>);
 const video=container.querySelector('video')!;
 expect(video.autoplay).toBe(false);expect(video.muted).toBe(true);
 Object.defineProperties(video,{videoWidth:{value:1920},videoHeight:{value:1080}});fireEvent.loadedMetadata(video);
 expect(container.querySelector('.b-tiktok-media')?.getAttribute('data-landscape')).toBe('true');
 rerender(<TiktokPreview name="Другой" body="Новая версия" media={[{id:'two',path:'/two.jpg'}]}/>);
 expect(container.querySelector('.b-tiktok-media')?.getAttribute('data-landscape')).toBeNull();
 expect(container.querySelector('.b-tiktok-caption')?.textContent).toBe('Новая версия');
 const image=container.querySelector('.b-tiktok-media img')!;
 Object.defineProperties(image,{naturalWidth:{value:600},naturalHeight:{value:1200}});fireEvent.load(image);
 expect((container.querySelector('.b-tiktok-media') as HTMLElement).style.getPropertyValue('--tt-media-ratio')).toBe('0.5');
});
test('removing the media removes the visual player without changing the caption source',()=>{
 const {rerender}=render(<TiktokPreview name="Канал" body="Текст остаётся" media={[{path:'/one.jpg'}]}/>);
 expect(screen.getByText('Текст остаётся')).toBeTruthy();
 rerender(<TiktokPreview name="Канал" body="Текст остаётся" media={[]}/>);
 expect(screen.getByText('Предпросмотр недоступен!')).toBeTruthy();
 expect(screen.queryByLabelText('Публикация TikTok')).toBeNull();
});
