import EditorJS from '@editorjs/editorjs';
import {blockTool} from './editorjs-tools';
import {htmlToSocialBlocks,socialBlocksToHtml} from './editorjs-content';
import {socialClipboardHtml,pasteSocialBlocks} from './editorjs-paste';

const sample='<h2>Подъём и удаление ветвей</h2><p>Дерево было живым.</p><p>Работы прошли в два этапа:</p><ul><li><strong>Удаление ветви.</strong> Верёвка и блок.</li><li><strong>Санитарная обрезка.</strong> <a href="https://www.treesaregood.org/Tree-Owner-Resources/Pruning-Your-Trees">Руководство ISA</a></li></ul>';
beforeEach(()=>{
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
