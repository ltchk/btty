import React from 'react';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {TelegramPreview} from './telegram-preview';
import {SocialTextBudgetContext} from './social-text-limit-preview';

jest.mock('@gitroom/react/helpers/video.or.image',()=>({
  VideoOrImage:({src}:{src:string})=><img src={src} alt=""/>,
}));
jest.mock('./social-location',()=>({LocationMap:()=>null}));
jest.mock('./social-link-preview',()=>({SocialLinkCard:()=>null}));
afterEach(cleanup);

const photos = Array.from({length:21},(_,i)=>({id:String(i),path:'/photo-'+i+'.jpg'}));

test.each(['mobile','desktop'] as const)('music, animation and a separate video note caption, %s',device=>{
  const file={id:'music',path:'/music.mp3',mime:'audio/mpeg',inspection:{duration:62,mime:'audio/mpeg',title:'Тест',performer:'Бэтти'}};
  const {rerender}=render(<TelegramPreview name="Редакция" media={[file]} body="" settings={{telegramMode:'audio'}} device={device}/>);
  expect(screen.getByText('Бэтти')).toBeTruthy();
  expect(screen.getByText('1:02')).toBeTruthy();
  const play=jest.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue(undefined);
  fireEvent.click(screen.getByRole('button',{name:'Прослушать Тест'}));
  expect(play).toHaveBeenCalledTimes(1);
  play.mockRestore();
  rerender(<TelegramPreview name="Редакция" media={[{path:'/test.gif'}]} body="Пример" device={device}/>);
  expect(screen.getByAltText('Анимация').getAttribute('src')).toBe('/test.gif');
  rerender(<TelegramPreview name="Редакция" media={[{path:'/note.mp4',inspection:{mime:'video/mp4',width:320,height:320,duration:60}}]}
    settings={{send_in_circle:true}} body="Подпись" device={device}/>);
  expect(screen.getAllByRole('article').map(p=>p.dataset.method)).toEqual(['sendVideoNote','sendMessage']);
  expect(screen.getByText('1:00')).toBeTruthy();
  expect(screen.getByRole('button',{name:'Воспроизвести видео'})).toBeTruthy();
});

test('an unbounded OGG duration reported by Chrome keeps the inspected duration',()=>{
  const media=[{path:'/test.ogg',mime:'audio/ogg',inspection:{mime:'audio/ogg',duration:2}}];
  const {container}=render(<TelegramPreview name="Редакция" media={media} body="Голосовое" settings={{telegramMode:'voice'}}/>);
  const player=container.querySelector('audio')!;
  Object.defineProperty(player,'duration',{value:Infinity});
  fireEvent.durationChange(player);
  expect(screen.getByText('0:02')).toBeTruthy();
  expect(screen.queryByText(/Infinity|NaN/)).toBeNull();
});

test.each(['mobile','desktop'] as const)('10 photos and a 3000 character message, %s',device=>{
  const body='П'.repeat(3000);
  const {container}=render(<TelegramPreview name="Редакция" media={photos.slice(0,10)} body={body} device={device}/>);
  const posts=screen.getAllByRole('article');
  expect(posts.map(p=>p.dataset.method)).toEqual(['sendMediaGroup','sendMessage']);
  expect(posts.map(p=>p.querySelectorAll('.b-telegram-media-item').length)).toEqual([10,0]);
  expect(container.querySelectorAll('.b-telegram-body')).toHaveLength(1);
  expect(posts[1].querySelector('.b-telegram-body')?.textContent).toBe(body);
  expect(screen.queryByText(/Альбомов|Сообщений/)).toBeNull();
});

test.each(['mobile','desktop'] as const)('a GIF and a photo show only the post below the channel label, %s',device=>{
  const {container}=render(<TelegramPreview name="Редакция" media={[{path:'/test.gif'},photos[0]]} body="Подпись" device={device}/>);
  expect(container.querySelectorAll('.b-telegram-label')).toHaveLength(1);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('article').textContent).toContain('Подпись');
  expect(container.querySelectorAll('.b-telegram-media-item')).toHaveLength(2);
});

test.each([11,20,21])('a post with %i photos shows neither warnings nor multiple albums',count=>{
  render(<TelegramPreview name="Редакция" media={photos.slice(0,count)} body="Текст"/>);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByText(/Вы можете добавить до 10 медиа/)).toBeNull();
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
  expect(screen.queryByRole('alert')).toBeNull();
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
  expect(screen.queryByText(/Альбомов|Сообщений/)).toBeNull();
});
