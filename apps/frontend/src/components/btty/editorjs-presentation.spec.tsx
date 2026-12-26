import {positionSocialBlockMenu,positionSocialInlineToolbar,formattedBlockData} from './editorjs-tools';

test('block settings stay inside a short viewport when neither side has enough room',()=>{
 const holder=document.createElement('div');
 holder.innerHTML='<span class="ce-toolbar__settings-btn"></span><div class="ce-settings"><div class="ce-popover--opened"><div class="ce-popover__container"></div></div></div>';
 const button=holder.querySelector<HTMLElement>('.ce-toolbar__settings-btn')!;
 const panel=holder.querySelector<HTMLElement>('.ce-popover__container')!;
 Object.defineProperties(panel,{offsetWidth:{value:252},offsetHeight:{value:332}});
 const height=window.innerHeight;
 Object.defineProperty(window,'innerHeight',{configurable:true,value:480});
 try{
  button.getBoundingClientRect=()=>({left:60,top:320,bottom:346} as DOMRect);
  positionSocialBlockMenu(holder);
  expect(panel.style.getPropertyValue('--b-settings-top')).toBe('8px');
  button.getBoundingClientRect=()=>({left:60,top:60,bottom:86} as DOMRect);
  positionSocialBlockMenu(holder);
  expect(panel.style.getPropertyValue('--b-settings-top')).toBe('92px');
 }finally{Object.defineProperty(window,'innerHeight',{configurable:true,value:height});}
});

test('the inline toolbar sits above the selection and remains within viewport edges',()=>{
 const holder=document.createElement('div');holder.innerHTML='<div class="b-editorjs-block">Текст</div><div class="ce-popover--inline ce-popover--opened"><div class="ce-popover__container"></div></div>';document.body.append(holder);
 const text=holder.firstElementChild!,panel=holder.querySelector<HTMLElement>('.ce-popover__container')!,range=document.createRange();range.selectNodeContents(text);
 let anchor={left:300,top:200,width:100,height:20},box={width:469,height:47};
 range.getBoundingClientRect=()=>anchor as DOMRect;panel.getBoundingClientRect=()=>box as DOMRect;
 try{
  positionSocialInlineToolbar(holder,range);expect(panel.style.getPropertyValue('--b-inline-top')).toBe('143px');expect(panel.style.getPropertyValue('--b-inline-left')).toBe('115.5px');
  const width=window.innerWidth;Object.defineProperty(window,'innerWidth',{configurable:true,value:390});anchor={left:300,top:30,width:40,height:20};box={width:374,height:47};
  positionSocialInlineToolbar(holder,range);expect(panel.style.getPropertyValue('--b-inline-left')).toBe('8px');expect(panel.style.getPropertyValue('--b-inline-top')).toBe('8px');Object.defineProperty(window,'innerWidth',{configurable:true,value:width});
 }finally{holder.remove();}
});
test('block formatting keeps list line boundaries, code whitespace and ordered-list starting numbers',()=>{
 const root=document.createElement('ol');root.dataset.bttyTag='ol';root.start=3;root.innerHTML='<li>Раз</li><li>Два</li>';
 expect(formattedBlockData(root,'ol')).toEqual({tag:'ol',text:'<li>Раз</li><li>Два</li>',start:'3'});
 expect(formattedBlockData(root,'pre')).toEqual({tag:'pre',text:'Раз\nДва'});
 expect(formattedBlockData(root,'p')).toEqual({tag:'p',text:'Раз<br>Два'});
 root.dataset.bttyTag='pre';root.textContent='  a < b\n\n  c  ';
 expect(formattedBlockData(root,'p')).toEqual({tag:'p',text:'  a &lt; b\n\n  c  '});
});
