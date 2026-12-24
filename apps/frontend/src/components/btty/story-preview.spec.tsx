import React from 'react';
import {render, screen, fireEvent, cleanup} from '@testing-library/react';
import {StoryPreview} from './story-preview';

afterEach(cleanup);
const media=[{id:'one',path:'/one.jpg'},{id:'two',path:'/two.jpg'}];

test('story navigation only selects a preview frame and preserves source media',()=>{
  const before=JSON.stringify(media);
  const {container}=render(<StoryPreview platform="instagram" name="Редакция" body="Текст версии" media={media}/>);
  expect(container.querySelector('.b-story-media img')?.getAttribute('src')).toBe('/one.jpg');
  fireEvent.click(screen.getByRole('button',{name:'Следующий кадр истории'}));
  expect(container.querySelector('.b-story-media img')?.getAttribute('src')).toBe('/two.jpg');
  expect(screen.getByRole('button',{name:'Кадр 2'}).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button',{name:'Кадр 1'}));
  expect(container.querySelector('.b-story-media img')?.getAttribute('src')).toBe('/one.jpg');
  expect(JSON.stringify(media)).toBe(before);
  expect(screen.queryByText('Текст версии')).toBeNull();
});

test('empty Story uses provider shell without inventing media or overlaying body on an image',()=>{
  const {container}=render(<StoryPreview platform="vk" name="Новости" body="Сохранённый текст" media={[]}/>);
  expect(container.querySelector('.b-story-media')).toBeNull();
  expect(container.querySelector('.b-story-header')).toBeTruthy();
  expect(container.querySelector('.b-story-footer')).toBeTruthy();
  expect(screen.queryByText('Сохранённый текст')).toBeNull();
});

test('Telegram caption is separate, keeps safe formatting/spoiler, and video never autoplays',()=>{
  const body='<p><strong>Текст</strong> <tg-spoiler>Скрыто</tg-spoiler> https://editorjs.io/</p>';
  const {container}=render(<StoryPreview platform="telegram" name="Новости" body={body} media={[{path:'/test.mp4'}]}/>);
  expect(container.querySelector('.b-story-caption strong')?.textContent).toBe('Текст');
  expect(container.querySelector('.b-story-caption .b-telegram-spoiler')?.textContent).toBe('Скрыто');
  expect(container.querySelector('.b-story-caption a')?.getAttribute('href')).toBe('https://editorjs.io/');
  expect(container.querySelector('video')?.autoplay).toBe(false);
  expect(container.querySelector('.b-story-header')).toBeNull();
});


test('horizontal trackpad gestures change a Story frame; vertical scrolling does not',()=>{
 const {container}=render(<StoryPreview platform="instagram" name="Редакция" body="Текст" media={media}/>);
 const card=container.querySelector('.b-story-card')!;
 fireEvent.wheel(card,{deltaX:70,deltaY:2});
 expect(container.querySelector('.b-story-media img')?.getAttribute('src')).toBe('/two.jpg');
 fireEvent.wheel(card,{deltaX:0,deltaY:100});
 expect(container.querySelector('.b-story-media img')?.getAttribute('src')).toBe('/two.jpg');
});
