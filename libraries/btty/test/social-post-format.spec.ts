import { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';
import { hasUnfrozenMedia } from '@btty/delivery/frozen-media';

test('a WordPress video can only point to a frozen MP4 from the same revision',()=>{
  const id='00000000-0000-4000-8000-000000000001';
  const body='<p class="btty-article-gallery"><a href="https://btty-assets.invalid/'+id+'" data-btty-asset-version="'+id+'">Видео</a></p>';
  expect(hasUnfrozenMedia(body,[],[id])).toBe(false);
  expect(hasUnfrozenMedia(body,[id])).toBe(true);
  expect(hasUnfrozenMedia(body,[],[])).toBe(true);
  expect(hasUnfrozenMedia(body.replace('btty-assets.invalid','example.org'),[],[id])).toBe(true);
  expect(formatSocialPost(body,'html','wordpress').message).toContain('<video controls preload="metadata"');
});

test('only an attached PDF can be used as a private WordPress document',()=>{
  const id='00000000-0000-4000-8000-000000000001';
  const html='<p class="btty-article-file"><a href="https://btty-assets.invalid/'+id+'" data-btty-asset-version="'+id+'">PDF</a></p>';
  expect(hasUnfrozenMedia(html,[],[],[id])).toBe(false);
  expect(hasUnfrozenMedia(html,[],[id])).toBe(true);
  expect(hasUnfrozenMedia(html,[],[],[])).toBe(true);
  expect(hasUnfrozenMedia(html.replace('btty-article-file','btty-article-gallery'),[],[],[id])).toBe(true);
  expect(formatSocialPost(html,'html','wordpress').message).toContain(' download>');
  expect(formatSocialPost(html,'html','instagram').message).toBe('');
});

const body = '<h2>Заголовок</h2>\n<p>Первый<br>абзац</p><p><br></p><p>Второй</p>' +
  '<ul>\n&nbsp;&nbsp;<li>Один</li>\n\n  <li>Два</li>\n</ul>' +
  '<ol start="3"><li>Три</li><li>Четыре</li></ol><p>Итог</p>';
const text = 'Заголовок\n\nПервый\nабзац\n\nВторой\n\n• Один\n• Два\n\n3. Три\n4. Четыре\n\nИтог';

test('only recognised alignment on table cells survives WordPress formatting',()=>{
  const body='<table class="btty-article-table"><tbody><tr>'+
    '<th colspan="2" class="has-text-align-center" onclick="bad()">Заголовок</th>'+
    '<td colspan="2" class="has-text-align-invalid has-vertical-align-invalid" style="color:red">Цена</td>'+
    '<td class="has-text-align-right has-vertical-align-bottom">Текст</td>'+
    '<td rowspan="2" class="has-vertical-align-middle other">Итого</td></tr></tbody></table>';
  const html=formatSocialPost(body,'html','wordpress').message;
  expect(html).toContain('<th colspan="2" class="has-text-align-center" style="text-align:center">Заголовок</th>');
  expect(html).toContain('<td colspan="2">Цена</td>');
  expect(html).toContain('<td class="has-text-align-right has-vertical-align-bottom" style="text-align:right;vertical-align:bottom">Текст</td>');
  expect(html).toContain('<td rowspan="2" class="has-vertical-align-middle" style="vertical-align:middle">Итого</td>');
  expect(html).not.toMatch(/onclick|color:red|invalid/);
});

test('WordPress table backgrounds accept only six hex digits and preserve plain social text',()=>{
  const body='<table class="btty-article-table"><tbody><tr>'+
    '<td class="btty-cell-bg-112233">Фон</td>'+
    '<td class="btty-cell-bg-ff0000;color:red" style="background:red">Текст</td></tr></tbody></table>';
  const html=formatSocialPost(body,'html','wordpress').message;
  expect(html).toContain('<td class="btty-cell-bg-112233" style="background-color:#112233;color:#ffffff">Фон</td>');
  expect(html).toContain('<td>Текст</td>');
  expect(formatSocialPost(body,'html','instagram').message).not.toContain('background-color');
});

test('article blocks and frozen media stay in WordPress only',()=>{
  const id='00000000-0000-4000-8000-000000000001';
  const html='<p>До</p><p class="btty-article-gallery btty-bg-blue btty-border">'+
    '<img src="https://btty-assets.invalid/'+id+'" data-btty-asset-version="'+id+'">'+
    '<img src="https://example.org/untrusted.jpg"><span>Подпись</span></p>'+
    '<table class="btty-article-table"><tbody><tr><th>Название</th><td>Текст</td></tr></tbody></table>'+
    '<p class="btty-article-spoiler"><span>Детали</span><span>Секрет</span></p>'+
    '<p class="btty-article-file"><a href="javascript:alert(1)">Файл</a></p><p>После</p>';
  const article=formatSocialPost(html,'html','wordpress').message;
  expect(article).toContain('<figcaption>Подпись</figcaption>');
  expect(article).toContain('background-color:#d5ecff');
  expect(article).toMatch(/<th>Название<\/th>\s*<td>Текст<\/td>/);
  expect(article).toMatch(/<details><summary>Детали<\/summary>\s*Секрет<\/details>/);
  expect(article).not.toMatch(/untrusted|javascript|alert/);
  for(const platform of ['instagram','odnoklassniki','telegram']) {
    expect(formatSocialPost(html,'html',platform).text).toBe('До\n\nПосле');
  }
});

test.each(['vk', 'instagram', 'instagram-standalone', 'threads', 'youtube', 'tiktok', 'tiktok-business', 'ok'])(
  '%s uses the same paragraph gaps and list markers in the caption and its length',
  platform => {
    expect(formatSocialPost(body, 'html', platform)).toEqual({ text, message: text, format: 'text' });
  }
);

test.each(['telegram', 'max'])('%s keeps bold headings and one line per item', platform => {
  const post = formatSocialPost(body, 'html', platform);
  expect(post.text).toBe(text);
  expect(post.message).toBe(text.replace('Заголовок', '<b>Заголовок</b>'));
  expect(post.format).toBe('html');
});

test('WordPress keeps semantic blocks and list numbering without extra spacer elements', () => {
  const post = formatSocialPost(body, 'html', 'wordpress');
  expect(post.text).toBe(text);
  expect(post.message).toBe('<h2>Заголовок</h2>\n\n<p>Первый<br>абзац</p>\n\n<p>Второй</p>\n\n' +
    '<ul><li>Один</li>\n<li>Два</li></ul>\n\n<ol start="3"><li>Три</li>\n<li>Четыре</li></ol>\n\n<p>Итог</p>');
});

test('breaks at block edges and empty items do not add a second gap', () => {
  const html = '<p>А<br></p><p></p><p>Б</p><ul><li>В<br></li><li><br></li><li>Г</li></ul>';
  expect(formatSocialPost(html, 'html', 'telegram').text).toBe('А\n\nБ\n\n• В\n• Г');
  expect(formatSocialPost('А\n\nБ <b>текст</b>', 'text', 'vk').message).toBe('А\n\nБ <b>текст</b>');
});

test('rich delivery keeps safe links and spoilers, escapes text and excludes active markup', () => {
  const html = '<p onclick="bad()">А &amp; <a href="javascript:bad()">Б</a> ' +
    '<a href="https://example.org/?a=1&amp;b=2">В</a></p>' +
    '<script>bad()</script><svg><text>hidden</text></svg><p><tg-spoiler>Г</tg-spoiler></p>' +
    '<pre>  a &lt; b\n  c</pre>';
  expect(formatSocialPost(html, 'html', 'telegram').message).toBe(
    'А &amp; Б <a href="https://example.org/?a=1&amp;b=2">В</a>\n\n<tg-spoiler>Г</tg-spoiler>\n\n<pre>  a &lt; b\n  c</pre>'
  );
  expect(formatSocialPost(html, 'html', 'vk').message).toBe('А & Б В https://example.org/?a=1&b=2\n\nГ\n\n  a < b\n  c');
});
