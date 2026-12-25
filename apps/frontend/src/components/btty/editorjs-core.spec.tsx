import EditorJS from '@editorjs/editorjs';
import {blockTool,markTool} from './editorjs-tools';
import {htmlToSocialBlocks,socialBlocksToHtml} from './editorjs-content';
test('real Editor.js saver keeps the existing BTTY HTML semantics rather than stripping block/inline formatting',async()=>{
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as any;
 const holder=document.createElement('div');document.body.append(holder);
 const html='<p><b>Жирный</b> <u>Линия</u> <tg-spoiler>Скрыто</tg-spoiler> <span data-btty-spoiler="true">Старый спойлер</span> <code>код</code></p><ol start="3"><li>Раз</li><li>Два</li></ol><blockquote><p>Цитата</p></blockquote><pre><code>let a=1;</code></pre>';
 const editor=new EditorJS({holder,logLevel:'ERROR',data:{blocks:htmlToSocialBlocks(html)},tools:{paragraph:{class:blockTool('p','Текст'),inlineToolbar:true},numberList:{class:blockTool('ol','Список'),inlineToolbar:true},quote:{class:blockTool('blockquote','Цитата'),inlineToolbar:true},codeBlock:{class:blockTool('pre','Код'),inlineToolbar:false},underline:markTool('u','Подчёркнутый','underline'),spoiler:markTool('tg-spoiler','Спойлер','spoiler'),inlineCode:markTool('code','Код','inlineCode')}} as any);
 try{await editor.isReady;const saved=await editor.save();expect(socialBlocksToHtml(saved.blocks as any)).toBe(html);await editor.readOnly.toggle(true);await expect(editor.save()).rejects.toThrow('read-only');expect(socialBlocksToHtml(Array.from(holder.querySelectorAll<HTMLElement>('.b-editorjs-block')).map(el=>({type:'paragraph',data:{tag:el.dataset.bttyTag,text:el.innerHTML,...(el.hasAttribute('start')?{start:el.getAttribute('start')!}:{})}})))).toBe(html);await editor.readOnly.toggle(false);expect(socialBlocksToHtml((await editor.save()).blocks as any)).toBe(html);editor.blocks.insert('quote',{text:'Новая цитата'});expect(holder.querySelectorAll('blockquote.b-editorjs-block')).toHaveLength(2);}finally{editor.destroy();holder.remove();}
},15000);
