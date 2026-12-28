import EditorJS from '@editorjs/editorjs';
import {blockTool} from './editorjs-tools';
import {htmlToSocialBlocks,socialBlocksToHtml} from './editorjs-content';
import {socialClipboardHtml,pasteSocialBlocks,bindSocialBlockSelection} from './editorjs-paste';
import {articleTool} from './editorjs-article';
import {readArticleFields,articleFields,wordpressArticleHtml,socialTableText,type ArticleBlock} from './wordpress-article';
import {formatSocialPost} from '@gitroom/helpers/utils/social-post-format';
import {deserialize,serialize} from 'node:v8';

const sample='<h2>Подъём и удаление ветвей</h2><p>Дерево было живым.</p><p>Работы прошли в два этапа:</p><ul><li><strong>Удаление ветви.</strong> Верёвка и блок.</li><li><strong>Санитарная обрезка.</strong> <a href="https://www.treesaregood.org/Tree-Owner-Resources/Pruning-Your-Trees">Руководство ISA</a></li></ul>';
beforeEach(()=>{
 if(!Range.prototype.getBoundingClientRect)Range.prototype.getBoundingClientRect=()=>({top:0,bottom:0} as DOMRect);
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
});
async function setup(html:string,article=false){
 const holder=document.createElement('div');document.body.append(holder);
 const controls={media:()=>[],upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},tools:{
  ...(article?{article:{class:articleTool(controls,new WeakMap())}}:{}),
  paragraph:{class:blockTool('p','Текст')},heading:{class:blockTool('h3','Заголовок')},bulletList:{class:blockTool('ul','Список')},numberList:{class:blockTool('ol','Список')},quote:{class:blockTool('blockquote','Цитата')},codeBlock:{class:blockTool('pre','Код')}}} as any);
 await editor.isReady;
 return {editor,holder,roots:()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block')),dispose:()=>{editor.destroy();holder.remove();}};
}
const priceTable=`<table class="price-table">
<thead><tr><th>Виды</th><th colspan="4">Диаметр ствола</th></tr>
<tr><th></th><th>до 20 см</th><th>20–40 см</th><th>40–60 см</th><th>от 60 см</th></tr></thead>
<tbody><tr><td>Спил деревьев целиком</td><td>от 500 руб.</td><td>от 800 руб.</td><td>от 1500 руб.</td><td>от 2500 руб.</td></tr>
<tr><td>С оттяжкой</td><td>от 800 руб.</td><td>от 1500 руб.</td><td>от 2800 руб.</td><td>от 3700 руб.</td></tr>
<tr><td>Спил деревьев частям</td><td>от 3000 руб.</td><td>от 4500 руб.</td><td>от 5500 руб.</td><td>от 6500 руб.</td></tr>
<tr><td>Со свободным сбросом</td><td>от 2000 руб.</td><td>от 3000 руб.</td><td>от 4000 руб.</td><td>от 5000 руб.</td></tr>
<tr><td>С помощью лебедки</td><td>от 1000 руб.</td><td>от 1800 руб.</td><td>от 2500 руб.</td><td>от 3500 руб.</td></tr>
<tr><td>Альпинистами в стесненных условиях</td><td colspan="4">Договорная</td></tr></tbody></table>`;

test.each([priceTable,priceTable.replaceAll('<','\\<').replaceAll('\n','\\\n')])('price table replaces the empty paragraph and keeps merged cells through save and restore',async text=>{
 globalThis.structuredClone??=value=>deserialize(serialize(value));
 const t=await setup('<p></p>',true);
 try{
  const range=document.createRange();
  range.selectNodeContents(t.roots()[0]);
  const html=socialClipboardHtml(text,'<p>Код</p>')!;
  expect(pasteSocialBlocks(t.editor,t.holder,range,html,true)).toBe(true);
  expect(t.editor.blocks.getBlocksCount()).toBe(1);
  expect(t.roots()).toHaveLength(0);
  const table=t.holder.querySelector('table')!;
  expect(table.rows).toHaveLength(8);
  expect(table.rows[0].cells[1].colSpan).toBe(4);
  expect(table.rows[1].cells[0].querySelector('textarea')?.value).toBe('');
  expect(table.rows[7].cells[1].colSpan).toBe(4);
  expect(table.rows[7].cells[1].querySelector('textarea')?.value).toBe('Договорная');
  const block=(await t.editor.save()).blocks[0].data as Extract<ArticleBlock,{kind:'table'}>;
  const restored=readArticleFields(articleFields([{after:0,block}],[]),[]);
  expect(restored[0].block).toEqual(block);
  expect(block.rows.every(row=>row.length===5)).toBe(true);
  const output=formatSocialPost(wordpressArticleHtml('',restored),'html','wordpress').message;
  expect(output).toContain('<th colspan="4">Диаметр ствола</th>');
  expect(output).toContain('<td colspan="4">Договорная</td>');
  expect(socialTableText(block)).toContain('до 20 см: от 500 руб.');
  expect(socialTableText(block)).toContain('Альпинистами в стесненных условиях · Договорная');
  const below=t.holder.querySelector<HTMLButtonElement>('[aria-label="Написать под таблицей"]')!;
  below.click();
  const paragraph=t.editor.blocks.getBlockByIndex(1)!;
  expect(t.editor.blocks.getCurrentBlockIndex()).toBe(1);
  expect(t.roots()[0].textContent).toBe('');
  expect(t.roots()[0].contains(window.getSelection()?.anchorNode??null)).toBe(true);
  below.click();
  expect(t.editor.blocks.getBlocksCount()).toBe(2);
  expect(t.editor.blocks.getBlockByIndex(1)?.id).toBe(paragraph.id);
  expect(t.holder.querySelector('table')).toBe(table);
 }finally{t.dispose();}
},15000);

test('clicking below a quote creates one ordinary paragraph outside the quote and reuses it',async()=>{
 const html='<blockquote><p>Цитата</p></blockquote>';
 const t=await setup(html,true);
 try{
  const quote=t.roots()[0];
  const below=t.holder.querySelector<HTMLButtonElement>('[aria-label="Написать под цитатой"]')!;
  expect(quote.contains(below)).toBe(false);
  below.click();
  const paragraph=t.editor.blocks.getBlockByIndex(1)!;
  expect(t.roots().map(root=>root.dataset.bttyTag)).toEqual(['blockquote','p']);
  expect(t.roots()[1].contains(window.getSelection()?.anchorNode??null)).toBe(true);
  expect(t.roots()[1].textContent).toBe('');
  below.click();
  expect(t.editor.blocks.getBlocksCount()).toBe(2);
  expect(t.editor.blocks.getBlockByIndex(1)?.id).toBe(paragraph.id);
  expect(t.roots()[0]).toBe(quote);
  expect(quote.textContent).toBe('Цитата');
  expect(socialBlocksToHtml((await t.editor.save()).blocks as any)).toBe(html+'<p></p>');
 }finally{t.dispose();}
},15000);

test.each(['','Автор'])('arrows cross the quote caption (%s) only at the text boundaries',async value=>{
 const html='<h2>Заголовок</h2><blockquote><p>Первая строка</p><p>Вторая <strong>строка</strong></p><p><br></p></blockquote><p>Дальше</p>';
 const t=await setup(html,true);
 try{
  const [heading,quote,paragraph]=t.roots();
  const field=t.holder.querySelector<HTMLInputElement>('.b-quote-caption')!;
  field.value=value;
  const selection=window.getSelection()!;
  const press=(target:HTMLElement,key:string,shiftKey=false)=>target.dispatchEvent(
   new KeyboardEvent('keydown',{key,keyCode:key==='ArrowUp'?38:40,bubbles:true,cancelable:true,shiftKey})
  );
  const last=quote.querySelector('strong')!.firstChild!;
  quote.focus();
  selection.collapse(quote.firstElementChild!.firstChild,3);
  expect(press(quote,'ArrowDown')).toBe(true);
  expect(document.activeElement).toBe(quote);
  selection.collapse(last,last.textContent!.length);
  expect(press(quote,'ArrowDown',true)).toBe(true);
  expect(press(quote,'ArrowDown')).toBe(false);
  expect(document.activeElement).toBe(field);
  expect(field.selectionStart).toBe(0);
  expect(press(field,'ArrowUp')).toBe(false);
  expect(selection.anchorNode).toBe(last);
  expect(selection.anchorOffset).toBe(last.textContent!.length);
  expect(press(quote,'ArrowUp')).toBe(true);
  expect(selection.anchorNode).toBe(last);
  expect(press(quote,'ArrowDown')).toBe(false);
  if(value){
   field.setSelectionRange(1,1);
   expect(press(field,'ArrowUp')).toBe(true);
   expect(press(field,'ArrowDown')).toBe(true);
   field.setSelectionRange(value.length,value.length);
  }
  expect(press(field,'ArrowDown')).toBe(false);
  expect(paragraph.contains(selection.anchorNode)).toBe(true);
  expect(selection.anchorOffset).toBe(0);
  expect(press(paragraph,'ArrowUp')).toBe(false);
  expect(document.activeElement).toBe(field);
  expect(field.selectionStart).toBe(value.length);
  expect(quote.children).toHaveLength(3);
  expect(t.roots()).toEqual([heading,quote,paragraph]);
  expect(field.value).toBe(value);
  quote.focus();
  selection.collapse(quote.firstElementChild!.firstChild,0);
  expect(press(quote,'ArrowUp')).toBe(false);
  expect(heading.contains(selection.anchorNode)).toBe(true);
  expect(selection.anchorOffset).toBe(heading.textContent!.length);
 }finally{t.dispose();}
},15000);

test.each(['','Автор'])('Backspace at the start of a quote caption (%s) returns to the end of the quote',async value=>{
 const html='<blockquote><p>Первая строка</p><p>Вторая <strong>строка</strong></p><p></p><p><br></p></blockquote><p>Дальше</p>';
 const t=await setup(html,true);
 try{
  const quote=t.roots()[0];
  const field=t.holder.querySelector<HTMLInputElement>('.b-quote-caption')!;
  field.value=value;
  field.focus();
  const backspace=()=>field.dispatchEvent(new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));
  if(value){
   field.setSelectionRange(0,2);
   expect(backspace()).toBe(true);
   field.setSelectionRange(2,2);
   expect(backspace()).toBe(true);
   expect(document.activeElement).toBe(field);
  }
  field.setSelectionRange(0,0);
  expect(backspace()).toBe(false);
  expect(document.activeElement).toBe(quote);
  const selection=window.getSelection()!;
  expect(selection.isCollapsed).toBe(true);
  expect(quote.querySelector('strong')!.contains(selection.anchorNode)).toBe(true);
  expect(quote.children).toHaveLength(4);
  const before=document.createRange();
  before.selectNodeContents(quote);
  before.setEnd(selection.anchorNode!,selection.anchorOffset);
  expect(before.toString()).toBe('Первая строкаВторая строка');
  expect(field.value).toBe(value);
  expect(t.roots().map(root=>root.textContent)).toEqual(['Первая строкаВторая строка','Дальше']);
 }finally{t.dispose();}
},15000);

test.each(['','Иван <Петров> & Ко'])('Enter in a quote caption (%s) moves to the next paragraph and saves the attribution separately',async value=>{
 const html='<blockquote><p>Первая строка</p><p>Вторая строка</p></blockquote>';
 const t=await setup(html,true);
 try{
  const field=t.holder.querySelector<HTMLInputElement>('.b-quote-caption')!;
  expect(field.placeholder).toBe('Подпись');
  field.focus();
  field.value=value;
  field.dispatchEvent(new InputEvent('input',{bubbles:true}));
  const enter=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});
  field.dispatchEvent(enter);
  expect(enter.defaultPrevented).toBe(true);
  expect(t.roots().map(root=>root.dataset.bttyTag)).toEqual(['blockquote','p']);
  expect(t.roots()[1].contains(window.getSelection()?.anchorNode??null)).toBe(true);
  expect(t.roots()[0].textContent).toBe('Первая строкаВторая строка');
  const saved=socialBlocksToHtml((await t.editor.save()).blocks as any);
  const [quote]=htmlToSocialBlocks(saved);
  expect(quote.data.caption??'').toBe(value);
  expect(quote.data.text).toBe('<p>Первая строка</p><p>Вторая строка</p>');
  const output=formatSocialPost(wordpressArticleHtml(saved,[]),'html','wordpress').message;
  expect(output).toBe('<blockquote>Первая строкаВторая строка'+(value?'<br>— Иван &lt;Петров&gt; &amp; Ко':'')+'</blockquote>');
 }finally{t.dispose();}
},15000);

test('dragging across a rectangle merges its cells and splitting after reopening restores the original values',async()=>{
 globalThis.structuredClone??=value=>deserialize(serialize(value));
 const t=await setup('<p></p>',true);
 try{
  const range=document.createRange();
  range.selectNodeContents(t.roots()[0]);
  const html='<table><tr><td>А</td><td>Б</td><td>В</td></tr><tr><td>Г</td><td>Д</td><td>Е</td></tr></table>';
  expect(pasteSocialBlocks(t.editor,t.holder,range,socialClipboardHtml(html,'')!,true)).toBe(true);
  const table=t.holder.querySelector('table')!;
  const pointer=(target:Element,shiftKey=false)=>({target,button:0,buttons:1,pointerId:1,shiftKey,preventDefault:jest.fn()} as unknown as PointerEvent);
  table.rows[1].cells[1].querySelector('textarea')!.focus();
  t.holder.querySelector<HTMLButtonElement>('[data-align="right"]')!.click();
  table.onpointerdown!(pointer(table.rows[1].cells[1]));
  table.onpointermove!(pointer(table.rows[0].cells[0]));
  table.onpointerup!(pointer(table.rows[0].cells[0]));
  expect(table.querySelectorAll('[data-selected]')).toHaveLength(4);
  expect(t.holder.querySelector<HTMLElement>('.b-grid-alignment')!.hidden).toBe(false);
  expect(t.holder.querySelector('[aria-label="По горизонтали"] [aria-pressed="true"]')).toBeNull();
  expect(t.holder.querySelector('[data-align="top"]')?.getAttribute('aria-pressed')).toBe('true');
  t.holder.querySelector<HTMLButtonElement>('[data-align="center"]')!.click();
  expect(table.querySelectorAll('[data-selected]')).toHaveLength(4);
  expect(Array.from(table.querySelectorAll('textarea'),field=>field.style.textAlign)).toEqual(['center','center','','center','center','']);
  t.holder.querySelector<HTMLButtonElement>('[aria-label="Объединить ячейки"]')!.click();
  const merged=t.holder.querySelector('td')!;
  expect([merged.colSpan,merged.rowSpan,merged.querySelector('textarea')?.value]).toEqual([2,2,'А\nБ\nГ\nД']);
  const block=(await t.editor.save()).blocks[0].data as Extract<ArticleBlock,{kind:'table'}>;
  const restored=readArticleFields(articleFields([{after:0,block}],[]),[]);
  expect(restored[0].block).toEqual(block);
  const output=formatSocialPost(wordpressArticleHtml('',restored),'html','wordpress').message;
  expect(output).toContain('<td colspan="2" rowspan="2">А<br>Б<br>Г<br>Д</td>');
  expect(socialTableText(block)).toBe('А\nБ\nГ\nД · В\nЕ');
  const reopened=t.editor.blocks.insert('article',restored[0].block,undefined,0,false,true);
  const next=reopened.holder.querySelector('table')!;
  next.onpointerdown!(pointer(next.rows[0].cells[0]));
  next.onpointerup!(pointer(next.rows[0].cells[0]));
  reopened.holder.querySelector<HTMLButtonElement>('[aria-label="Разделить ячейку"]')!.click();
  expect(Array.from(reopened.holder.querySelectorAll('textarea'),field=>field.value)).toEqual(['А','Б','В','Г','Д','Е']);
  const split=reopened.holder.querySelector('table')!;
  split.onpointerdown!(pointer(split.rows[0].cells[2]));
  split.onpointerup!(pointer(split.rows[0].cells[2]));
  split.onpointerdown!(pointer(split.rows[1].cells[2],true));
  reopened.holder.querySelector<HTMLButtonElement>('[aria-label="Объединить ячейки"]')!.click();
  const edited=reopened.holder.querySelector<HTMLTextAreaElement>('td[rowspan] textarea')!;
  edited.value='Общий текст';
  edited.dispatchEvent(new Event('input',{bubbles:true}));
  reopened.holder.querySelector<HTMLButtonElement>('[aria-label="Разделить ячейку"]')!.click();
  expect(Array.from(reopened.holder.querySelectorAll('textarea'),field=>field.value)).toEqual(['А','Б','Общий текст','Г','Д','']);
 }finally{t.dispose();}
},15000);

test('a pasted table in a WordPress paragraph splits the text around the table without blank blocks',async()=>{
 const t=await setup('<p>ДоПосле</p>',true);
 try{
  const range=document.createRange();
  range.setStart(t.roots()[0].firstChild!,2);
  range.collapse(true);
  const html=socialClipboardHtml('',priceTable)!;
  expect(pasteSocialBlocks(t.editor,t.holder,range,html,true)).toBe(true);
  expect(t.editor.blocks.getBlocksCount()).toBe(3);
  expect(t.roots().map(root=>root.textContent)).toEqual(['До','После']);
  expect(t.holder.querySelectorAll('table')).toHaveLength(1);
 }finally{t.dispose();}
});

test('a pasted HTML table in a social post becomes one text block between the surrounding words',async()=>{
 const t=await setup('<p>ДоПосле</p>');
 try{
  const range=document.createRange();
  range.setStart(t.roots()[0].firstChild!,2);
  range.collapse(true);
  const html=socialClipboardHtml('',priceTable.replace('<table','<table onclick="bad()"'))!;
  expect(html).not.toContain('onclick');
  expect(pasteSocialBlocks(t.editor,t.holder,range,html)).toBe(true);
  expect(t.roots()).toHaveLength(1);
  expect(t.roots()[0].textContent).toMatch(/^До.*Спил деревьев целиком.*ДоговорнаяПосле$/);
 }finally{t.dispose();}
});

test('clipboard HTML and explicit plain-text HTML share the existing sanitizer; ordinary text stays literal',()=>{
 expect(socialClipboardHtml(sample,'<p>escaped source</p>')).toBe(sample);
 expect(socialClipboardHtml('Обычный текст','')).toBeNull();
 expect(socialClipboardHtml('a < b > c','')).toBeNull();
 expect(socialClipboardHtml('',sample)).toBe(sample);
 expect(socialClipboardHtml('<p onclick="bad()"><img src="https://example.com/track"><a href="javascript:bad()">Текст</a><script>bad()</script></p>','')).toBe('<p><a>Текст</a></p>');
});
test('old Editor.js clipboard wrappers do not add paragraphs around headings or lists',()=>{
 const legacy='<p><h2>Заголовок</h2></p><p>Текст</p><p><ul><li>Первый</li></ul></p><p></p><p><ol><li>Второй</li></ol></p>';
 const html=socialClipboardHtml('',legacy)!;
 expect(htmlToSocialBlocks(html).map(b=>b.data.tag)).toEqual(['h2','p','ul','p','ol']);
 expect(htmlToSocialBlocks(html)[3].data.text).toBe('');
});
test('copy and paste preserve block structure, inline formatting and numbering without extra paragraphs',async()=>{
 const html='<h2>Заголовок</h2><p>Первый <b>текст</b></p><ul><li>Один</li><li>Два</li></ul><ol start="4"><li>Четыре</li></ol>';
 const t=await setup(html);
 const destination=await setup('<p><br></p>');
 const release=bindSocialBlockSelection(t.holder,t.editor,()=>true,jest.fn());
 try{
  for(const root of t.roots())root.closest('.ce-block')!.classList.add('ce-block--selected');
  const clipboard=new Map<string,string>();
  const copy=new Event('copy',{bubbles:true,cancelable:true});
  Object.defineProperty(copy,'clipboardData',{value:{setData:(type:string,data:string)=>clipboard.set(type,data)}});
  t.roots()[1].dispatchEvent(copy);
  expect(copy.defaultPrevented).toBe(true);
  expect(clipboard.get('text/html')).toBe(html);
  const range=document.createRange();range.selectNodeContents(destination.roots()[0]);range.collapse(false);
  expect(pasteSocialBlocks(destination.editor,destination.holder,range,clipboard.get('text/html')!)).toBe(true);
  expect(destination.roots().map(root=>root.dataset.bttyTag)).toEqual(['h2','p','ul','ol']);
  expect(socialBlocksToHtml((await destination.editor.save()).blocks as any)).toBe(html);
 }finally{release();t.dispose();destination.dispose();}
},15000);
test.each(['Backspace','Delete'])('%s on all selected blocks leaves one empty paragraph with the caret',async key=>{
 const t=await setup(sample);
 const changed=jest.fn(),release=bindSocialBlockSelection(t.holder,t.editor,()=>true,changed);
 try{
  for(const root of t.roots())root.closest('.ce-block')!.classList.add('ce-block--selected');
  const clear=new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true});
  t.roots()[1].dispatchEvent(clear);
  expect(clear.defaultPrevented).toBe(true);
  expect(t.roots().map(root=>root.dataset.bttyTag)).toEqual(['p']);
  const empty=t.roots()[0];
  expect(empty.textContent).toBe('');
  expect(empty.contains(window.getSelection()!.anchorNode)).toBe(true);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(t.holder.querySelector('.ce-block--selected')).toBeNull();
  expect(empty.dataset.placeholder).toBe('Напишите текст');
 }finally{release();t.dispose();}
},15000);
test('article exports keep real blocks, the repeated URL and the FAQ as editable text',()=>{
 const url='https://example.com/guide%20one.pdf';
 const article=`<article_html>
 <p>Введение</p>
 <h2>Оценка рисков</h2>
 <p><a href="[${url}](${url})">Руководство</a></p>
 <ul><li><strong>Удаление ветви.</strong></li><li>Обрезка</li></ul>
 <details><summary><strong>Зачем?</strong></summary><p>Ответ</p></details>
 </article_html>`;
 for(const text of [article,article.replaceAll('<','\\<')]){
  const html=socialClipboardHtml(text,'<pre>Код</pre>')!;
  const blocks=htmlToSocialBlocks(html);
  expect(blocks.map(b=>b.data.tag)).toEqual(['p','h2','p','ul','p','p']);
  expect(blocks[2].data.text).toBe(`<a href="${url}">Руководство</a>`);
  expect(blocks[4].data.text).toBe('<strong>Зачем?</strong>');
  expect(blocks[5].data.text).toBe('Ответ');
 }
});
test('article paste still sanitizes markup and rejects unsafe or ambiguous URLs',()=>{
 const html=socialClipboardHtml('<article_html><p onclick="bad()"><a href="[javascript:bad()](javascript:bad())">A</a><a href="[https://one.example](https://two.example)">B</a><img src="https://example.com/image"><script>bad()</script></p></article_html>','');
 expect(html).toBe('<p><a>A</a><a>B</a></p>');
 expect(socialClipboardHtml('<article_html>обычный текст</article_html>','')).toBeNull();
 expect(socialClipboardHtml('a < b > c','')).toBeNull();
});
test('real Core paste creates separate heading/paragraph/list blocks and survives native save plus reopen',async()=>{
 const t=await setup('');
 try{
  const range=document.createRange();range.selectNodeContents(t.roots()[0]);range.collapse(true);
  expect(pasteSocialBlocks(t.editor,t.holder,range,sample)).toBe(true);
  expect(t.roots().map(e=>e.dataset.bttyTag)).toEqual(['h2','p','p','ul']);
  expect(t.roots()[3].querySelectorAll('li')).toHaveLength(2);
  expect(t.roots()[3].querySelector('strong')).not.toBeNull();
  expect(t.roots()[3].querySelector('a')?.href).toBe('https://www.treesaregood.org/Tree-Owner-Resources/Pruning-Your-Trees');
  const saved=await t.editor.save();expect(socialBlocksToHtml(saved.blocks as any)).toBe(sample);
  await t.editor.render({blocks:htmlToSocialBlocks(socialBlocksToHtml(saved.blocks as any))});
  expect(socialBlocksToHtml((await t.editor.save()).blocks as any)).toBe(sample);
 }finally{t.dispose();}
},15000);
test('range replacement retains surrounding text and unselected block IDs; caret lands before the suffix',async()=>{
 const t=await setup('<p>До START</p><p>DELETE</p><p>END После</p><p>Не менять</p>');
 try{
  const ids=[0,3].map(i=>t.editor.blocks.getBlockByIndex(i)!.id),roots=t.roots(),range=document.createRange();
  range.setStart(roots[0].firstChild!,3);range.setEnd(roots[2].firstChild!,3);
  expect(pasteSocialBlocks(t.editor,t.holder,range,'<p><b>Один</b></p><p>Два</p>')).toBe(true);
  expect(socialBlocksToHtml((await t.editor.save()).blocks as any)).toBe('<p>До <b>Один</b></p><p>Два После</p><p>Не менять</p>');
  expect(t.editor.blocks.getBlockByIndex(0)!.id).toBe(ids[0]);expect(t.editor.blocks.getBlockByIndex(2)!.id).toBe(ids[1]);
  const caret=window.getSelection()!.getRangeAt(0),prefix=document.createRange();prefix.selectNodeContents(t.roots()[1]);prefix.setEnd(caret.startContainer,caret.startOffset);expect(prefix.toString()).toBe('Два');
 }finally{t.dispose();}
},15000);
test('single inline paragraph and code-block paste stay on the existing insertion path; outside ranges do nothing',async()=>{
 const t=await setup('<p>Начало</p><pre>код</pre>');
 try{
  const range=document.createRange();range.selectNodeContents(t.roots()[0]);range.collapse(false);
  expect(pasteSocialBlocks(t.editor,t.holder,range,'<p><b>вставка</b></p>')).toBe(false);
  range.selectNodeContents(t.roots()[1]);range.collapse(false);expect(pasteSocialBlocks(t.editor,t.holder,range,sample)).toBe(false);
  range.selectNodeContents(document.createElement('div'));expect(pasteSocialBlocks(t.editor,t.holder,range,sample)).toBe(false);
  expect(socialBlocksToHtml((await t.editor.save()).blocks as any)).toBe('<p>Начало</p><pre>код</pre>');
 }finally{t.dispose();}
},15000);
