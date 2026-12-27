import React from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {articleBlocks,articleFields,readArticleFields,remapArticle,sharedArticleText,wordpressArticleHtml,type ArticlePart} from './wordpress-article';
import {WordpressArticlePreview} from './wordpress-article-preview';
import {readSocialVersions} from './social-versions';
import {articleTool} from './editorjs-article';
import {socialBlockTools} from './editorjs-tools';
import {deserialize,serialize} from 'node:v8';

const ids=['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'];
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
    content:{body:platformKey==='wordpress'?html:body,format:'html',media:ids.map(assetVersionId=>({assetVersionId}))},
  }));
  const settings={bttyPostVersions:[publications.map(p=>p.clientId)],bttyEditorFields:[{wordpressArticle:articleFields(parts,media)}]};
  const versions=readSocialVersions({common:{content:{body:'',settings}},publications},id=>'/'+id);
  expect(versions).toHaveLength(1);
  expect(versions[0].targets).toHaveLength(3);
  expect(versions[0].article).toEqual(parts);
  expect(versions[0].content.body).toBe(body);
  expect(articleBlocks(versions[0].content.body,parts).map(b=>b.type)).toEqual(['heading','paragraph','article','paragraph','article','article','article','article']);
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

test('WordPress preview shows the photos in place, the full caption and an expandable spoiler',()=>{
  const {container}=render(<WordpressArticlePreview body={body} format="html" parts={parts} media={media}/>);
  expect(container.querySelector('figure')?.previousElementSibling?.textContent).toBe('Первый абзац');
  expect(container.querySelector('figure')?.nextElementSibling?.textContent).toBe('Второй абзац');
  expect(container.querySelector('figcaption')?.textContent).toBe('Вид с <площадки>');
  fireEvent.click(screen.getByRole('button',{name:'Следующее фото'}));
  expect(screen.getByRole('img').getAttribute('src')).toBe(media[1].path);
  expect(screen.getByRole('columnheader',{name:'Цена'})).toBeTruthy();
  fireEvent.click(screen.getByText('Подробнее'));
  expect(container.querySelector('details')?.open).toBe(true);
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
