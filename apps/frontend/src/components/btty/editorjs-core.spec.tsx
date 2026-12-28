import EditorJS from '@editorjs/editorjs';
import React from 'react';
import {act,fireEvent,render,waitFor} from '@testing-library/react';
import {SocialBlockEditor} from './social-block-editor';
import type {ArticlePart} from './wordpress-article';
import {blockTool,markTool,socialBlockTools} from './editorjs-tools';
import {articleTool,articleToolbox} from './editorjs-article';
import {deserialize,serialize} from 'node:v8';
import {htmlToSocialBlocks,socialBlocksToHtml} from './editorjs-content';

// Editor.js reads the caret rectangle after moving the selection. jsdom has no layout.
beforeAll(()=>{
 if(!Range.prototype.getBoundingClientRect)Range.prototype.getBoundingClientRect=()=>({top:0,bottom:0} as DOMRect);
});
test('undo and redo restore text, table structure and a removed photo in the same editor',async()=>{
 globalThis.structuredClone??=value=>deserialize(serialize(value));
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const parts:ArticlePart[]=[
  {after:0,block:{kind:'gallery',ids:['photo'],videos:[],caption:'Подпись',background:'none',border:false,stretch:false}},
  {after:1,block:{kind:'table',headings:false,rows:[['А','Б']],spans:[{row:0,column:0,width:2,align:'right'}]}},
 ];
 const original=[{id:'photo',path:'/photo.jpg',frozen:true}];
 let pictures=original;
 const onReady=jest.fn(),change=jest.fn((_:string,__:ArticlePart[],media?:typeof pictures)=>{if(media)pictures=media;});
 const {container,unmount}=render(<SocialBlockEditor value="<p>Текст</p><ul><li>Пункт</li></ul>" onChange={jest.fn()} onFiles={jest.fn()}
  article={{parts,media:()=>pictures,upload:jest.fn(),uploadPdf:jest.fn(),remove:()=>{pictures=[];},change}}
  onReady={onReady} flushRef={{current:undefined}} registerCommands={jest.fn()}/>);
 try{
  await waitFor(()=>expect(onReady).toHaveBeenCalled(),{timeout:10000});
  const paragraph=()=>container.querySelector<HTMLElement>('.b-editorjs-block')!;
  const initialText=paragraph();
  const originalPhoto=container.querySelector('.b-article-block img');
  const originalTable=container.querySelector('table');
  const originalList=container.querySelector('ul.b-editorjs-block');
  const shortcut=async(key:string,metaKey=false,shiftKey=false,expected=true)=>{
   const before=change.mock.calls.length;
   await act(async()=>{fireEvent.keyDown(document.activeElement!,{key,metaKey,ctrlKey:!metaKey,shiftKey});});
   if(expected)await waitFor(()=>expect(change).toHaveBeenCalledTimes(before+1));
   else expect(change).toHaveBeenCalledTimes(before);
  };
  paragraph().focus();
  window.getSelection()!.collapse(paragraph().firstChild,5);
  for(const char of ['1','2']){
   fireEvent(paragraph(),new InputEvent('beforeinput',{inputType:'insertText',bubbles:true}));
   paragraph().firstChild!.textContent+=char;
   window.getSelection()!.collapse(paragraph().firstChild,paragraph().textContent!.length);
   fireEvent.input(paragraph(),{inputType:'insertText'});
  }
  await shortcut('z',true);
  expect(paragraph().textContent).toBe('Текст');
  expect(paragraph()).toBe(initialText);
  expect(container.querySelector('.b-article-block img')).toBe(originalPhoto);
  expect(container.querySelector('table')).toBe(originalTable);
  await waitFor(()=>expect(window.getSelection()?.focusOffset).toBe(5));
  await shortcut('z',true,true);
  expect(paragraph().textContent).toBe('Текст12');
  fireEvent.click(container.querySelector('[aria-label="Добавить столбец"]')!);
  expect(container.querySelectorAll('col')).toHaveLength(3);
  const expandedTable=container.querySelector('table');
  const remove=container.querySelector<HTMLButtonElement>('[aria-label="Убрать фото"]')!;
  remove.focus();
  fireEvent.click(remove);
  expect(pictures).toEqual([]);
  await shortcut('z');
  expect(pictures).toEqual(original);
  expect(container.querySelector('.b-article-block img')?.getAttribute('src')).toBe('/photo.jpg');
  expect(container.querySelector('table')).toBe(expandedTable);
  const restoredPhoto=container.querySelector('.b-article-block img');
  await shortcut('z');
  expect(container.querySelectorAll('col')).toHaveLength(2);
  expect(container.querySelector('.b-article-block img')).toBe(restoredPhoto);
  expect(container.querySelector('ul.b-editorjs-block')).toBe(originalList);
  expect(paragraph()).toBe(initialText);
  expect(container.querySelector('td')?.colSpan).toBe(2);
  expect(change).toHaveBeenLastCalledWith('<p>Текст12</p><ul><li>Пункт</li></ul>',parts,original);
  await shortcut('y');
  expect(container.querySelectorAll('col')).toHaveLength(3);
  await shortcut('z');
  paragraph().focus();
  paragraph().firstChild!.textContent='Новая правка';
  fireEvent.input(paragraph(),{inputType:'insertText'});
  await shortcut('y',false,false,false);
  expect(container.querySelectorAll('col')).toHaveLength(2);
  expect(paragraph().textContent).toBe('Новая правка');
  const item=container.querySelector('ul.b-editorjs-block li')!;
  item.setAttribute('data-empty','false');
  fireEvent.input(item);
  await shortcut('z');
  expect(paragraph().textContent).toBe('Текст12');
 }finally{unmount();}
},30000);

test('real Editor.js saver keeps the existing BTTY HTML semantics rather than stripping block/inline formatting',async()=>{
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const holder=document.createElement('div');document.body.append(holder);
 const html='<p><b>Жирный</b> <u>Линия</u> <tg-spoiler>Скрыто</tg-spoiler> <span data-btty-spoiler="true">Старый спойлер</span> <code>код</code></p><ol start="3"><li>Раз</li><li>Два</li></ol><blockquote><p>Цитата</p></blockquote><pre><code>let a=1;</code></pre>';
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},tools:{paragraph:{class:blockTool('p','Текст'),inlineToolbar:true},numberList:{class:blockTool('ol','Список'),inlineToolbar:true},quote:{class:blockTool('blockquote','Цитата'),inlineToolbar:true},codeBlock:{class:blockTool('pre','Код'),inlineToolbar:false},underline:markTool('u','Подчёркнутый','underline'),spoiler:markTool('tg-spoiler','Спойлер','spoiler'),inlineCode:markTool('code','Код','inlineCode')}} as any);
 try{await editor.isReady;const saved=await editor.save();expect(socialBlocksToHtml(saved.blocks as any)).toBe(html);await editor.readOnly.toggle(true);await expect(editor.save()).rejects.toThrow('read-only');expect(socialBlocksToHtml(Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block')).map(el=>({type:'paragraph',data:{tag:el.dataset.bttyTag,text:el.innerHTML,...(el.hasAttribute('start')?{start:el.getAttribute('start')!}:{})}})))).toBe(html);await editor.readOnly.toggle(false);expect(socialBlocksToHtml((await editor.save()).blocks as any)).toBe(html);editor.blocks.insert('quote',{text:'Новая цитата'});expect(holder.querySelectorAll('blockquote.b-editorjs-block')).toHaveLength(2);}finally{editor.destroy();holder.remove();}
},15000);

test('Backspace removes each empty quote paragraph and leaves the caret after the last word',()=>{
 const changed=jest.fn();
 const Tool=blockTool('blockquote','Цитата','',{roots:()=>[quote],canEdit:()=>true,changed});
 const html='<p>Строка 1</p><p>Строка 2</p><p>Строка 3</p><p><strong>Строка 4</strong></p>';
 const tool=new Tool({data:{text:html+'<p><br></p><p><br></p>'},api:{} as any,block:{} as any,readOnly:false});
 const quote=tool.render();
 document.body.append(quote);
 const selection=window.getSelection()!;
 const press=(key:string)=>!quote.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
 try{
  selection.collapse(quote.lastElementChild,0);
  expect(press('Backspace')).toBe(true);
  expect(quote.children).toHaveLength(5);
  expect(quote.lastElementChild!.contains(selection.anchorNode)).toBe(true);
  expect(press('Backspace')).toBe(true);
  expect(tool.save().text).toBe(html);
  expect(quote.lastElementChild!.contains(selection.anchorNode)).toBe(true);
  const before=document.createRange();
  before.selectNodeContents(quote.lastElementChild!);
  before.setEnd(selection.anchorNode!,selection.anchorOffset);
  expect(before.toString()).toBe('Строка 4');
  expect(press('Backspace')).toBe(false);
  expect(changed).toHaveBeenCalledTimes(2);
  quote.innerHTML='Текст<p></p><p><br></p>';
  selection.collapse(quote.lastElementChild!.firstChild,0);
  expect(press('Backspace')).toBe(true);
  expect(press('Backspace')).toBe(true);
  expect(quote.innerHTML).toBe('Текст');
  expect(selection.anchorOffset).toBe(5);
  quote.innerHTML='<p>Текст</p><p><br></p>';
  selection.collapse(quote.firstElementChild!.firstChild,5);
  expect(press('Delete')).toBe(true);
  expect(quote.innerHTML).toBe('<p>Текст</p>');
  expect(press('Delete')).toBe(false);
  quote.innerHTML='<p><br></p>';
  selection.collapse(quote.firstElementChild,0);
  expect(press('Backspace')).toBe(false);
 }finally{quote.remove();}
});

test.each(['ul','ol'])('Enter exits an empty final %s item into a paragraph before the next block',async tag=>{
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const holder=document.createElement('div');document.body.append(holder);
 const roots=()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const changed=jest.fn();
 const html='<'+tag+(tag==='ol'?' start="3"':'')+'><li>Первый</li><li><b>Второй</b></li></'+tag+'>';
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html+'<p>Дальше</p>')},
  tools:socialBlockTools({roots,canEdit:()=>true,changed})} as any);
 const enter=(item:Element,shiftKey=false)=>{
  const selection=window.getSelection()!;
  selection.selectAllChildren(item);selection.collapseToEnd();
  const event=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,shiftKey});
  item.dispatchEvent(event);
  return event.defaultPrevented;
 };
 try{
  await editor.isReady;
  const list=roots()[0],next=editor.blocks.getBlockByIndex(1)!.id;
  expect(enter(list.lastElementChild!)).toBe(false);
  // jsdom does not create the new list item on the browser's default Enter action.
  list.insertAdjacentHTML('beforeend','<li><br></li>');
  expect(enter(list.lastElementChild!,true)).toBe(false);
  expect(enter(list.lastElementChild!)).toBe(true);
  expect(roots().map(root=>root.dataset.bttyTag)).toEqual([tag,'p','p']);
  expect(Array.from(list.children,item=>item.innerHTML)).toEqual(['Первый','<b>Второй</b>']);
  if(tag==='ol')expect(list.getAttribute('start')).toBe('3');
  expect(roots()[1].textContent).toBe('');
  expect(roots()[1].contains(window.getSelection()!.anchorNode)).toBe(true);
  expect(editor.blocks.getBlockByIndex(2)!.id).toBe(next);
  expect(changed).toHaveBeenCalledTimes(1);
  list.innerHTML='<li>&nbsp;</li>';
  expect(enter(list.firstElementChild!)).toBe(true);
  expect(roots().map(root=>root.dataset.bttyTag)).toEqual(['p','p','p']);
 }finally{editor.destroy();holder.remove();}
},15000);

test.each(['ul','ol'])('a second Enter extracts the split %s tail and preserves the remaining items',async tag=>{
 const holder=document.createElement('div');document.body.append(holder);
 const roots=()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const changed=jest.fn();
 const html='<'+tag+(tag==='ol'?' start="3"':'')+'><li>Первый</li><li>До <b>переноса</b></li><li>Последний</li></'+tag+'><p>Дальше</p>';
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},
  tools:socialBlockTools({roots,canEdit:()=>true,changed})} as any);
 const selection=window.getSelection()!;
 const enter=(node:Node,offset:number)=>{
  selection.collapse(node,offset);
  const event=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});
  (node instanceof Element?node:node.parentElement!).dispatchEvent(event);
  return event.defaultPrevented;
 };
 try{
  await editor.isReady;
  const [list,after]=roots();
  const original=list.children[1];
  const next=editor.blocks.getBlockByIndex(1)!.id;
  expect(enter(original.firstChild!,2)).toBe(false);
  // jsdom does not perform the browser's default contenteditable split.
  original.innerHTML='До';
  original.insertAdjacentHTML('afterend','<li><b>переноса</b></li>');
  const tail=original.nextElementSibling!;
  expect(enter(tail.querySelector('b')!.firstChild!,0)).toBe(true);
  const [before,paragraph,continued,last]=roots();
  expect(before).toBe(list);
  expect(Array.from(before.children,item=>item.innerHTML)).toEqual(['Первый','До']);
  expect(paragraph.dataset.bttyTag).toBe('p');
  expect(paragraph.innerHTML).toBe('<b>переноса</b>');
  expect(paragraph.contains(selection.anchorNode)).toBe(true);
  expect(selection.anchorOffset).toBe(0);
  expect(continued.dataset.bttyTag).toBe(tag);
  expect(Array.from(continued.children,item=>item.innerHTML)).toEqual(['Последний']);
  if(tag==='ol')expect(continued.getAttribute('start')).toBe('5');
  expect(last).toBe(after);
  expect(editor.blocks.getBlockByIndex(3)!.id).toBe(next);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(enter(continued.firstElementChild!,0)).toBe(false);
 }finally{editor.destroy();holder.remove();}
},15000);

test.each(['ul','ol'])('Backspace and Delete respect %s items and the paragraph boundary',async tag=>{
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const holder=document.createElement('div');document.body.append(holder);
 const roots=()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const html='<'+tag+'><li>Первый</li><li><b>Второй</b></li><li><br></li><li>&nbsp;</li></'+tag+'><p>Текст</p>';
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},
  tools:socialBlockTools({roots,canEdit:()=>true,changed:jest.fn()})} as any);
 const selection=window.getSelection()!;
 const press=(target:Element,key:string,atEnd=false)=>{
  selection.selectAllChildren(target);
  if(atEnd)selection.collapseToEnd();
  else selection.collapseToStart();
  const event=new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true});
  target.dispatchEvent(event);
  return event.defaultPrevented;
 };
 try{
  await editor.isReady;
  const [list,paragraph]=roots();
  expect(press(paragraph,'Backspace')).toBe(true);
  expect(roots()).toEqual([list,paragraph]);
  expect(paragraph.textContent).toBe('Текст');
  expect(press(list.lastElementChild!,'Delete')).toBe(true);
  expect(list.children).toHaveLength(3);
  expect(press(list.lastElementChild!,'Backspace')).toBe(true);
  expect(list.children).toHaveLength(2);
  expect(list.lastElementChild!.contains(selection.anchorNode)).toBe(true);
  expect(press(list.lastElementChild!,'Backspace',true)).toBe(false);
  expect(press(list.lastElementChild!,'Delete',true)).toBe(true);
  expect(roots()).toEqual([list,paragraph]);
  paragraph.innerHTML='<br>';
  expect(press(paragraph,'Backspace')).toBe(true);
  expect(roots()).toEqual([list]);
  expect(list.lastElementChild!.contains(selection.anchorNode)).toBe(true);
  const beforeCaret=document.createRange();
  beforeCaret.selectNodeContents(list.lastElementChild!);
  beforeCaret.setEnd(selection.anchorNode!,selection.anchorOffset);
  expect(beforeCaret.toString()).toBe('Второй');
  expect(press(list.lastElementChild!,'Backspace')).toBe(true);
  expect(list.children).toHaveLength(1);
  expect(list.firstElementChild!.innerHTML).toBe('Первый<b>Второй</b>');
  expect(selection.anchorOffset).toBe(1);
  list.firstElementChild!.innerHTML='<br>';
  expect(press(list.firstElementChild!,'Backspace')).toBe(true);
  expect(roots().map(root=>root.dataset.bttyTag)).toEqual(['p']);
 }finally{editor.destroy();holder.remove();}
},15000);

test.each(['ul','ol'])('Backspace at the start of the first %s item turns only that item into a paragraph',async tag=>{
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const holder=document.createElement('div');document.body.append(holder);
 const roots=()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const html='<p>До</p><'+tag+(tag==='ol'?' start="4"':'')+'><li><b>Первый</b></li><li>Второй</li></'+tag+'><p>После</p>';
 const changed=jest.fn();
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},
  tools:socialBlockTools({roots,canEdit:()=>true,changed})} as any);
 const selection=window.getSelection()!;
 const backspace=(node:Node,offset:number)=>{
  selection.collapse(node,offset);
  const event=new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true});
  (node instanceof Element?node:node.parentElement!).dispatchEvent(event);
  return event.defaultPrevented;
 };
 try{
  await editor.isReady;
  const [before,list,after]=roots();
  const id=editor.blocks.getBlockByIndex(1)!.id;
  const first=list.querySelector('b')!.firstChild!;
  expect(backspace(first,1)).toBe(false);
  expect(backspace(first,0)).toBe(true);
  const paragraph=roots()[1];
  expect(roots()).toEqual([before,paragraph,list,after]);
  expect(paragraph.dataset.bttyTag).toBe('p');
  expect(paragraph.innerHTML).toBe('<b>Первый</b>');
  expect(paragraph.contains(selection.anchorNode)).toBe(true);
  expect(selection.anchorOffset).toBe(0);
  expect(list.children).toHaveLength(1);
  expect(list.textContent).toBe('Второй');
  if(tag==='ol')expect(list.getAttribute('start')).toBe('4');
  expect(editor.blocks.getBlockByIndex(2)!.id).toBe(id);
  expect(backspace(list.firstElementChild!,0)).toBe(true);
  expect(roots().map(root=>root.dataset.bttyTag)).toEqual(['p','p','p','p']);
  expect(roots()[2].textContent).toBe('Второй');
  expect(roots()[2].contains(selection.anchorNode)).toBe(true);
  expect(editor.blocks.getBlockByIndex(2)!.id).toBe(id);
  expect(changed).toHaveBeenCalledTimes(2);
 }finally{editor.destroy();holder.remove();}
},15000);

test('inline block formats replace only selected real Core blocks synchronously, retain IDs and toggle off',async()=>{
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const {blockFormatTool}=await import('./editorjs-tools');
 const holder=document.createElement('div');document.body.append(holder);
 const html='<p><b>Первый</b> <a href="https://example.com/">ссылка</a> <tg-spoiler>спойлер</tg-spoiler></p><p>Второй</p><p>Не затрагивать</p>';
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},tools:{paragraph:{class:blockTool('p','Текст'),inlineToolbar:true},bulletList:{class:blockTool('ul','Список'),inlineToolbar:true},numberList:{class:blockTool('ol','Список'),inlineToolbar:true},quote:{class:blockTool('blockquote','Цитата'),inlineToolbar:true},codeBlock:{class:blockTool('pre','Код'),inlineToolbar:true}}} as any);
 let editable=true;const changed=jest.fn(),roots=()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const select=(from:number,to=from)=>{const r=document.createRange(),rows=roots();r.setStart(rows[from],0);r.setEnd(rows[to],rows[to].childNodes.length);const s=window.getSelection()!;s.removeAllRanges();s.addRange(r);return r;};
 const tool=(tag:'ul'|'ol'|'blockquote'|'pre')=>{const Tool=blockFormatTool(tag,tag,tag==='ul'?'bullet':tag==='ol'?'ordered':tag==='pre'?'inlineCode':'quote',{roots,canEdit:()=>editable,changed});const t=new Tool({api:{blocks:editor.blocks} as any});t.render();return t;};
 try{
  await editor.isReady;const ids=[0,1,2].map(i=>editor.blocks.getBlockByIndex(i)!.id);
  const bullet=tool('ul');bullet.surround(select(0,1));expect(changed).toHaveBeenCalledTimes(1);expect(roots().map(r=>r.dataset.bttyTag)).toEqual(['ul','ul','p']);expect(roots()[0].innerHTML).toContain('<li><b>Первый</b>');expect(bullet.checkState()).toBe(true);
  const numbered=tool('ol');numbered.surround(select(0,1));expect(roots().map(r=>r.dataset.bttyTag)).toEqual(['ol','ol','p']);numbered.surround(select(0,1));expect(roots().map(r=>r.dataset.bttyTag)).toEqual(['p','p','p']);
  const quote=tool('blockquote');quote.surround(select(0));expect(roots()[0].dataset.bttyTag).toBe('blockquote');expect(quote.checkState()).toBe(true);expect(roots()[0].querySelector('tg-spoiler')).not.toBeNull();
  const code=tool('pre');code.surround(select(0));expect(roots()[0].dataset.bttyTag).toBe('pre');expect(roots()[0].textContent).toBe('Первый ссылка спойлер');expect(roots()[0].querySelector('b,a,tg-spoiler')).toBeNull();code.surround(select(0));expect(roots()[0].dataset.bttyTag).toBe('p');
  expect([0,1,2].map(i=>editor.blocks.getBlockByIndex(i)!.id)).toEqual(ids);expect(roots()[2].textContent).toBe('Не затрагивать');
  editable=false;const before=socialBlocksToHtml((await editor.save()).blocks as any),count=changed.mock.calls.length;bullet.surround(select(0));expect(changed).toHaveBeenCalledTimes(count);expect(socialBlocksToHtml((await editor.save()).blocks as any)).toBe(before);
 }finally{editor.destroy();holder.remove();}
},15000);

test('one block menu converts in place, moves the target and requires confirmation to delete',async()=>{
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const holder=document.createElement('div');document.body.append(holder);
 const roots=()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const changed=jest.fn();
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks('<p><b>Первый</b></p><p>Второй</p>')},
  tools:socialBlockTools({roots,canEdit:()=>true,changed})} as any);
 const open=async(index:number)=>{
  editor.caret.setToBlock(index,'end');
  editor.toolbar.toggleBlockSettings(true);
  await new Promise(resolve=>setTimeout(resolve,0));
  return Array.from(holder.querySelectorAll<HTMLElement>('.ce-settings .ce-popover-item'));
 };
 try{
  await editor.isReady;
  const first=editor.blocks.getBlockByIndex(0)!.id;
  const menu=await open(0);
  expect(menu.map(item=>item.textContent)).toEqual(['Заголовок','Маркированный список','Нумерованный список','Цитата','Блок кода','Переместить вверх','Переместить вниз','Удалить блок']);
  expect(menu[5].classList.contains('ce-popover-item--disabled')).toBe(true);
  menu[0].click();
  expect(roots()[0].tagName).toBe('H3');
  expect(roots()[0].innerHTML).toBe('<b>Первый</b>');
  expect(editor.blocks.getBlockByIndex(0)!.id).toBe(first);
  (await open(0)).find(item=>item.textContent==='Переместить вниз')!.click();
  expect(editor.blocks.getBlockByIndex(1)!.id).toBe(first);
  const last=await open(1);
  expect(last[6].classList.contains('ce-popover-item--disabled')).toBe(true);
  last[7].click();
  expect(roots()).toHaveLength(2);
  expect(last[7].textContent).toBe('Подтвердить удаление');
  last[7].click();
  expect(roots().map(root=>root.textContent)).toEqual(['Второй']);
  expect(changed).toHaveBeenCalledTimes(3);
 }finally{editor.destroy();holder.remove();}
},15000);

test('WordPress settings and slash omit new checklists and keep existing ones editable',async()=>{
 const original=globalThis.structuredClone;
 globalThis.structuredClone=original||((value)=>deserialize(serialize(value)));
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const holder=document.createElement('div');document.body.append(holder);
 const roots=()=>Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block'));
 const controls={article:true,articleTools:articleToolbox(),roots,canEdit:()=>true,changed:jest.fn()};
 const Tool=articleTool({...controls,media:()=>[{id:'photo',path:'/photo.png'}],upload:jest.fn(),uploadPdf:jest.fn()},new WeakMap());
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks('<p>Первый</p><p>Второй</p>')},
  tools:{...socialBlockTools(controls),article:{class:Tool,tunes:false}}} as any);
 const open=async(index:number)=>{
  editor.caret.setToBlock(index,'end');
  editor.toolbar.toggleBlockSettings(true);
  await new Promise(resolve=>setTimeout(resolve,0));
  return Array.from(holder.querySelectorAll<HTMLElement>('.ce-settings .ce-popover-item'));
 };
 try{
  await editor.isReady;
  const items=await open(0);
  const tools=Tool.toolbox.map(item=>item.title);
  expect(tools).toEqual(['Фото или видео','Таблица','Файл','Спойлер','Разделитель']);
  expect(items.map(i=>i.textContent)).toEqual(['Текст','Заголовок H1','Заголовок H2','Заголовок H3',
   'Маркированный список','Нумерованный список','Цитата','Блок кода',...tools,
   'Переместить вверх','Переместить вниз','Удалить блок']);
  items.find(i=>i.textContent==='Таблица')!.click();
  expect(editor.blocks.getBlocksCount()).toBe(3);
  const table=editor.blocks.getBlockByIndex(1)!.holder;
  const cell=table.querySelector('textarea')!;
  cell.value='Работа';
  cell.dispatchEvent(new Event('input',{bubbles:true}));
  table.querySelector<HTMLButtonElement>('[aria-label="Добавить столбец"]')!.click();
  table.querySelector<HTMLButtonElement>('[aria-label="Добавить строку"]')!.click();
  expect(Array.from(table.querySelectorAll('tr'),row=>Array.from(row.querySelectorAll('textarea'),field=>field.value)))
   .toEqual([['Работа','',''],['','',''],['','','']]);
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Строка 3, столбец 1');
  expect(roots().map(r=>r.textContent)).toEqual(['Первый','Второй']);
  const empty=editor.blocks.insert('paragraph',{text:'',tag:'p'},undefined,3,true);
  (await open(3)).find(i=>i.textContent==='Таблица')!.click();
  expect(editor.blocks.getBlocksCount()).toBe(4);
  expect(editor.blocks.getBlockByIndex(3)?.id).toBe(empty.id);
  expect(editor.blocks.getBlockByIndex(3)?.holder.querySelector('table')).toBeTruthy();
  const gallery=editor.blocks.insert('article',{kind:'gallery',ids:['photo'],videos:[],caption:'Подпись',
   border:false,stretch:false,background:'none'},undefined,4,true);
  const below=gallery.holder.querySelector<HTMLButtonElement>('[aria-label="Написать под фото или видео"]')!;
  below.click();
  const paragraph=editor.blocks.getBlockByIndex(5)!;
  expect(paragraph.holder.querySelector('.b-editorjs-block')?.textContent).toBe('');
  const caption=gallery.holder.querySelector<HTMLInputElement>('input[aria-label="Подпись"]')!;
  caption.focus();
  caption.setSelectionRange(caption.value.length,caption.value.length);
  expect(caption.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}))).toBe(false);
  expect(paragraph.holder.contains(window.getSelection()?.anchorNode??null)).toBe(true);
  below.click();
  expect(editor.blocks.getBlocksCount()).toBe(6);
  expect(editor.blocks.getBlockByIndex(5)?.id).toBe(paragraph.id);
  expect(editor.blocks.getCurrentBlockIndex()).toBe(5);
  const settings=gallery.holder.querySelector<HTMLButtonElement>('.b-article-settings')!;
  const tile=gallery.holder.querySelector('img')!.parentElement!;
  expect(tile.contains(settings)).toBe(true);
  expect(tile.querySelector('.b-article-remove')).toBeTruthy();
  expect(settings.previousElementSibling?.className).toBe('b-article-add');
  const hitTest=document.elementFromPoint;
  document.elementFromPoint=()=>settings;
  try{
   settings.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));
   settings.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
  }finally{document.elementFromPoint=hitTest;}
  const setCaret=jest.spyOn(editor.caret,'setToBlock');
  settings.click();
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(setCaret).not.toHaveBeenCalled();
  setCaret.mockRestore();
  expect(editor.blocks.getCurrentBlockIndex()).toBe(4);
  expect(holder.querySelector('.ce-settings .ce-popover--opened')?.textContent).toContain('Обводка');
  expect(holder.querySelector('.ce-settings .ce-popover--opened')?.textContent).toContain('На всю ширину');
  const photoMenu=()=>Array.from(holder.querySelectorAll<HTMLElement>('.ce-settings .ce-popover-item'));
  expect(photoMenu().map(item=>item.textContent)).toEqual([
   'Обводка','На всю ширину','Добавить фон','Переместить вверх','Переместить вниз','Удалить блок',
  ]);
  photoMenu().find(item=>item.textContent==='Добавить фон')!.click();
  const frame=()=>gallery.holder.querySelector<HTMLElement>('.b-article-frame')!;
  expect(frame().dataset.background).toBe('blue');
  const blue=await open(4);
  expect(blue.some(item=>item.textContent==='Без фона')).toBe(true);
  blue.find(item=>item.textContent==='На всю ширину')!.click();
  expect(frame().dataset.background).toBe('none');
  expect(frame().classList.contains('is-stretched')).toBe(true);
  const wide=await open(4);
  const background=wide.find(item=>item.textContent==='Добавить фон')!;
  expect(background.classList.contains('ce-popover-item--disabled')).toBe(true);
  background.click();
  expect(frame().dataset.background).toBe('none');
  editor.toolbar.close();
  const saved={kind:'checklist',items:[{text:'Работа',checked:true}]};
  const existing=editor.blocks.insert('article',saved,undefined,6,true);
  expect(existing.holder.querySelector('[aria-label="Чек-лист"]')).toBeTruthy();
  const check=existing.holder.querySelector<HTMLInputElement>('[type=checkbox]')!;
  expect(check.checked).toBe(true);
  check.click();
  expect((await editor.save()).blocks[6].data).toEqual({kind:'checklist',items:[{text:'Работа',checked:false}]});
 }finally{editor.destroy();holder.remove();globalThis.structuredClone=original;}
},15000);
