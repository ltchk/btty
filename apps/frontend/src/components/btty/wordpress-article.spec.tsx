import React from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {articleBlocks,articleFields,sharedArticleText,wordpressArticleHtml,type ArticlePart} from './wordpress-article';
import {WordpressArticlePreview} from './wordpress-article-preview';
import {readSocialVersions} from './social-versions';
import {socialBlockTools} from './editorjs-tools';

const body='<h2>Заголовок</h2><p>Первый абзац</p><p>Второй абзац</p>';
const parts:ArticlePart[]=[
  {after:3,block:{kind:'checklist',items:[{text:'Работа',checked:true}]}},
  {after:3,block:{kind:'table',headings:true,rows:[['Название','Цена'],['Статья','20']]}},
  {after:3,block:{kind:'spoiler',title:'Подробнее',text:'Подробности'}},
  {after:3,block:{kind:'file',title:'Документ',url:'https://example.org/doc.pdf'}},
];

test('the WordPress projection survives draft hydration without splitting the shared version',()=>{
  const html=wordpressArticleHtml(body,parts);
  expect(sharedArticleText(html)).toBe(body);
  const publications=['wordpress','instagram','odnoklassniki'].map(platformKey=>({
    kind:'STANDALONE',platformKey,clientId:platformKey,integrationId:platformKey,formatKey:'post',
    content:{body:platformKey==='wordpress'?html:body,format:'html',media:[]},
  }));
  const settings={bttyPostVersions:[publications.map(p=>p.clientId)],bttyEditorFields:[{wordpressArticle:articleFields(parts)}]};
  const versions=readSocialVersions({common:{content:{body:'',settings}},publications},id=>'/'+id);
  expect(versions).toHaveLength(1);
  expect(versions[0].targets).toHaveLength(3);
  expect(versions[0].article).toEqual(parts);
  expect(versions[0].content.body).toBe(body);
  expect(articleBlocks(versions[0].content.body,parts).map(b=>b.type)).toEqual(['heading','paragraph','paragraph','article','article','article','article']);
});

test('WordPress preview shows column headings and an expandable spoiler',()=>{
  const {container}=render(<WordpressArticlePreview body={body} format="html" parts={parts}/>);
  expect(screen.getByRole('columnheader',{name:'Цена'})).toBeTruthy();
  fireEvent.click(screen.getByText('Подробнее'));
  expect(container.querySelector('details')?.open).toBe(true);
});

test('article mode adds three heading levels only in WordPress',()=>{
  const controls={canEdit:()=>true,changed:jest.fn(),roots:()=>[]};
  expect(socialBlockTools(controls).heading.toolbox).toBe(false);
  expect(socialBlockTools({...controls,article:true}).heading.toolbox).toHaveLength(3);
});
