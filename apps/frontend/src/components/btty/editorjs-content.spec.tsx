import {htmlToSocialBlocks,socialBlocksToHtml,cleanBlockHtml} from './editorjs-content';
test('existing SOCIAL formatting survives the Editor.js bridge, including spoilers, links, lists and code',()=>{
 const html='<p><strong>Жирный</strong> <em>Курсив</em> <u>Подчёркнутый</u> <s>Зачёркнутый</s> <tg-spoiler>Скрыто</tg-spoiler> <code>код</code> <a href="https://example.com/">Ссылка</a></p><ol start="3"><li>Первый</li><li>Второй</li></ol><blockquote><p>Цитата</p></blockquote><pre><code>const a = 1;\nnext()</code></pre>';
 const blocks=htmlToSocialBlocks(html);expect(blocks.map(b=>b.type)).toEqual(['paragraph','numberList','quote','codeBlock']);
 const result=socialBlocksToHtml(blocks);expect(result).toBe(html);
});
test('empty input does not dirty the draft; internal blank paragraphs and plain-text line breaks are retained',()=>{
 expect(socialBlocksToHtml(htmlToSocialBlocks(''))).toBe('');
 expect(socialBlocksToHtml(htmlToSocialBlocks('<p>До</p><p></p><p>После</p>'))).toBe('<p>До</p><p></p><p>После</p>');
 expect(socialBlocksToHtml(htmlToSocialBlocks('строка\nвторая'))).toBe('<p>строка\nвторая</p>');
 expect(socialBlocksToHtml(htmlToSocialBlocks('<div>Первый</div><div>Второй</div>'))).toBe('<p>Первый</p><p>Второй</p>');
});
test('the HTML bridge rejects active markup and unsafe links without fetching embedded media',()=>{
 const html=cleanBlockHtml('<script>alert(1)</script><img src="https://example.com/tracker" onerror="bad()"><iframe src="http://localhost/"></iframe><p onclick="bad()"><a href="javascript:bad()">Текст</a><span data-btty-spoiler="true">Спойлер</span></p>');
 expect(html).not.toMatch(/script|onerror|onclick|iframe|img|javascript:/i);expect(html).toContain('data-btty-spoiler="true"');expect(html).toContain('Текст');
});
test('adjacent inline markup stays in one paragraph; pasted paragraphs are not wrapped in invalid nested p tags',()=>{
 expect(socialBlocksToHtml(htmlToSocialBlocks('Привет <b>мир</b>!'))).toBe('<p>Привет <b>мир</b>!</p>');
 expect(socialBlocksToHtml([{type:'paragraph',data:{tag:'p',text:'<p>Один</p><p>Два</p>'}}])).toBe('<p>Один</p><p>Два</p>');
});
test('a paragraph left outside the last item in older drafts reopens as a separate block',()=>{
 const blocks=htmlToSocialBlocks('<ul><li>Первый</li>Текст <b>после</b></ul><ol start="4"><li>Второй</li>Ещё</ol>');
 expect(socialBlocksToHtml(blocks)).toBe('<ul><li>Первый</li></ul><p>Текст <b>после</b></p><ol start="4"><li>Второй</li></ol><p>Ещё</p>');
});
test('numbered lists retain a negative starting number',()=>{
 expect(socialBlocksToHtml(htmlToSocialBlocks('<ol start="-2"><li>Пункт</li></ol>'))).toBe('<ol start="-2"><li>Пункт</li></ol>');
});
test('existing safe link target/rel attributes survive reopening and export',()=>{
 const html='<p><a href="https://example.com/" target="_blank" rel="noopener noreferrer nofollow">Ссылка</a></p>';
 expect(socialBlocksToHtml(htmlToSocialBlocks(html))).toBe(html);
});
