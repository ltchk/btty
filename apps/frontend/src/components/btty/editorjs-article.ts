import type {API,BlockAPI} from '@editorjs/editorjs';
import {newArticleBlock,type ArticleBlock} from './wordpress-article';
import {postUrl} from './social-versions';

const paths = {
  checklist:'M3 7l2 2 4-5 M12 7h9 M3 16l2 2 4-5 M12 16h9',
  table:'M3 4h18v16H3z M3 10h18 M3 15h18 M10 4v16',
  file:'M6 3h8l5 5v13H6z M14 3v6h5 M9 13h7 M9 17h5',
  spoiler:'M2 12Q12 -3 22 12Q12 27 2 12 M12 9a3 3 0 1 0 .1 0 M3 3l18 18',
  delimiter:'M3 12h18',
};
const labels = {
  checklist:'Чек-лист', table:'Таблица',
  file:'Файл', spoiler:'Спойлер', delimiter:'Разделитель',
};
const icon=(path:string)=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';

export type ArticleControls = {
  changed:()=>void;
  canEdit:()=>boolean;
};

export function articleTool(controls:ArticleControls, blocks:WeakMap<HTMLElement,ArticleBlock>) {
  return class {
    static get isReadOnlySupported(){return true;}
    static get enableLineBreaks(){return true;}
    static get toolbox(){
      return (Object.keys(labels) as ArticleBlock['kind'][]).map(kind=>({
        title:labels[kind],icon:icon(paths[kind]),data:newArticleBlock(kind),
      }));
    }
    private element=document.createElement('div');
    private data:ArticleBlock;
    private api:API;
    private block:BlockAPI;
    private readOnly:boolean;
    constructor({data,api,block,readOnly}:{data:ArticleBlock;api:API;block:BlockAPI;readOnly:boolean}){
      this.data=structuredClone(data);
      this.api=api;
      this.block=block;
      this.readOnly=readOnly;
    }
    save(){return this.data;}
    render(){
      const el=this.element;
      el.className='b-article-block cdx-block';
      el.dataset.kind=this.data.kind;
      el.setAttribute('role','group');
      el.setAttribute('aria-label',labels[this.data.kind]);
      blocks.set(el,this.data);
      el.addEventListener('keydown',event=>{
        // Native inputs keep their own selection and editing keys.
        if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement) {
          if(event.key==='Enter'&&event.target instanceof HTMLInputElement&&!event.isComposing) {
            event.preventDefault();
            this.insertParagraph();
          }
          event.stopPropagation();
        }
      });
      this.draw();
      return el;
    }
    private insertParagraph(){
      const index=this.api.blocks.getBlockIndex(this.block.id);
      const next=this.api.blocks.insert('paragraph',{text:'',tag:'p'},undefined,index+1,true);
      this.api.caret.setToBlock(next,'start');
    }
    private button(label:string,action:()=>void,text=label){
      const button=document.createElement('button');
      button.type='button';
      button.title=label;
      button.setAttribute('aria-label',label);
      button.textContent=text;
      button.disabled=this.readOnly;
      button.onclick=()=>{if(controls.canEdit())action();};
      return button;
    }
    private field(label:string,value:string,set:(text:string)=>void,multiline=false){
      const input=multiline?document.createElement('textarea'):document.createElement('input');
      input.setAttribute('aria-label',label);
      input.placeholder=label;
      input.value=value;
      input.readOnly=this.readOnly;
      input.oninput=()=>{set(input.value);controls.changed();};
      return input;
    }
    private change(focus?:string){
      this.draw();
      if(focus) Array.from(this.element.querySelectorAll<HTMLElement>('[aria-label]'))
        .find(node=>node.getAttribute('aria-label')===focus)?.focus();
      controls.changed();
    }
    private draw(){
      const el=this.element;
      const data=this.data;
      el.replaceChildren();
      if(data.kind==='checklist') {
        data.items.forEach((item,index)=>{
          const row=document.createElement('div');
          const check=document.createElement('input');
          check.type='checkbox';
          check.setAttribute('aria-label','Выполнено, пункт '+(index+1));
          check.checked=item.checked;
          check.disabled=this.readOnly;
          check.onchange=()=>{item.checked=check.checked;controls.changed();};
          const field=this.field('Пункт '+(index+1),item.text,value=>item.text=value);
          field.onkeydown=event=>{
            if(event.key!=='Enter'||event.isComposing)return;
            event.preventDefault();
            event.stopPropagation();
            data.items.splice(index+1,0,{text:'',checked:false});
            this.change('Пункт '+(index+2));
          };
          row.append(check,field);
          if(data.items.length>1)row.append(this.button('Удалить пункт '+(index+1),()=>{
            data.items.splice(index,1);
            this.change();
          },'×'));
          el.append(row);
        });
        el.append(this.button('Добавить пункт',()=>{
          data.items.push({text:'',checked:false});
          this.change('Пункт '+data.items.length);
        },'+ Пункт'));
      } else if(data.kind==='table') {
        const table=document.createElement('table');
        data.rows.forEach((row,i)=>{
          const tr=table.insertRow();
          row.forEach((value,j)=>{
            const cell=document.createElement(data.headings&&!i?'th':'td');
            cell.append(this.field('Строка '+(i+1)+', столбец '+(j+1),value,text=>row[j]=text));
            tr.append(cell);
          });
        });
        el.append(table);
        const actions=document.createElement('div');
        actions.append(this.button('Добавить строку',()=>{
          data.rows.push(data.rows[0].map(()=>''));
          this.change();
        },'+ Строка'),this.button('Добавить столбец',()=>{
          data.rows.forEach(row=>row.push(''));
          this.change();
        },'+ Столбец'));
        if(data.rows.length>1)actions.append(this.button('Убрать последнюю строку',()=>{data.rows.pop();this.change();},'− Строка'));
        if(data.rows[0].length>1)actions.append(this.button('Убрать последний столбец',()=>{data.rows.forEach(row=>row.pop());this.change();},'− Столбец'));
        el.append(actions);
      } else if(data.kind==='file') {
        this.fileBlock(data);
      } else if(data.kind==='spoiler') {
        el.append(this.field('Заголовок спойлера',data.title,value=>data.title=value),
          this.field('Скрытый текст',data.text,value=>data.text=value,true));
      } else {
        el.append(document.createElement('hr'));
      }
    }
    private fileBlock(data:Extract<ArticleBlock,{kind:'file'}>){
      const el=this.element;
      const url=this.field('Ссылка на файл',data.url,value=>data.url=value);
      url.setAttribute('type','url');
      url.onblur=()=>url.setCustomValidity(!data.url||postUrl(data.url)?'':'Укажите адрес http:// или https://');
      el.append(url);
      el.append(this.field('Название файла',data.title,value=>data.title=value));
    }
    renderSettings(){
      const data=this.data;
      const index=this.api.blocks.getBlockIndex(this.block.id);
      const action=(name:string,title:string,path:string,run:()=>void,isDisabled=false,isActive=false)=>({
        name,title,icon:icon(path),isDisabled,isActive,onActivate:()=>{
          if(!controls.canEdit())return;
          this.api.toolbar.close();
          run();
          controls.changed();
        },
      });
      const settings=[];
      if(data.kind==='table')settings.push(action('headings','Первая строка — заголовки',paths.table,
        ()=>{data.headings=!data.headings;this.draw();},false,data.headings));
      return [...settings,
        action('paragraph','Добавить текст ниже','M12 5v14 M5 12h14',()=>this.insertParagraph()),
        action('move-up','Переместить вверх','M12 20V4m-7 7 7-7 7 7',()=>this.api.blocks.move(index-1,index),index===0),
        action('move-down','Переместить вниз','M12 4v16m-7-7 7 7 7-7',()=>this.api.blocks.move(index+1,index),index>=this.api.blocks.getBlocksCount()-1),
        action('delete','Удалить блок','M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15',()=>{
          this.api.blocks.delete(index);
        }),
      ];
    }
  };
}
