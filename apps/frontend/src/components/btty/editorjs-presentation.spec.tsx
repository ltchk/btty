import {positionSocialBlockMenu,positionSocialInlineToolbar,formattedBlockData} from './editorjs-tools';

test.each(['ce-settings','ce-toolbox'])('%s stays next to the article block inside the editor column',kind=>{
 const host=document.createElement('div');host.className='b-social-block-editor';host.dataset.article='true';
 host.innerHTML='<div class="ce-block__content"></div><span class="ce-toolbar__settings-btn"></span><div class="'+kind+'"><div class="ce-popover--opened"><div class="ce-popover__container"></div></div></div>';
 const button=host.querySelector<HTMLElement>('.ce-toolbar__settings-btn')!;
 const panel=host.querySelector<HTMLElement>('.ce-popover__container')!;
 host.getBoundingClientRect=()=>({left:210,right:640} as DOMRect);
 host.querySelector<HTMLElement>('.ce-block__content')!.getBoundingClientRect=()=>({left:242} as DOMRect);
 Object.defineProperties(panel,{offsetHeight:{value:300},scrollHeight:{value:420}});
 const height=window.innerHeight;
 Object.defineProperty(window,'innerHeight',{configurable:true,value:640});
 try{
  button.getBoundingClientRect=()=>({left:210,top:250,bottom:275} as DOMRect);
  positionSocialBlockMenu(host);
  expect(panel.style.getPropertyValue('--b-settings-left')).toBe('242px');
  expect(panel.style.getPropertyValue('--b-settings-top')).toBe('281px');
  expect(panel.style.getPropertyValue('--b-settings-height')).toBe('351px');
  button.getBoundingClientRect=()=>({left:210,top:540,bottom:565} as DOMRect);
  positionSocialBlockMenu(host);
  expect(panel.style.getPropertyValue('--b-settings-top')).toBe('234px');
 }finally{Object.defineProperty(window,'innerHeight',{configurable:true,value:height});}
});

test('photo settings stay below the header and hide the native handle after pointer exit',()=>{
 const area=document.createElement('div');area.className='b-social-edit-area';
 area.innerHTML='<div class="b-social-block-editor" data-article="true"><div class="ce-block ce-block--selected"><button class="b-article-settings"></button></div><div class="ce-toolbar"><span class="ce-toolbar__settings-btn"></span><div class="ce-settings"><div class="ce-popover--opened"><div class="ce-popover__container"></div></div></div></div></div>';
 const host=area.firstElementChild as HTMLElement;
 const toolbar=host.querySelector<HTMLElement>('.ce-toolbar')!;
 const photo=host.querySelector<HTMLElement>('.ce-block')!;
 const gear=host.querySelector<HTMLElement>('.b-article-settings')!;
 const panel=host.querySelector<HTMLElement>('.ce-popover__container')!;
 area.getBoundingClientRect=()=>({top:65,bottom:600} as DOMRect);
 host.getBoundingClientRect=()=>({left:200,right:840} as DOMRect);
 Object.defineProperties(panel,{offsetHeight:{value:272},scrollHeight:{value:420}});
 for(const y of [65,280,560,-140]){
  photo.getBoundingClientRect=()=>({top:y-10,bottom:y+650} as DOMRect);
  toolbar.getBoundingClientRect=()=>({top:y-8} as DOMRect);
  gear.getBoundingClientRect=()=>({top:y,bottom:y+34,left:255} as DOMRect);
  positionSocialBlockMenu(host);
  expect(toolbar.hasAttribute('data-photo')).toBe(true);
  const top=parseFloat(panel.style.getPropertyValue('--b-settings-top'));
  expect(top).toBeGreaterThanOrEqual(73);
  expect(top+272).toBeLessThanOrEqual(600);
  expect(panel.style.getPropertyValue('--b-settings-height')).toBe('272px');
 }
 toolbar.getBoundingClientRect=()=>({top:20} as DOMRect);
 photo.getBoundingClientRect=()=>({top:100,bottom:750} as DOMRect);
 positionSocialBlockMenu(host);
 expect(toolbar.hasAttribute('data-photo')).toBe(false);
});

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
