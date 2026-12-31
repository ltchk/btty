import React from 'react';
import {render,cleanup,screen} from '@testing-library/react';
import {socialTextLimit,socialTextInfo,splitSocialText,socialTextCounterRange} from './social-text-limits';
import {RichPreview} from './content';
import {formatSocialPost} from '@gitroom/helpers/utils/social-post-format';
import {SocialTextBudgetContext,LimitedPreviewText,SocialTextCounter,SocialTextLimitMessages} from './social-text-limit-preview';
afterEach(cleanup);
test('native limits and settings functions are reused; unknown limits and eligibility are never invented',()=>{
 expect(socialTextLimit('vk','post',0,2048)).toBe(2048);
 expect(socialTextLimit('youtube','video',1,5000)).toBe(5000);
 expect(socialTextLimit('instagram','post',1,2200)).toBe(2200);
 expect(socialTextLimit('threads','post',0,500)).toBe(500);
 expect(socialTextLimit('x','post',0,s=>s[0]?.value?4000:280,[{value:true}])).toBe(4000);
 expect(socialTextLimit('ok','post',0)).toBeUndefined();
 expect(socialTextLimit('other','post',0,()=>{throw new Error('unknown')})).toBeUndefined();
 expect(socialTextLimit('max','post',0)).toBe(4000);
});
test('Telegram allows a separate text message after media, and unknown Story account eligibility is not assumed',()=>{
 expect(socialTextLimit('telegram','post',0,4096)).toBe(4096);
 expect(socialTextLimit('telegram','post',1,4096)).toBe(4096);
 expect(socialTextLimit('telegram','story',1,4096)).toBeUndefined();
 expect(socialTextLimit('instagram','story',1,2200)).toBeUndefined();
 expect(socialTextLimit('tiktok-business','post',1,2000)).toBe(2200);
});
test('visible text counts entities and semantic newlines without counting formatting tags or ignored markup',()=>{
 const info=socialTextInfo('<h2>А&amp;Б</h2><p><b>В</b><br>Г</p><script>hidden</script>','html','telegram',6);
 expect(info.text).toBe('А&Б\n\nВ\nГ');expect(info.count).toBe(8);expect(info.excess).toBe(2);
 expect(socialTextInfo('А\nБ','plain','telegram',3).excess).toBe(0);
 expect(socialTextInfo('а'.repeat(5000),'plain','telegram',4096).excess).toBe(904);
});
test('Threads code points and other native UTF-16 counts never split an emoji in the coloured suffix',()=>{
 expect(socialTextInfo('a😀b','plain','threads',2).excess).toBe(1);
 expect(socialTextInfo('a😀b','plain','telegram',2).excess).toBe(1);
 expect(splitSocialText('a😀b',2,'threads')).toEqual({before:'a😀',after:'b'});
 expect(splitSocialText('a😀b',2,'telegram')).toEqual({before:'a😀',after:'b'});
});
test('rich overflow crosses headings, paragraphs, links and inline marks while the original content stays intact',()=>{
 const body='<h2>АБ</h2><p><b>В</b><a href="https://example.com/">ГД</a><tg-spoiler>Е</tg-spoiler></p>';
 const post=formatSocialPost(body,'html','telegram');
 const {container}=render(<SocialTextBudgetContext.Provider value={{platform:'telegram',limit:5}}><RichPreview body={post.message} format={post.format} telegramSpoilers/></SocialTextBudgetContext.Provider>);
 expect(container.querySelector('.b-preview')?.textContent).toBe('АБ\n\nВГДЕ');
 expect([...container.querySelectorAll('.b-social-text-overflow')].map(e=>e.textContent).join('')).toBe('ГДЕ');
 expect(container.querySelector('b')?.textContent).toBe('АБ');expect(container.querySelector('a')?.getAttribute('href')).toBe('https://example.com/');
 expect(container.querySelector('.b-telegram-spoiler .b-social-text-overflow')?.textContent).toBe('Е');
 expect(body).toContain('<tg-spoiler>Е</tg-spoiler>');
});
test('empty semantic blocks and breaks consume the same budget as the counter',()=>{
 const body='<p></p><p>А<br>Б</p><p>В</p>';
 const post=formatSocialPost(body,'html','telegram');
 const {container}=render(<SocialTextBudgetContext.Provider value={{platform:'telegram',limit:3}}><RichPreview body={post.message} format={post.format}/></SocialTextBudgetContext.Provider>);
 expect(socialTextInfo(body,'html','telegram',3).text).toBe('А\nБ\n\nВ');
 expect([...container.querySelectorAll('.b-social-text-overflow')].map(e=>e.textContent).join('')).toBe('\n\nВ');
});
test('ARTICLE/default previews have no budget marks and plain provider previews preserve every character',()=>{
 const {container,rerender}=render(<RichPreview body={'<p>'+('а'.repeat(5000))+'</p>'} format="html"/>);
 expect(container.querySelector('.b-social-text-overflow')).toBeNull();
 rerender(<SocialTextBudgetContext.Provider value={{platform:'threads',limit:2}}><LimitedPreviewText text="a😀b"/></SocialTextBudgetContext.Provider>);
 expect(container.textContent).toBe('a😀b');expect(container.querySelector('.b-social-text-overflow')?.textContent).toBe('b');
});
test('dangerous rich content is never rendered or counted into a hidden overflow node',()=>{
 const {container}=render(<SocialTextBudgetContext.Provider value={{platform:'telegram',limit:1}}><RichPreview body='<p>А<a href="javascript:bad()">Б</a><script>bad()</script><svg><text>hidden</text></svg></p>' format="html"/></SocialTextBudgetContext.Provider>);
 expect(container.querySelector('script,svg,[href^="javascript:"]')).toBeNull();expect(container.textContent).toBe('АБ');
 expect(container.querySelector('.b-social-text-overflow')?.textContent).toBe('Б');
});
test('one notice groups identical messages while every account keeps its accessible description',()=>{
 const message='Вы превысили максимальную длину текста для Threads. Лишних символов — 10.';
 const warning={clientId:'a',integrationId:'b',platform:'threads',label:'Threads',accountName:'Редакция',count:510,limit:500,excess:10,noticeId:'notice',message};
 const {container}=render(<><SocialTextCounter count={510} limit={500} excess={10}/><SocialTextLimitMessages warnings={[warning,{...warning,clientId:'c',noticeId:'notice-c'},{...warning,clientId:'d',noticeId:'notice-d',excess:20,message:'Другая независимая версия: 20.'}]}/></>);
 expect(screen.getByLabelText('Символов: 510 из 500').textContent?.trim()).toBe('510');
 expect(screen.getByLabelText('Символов: 510 из 500').querySelector('svg')).toBeTruthy();
 expect(screen.getAllByRole('alert')).toHaveLength(1);expect(container.querySelectorAll('section > p')).toHaveLength(2);
 expect(container.querySelector('#notice')?.textContent).toBe(message);expect(container.querySelector('#notice-c')?.textContent).toBe(message);
 expect(screen.queryByText('Threads +10')).toBeNull();expect(screen.queryByRole('button')).toBeNull();
});
test('counter uses platform conversions for equivalent text, excluding unrelated independent versions',()=>{
 const body='<h2>Заголовок</h2><p>😀 Текст</p>';
 const versions=['telegram','instagram','threads'].map(platform=>({body,format:'html',platform}));
 const counts=versions.map(v=>socialTextInfo(v.body,v.format,v.platform).count);
 const range:[number,number]=[Math.min(...counts),Math.max(...counts)];
 expect(range[0]).toBeLessThan(range[1]);
 expect(socialTextCounterRange(body,'html',[...versions,{body:'Иная версия','format':'plain',platform:'telegram'}])).toEqual(range);
 expect(socialTextCounterRange('Иная версия','plain',versions)).toBeUndefined();
 const {container}=render(<SocialTextCounter count={counts[0]} limit={2} excess={20} range={range}/>);
 expect(container.textContent?.trim()).toBe(range.join(' — '));expect(container.querySelector('[data-exceeded]')).toBeNull();
});
