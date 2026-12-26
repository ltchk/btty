import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {YoutubeFeedPreview,YoutubeShortsPreview,youtubeDuration,youtubeMediaIssues} from './youtube-preview';

afterEach(cleanup);

test('video duration uses actual metadata, handles hours and rejects invalid values',()=>{
 expect(youtubeDuration(5.9)).toBe('0:05');
 expect(youtubeDuration(125)).toBe('2:05');
 expect(youtubeDuration(3661)).toBe('1:01:01');
 expect(youtubeDuration(Infinity)).toBeUndefined();
 expect(youtubeDuration(NaN)).toBeUndefined();
 expect(youtubeDuration(-1)).toBeUndefined();
});

test('native video title and description stay separate and preserve Editor.js block boundaries',()=>{
 const body='<p><b>Описание</b> <a href="https://example.com">ссылки</a></p><blockquote>Цитата</blockquote><ol><li>Первый</li><li>Второй</li></ol>';
 const {container,rerender}=render(<YoutubeFeedPreview name="Канал" title="Название видео" body={body} media={[]}/>);
 expect(container.querySelector('.b-youtube-title')?.textContent).toBe('Название видео');
 expect(container.querySelector('.b-youtube-description')?.textContent).toBe('Описание ссылки https://example.com\n\nЦитата\n\n1. Первый\n2. Второй');
 expect(container.querySelector('.b-youtube-description b')).toBeNull();
 expect(body).toContain('<ol><li>Первый</li>');
 rerender(<YoutubeFeedPreview name="Другой канал" title="Другое видео" body="Другая версия" format="text" media={[]}/>);
 expect(screen.queryByText('Название видео')).toBeNull();
 expect(container.querySelector('.b-youtube-title')?.textContent).toBe('Другое видео');
 expect(container.querySelector('.b-youtube-description')?.textContent).toBe('Другая версия');
});

test('video stays silent and paused; duration is cleared when the active media changes',()=>{
 const {container,rerender}=render(<YoutubeFeedPreview name="Канал" body="" media={[{id:'one',path:'/one.mp4'}]}/>);
 const video=container.querySelector('video')!;
 expect(video.autoplay).toBe(false);
 expect(video.muted).toBe(true);
 expect(container.querySelector('.b-youtube-duration')).toBeNull();
 Object.defineProperty(video,'duration',{configurable:true,value:5.9});
 fireEvent.loadedMetadata(video);
 expect(container.querySelector('.b-youtube-duration')?.textContent).toBe('0:05');
 rerender(<YoutubeFeedPreview name="Канал" body="" media={[{id:'two',path:'/two.mp4'}]}/>);
 expect(container.querySelector('video')?.getAttribute('src')).toBe('/two.mp4');
 expect(container.querySelector('.b-youtube-duration')).toBeNull();
});

test('only the first attachment is presented and the source order is never changed',()=>{
 const media=[{id:'one',path:'/first.jpg'},{id:'two',path:'/second.mp4'}];
 const before=JSON.stringify(media);
 const {container}=render(<YoutubeFeedPreview name="Канал" body="" media={media}/>);
 expect(container.querySelector('.b-youtube-media img')?.getAttribute('src')).toBe('/first.jpg');
 expect(container.querySelector('.b-youtube-media video')).toBeNull();
 expect(JSON.stringify(media)).toBe(before);
 expect(screen.queryByRole('button')).toBeNull();
 expect(screen.getByLabelText('Пример статистики в макете YouTube')).toBeTruthy();
});

test('empty media keeps a bounded cover without inventing a title, duration or source',()=>{
 const {container}=render(<YoutubeFeedPreview name="Канал" body="" media={[]}/>);
 expect(container.querySelector('.b-youtube-media')).toBeTruthy();
 expect(container.querySelector('.b-youtube-media img,.b-youtube-media video')).toBeNull();
 expect(container.querySelector('.b-youtube-title')).toBeNull();
 expect(container.querySelector('.b-youtube-duration')).toBeNull();
 expect(container.querySelector('.b-youtube-description')).toBeNull();
});

test('Shorts presents a paused portrait frame with independent title and separate description',()=>{
 const media=[{id:'one',path:'/first.mp4'},{id:'two',path:'/second.mp4'}];
 const before=JSON.stringify(media);
 const {container,rerender}=render(<YoutubeShortsPreview name="Канал редакции" title="Заголовок Shorts" body="Описание" media={media}/>);
 expect(container.querySelector('.b-youtube-short-title')?.textContent).toBe('Заголовок Shorts');
 expect(container.querySelector('.b-youtube-description')?.textContent).toBe('Описание');
 expect(container.querySelector('video')?.getAttribute('src')).toBe('/first.mp4');
 expect(container.querySelector('video')?.autoplay).toBe(false);
 expect(container.querySelector('video')?.muted).toBe(true);
 expect(screen.queryByRole('button')).toBeNull();
 rerender(<YoutubeShortsPreview name="Другой канал" title="Другая редакция" body="Свой текст" media={[]}/>);
 expect(container.querySelector('.b-youtube-short-title')?.textContent).toBe('Другая редакция');
 expect(container.querySelector('video')).toBeNull();
 expect(JSON.stringify(media)).toBe(before);
});
test('media limit warnings never remove an attachment or convert the requested format',()=>{
 const media=[{path:'/one.mp4'},{path:'/two.mp4'}],before=JSON.stringify(media);
 expect(youtubeMediaIssues(media,'short_video')[0].message).toContain('YouTube Shorts');
 expect(youtubeMediaIssues(media,'story')[0].tone).toBe('danger');
 expect(youtubeMediaIssues(media.slice(0,1),'post')).toEqual([]);
 expect(JSON.stringify(media)).toBe(before);
});
