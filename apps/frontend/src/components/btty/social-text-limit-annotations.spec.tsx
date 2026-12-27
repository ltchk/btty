import React,{useRef} from 'react';
import {render,cleanup,screen,fireEvent,waitFor} from '@testing-library/react';
import {socialEditorTextMap,socialEditorLimitRange,editorTextOffset} from './social-text-limit-range';
import {socialTextContent} from './social-text-limits';
import {SocialTextLimitAnnotations} from './social-text-limit-annotations';
import type {SocialTextWarning} from './social-text-limit-preview';
jest.mock('@gitroom/frontend/components/ui/platform.icon.component',()=>({PlatformIcon:({identifier}:any)=><img alt={identifier}/>}));
function editor(html:string){const root=document.createElement('div');root.innerHTML=html;return root;}
const block=(html:string,tag='p')=>`<div class="b-editorjs-block" data-btty-tag="${tag}">${html}</div>`;
afterEach(cleanup);
test('a table contributes to the caption limit and the marker stays aligned with following text',()=>{
 const holder=editor(block('До')+'<div class="b-article-block" data-kind="table"><table data-headings="true"><tbody>'+
  '<tr><th><input value="Работа"></th><th><input value="Срок"></th></tr>'+
  '<tr><td><textarea>Проверка</textarea></td><td><textarea>1 день</textarea></td></tr></tbody></table></div>'+block('После'));
 const body='<p>До</p><p class="btty-article-table-text">Работа: Проверка · Срок: 1 день</p><p>После</p>';
 const text=socialTextContent(body,'html','instagram');
 expect(socialEditorTextMap(holder,'instagram').text).toBe(text);
 const inTable=socialEditorLimitRange(holder,body,'instagram',10)!;
 expect(inTable.head.intersectsNode(holder.querySelector('table')!)).toBe(true);
 expect(socialEditorLimitRange(holder,body,'instagram',text.indexOf('После'))?.range.toString()).toBe('После');
});
test('DOM positions match semantic text across marks, entities, empty blocks, lists and line breaks',()=>{
 const holder=editor(block('А&amp;<b>Б</b>')+block('')+block('')+block('<li>В<br>Г</li><li>Д</li>','ul'));
 const body='<p>А&amp;<b>Б</b></p><p></p><p></p><ul><li>В<br>Г</li><li>Д</li></ul>';
 expect(socialEditorTextMap(holder).text).toBe(socialTextContent(body));
 const source=holder.innerHTML,result=socialEditorLimitRange(holder,body,'telegram',4)!;
 expect(result.range.toString()).toBe('ВГД');expect(holder.innerHTML).toBe(source);
});
test('range boundaries retain emoji and use native Threads points versus Telegram UTF-16',()=>{
 const holder=editor(block('a😀b')),body='<p>a😀b</p>';
 expect(socialEditorLimitRange(holder,body,'threads',2)?.range.toString()).toBe('b');
 expect(socialEditorLimitRange(holder,body,'telegram',2)?.range.toString()).toBe('😀b');
 expect(socialEditorLimitRange(holder,body,'telegram',4)).toBeUndefined();
});
test('Instagram generated block breaks and markers map to the same original nodes',()=>{
 const holder=editor(block('А','h2')+block('<li>Б</li><li><b>В</b></li>','ul')+block('Г'));
 const body='<h2>А</h2><ul><li>Б</li><li><b>В</b></li></ul><p>Г</p>';
 const caption=socialTextContent(body,'html','instagram');
 expect(caption).toBe('А\n\n• Б\n• В\n\nГ');
 expect(socialEditorLimitRange(holder,body,'instagram',caption.indexOf('В'))?.range.toString()).toBe('ВГ');
 expect(editorTextOffset('other','different',3)).toBeUndefined();
});

test('Instagram keeps the exact 589-character suffix after an indented HTML list',()=>{
 const list='\n\n&nbsp;&nbsp;&nbsp;&nbsp;<li><strong>Удаление ветви.</strong> С помощью грузовой верёвки.</li>\n\n&nbsp;&nbsp;&nbsp;&nbsp;<li><strong>Санитарная обрезка.</strong> Работы завершены.</li>\n\n';
 const prefix='Один\n\n• Удаление ветви. С помощью грузовой верёвки.\n• Санитарная обрезка. Работы завершены.\n\n';
 const text='Слово '.repeat(450).slice(0,2789-prefix.length);
 const holder=editor(block('Один')+block(list,'ul')+block(text));
 const body='<p>Один</p><ul>'+list+'</ul><p>'+text+'</p>';
 const before=holder.innerHTML;
 for(const platform of ['instagram','instagram-standalone']){
  const caption=socialTextContent(body,'html',platform);
  expect(caption.length).toBe(2789);
  expect(socialEditorTextMap(holder,platform).text).toBe(caption);
  const result=socialEditorLimitRange(holder,body,platform,2200)!;
  expect(result.head.toString()).toBe(caption[2200]);
  expect(result.range.toString()).toBe(caption.slice(2200));
 }
 expect(socialEditorTextMap(holder).text).toBe(socialTextContent(body));
 expect(holder.innerHTML).toBe(before);
});
test('Instagram maps a break inside a list item and keeps paragraph breaks',()=>{
 const holder=editor(block('Начало','h2')+block('<li>А<br>Б</li><li>В</li>','ol')+block('Дальше'));
 const body='<h2>Начало</h2><ol><li>А<br>Б</li><li>В</li></ol><p>Дальше</p>';
 const caption=socialTextContent(body,'html','instagram');
 expect(caption).toBe('Начало\n\n1. А\nБ\n2. В\n\nДальше');
 expect(socialEditorTextMap(holder,'instagram').text).toBe(caption);
 expect(socialEditorLimitRange(holder,body,'instagram',caption.indexOf('Б'))?.range.toString()).toBe('БВДальше');
});

const warning=(id:string,platform='threads',limit=4):SocialTextWarning=>({clientId:id,integrationId:id,platform,label:platform==='threads'?'Threads':'Telegram',accountName:id,count:10,limit,excess:10-limit,noticeId:id,message:'Лишних символов — '+(10-limit)+'.'});
function Fixture({warnings,body='<p>abcdefghij</p>'}:{warnings:SocialTextWarning[];body?:string}){
 const holder=useRef<HTMLDivElement>(null);
 return <div className="b-social-edit-area"><div className="b-social-compose"><div className="b-social-block-editor"><div ref={holder}><div className="b-editorjs-block" data-btty-tag="p" contentEditable suppressContentEditableWarning>abcdefghij</div></div><SocialTextLimitAnnotations holder={holder} body={body} warnings={warnings}/></div></div></div>;
}
const highlights=new Map<string,any>();
const rect=(x:number,y:number,width:number,height:number)=>({x,y,left:x,top:y,right:x+width,bottom:y+height,width,height,toJSON(){return {x,y,width,height};}} as DOMRect);
let rectSpy:jest.SpyInstance,rangeRect:any,oldCSS:any,oldHighlight:any;
beforeEach(()=>{
 oldCSS=globalThis.CSS;oldHighlight=(globalThis as any).Highlight;
 Object.defineProperty(globalThis,'CSS',{configurable:true,writable:true,value:{highlights}});
 (globalThis as any).Highlight=class {ranges:Range[];constructor(...ranges:Range[]){this.ranges=ranges;}};
 globalThis.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}} as any;
 rectSpy=jest.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){return this.classList.contains('b-social-edit-area')?rect(0,0,1200,2000):rect(100,100,672,500);});
 rangeRect=Range.prototype.getClientRects;
 Range.prototype.getClientRects=function(){return [rect(150+this.startOffset*7,220,10,20)] as any;};
});
afterEach(()=>{rectSpy?.mockRestore();Range.prototype.getClientRects=rangeRect;Object.defineProperty(globalThis,'CSS',{configurable:true,value:oldCSS});(globalThis as any).Highlight=oldHighlight;highlights.clear();});
test('hover highlights the exact original Range; source, selection and formatting stay unchanged',async()=>{
 const {container,unmount}=render(<Fixture warnings={[warning('Редакция')]}/>);
 const marker=await screen.findByRole('button',{name:'Threads: Редакция, лишних символов 6'});
 const block=container.querySelector('.b-editorjs-block')!,before=block.outerHTML,selection=window.getSelection()!,caret=document.createRange();caret.setStart(block.firstChild!,2);caret.collapse(true);selection.removeAllRanges();selection.addRange(caret);
 fireEvent.mouseEnter(marker.parentElement!);
 await screen.findByRole('region',{name:'Ограничения длины текста'});
 await waitFor(()=>expect(highlights.size).toBe(1));
 expect([...highlights.values()][0].ranges[0].toString()).toBe('efghij');
 expect(block.outerHTML).toBe(before);expect(selection.anchorNode).toBe(block.firstChild);expect(selection.anchorOffset).toBe(2);
 fireEvent.keyDown(marker,{key:'Escape'});await waitFor(()=>expect(highlights.size).toBe(0));
 fireEvent.focus(marker);await waitFor(()=>expect(highlights.size).toBe(1));unmount();expect(highlights.size).toBe(0);
});
test('nearby boundaries share the icon rail and disclose each independent account',async()=>{
 const {container,rerender}=render(<Fixture warnings={[warning('Редакция'),warning('Новости','telegram',5)]}/>);
 await waitFor(()=>expect(container.querySelectorAll('.b-social-limit-marker')).toHaveLength(1));
 const marker=container.querySelector('button')!;fireEvent.click(marker);
 const panel=await screen.findByRole('region',{name:'Ограничения длины текста'});
 expect(panel.textContent).toContain('Редакция');expect(panel.textContent).toContain('Новости');
 fireEvent.focus(panel.querySelectorAll('button')[1]);await waitFor(()=>expect([...highlights.values()][0].ranges[0].toString()).toBe('fghij'));
 rerender(<Fixture warnings={[]}/>);await waitFor(()=>expect(container.querySelector('.b-social-limit-marker')).toBeNull());expect(highlights.size).toBe(0);
 expect(container.querySelector('.b-social-block-editor')?.hasAttribute('data-limit-rail')).toBe(false);
});
test('browsers without CSS Highlights get external tints, never markup inside the text',async()=>{
 (globalThis as any).CSS={};
 const {container}=render(<Fixture warnings={[warning('Редакция')]}/>);
 const marker=await screen.findByRole('button',{name:'Threads: Редакция, лишних символов 6'});fireEvent.focus(marker);
 await waitFor(()=>expect(container.querySelectorAll('.b-social-limit-tint')).toHaveLength(1));
 expect(container.querySelector('.b-editorjs-block')?.innerHTML).toBe('abcdefghij');
});

test('removing trailing blocks retains all remaining exceeded boundaries and undo restores later ones',async()=>{
 function Changing({parts}:{parts:string[]}){
  const holder=useRef<HTMLDivElement>(null),body=parts.map(p=>'<p>'+p+'</p>').join(''),count=socialTextContent(body,'html','threads').length;
  const warnings=[2,7,13].filter(limit=>count>limit).map(limit=>({...warning('limit-'+limit,'threads',limit),count,excess:count-limit,message:'Лишних символов — '+(count-limit)+'.'}));
  return <div className="b-social-edit-area"><div className="b-social-compose"><div className="b-social-block-editor"><div ref={holder}>{parts.map((p,i)=><div key={i} className="b-editorjs-block" data-btty-tag="p">{p}</div>)}</div><SocialTextLimitAnnotations holder={holder} body={body} warnings={warnings}/></div></div></div>;
 }
 const {container,rerender}=render(<Changing parts={['abcd','efgh','ijkl']}/>);
 await waitFor(()=>expect(container.querySelectorAll('.b-social-limit-path')).toHaveLength(3));
 rerender(<Changing parts={['abcd','efgh']}/>);
 await waitFor(()=>expect(container.querySelectorAll('.b-social-limit-path')).toHaveLength(2));
 const marker=container.querySelector('.b-social-limit-marker')!;fireEvent.focus(marker);
 const panel=await screen.findByRole('region',{name:'Ограничения длины текста'});
 fireEvent.focus(screen.getByText('limit-7').closest('button')!);await waitFor(()=>expect([...highlights.values()][0].ranges[0].toString()).toBe('fgh'));
 rerender(<Changing parts={['abcd']}/>);
 await waitFor(()=>expect(container.querySelectorAll('.b-social-limit-path')).toHaveLength(1));
 rerender(<Changing parts={['abcd','efgh','ijkl']}/>);
 await waitFor(()=>expect(container.querySelectorAll('.b-social-limit-path')).toHaveLength(3));
 expect(container.querySelectorAll('.b-editorjs-block')).toHaveLength(3);
 expect(container.querySelector('.b-editorjs-block .b-social-limit-tint')).toBeNull();
});
