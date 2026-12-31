import React from 'react';
import {cleanup, render, screen} from '@testing-library/react';
import {TelegramPreview} from './telegram-preview';
import {SocialTextBudgetContext} from './social-text-limit-preview';

jest.mock('@gitroom/react/helpers/video.or.image',()=>({
  VideoOrImage:({src}:{src:string})=><img src={src} alt=""/>,
}));
jest.mock('./social-location',()=>({LocationMap:()=>null}));
jest.mock('./social-link-preview',()=>({SocialLinkCard:()=>null}));
afterEach(cleanup);

const photos = Array.from({length:21},(_,i)=>({id:String(i),path:'/photo-'+i+'.jpg'}));

test.each(['mobile','desktop'] as const)('10 photos and a 3000 character message, %s',device=>{
  const body='П'.repeat(3000);
  const {container}=render(<TelegramPreview name="Редакция" media={photos.slice(0,10)} body={body} device={device}/>);
  const posts=screen.getAllByRole('article');
  expect(posts.map(p=>p.dataset.method)).toEqual(['sendMediaGroup','sendMessage']);
  expect(posts.map(p=>p.querySelectorAll('.b-telegram-media-item').length)).toEqual([10,0]);
  expect(container.querySelectorAll('.b-telegram-body')).toHaveLength(1);
  expect(posts[1].querySelector('.b-telegram-body')?.textContent).toBe(body);
  expect(screen.getByLabelText('План отправки').textContent).toBe('Альбомов — 1 · Сообщений — 11');
});

test.each([11,20,21])('a post with %i photos shows the limit without offering multiple albums',count=>{
  render(<TelegramPreview name="Редакция" media={photos.slice(0,count)} body="Текст"/>);
  expect(screen.getByRole('alert').textContent).toBe('Вы можете добавить до 10 медиа для одного поста в Telegram.');
  expect(screen.queryByLabelText('План отправки')).toBeNull();
  expect(screen.queryAllByRole('article')).toHaveLength(0);
});

test.each([1023,1024,1025,4095,4096,4097,5000])('text %i is never lost and only excess is marked',length=>{
  const body='<p><b>'+'Я'.repeat(length-1)+'</b>&amp;</p>';
  for (const media of [[],photos.slice(0,1),photos.slice(0,2),[{path:'/clip.mp4'}],
    [{path:'/doc.pdf',document:{name:'doc.pdf',byteSize:593}}]]) {
    const {container,unmount}=render(<SocialTextBudgetContext.Provider value={{platform:'telegram',limit:4096}}>
      <TelegramPreview name="Редакция" media={media} body={body}/>
    </SocialTextBudgetContext.Provider>);
    expect(container.querySelector('.b-telegram-body')?.textContent).toBe('Я'.repeat(length-1)+'&');
    const excess=[...container.querySelectorAll('.b-social-text-overflow')].map(e=>e.textContent).join('');
    expect(excess.length).toBe(Math.max(0,length-4096));
    expect(screen.getAllByRole('article')).toHaveLength(media.length && length>1024 ? 2 : 1);
    unmount();
  }
});

test('the preview keeps nested items and starts the overflow after the last complete Unicode character',()=>{
  const text='А'.repeat(4090)+'👩🏽‍💻🇷🇺';
  const body='<p>'+text+'</p><ul><li>A&nbsp;B<ol><li><b>В</b></li><li>Г</li></ol></li><li>Д</li></ul>';
  const {container}=render(<SocialTextBudgetContext.Provider value={{platform:'telegram',limit:4096}}>
    <TelegramPreview name="Редакция" media={[]} body={body}/>
  </SocialTextBudgetContext.Provider>);
  const list='• A\u00a0B\n  1. В\n  2. Г\n• Д';
  expect(container.querySelector('.b-telegram-body')?.textContent).toBe(text+'\n\n'+list);
  const excess=[...container.querySelectorAll('.b-social-text-overflow')].map(e=>e.textContent).join('');
  expect(excess).toBe('\n\n'+list);
  expect(screen.getByRole('alert').textContent).toContain('4096');
});

test('mixed files are shown as documents, with a single message after a long caption',()=>{
  const body='А'.repeat(1025);
  const media=[photos[0],{path:'/doc.pdf',document:{name:'doc.pdf',byteSize:593}},{path:'/clip.mp4'}];
  const {container}=render(<TelegramPreview name="Редакция" media={media} body={body}/>);
  const posts=screen.getAllByRole('article');
  expect(posts.map(p=>p.dataset.method)).toEqual(['sendMediaGroup','sendMessage']);
  expect(container.querySelectorAll('.b-telegram-file')).toHaveLength(3);
  expect(posts[0].querySelector('.b-telegram-body')).toBeNull();
  expect(posts[1].querySelector('.b-telegram-body')?.textContent).toBe(body);
  expect(screen.getByLabelText('План отправки').textContent).toBe('Альбомов — 1 · Сообщений — 4');
});