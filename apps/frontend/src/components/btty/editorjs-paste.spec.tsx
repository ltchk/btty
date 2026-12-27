import EditorJS from '@editorjs/editorjs';
import {blockTool} from './editorjs-tools';
import {htmlToSocialBlocks,socialBlocksToHtml} from './editorjs-content';
import {socialClipboardHtml,pasteSocialBlocks,bindSocialBlockSelection} from './editorjs-paste';

const sample='<h2>Подъём и удаление ветвей</h2><p>Дерево было живым.</p><p>Работы прошли в два этапа:</p><ul><li><strong>Удаление ветви.</strong> Верёвка и блок.</li><li><strong>Санитарная обрезка.</strong> <a href="https://www.treesaregood.org/Tree-Owner-Resources/Pruning-Your-Trees">Руководство ISA</a></li></ul>';
beforeEach(()=>{
 if(!Range.prototype.getBoundingClientRect)Range.prototype.getBoundingClientRect=()=>({top:0,bottom:0} as DOMRect);
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
});
async function setup(html:string){
 const holder=document.createElement('div');document.body.append(holder);
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},tools:{paragraph:{class:blockTool('p','Текст')},heading:{class:blockTool('h3','Заголовок')},bulletList:{class:blockTool('ul','Список')},numberList:{class:blockTool('ol','Список')},quote:{class:blockTool('blockquote','Цитата')},codeBlock:{class:blockTool('pre','Код')}}} as any);
 await editor.isReady;
 return {editor,holder,roots:()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block')),dispose:()=>{editor.destroy();holder.remove();}};
}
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
