import React from 'react';
import {render,screen,cleanup} from '@testing-library/react';
import {ThreadsPreview} from './threads-preview';
import {threadsPreviewText,threadsPreviewParts} from './threads-preview-text';

jest.mock('@gitroom/react/helpers/video.or.image',()=>({VideoOrImage:({src}:{src:string})=><img src={src} alt="Медиа"/>}));
afterEach(cleanup);

test('semantic Editor.js blocks keep line boundaries, code whitespace and plain link labels',()=>{
 const body='<p>Текст <a href="https://example.com">ссылки</a></p><blockquote>Цитата</blockquote><ol><li>Первый</li><li>Второй</li></ol><pre>  a &lt; b\n\n  c  </pre>';
 expect(threadsPreviewText(body)).toBe('Текст ссылки\nЦитата\nПервый\nВторой\n  a < b\n\n  c  ');
 expect(threadsPreviewText('<p>Первый</p><p><br></p><p>Второй</p>')).toBe('Первый\n\nВторой');
 expect(threadsPreviewText('Inline<blockquote>Цитата</blockquote>Текст')).toBe('Inline\nЦитата\nТекст');
 expect(body).toContain('<ol><li>Первый</li>');
});

test('excess text stays visible and a Unicode character is never split at the preview limit',()=>{
 const body='a'.repeat(499)+'🌳'+'Окончание';
 const parts=threadsPreviewParts(body,'text');
 expect(parts.before).toBe('a'.repeat(499)+'🌳');
 expect(parts.after).toBe('Окончание');
 expect(parts.before+parts.after).toBe(body);
 expect(threadsPreviewText('<b>literal</b>','text')).toBe('<b>literal</b>');
});

test('Threads reads the active version as plain text without modifying its rich source',()=>{
 const body='<p><strong>Первая версия</strong></p><p><tg-spoiler>Скрытый текст</tg-spoiler></p><pre>const x = 1;</pre>';
 const {container,rerender}=render(<ThreadsPreview name="Редакция" body={body} media={[]}/>);
 expect(container.querySelector('.b-threads-body')?.textContent).toContain('Первая версия');
 expect(container.querySelector('.b-threads-body strong')).toBeNull();
 expect(container.querySelector('tg-spoiler')).toBeNull();
 expect(container.querySelector('.b-threads-media')).toBeNull();
 rerender(<ThreadsPreview name="Другой аккаунт" body="Независимый текст" format="text" media={[]}/>);
 expect(screen.queryByText(/Первая версия/)).toBeNull();
 expect(screen.getByText('Независимый текст')).toBeTruthy();
 expect(body).toContain('<strong>Первая версия</strong>');
});

test('Threads preserves media order and renders no invented statistics or delivery controls',()=>{
 const media=[{id:'one',path:'/first.jpg'},{id:'two',path:'/second.jpg'}];
 const before=JSON.stringify(media);
 const {container,rerender}=render(<ThreadsPreview name="Арбокультура" body="Подпись" media={media}/>);
 expect(Array.from(container.querySelectorAll('.b-threads-media img')).map(e=>e.getAttribute('src'))).toEqual(['/first.jpg','/second.jpg']);
 expect(JSON.stringify(media)).toBe(before);
 expect(screen.queryByRole('button')).toBeNull();
 expect(container.querySelector('time')).toBeNull();
 rerender(<ThreadsPreview name="Арбокультура" body="" media={[]}/>);
 expect(screen.getByRole('article',{name:'Публикация Threads'})).toBeTruthy();
 expect(container.querySelector('.b-threads-header')).toBeTruthy();
 expect(container.querySelector('.b-threads-body')).toBeNull();
});
