import React from 'react';
import {render,act,fireEvent,cleanup,waitFor,screen,within} from '@testing-library/react';
import {SocialBlockEditor} from './social-block-editor';
import {deserialize,serialize} from 'node:v8';
const mockInstances:any[]=[];
let mockReady:Promise<void>|undefined;
jest.mock('@editorjs/editorjs',()=>({__esModule:true,default:class{
 isReady=mockReady || Promise.resolve();config:any;readOnly:any;caret={setToLastBlock:jest.fn()};destroy=jest.fn();
 constructor(config:any){this.config=config;mockInstances.push(this);this.readOnly={isEnabled:config.readOnly,toggle:jest.fn((v:boolean)=>{this.readOnly.isEnabled=v;})};config.holder.innerHTML='';for(const block of config.data.blocks){const el=document.createElement('div');el.className='b-editorjs-block';el.dataset.bttyTag=block.data.tag||'p';el.innerHTML=block.data.text;config.holder.append(el);}}
}}));
afterEach(()=>{cleanup();mockInstances.length=0;mockReady=undefined;});
test('the image dialog shares the inline caption and only applies saved fields',async()=>{
 globalThis.structuredClone??=value=>deserialize(serialize(value));
 const change=jest.fn();
 const article={parts:[],media:()=>[{id:'photo',path:'/photo.png'}],upload:jest.fn(),uploadPdf:jest.fn(),change,remove:jest.fn()};
 const {container}=render(<SocialBlockEditor value="" onChange={jest.fn()} onFiles={jest.fn()} article={article}
  flushRef={{current:undefined}} registerCommands={jest.fn()}/>);
 await act(async()=>{});
 const Tool=mockInstances[0].config.tools.article.class;
 const photo=new Tool({data:{kind:'gallery',ids:['photo'],videos:[],caption:'',background:'none'},
  api:{blocks:{getBlockIndex:()=>0}},block:{id:'first'},readOnly:false});
 container.querySelector('[aria-label="Текст публикации"]')!.replaceChildren(photo.render());
 const caption=()=>screen.getByLabelText('Подпись') as HTMLInputElement;
 const open=()=>{
  const button=screen.getByRole('button',{name:'Сведения об изображении'});
  expect(button.nextElementSibling?.getAttribute('aria-label')).toBe('Убрать фото');
  fireEvent.click(button);
  return within(screen.getByRole('dialog',{name:'Сведения об изображении'}));
 };
 fireEvent.input(caption(),{target:{value:'Подпись под фото'}});
 const dialog=open();
 expect(dialog.getByText('Изображение записи')).toBeTruthy();
 expect(dialog.getAllByRole('textbox').map(field=>field.getAttribute('rows'))).toEqual(['1','1','1','1']);
 expect(dialog.getByLabelText('Подпись к изображению')).toHaveProperty('value','Подпись под фото');
 for(const [label,value] of [['Атрибут alt','Дерево'],['Заголовок','Дуб'],['Описание','Снимок'],['Подпись к изображению','Новая']]){
  fireEvent.change(dialog.getByLabelText(label),{target:{value}});
 }
 fireEvent.click(dialog.getByRole('button',{name:'Сохранить'}));
 expect(caption().value).toBe('Новая');
 expect(change).toHaveBeenLastCalledWith('',[{after:0,block:expect.objectContaining({caption:'Новая',
  details:{photo:{alt:'Дерево',title:'Дуб',description:'Снимок'}}})}]);
 const again=open();
 fireEvent.change(again.getByLabelText('Подпись к изображению'),{target:{value:'Отменённая'}});
 fireEvent.click(again.getByRole('button',{name:'Отмена'}));
 expect(caption().value).toBe('Новая');
});

test('initialization signals readiness only after Editor.js resolves, including its error fallback',async()=>{
 let resolve!:()=>void;
 mockReady=new Promise<void>(done=>{resolve=done;});
 const onReady=jest.fn();
 const open=()=>render(<SocialBlockEditor value="<p>Текст</p>" onChange={jest.fn()} onFiles={jest.fn()}
   flushRef={{current:undefined}} registerCommands={jest.fn()} onReady={onReady}/>);
 open();
 await waitFor(()=>expect(mockInstances).toHaveLength(1));
 expect(onReady).not.toHaveBeenCalled();
 await act(async()=>resolve());
 expect(onReady).toHaveBeenCalledTimes(1);
 cleanup();
 let reject!:(error:Error)=>void;
 mockReady=new Promise<void>((_,fail)=>{reject=fail;});
 const view=open();
 await waitFor(()=>expect(mockInstances).toHaveLength(2));
 await act(async()=>reject(new Error('Editor unavailable')));
 await waitFor(()=>expect(view.getByRole('alert')).toBeTruthy());
 expect(onReady).toHaveBeenCalledTimes(2);
});
test('initial content never dirties the revision, input and pre-action flush publish synchronously to the latest recipient',async()=>{
 const onChange=jest.fn(),next=jest.fn(),flushRef={current:undefined as (()=>void)|undefined},commands=jest.fn();
 const {container,rerender,unmount}=render(<SocialBlockEditor value="<p>Исходный</p>" onChange={onChange} onFiles={jest.fn()} flushRef={flushRef} registerCommands={commands}/>);
 await waitFor(()=>expect(mockInstances).toHaveLength(1));await act(async()=>{});expect(onChange).not.toHaveBeenCalled();
 const block=container.querySelector('.b-editorjs-block')!;block.innerHTML='Первая правка';fireEvent.input(block);expect(onChange).toHaveBeenLastCalledWith('<p>Первая правка</p>');
 rerender(<SocialBlockEditor value="<p>Первая правка</p>" onChange={next} onFiles={jest.fn()} flushRef={flushRef} registerCommands={commands}/>);
 block.innerHTML='Быстрая правка';act(()=>flushRef.current?.());expect(next).toHaveBeenLastCalledWith('<p>Быстрая правка</p>');expect(mockInstances).toHaveLength(1);
 unmount();expect(flushRef.current).toBeUndefined();const count=next.mock.calls.length;act(()=>mockInstances[0].config.onChange());expect(next).toHaveBeenCalledTimes(count);await act(async()=>{});expect(mockInstances[0].destroy).toHaveBeenCalled();
});
test('read-only blocks publication changes and pasted files use only the native upload callback',async()=>{
 const onChange=jest.fn(),onFiles=jest.fn(),flushRef={current:undefined as (()=>void)|undefined},commands=jest.fn();
 const {container,rerender}=render(<SocialBlockEditor value="<p>Текст</p>" onChange={onChange} onFiles={onFiles} flushRef={flushRef} registerCommands={commands}/>);
 await waitFor(()=>expect(mockInstances).toHaveLength(1));await act(async()=>{});
 const holder=container.querySelector('[aria-label="Текст публикации"]')!,event=new Event('paste',{bubbles:true,cancelable:true}),file=new File(['photo'],'photo.jpg',{type:'image/jpeg'});Object.defineProperty(event,'clipboardData',{value:{files:[file],getData:()=>''}});
 act(()=>holder.dispatchEvent(event));expect(onFiles).toHaveBeenCalledWith([file]);expect(event.defaultPrevented).toBe(true);
 rerender(<SocialBlockEditor value="<p>Текст</p>" readOnly onChange={onChange} onFiles={onFiles} flushRef={flushRef} registerCommands={commands}/>);await act(async()=>{});
 expect(mockInstances[0].readOnly.isEnabled).toBe(true);const block=container.querySelector('.b-editorjs-block')!;block.innerHTML='Не должен сохраниться';fireEvent.input(block);act(()=>flushRef.current?.());expect(onChange).not.toHaveBeenCalled();
});
test('native emoji command restores the editor selection and publishes its insertion through the same HTML bridge',async()=>{
 const onChange=jest.fn(),commands=jest.fn(),flushRef={current:undefined as (()=>void)|undefined};
 const {container}=render(<SocialBlockEditor value="<p>Текст</p>" onChange={onChange} onFiles={jest.fn()} flushRef={flushRef} registerCommands={commands}/>);
 await waitFor(()=>expect(mockInstances).toHaveLength(1));await act(async()=>{});
 const block=container.querySelector('.b-editorjs-block')!,range=document.createRange();range.selectNodeContents(block);range.collapse(false);const selection=window.getSelection()!;selection.removeAllRanges();selection.addRange(range);act(()=>document.dispatchEvent(new Event('selectionchange')));
 act(()=>commands.mock.calls[0][0].insertText('🌲'));expect(onChange).toHaveBeenLastCalledWith('<p>Текст🌲</p>');
});
