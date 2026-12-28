import React from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {articleBlocks,articleFields,readArticleFields,remapArticle,reorderGalleryMedia,sharedArticleText,socialArticleHtml,socialTableText,wordpressArticleHtml,wordpressArticleMedia,wordpressPhotoDetails,type ArticlePart} from './wordpress-article';
import {formatSocialPost} from '@gitroom/helpers/utils/social-post-format';
import {WordpressArticlePreview} from './wordpress-article-preview';
import {readSocialVersions} from './social-versions';
import {articleTool} from './editorjs-article';
import {socialBlockTools} from './editorjs-tools';
import {deserialize,serialize} from 'node:v8';

const ids=['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'];
function measureGallery(){
  const row=screen.getByRole('group',{name:'Галерея'});
  Object.defineProperties(row,{clientWidth:{value:620},scrollWidth:{value:1012}});
  Array.from(row.children).forEach((item,index)=>{
    Object.defineProperties(item,{offsetLeft:{value:index*508},offsetWidth:{value:500}});
  });
  row.scrollTo=({left}:ScrollToOptions)=>{
    row.scrollLeft=Math.min(left??0,row.scrollWidth-row.clientWidth);
    fireEvent.scroll(row);
  };
  fireEvent.scroll(row);
  return row;
}
const media=ids.map((id,i)=>({id,path:'/file'+i+'.jpg'}));
const body='<h2>Заголовок</h2><p>Первый абзац</p><p>Второй абзац</p>';
const parts:ArticlePart[]=[
  {after:2,block:{kind:'gallery',ids,videos:[],caption:'Вид с <площадки>',border:true,stretch:false,background:'blue'}},
  {after:3,block:{kind:'checklist',items:[{text:'Работа',checked:true}]}},
  {after:3,block:{kind:'table',headings:true,rows:[['Название','Цена'],['Статья','20']]}},
  {after:3,block:{kind:'spoiler',title:'Подробнее',text:'Подробности'}},
  {after:3,block:{kind:'file',title:'Документ',url:'https://example.org/doc.pdf'}},
];

test('the WordPress projection survives draft hydration without splitting the shared version',()=>{
  const html=wordpressArticleHtml(body,parts);
  expect(html).toContain('Вид с &lt;площадки&gt;');
  expect(html).toContain('data-btty-asset-version="'+ids[0]+'"');
  expect(sharedArticleText(html)).toBe(body);
  const publications=['wordpress','instagram','odnoklassniki'].map(platformKey=>({
    kind:'STANDALONE',platformKey,clientId:platformKey,integrationId:platformKey,formatKey:'post',
    content:{body:platformKey==='wordpress'?html:socialArticleHtml(body,parts),format:'html',media:ids.map(assetVersionId=>({assetVersionId}))},
  }));
  const settings={bttyPostVersions:[publications.map(p=>p.clientId)],bttyEditorFields:[{wordpressArticle:articleFields(parts,media)}]};
  const versions=readSocialVersions({common:{content:{body:'',settings}},publications},id=>'/'+id);
  expect(versions).toHaveLength(1);
  expect(versions[0].targets).toHaveLength(3);
  expect(versions[0].article).toEqual(parts);
  expect(versions[0].content.body).toBe(body);
  expect(articleBlocks(versions[0].content.body,parts).map(b=>b.type)).toEqual(['heading','paragraph','article','paragraph','article','article','article','article']);
});

test('social captions contain table rows in place, with column labels and no other article blocks',()=>{
  const table:ArticlePart={after:1,block:{kind:'table',headings:true,rows:[
    ['Работа','Срок'],['Осмотр','1 день'],['Обрезка','2 дня'],['',''],
  ]}};
  const html=socialArticleHtml('<p>До</p><p>После</p>',[table,parts[0],parts[3]]);
  const expected='До\n\nРабота: Осмотр · Срок: 1 день\nРабота: Обрезка · Срок: 2 дня\n\nПосле';
  for(const platform of ['instagram','odnoklassniki','telegram','vk','threads','youtube','max','tiktok']){
    expect(formatSocialPost(html,'html',platform).text).toBe(expected);
  }
  expect(socialTableText({kind:'table',headings:false,rows:[['Яблоко','1 кг'],['Груша','2 кг']]})).toBe('Яблоко · 1 кг\nГруша · 2 кг');
  expect(socialTableText({kind:'table',headings:true,rows:[['Имя','Цена'],['Дуб','']]})).toBe('Имя: Дуб · Цена: —');
  expect(socialTableText({kind:'table',headings:true,rows:[['Имя','Цена']]})).toBe('Имя · Цена');
  const escaped=socialArticleHtml('',[{after:0,block:{kind:'table',headings:false,rows:[['<img src=x>','A&B']]}}]);
  expect(escaped).not.toContain('<img');
  expect(formatSocialPost(escaped,'html','instagram').text).toBe('<img src=x> · A&B');
});

test('only a single opening photo is the WordPress cover, independent of upload order',()=>{
  const uploaded=ids.map((assetVersionId,i)=>({assetVersionId,cover:i===0}));
  const photo:ArticlePart={after:0,block:{kind:'gallery',ids:[ids[1]],videos:[],caption:'Подпись',border:false,stretch:false,background:'none'}};
  const flags=(article:ArticlePart[])=>wordpressArticleMedia(article,uploaded).map(m=>m.cover);
  expect(flags([photo,parts[0]])).toEqual([false,true]);
  expect(flags([{...photo,after:1}])).toEqual([false,false]);
  expect(flags([{after:0,block:{kind:'delimiter'}},photo])).toEqual([false,false]);
  expect(flags([{after:0,block:parts[0].block}])).toEqual([false,false]);
  expect(flags([{after:0,block:{...photo.block,videos:[ids[1]]}}])).toEqual([false,false]);
  expect(uploaded[0].cover).toBe(true);
});

test('the image fields and individual captions follow each photo through draft restoration and WordPress formatting',()=>{
  const details={alt:'Дуб "летний"',title:'Дуб & клён',description:'Снимок летом',caption:'Первая фотография'};
  const gallery:ArticlePart={after:0,block:{kind:'gallery',ids,videos:[],caption:'Галерея',border:false,stretch:false,
    background:'none',details:{[ids[0]]:details,[ids[1]]:{alt:'Клён',title:'',description:'Осень'}}}};
  const copy=media.map((m,i)=>({...m,id:'copy-'+i}));
  const restored=readArticleFields(articleFields([gallery],media),copy);
  expect(restored).toEqual(remapArticle([gallery],media,copy,true));
  expect(wordpressPhotoDetails(restored,copy.map(m=>({assetVersionId:m.id})))).toEqual([
    {position:0,...details},{position:1,alt:'Клён',title:'',description:'Осень',caption:'Галерея'},
  ]);
  const html=wordpressArticleHtml(body,[gallery]);
  const formatted=formatSocialPost(html,'html','wordpress').message;
  expect(formatted).toContain('alt="Дуб &quot;летний&quot;" title="Дуб &amp; клён"');
  expect(formatted).toContain('<figcaption>Первая фотография</figcaption>');
  expect(formatSocialPost(html,'html','instagram').text).not.toContain('Первая фотография');
  const {container,rerender}=render(<WordpressArticlePreview body={body} format="html" parts={[gallery]} media={media}/>);
  expect(screen.getByRole('img',{name:details.alt}).getAttribute('title')).toBe(details.title);
  measureGallery();
  expect(container.querySelector('figcaption')?.textContent).toBe('Галерея');
  fireEvent.click(screen.getByRole('button',{name:'Следующее фото'}));
  expect(screen.getByRole('img',{name:'Клён'})).toBeTruthy();
  expect(container.querySelector('figcaption')?.textContent).toBe('Галерея');
  rerender(<WordpressArticlePreview body={body} format="html" parts={[{...gallery,block:{...gallery.block,caption:''}}]} media={media}/>);
  fireEvent.click(screen.getByRole('button',{name:'Предыдущее фото'}));
  expect(container.querySelector('figcaption')?.textContent).toBe('Первая фотография');
});

test('asset IDs follow freezing, reordering and duplication without changing placement',()=>{
  const copy=media.map((m,i)=>({...m,id:'copy-'+i}));
  const updated=remapArticle(parts,media,copy,true);
  expect(readArticleFields(articleFields(parts,media),copy)).toEqual(updated);
  expect(remapArticle(updated,copy,[...copy].reverse())).toEqual(updated);
  expect(remapArticle(updated,copy,[copy[1]])[0].block).toMatchObject({ids:['copy-1']});
});

test('a PDF stays in the WordPress article and is rebound to the new revision on duplication',()=>{
  const file='00000000-0000-4000-8000-000000000003';
  const copy='00000000-0000-4000-8000-000000000004';
  const article:ArticlePart[]=[{after:1,block:{kind:'file',url:'',title:'Памятка.pdf',assetId:file,download:'/private/'+file}}];
  const encoded=articleFields(article,media,[file]);
  expect(encoded?.join('')).not.toContain(file);
  const common={body:'',media:[{assetVersionId:copy}],settings:{bttyPostVersions:[['wp','ig']],bttyArticleFiles:1,
    bttyEditorFields:[{wordpressArticle:encoded}]}};
  const publications=['wp','ig'].map(clientId=>({
    kind:'STANDALONE',clientId,platformKey:clientId==='wp'?'wordpress':'instagram',formatKey:'post',integrationId:clientId,
    content:{body:clientId==='wp'?wordpressArticleHtml(body,article).replaceAll(file,copy):body,
      format:'html',media:clientId==='wp'?common.media:[]},
  }));
  const versions=readSocialVersions({common:{content:common},publications},id=>'/private/'+id);
  expect(versions).toHaveLength(1);
  expect(versions[0].pictures).toHaveLength(0);
  expect(versions[0].article?.[0].block).toMatchObject({assetId:copy,download:'/private/'+copy});
  const {container}=render(<WordpressArticlePreview parts={versions[0].article!} body={body} format="html" media={[]}/>);
  expect(container.querySelector('a')?.getAttribute('href')).toBe('/private/'+copy);
});

test('older gallery backgrounds become blue and full-width photos lose their background on restore',()=>{
  const saved=(background:string,stretch:boolean)=>readArticleFields([JSON.stringify([
    {after:0,block:{kind:'gallery',ids:['0'],videos:[],caption:'Фото',background,stretch}},
  ])],media);
  expect(saved('cream',false)[0].block).toMatchObject({background:'blue'});
  const wide=saved('blue',true);
  expect(wide[0].block).toMatchObject({background:'none',stretch:true});
  expect(wordpressArticleHtml('',wide)).not.toContain('btty-bg-blue');
  const {container}=render(<WordpressArticlePreview body="" format="html" parts={wide} media={media}/>);
  expect(container.querySelector('.is-stretched')?.getAttribute('data-background')).toBe('none');
});

test('WordPress preview shows the photos in place, the full caption and an expandable spoiler',()=>{
  const {container}=render(<WordpressArticlePreview body={body} format="html" parts={parts} media={media}/>);
  expect(container.querySelector('figure')?.previousElementSibling?.textContent).toBe('Первый абзац');
  expect(container.querySelector('figure img')?.getAttribute('loading')).toBe('lazy');
  expect(container.querySelector('figure')?.nextElementSibling?.textContent).toBe('Второй абзац');
  expect(container.querySelector('figcaption')?.textContent).toBe('Вид с <площадки>');
  const row=measureGallery();
  expect(screen.getAllByRole('img').map(img=>img.getAttribute('src'))).toEqual(media.map(item=>item.path));
  expect(screen.queryByRole('button',{name:'Предыдущее фото'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Следующее фото'}));
  expect(row.scrollLeft).toBe(392);
  expect(screen.queryByRole('button',{name:'Следующее фото'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Предыдущее фото'}));
  expect(row.scrollLeft).toBe(0);
  expect(screen.getByRole('columnheader',{name:'Цена'})).toBeTruthy();
  fireEvent.click(screen.getByText('Подробнее'));
  expect(container.querySelector('details')?.open).toBe(true);
});

test('preview keeps video and photo together, with no arrows when both fit',()=>{
  const mixed:ArticlePart={after:0,block:{kind:'gallery',ids,videos:[ids[0]],caption:'',border:false,stretch:false,background:'none'}};
  render(<WordpressArticlePreview body="" format="html" parts={[mixed]} media={media}/>);
  const row=screen.getByRole('group',{name:'Галерея'});
  expect(Array.from(row.children,item=>item.tagName)).toEqual(['VIDEO','IMG']);
  expect(row.querySelector('video')?.controls).toBe(true);
  expect(screen.queryByRole('button',{name:'Следующее фото'})).toBeNull();
});

test('only the selected cell changes alignment in the editor, draft, preview and WordPress output',()=>{
  globalThis.structuredClone??=value=>deserialize(serialize(value));
  const controls={media:()=>[],upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const data={kind:'table' as const,headings:true,rows:[['Заголовок','','Цена'],['Дуб','Сосна','500']],
    spans:[{row:0,column:0,width:2}]};
  const tool=new Tool({data,api:{} as any,block:{} as any,readOnly:false});
  const root=tool.render();
  document.body.append(root);
  try{
    const fields=root.querySelectorAll('textarea');
    const group=root.querySelector<HTMLElement>('[aria-label="По горизонтали"]')!;
    fields[1].focus();
    expect(group.hidden).toBe(false);
    fields[0].focus();
    expect(group.hidden).toBe(false);
    for(const align of ['center','right','left']){
      const button=group.querySelector<HTMLButtonElement>('[data-align="'+align+'"]')!;
      button.click();
      expect(button.getAttribute('aria-pressed')).toBe('true');
      expect(fields[0].style.textAlign).toBe(align);
      expect(fields[1].style.textAlign).toBe('');
      const parts=readArticleFields(articleFields([{after:0,block:tool.save()}],[]),[]);
      expect(parts[0].block).toEqual(tool.save());
      const {container,unmount}=render(<WordpressArticlePreview body="" format="html" parts={parts} media={[]}/>);
      expect(container.querySelector('th')?.style.textAlign).toBe(align);
      expect(container.querySelector('td')?.style.textAlign).toBe('');
      unmount();
      const output=formatSocialPost(wordpressArticleHtml('',parts),'html','wordpress').message;
      expect(output).toContain('<th colspan="2" class="has-text-align-'+align+'" style="text-align:'+align+'">Заголовок</th>');
      expect(output).toContain('<th>Цена</th>');
    }
  }finally{root.remove();}
});

test('vertical alignment moves a merged cell field independently of horizontal alignment',()=>{
  globalThis.structuredClone??=value=>deserialize(serialize(value));
  const controls={media:()=>[],upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const data={kind:'table' as const,headings:false,rows:[['Итого','Дуб'],['','Сосна']],
    spans:[{row:0,column:0,width:1,height:2,align:'right' as const}]};
  const tool=new Tool({data,api:{} as any,block:{} as any,readOnly:false});
  const root=tool.render();
  document.body.append(root);
  try{
    const [field,ordinary]=root.querySelectorAll('textarea');
    const group=root.querySelector<HTMLElement>('[aria-label="По вертикали"]')!;
    ordinary.focus();
    ordinary.select();
    expect(group.hidden).toBe(false);
    expect(root.querySelector<HTMLButtonElement>('.b-grid-merge')!.hidden).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-align="center"]')!.click();
    group.querySelector<HTMLButtonElement>('[data-align="bottom"]')!.click();
    expect(ordinary.style.textAlign).toBe('center');
    expect(ordinary.closest('td')?.style.verticalAlign).toBe('bottom');
    const saved=readArticleFields(articleFields([{after:0,block:tool.save()}],[]),[]);
    expect(saved[0].block).toEqual(tool.save());
    const preview=render(<WordpressArticlePreview body="" format="html" parts={saved} media={[]}/>);
    const cell=preview.container.querySelectorAll('td')[1];
    expect([cell.style.textAlign,cell.style.verticalAlign,cell.colSpan,cell.rowSpan]).toEqual(['center','bottom',1,1]);
    preview.unmount();
    expect(formatSocialPost(wordpressArticleHtml('',saved),'html','wordpress').message).toContain(
      '<td class="has-text-align-center has-vertical-align-bottom" style="text-align:center;vertical-align:bottom">Дуб</td>');
    field.focus();
    expect(group.hidden).toBe(false);
    expect(group.querySelector('[aria-pressed="true"]')?.getAttribute('data-align')).toBe('top');
    for(const vertical of ['middle','bottom','top']){
      const button=group.querySelector<HTMLButtonElement>('[data-align="'+vertical+'"]')!;
      button.click();
      expect(button.getAttribute('aria-pressed')).toBe('true');
      expect(field.closest('td')?.style.verticalAlign).toBe(vertical);
      expect(field.style.textAlign).toBe('right');
      expect(ordinary.closest('td')?.style.verticalAlign).toBe('bottom');
      const parts=readArticleFields(articleFields([{after:0,block:tool.save()}],[]),[]);
      expect(parts[0].block).toEqual(tool.save());
      const {container,unmount}=render(<WordpressArticlePreview body="" format="html" parts={parts} media={[]}/>);
      expect(container.querySelector('td')?.style.verticalAlign).toBe(vertical);
      expect(container.querySelector('td')?.style.textAlign).toBe('right');
      unmount();
      const output=formatSocialPost(wordpressArticleHtml('',parts),'html','wordpress').message;
      expect(output).toContain('<td rowspan="2" class="has-text-align-right has-vertical-align-'+vertical+
        '" style="text-align:right;vertical-align:'+vertical+'">Итого</td>');
    }
  }finally{root.remove();}
});

test('a range containing merged and ordinary cells keeps both alignments through draft and preview',()=>{
  globalThis.structuredClone??=value=>deserialize(serialize(value));
  const controls={media:()=>[],upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const data={kind:'table' as const,headings:true,rows:[['Заголовок','','Цена'],['Дуб','Сосна','500']],
    spans:[{row:0,column:0,width:2,align:'right' as const}]};
  const tool=new Tool({data,api:{} as any,block:{} as any,readOnly:false});
  const root=tool.render();
  document.body.append(root);
  try{
    const table=root.querySelector('table')!;
    const fields=table.querySelectorAll('textarea');
    fields[0].focus();
    table.onpointerdown!({target:fields[3],button:0,shiftKey:true,preventDefault:jest.fn()} as unknown as PointerEvent);
    const choose=(value:string)=>{
      const button=root.querySelector<HTMLButtonElement>('[data-align="'+value+'"]')!;
      button.focus();
      button.click();
      expect(button.getAttribute('aria-pressed')).toBe('true');
      expect(table.querySelectorAll('[data-selected]')).toHaveLength(3);
    };
    choose('center');
    choose('bottom');
    expect(controls.changed).toHaveBeenCalledTimes(2);
    expect(Array.from(fields,field=>field.style.textAlign)).toEqual(['center','','center','center','']);
    expect(Array.from(fields,field=>field.closest('td,th')!.style.verticalAlign)).toEqual(['bottom','','bottom','bottom','']);
    const parts=readArticleFields(articleFields([{after:0,block:tool.save()}],[]),[]);
    expect(parts[0].block).toEqual(tool.save());
    const {container,unmount}=render(<WordpressArticlePreview body="" format="html" parts={parts} media={[]}/>);
    const cells=container.querySelectorAll('td,th');
    expect(cells[0].getAttribute('colspan')).toBe('2');
    expect(Array.from(cells,cell=>cell.getAttribute('style'))).toEqual([
      'text-align: center; vertical-align: bottom;',null,'text-align: center; vertical-align: bottom;',
      'text-align: center; vertical-align: bottom;',null,
    ]);
    unmount();
    const output=formatSocialPost(wordpressArticleHtml('',parts),'html','wordpress').message;
    expect(output.match(/style="text-align:center;vertical-align:bottom"/g)).toHaveLength(3);
    expect(output).toContain('<td>500</td>');
  }finally{root.remove();}
});

test('cell backgrounds survive a draft round trip and can be cleared without removing alignment or spans',()=>{
  globalThis.structuredClone??=value=>deserialize(serialize(value));
  const controls={media:()=>[],upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const data={kind:'table' as const,headings:true,rows:[['Заголовок','','Цена'],['Дуб','Сосна','500']],
    spans:[{row:0,column:0,width:2,align:'right' as const}]};
  const tool=new Tool({data,api:{} as any,block:{} as any,readOnly:false});
  const root=tool.render();
  document.body.append(root);
  try{
    const table=root.querySelector('table')!;
    const fields=table.querySelectorAll('textarea');
    fields[0].focus();
    table.onpointerdown!({target:fields[3],button:0,shiftKey:true,preventDefault:jest.fn()} as unknown as PointerEvent);
    root.querySelector<HTMLButtonElement>('[aria-label="Голубой"]')!.click();
    expect(table.querySelectorAll('[data-selected]')).toHaveLength(3);
    expect(Array.from(table.querySelectorAll('td,th'),cell=>cell.style.backgroundColor)).toEqual([
      'rgb(213, 236, 255)','','rgb(213, 236, 255)','rgb(213, 236, 255)','',
    ]);
    fields[2].focus();
    fireEvent.change(root.querySelector('input[type=color]')!,{target:{value:'#112233'}});
    const parts=readArticleFields(articleFields([{after:0,block:tool.save()}],[]),[]);
    expect(parts[0].block).toEqual(tool.save());
    const {container,unmount}=render(<WordpressArticlePreview body="" format="html" parts={parts} media={[]}/>);
    const cells=container.querySelectorAll('td,th');
    expect(cells[0].style.backgroundColor).toBe('rgb(213, 236, 255)');
    expect(cells[2].style.backgroundColor).toBe('rgb(17, 34, 51)');
    expect(cells[2].style.color).toBe('rgb(255, 255, 255)');
    expect(cells[4].style.backgroundColor).toBe('');
    unmount();
    const output=formatSocialPost(wordpressArticleHtml('',parts),'html','wordpress').message;
    expect(output).toContain('text-align:right;background-color:#d5ecff;color:#000000');
    expect(output).toContain('background-color:#112233;color:#ffffff');
    fields[0].focus();
    table.onpointerdown!({target:fields[3],button:0,shiftKey:true,preventDefault:jest.fn()} as unknown as PointerEvent);
    root.querySelector<HTMLButtonElement>('[aria-label="Без фона"]')!.click();
    expect(tool.save()).toEqual(data);
    expect(table.rows[0].cells[0].style.backgroundColor).toBe('');
    expect(fields[0].style.textAlign).toBe('right');
  }finally{root.remove();}
});

test('cell editing keeps the menu at the active cell and Tab skips dividers and covered cells',()=>{
  globalThis.structuredClone??=value=>deserialize(serialize(value));
  const controls={media:()=>[],upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const data={kind:'table' as const,headings:false,rows:[['А','Б','В'],['Г','Д','Е']],spans:[{row:0,column:0,width:2}]};
  const tool=new Tool({data,api:{} as any,block:{} as any,readOnly:false});
  const root=tool.render();
  document.body.append(root);
  try{
    const fields=root.querySelectorAll('textarea');
    const menu=root.querySelector<HTMLElement>('.b-grid-actions')!;
    expect(menu.getAttribute('popover')).toBe('auto');
    expect(root.querySelector('.b-grid-trigger')).toBeNull();
    fields[0].focus();
    const button=root.querySelector<HTMLButtonElement>('.b-grid-trigger')!;
    expect(button.parentElement).toBe(fields[0].parentElement);
    expect(button.popoverTargetElement).toBe(menu);
    expect(menu.querySelector('[aria-label="Разделить ячейку"]')).toBeTruthy();
    fireEvent.keyDown(fields[0],{key:'Tab'});
    expect(document.activeElement).toBe(fields[1]);
    expect(button.parentElement).toBe(fields[1].parentElement);
    expect(menu.querySelector<HTMLButtonElement>('.b-grid-merge')!.hidden).toBe(true);
    fireEvent.keyDown(fields[1],{key:'Tab',shiftKey:true});
    expect(document.activeElement).toBe(fields[0]);
    fireEvent.pointerDown(button);
    button.focus();
    expect(menu.querySelector('[aria-label="Разделить ячейку"]')).toBeTruthy();
    const erase=menu.querySelector<HTMLButtonElement>('.b-grid-erase')!;
    menu.hidePopover=jest.fn();
    erase.click();
    expect(fields[0].value).toBe('А\nБ');
    erase.click();
    expect(fields[0].value).toBe('');
    expect(tool.save()).toEqual({...data,rows:[['','','В'],['Г','Д','Е']]});
  }finally{root.remove();}
});

test('dragging a table divider preserves neighbouring proportions in the draft and preview',()=>{
  globalThis.structuredClone??=value=>deserialize(serialize(value));
  const controls={media:()=>[],upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const data={kind:'table' as const,headings:true,rows:[['Заголовок','','Цена'],['Дуб','Сосна','500']],
    spans:[{row:0,column:0,width:2}]};
  const tool=new Tool({data,api:{} as any,block:{} as any,readOnly:false});
  const root=tool.render();
  const table=root.querySelector('table')!;
  table.getBoundingClientRect=()=>({width:600} as DOMRect);
  const divider=table.rows[1].cells[0].querySelector<HTMLElement>('[role="separator"]')!;
  expect(table.rows[0].cells[0].querySelector('[role="separator"]')?.getAttribute('aria-label')).toBe('Ширина столбца 2');
  divider.setPointerCapture=jest.fn();
  const pointer=(clientX:number)=>({button:0,pointerId:1,clientX,preventDefault:jest.fn(),stopPropagation:jest.fn()} as unknown as PointerEvent);
  const widths=()=>Array.from(table.querySelectorAll('col'),col=>parseFloat(col.style.width));
  divider.onpointerdown!(pointer(200));
  divider.onpointermove!(pointer(260));
  expect(widths()[0]).toBeCloseTo(100*260/600);
  expect(widths()[1]).toBeCloseTo(100*140/600);
  expect(widths()[2]).toBeCloseTo(100/3);
  divider.onpointerup!(pointer(260));
  const restored=readArticleFields(articleFields([{after:0,block:tool.save()}],[]),[]);
  expect(restored[0].block).toEqual(tool.save());
  const {container}=render(<WordpressArticlePreview body="" format="html" parts={restored} media={[]}/>);
  const preview=Array.from(container.querySelectorAll('col'),col=>parseFloat(col.style.width));
  expect(preview).toHaveLength(3);
  preview.forEach((value,i)=>expect(value).toBeCloseTo(widths()[i]));
  expect(container.querySelector('th')?.colSpan).toBe(2);
  divider.onpointerdown!(pointer(260));
  divider.onpointermove!(pointer(800));
  expect(widths()[1]).toBeCloseTo(8);
  divider.onpointercancel!(pointer(800));
  expect(tool.save()).toEqual(restored[0].block);
  root.querySelector<HTMLButtonElement>('[aria-label="Добавить столбец"]')!.click();
  expect(root.querySelectorAll('col')).toHaveLength(4);
  expect(readArticleFields(articleFields([{after:0,block:tool.save()}],[]),[])[0].block).toEqual(tool.save());
});

test('dragging a photo moves its neighbours and commits the new order only on release',()=>{
  globalThis.structuredClone??=value=>deserialize(serialize(value));
  const pictures=[...media,{id:'third',path:'/third.jpg'}];
  const controls={media:()=>pictures,upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn(),reorder:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const block=new Tool({data:{kind:'gallery',ids:pictures.map(m=>m.id),videos:[],caption:'Галерея',
    details:{third:{alt:'Третье фото',description:'Описание',title:'Заголовок'}}} as any,
    api:{} as any,block:{} as any,readOnly:false});
  const root=block.render();
  const tiles=Array.from(root.querySelectorAll<HTMLElement>('.b-article-tile'));
  expect(tiles).toHaveLength(3);
  expect(tiles.every(tile=>tile.querySelector('img')?.loading==='lazy')).toBe(true);
  const strip=tiles[0].parentElement!;
  strip.getBoundingClientRect=()=>({left:0,right:320} as DOMRect);
  tiles.forEach((tile,index)=>{
    tile.getBoundingClientRect=()=>({left:index*110,right:index*110+100,width:100} as DOMRect);
    tile.setPointerCapture=jest.fn();
  });
  const pointer=(type:'pointerdown'|'pointermove'|'pointerup'|'pointercancel',x:number,target:Element=tiles[2])=>{
    const event={target,button:0,clientX:x,clientY:10,pointerId:1,isPrimary:true} as unknown as PointerEvent;
    tiles[2][`on${type}`]?.(event);
  };
  pointer('pointerdown',270,tiles[2].querySelector('button')!);
  expect(tiles[2].setPointerCapture).not.toHaveBeenCalled();
  pointer('pointerdown',270);
  pointer('pointermove',235);
  expect(tiles[1].style.translate).toBe('100px');
  expect(tiles[0].style.translate).toBe('');
  pointer('pointermove',50);
  expect(tiles[0].style.translate).toBe('100px');
  expect(controls.changed).not.toHaveBeenCalled();
  pointer('pointercancel',50);
  expect(tiles[0].style.translate).toBe('');
  expect(controls.changed).not.toHaveBeenCalled();
  pointer('pointerdown',270);
  pointer('pointermove',50);
  pointer('pointerup',50);
  expect(controls.changed).toHaveBeenCalledTimes(1);
  expect(controls.reorder).toHaveBeenCalledWith(['third',...ids]);
  expect(root.querySelector('img')?.alt).toBe('Третье фото');
  expect(block.save()).toMatchObject({ids:['third',...ids],caption:'Галерея',details:{third:{description:'Описание'}}});
  const other={id:'other',path:'/other.jpg'};
  expect(reorderGalleryMedia([media[0],other,media[1],pictures[2]],['third',...ids]))
    .toEqual([pictures[2],other,...media]);
});

test('inserting media opens the picker once and rehydrating an existing photo never opens it',()=>{
  const original=globalThis.structuredClone;
  globalThis.structuredClone=original||((value)=>deserialize(serialize(value)));
  const controls={media:()=>media,upload:jest.fn(),uploadPdf:jest.fn(),canEdit:()=>true,changed:jest.fn()};
  const Tool=articleTool(controls,new WeakMap());
  const choose=jest.spyOn(HTMLInputElement.prototype,'click').mockImplementation(()=>{});
  try{
    const block=new Tool({data:Tool.toolbox[0].data,api:{} as any,block:{} as any,readOnly:false});
    const root=block.render();
    block.rendered();
    block.rendered();
    expect(choose).toHaveBeenCalledTimes(1);
    expect(root.querySelector('.is-empty')).toBeTruthy();
    const restored=new Tool({data:parts[0].block,api:{} as any,block:{} as any,readOnly:false});
    expect(restored.render().querySelectorAll('img')).toHaveLength(2);
    restored.rendered();
    expect(choose).toHaveBeenCalledTimes(1);
    expect(socialBlockTools(controls).heading.toolbox).toBe(false);
    expect(socialBlockTools({...controls,article:true}).heading.toolbox).toHaveLength(3);
  }finally{choose.mockRestore();globalThis.structuredClone=original;}
});
