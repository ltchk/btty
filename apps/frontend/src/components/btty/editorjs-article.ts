import type {API,BlockAPI} from '@editorjs/editorjs';
import {tableCellColors} from '@gitroom/helpers/utils/social-post-format';
import {featuredImage,hasCellFormatting,imageDetails,isArticleVideo,newArticleBlock,photoBackgrounds,tableCells,tableColumnWidths,tableSpansOverlap,type ArticleBlock,type ArticleTable,type CellAlignment,type ImageDetails,type TableSpan,type VerticalCellAlignment} from './wordpress-article';
import {postUrl,type Media} from './social-versions';
import {referenceIcons} from './reference-icons';

const paths = {
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15',
  gallery:'M3 4h18v16H3z M3 17l6-6 5 5 3-3 4 4 M15 8h1',
  checklist:'M3 7l2 2 4-5 M12 7h9 M3 16l2 2 4-5 M12 16h9',
  table:'M3 4h18v16H3z M3 10h18 M3 15h18 M10 4v16',
  file:'M6 3h8l5 5v13H6z M14 3v6h5 M9 13h7 M9 17h5',
  spoiler:'M2 12Q12 -3 22 12Q12 27 2 12 M12 9a3 3 0 1 0 .1 0 M3 3l18 18',
  delimiter:'M3 12h18',
};
const labels = {
  gallery:'Фото или видео', checklist:'Чек-лист', table:'Таблица',
  file:'Файл', spoiler:'Спойлер', delimiter:'Разделитель',
};
const icon=(path:string)=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';

const cellPalette=[
  ['Серый','#e2e5e9'],['Розовый','#ffd6df'],['Персиковый','#ffdfbf'],['Жёлтый','#fff0ad'],
  ['Зелёный','#c9efd8'],['Голубой','#d5ecff'],['Сиреневый','#e6dcff'],['Тёмный','#20252c'],
];

function paintCell(cell:HTMLTableCellElement,backgroundColor?:string){
  const colors=tableCellColors(backgroundColor);
  cell.style.backgroundColor=colors.backgroundColor??'';
  cell.style.color=colors.color??'';
}

export type ArticleControls = {
  reorder?:(ids:string[])=>void;
  editImage?:(dialog:{value:ImageDetails;featured:boolean;save:(value:ImageDetails)=>void})=>void;
  uploadPdf:(file:File)=>Promise<Media>;
  media:()=>Media[];
  upload:(files:File[],complete:(media:Media[])=>void)=>void;
  changed:()=>void;
  canEdit:()=>boolean;
};

export function articleToolbox(){
  return (Object.keys(labels) as ArticleBlock['kind'][]).map(kind=>({
    title:labels[kind],icon:icon(paths[kind]),data:{...newArticleBlock(kind),choose:kind==='gallery'||kind==='file'},
  }));
}

// Keep the tiles in the DOM while dragging. Only commit the order on release,
// so cancellation leaves the article and its recovery copy untouched.
function bindGalleryDrag(strip:HTMLElement,move:(from:number,to:number)=>void){
  const tiles=Array.from(strip.querySelectorAll<HTMLElement>('.b-article-tile'));
  tiles.forEach((tile,from)=>{
    tile.tabIndex=0;
    tile.onkeydown=event=>{
      if(event.target!==tile || !['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();
      event.stopPropagation();
      const to=from+(event.key==='ArrowLeft'?-1:1);
      if(tiles[to])move(from,to);
    };
    tile.onpointerdown=event=>{
      if(event.button!==0 || !event.isPrimary || (event.target as Element).closest('button,video'))return;
      const {pointerId,clientX:startX,clientY:startY}=event;
      const startScroll=strip.scrollLeft;
      const bounds=tiles.map(item=>item.getBoundingClientRect());
      const origin=bounds[from];
      const gap=parseFloat(getComputedStyle(strip).columnGap)||0;
      let x=startX,y=startY,to=from,active=false,frame=0;
      const update=()=>{
        const area=strip.getBoundingClientRect();
        const delta=x-startX+strip.scrollLeft-startScroll;
        // Make room once a quarter of the smaller photo overlaps its neighbour.
        const overlap=(index:number)=>Math.min(origin.width,bounds[index].width)/4;
        to=from;
        while(to<tiles.length-1 && origin.right+delta>=bounds[to+1].left+overlap(to+1))to++;
        while(to>0 && origin.left+delta<=bounds[to-1].right-overlap(to-1))to--;
        tile.style.translate=delta+'px '+(y-startY)+'px';
        tiles.forEach((item,index)=>{
          if(index===from)return;
          const shift=index>from&&index<=to?-1:index<from&&index>=to?1:0;
          item.style.translate=shift ? shift*(origin.width+gap)+'px' : '';
        });
        const step=x>area.right-28?10:x<area.left+28?-10:0;
        const before=strip.scrollLeft;
        strip.scrollLeft+=step;
        if(strip.scrollLeft!==before)frame=requestAnimationFrame(update);
      };
      const finish=(commit:boolean)=>{
        cancelAnimationFrame(frame);
        tile.onpointermove=tile.onpointerup=tile.onpointercancel=tile.onlostpointercapture=null;
        if(!active)return;
        tiles.forEach(item=>item.style.translate='');
        tile.classList.remove('is-dragging');
        if(commit&&from!==to)move(from,to);
      };
      tile.setPointerCapture(pointerId);
      tile.onpointermove=next=>{
        if(next.pointerId!==pointerId)return;
        x=next.clientX;y=next.clientY;
        if(!active && Math.abs(x-startX)<4)return;
        active=true;
        tile.classList.add('is-dragging');
        cancelAnimationFrame(frame);
        update();
      };
      tile.onpointerup=next=>{if(next.pointerId===pointerId)finish(true);};
      tile.onpointercancel=tile.onlostpointercapture=()=>finish(false);
    };
  });
}

export function articleTool(controls:ArticleControls, blocks:WeakMap<HTMLElement,ArticleBlock>) {
  return class {
    static get isReadOnlySupported(){return true;}
    static get enableLineBreaks(){return true;}
    static get toolbox(){return articleToolbox();}
    private element=document.createElement('div');
    private data:ArticleBlock;
    private api:API;
    private block:BlockAPI;
    private readOnly:boolean;
    private galleryScroll=0;
    private choose:boolean;
    constructor({data,api,block,readOnly}:{data:ArticleBlock & {choose?:boolean};api:API;block:BlockAPI;readOnly:boolean}){
      this.choose=!!data.choose&&!readOnly;
      const {choose,...blockData}=data;
      this.data=structuredClone(blockData);
      this.api=api;
      this.block=block;
      this.readOnly=readOnly;
    }
    save(){return this.data;}
    rendered(){
      if(this.choose){
        this.choose=false;
        this.element.querySelector<HTMLInputElement>('input[type=file]')?.click();
      }
    }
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
    private insertParagraph(reuse=false){
      if(this.readOnly||!controls.canEdit())return;
      const index=this.api.blocks.getBlockIndex(this.block.id);
      if(index<0)return;
      const following=this.api.blocks.getBlockByIndex(index+1);
      if(reuse&&following?.holder.querySelector('.b-editorjs-block')){
        this.api.caret.setToBlock(following,'start');
        return;
      }
      const next=this.api.blocks.insert('paragraph',{text:'',tag:'p'},undefined,index+1,true);
      this.api.caret.setToBlock(next,'start');
      controls.changed();
    }
    private appendParagraphTarget(label:string){
      if(this.readOnly)return;
      const below=this.button(label,()=>this.insertParagraph(true),'');
      below.className='b-article-below';
      this.element.append(below);
    }
    private button(label:string,action?:()=>void,text=label){
      const button=document.createElement('button');
      button.type='button';
      button.title=label;
      button.setAttribute('aria-label',label);
      button.textContent=text;
      button.disabled=this.readOnly;
      button.onclick=event=>{
        if(!controls.canEdit())event.preventDefault();
        else action?.();
      };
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
      if(data.kind==='gallery') {
        this.mediaBlock(data);
      } else if(data.kind==='checklist') {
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
        this.tableBlock(data);
      } else if(data.kind==='file') {
        this.fileBlock(data);
      } else if(data.kind==='spoiler') {
        el.append(this.field('Заголовок спойлера',data.title,value=>data.title=value),
          this.field('Скрытый текст',data.text,value=>data.text=value,true));
      } else {
        el.append(document.createElement('hr'));
      }
    }
    private tableBlock(data:ArticleTable){
      const grid=document.createElement('div');
      grid.className='b-article-grid';
      const table=document.createElement('table');
      table.dataset.headings=String(data.headings);
      const rows=data.rows;
      const columns=document.createElement('colgroup');
      tableColumnWidths(data).forEach(width=>{
        const col=document.createElement('col');
        col.style.width=width+'%';
        columns.append(col);
      });
      table.append(columns);
      const label=(i:number,j:number)=>'Строка '+(i+1)+', столбец '+(j+1);
      const resize=(isRow:boolean,index:number,delta:number)=>{
        if(!isRow&&data.columnWidths){
          const widths=tableColumnWidths(data);
          if(delta>0)widths.splice(index,0,100/widths.length);
          else widths.splice(index,1);
          data.columnWidths=widths;
        }
        if(isRow&&data.headerRows&&index<data.headerRows){
          data.headerRows+=delta;
          if(data.headerRows===1)delete data.headerRows;
        }
        if(!data.spans)return;
        data.spans=data.spans.filter(span=>{
          const start=isRow?span.row:span.column;
          const size=isRow?span.height??1:span.width;
          if(index<start||(index===start&&delta>0)){
            if(isRow)span.row+=delta;
            else span.column+=delta;
          }else if(index<start+size){
            if(index===start&&size>1){
              const nextRow=span.row+Number(isRow),nextColumn=span.column+Number(!isRow);
              if(!rows[nextRow][nextColumn])rows[nextRow][nextColumn]=rows[span.row][span.column];
            }
            if(isRow)span.height=size+delta;
            else span.width+=delta;
          }
          return span.width>0&&(span.height??1)>0&&(span.width*(span.height??1)>1||hasCellFormatting(span));
        });
        if(!data.spans.length)delete data.spans;
      };
      const insert=(isRow:boolean,index:number)=>{
        resize(isRow,index,1);
        if(isRow)rows.splice(index,0,rows[0].map(()=>''));
        else rows.forEach(row=>row.splice(index,0,''));
        this.change(isRow?label(index,0):label(0,index));
      };
      const menu=document.createElement('div');
      menu.className='b-article-grid-menu';
      menu.setAttribute('popover','auto');
      let active:HTMLTableCellElement|undefined;
      const options=(isRow:boolean,button:HTMLButtonElement)=>{
        if(!active)return;
        if(menu.offsetWidth){
          menu.hidePopover();
          return;
        }
        const index=isRow?(active.parentElement as HTMLTableRowElement).rowIndex:Number(active.dataset.column);
        const count=isRow?rows.length:rows[0].length;
        const add=(after:boolean)=>this.button(isRow
          ?'Добавить строку '+(after?'ниже':'выше')
          :'Добавить столбец '+(after?'справа':'слева'),()=>insert(isRow,index+(after?(isRow?active!.rowSpan:active!.colSpan):0)));
        const remove=this.button(isRow?'Удалить строку':'Удалить столбец',()=>{
          const filled=isRow?rows[index].some(Boolean):rows.some(row=>row[index]);
          if(filled&&!remove.dataset.confirm){
            remove.dataset.confirm='true';
            remove.textContent='Подтвердить удаление';
            return;
          }
          resize(isRow,index,-1);
          if(isRow)rows.splice(index,1);
          else rows.forEach(row=>row.splice(index,1));
          const next=Math.min(index,count-2);
          this.change(isRow?label(next,0):label(0,next));
        });
        remove.disabled=count===1;
        menu.replaceChildren(add(false),add(true),remove);
        this.openGridMenu(grid,button,menu);
      };
      const handle=(isRow:boolean)=>{
        const button=this.button(isRow?'Настройки строки':'Настройки столбца',()=>options(isRow,button),'');
        button.className=isRow?'b-grid-row':'b-grid-column';
        button.setAttribute('aria-haspopup','true');
        return button;
      };
      const rowHandle=handle(true),columnHandle=handle(false);
      rowHandle.tabIndex=columnHandle.tabIndex=-1;
      const select=(cell:HTMLTableCellElement)=>{
        if(this.readOnly||menu.offsetWidth)return;
        active=cell;
        const rect=cell.getBoundingClientRect(),bounds=grid.getBoundingClientRect();
        rowHandle.style.top=rect.top-bounds.top+rect.height/2+'px';
        columnHandle.style.left=rect.left-bounds.left+rect.width/2+'px';
        grid.dataset.active='true';
        rowHandle.tabIndex=columnHandle.tabIndex=0;
      };
      rows.forEach((row,i)=>{
        const tr=table.insertRow();
        tableCells(data,i).forEach(({value,column:j,width,height,align,verticalAlign,backgroundColor})=>{
          const cell=document.createElement(data.headings&&i<(data.headerRows??1)?'th':'td');
          cell.dataset.column=String(j);
          if(width>1)cell.colSpan=width;
          if(height>1)cell.rowSpan=height;
          if(verticalAlign)cell.style.verticalAlign=verticalAlign;
          paintCell(cell,backgroundColor);
          const field=this.field(label(i,j),value,text=>{
            // An edited merged value replaces the original contents of the selection.
            if(width>1||height>1)for(let r=i;r<i+height;r++)rows[r].fill('',j,j+width);
            row[j]=text;
          },true) as HTMLTextAreaElement;
          field.rows=1;
          if(align)field.style.textAlign=align;
          field.placeholder='';
          field.onfocus=()=>select(cell);
          cell.onpointerenter=()=>select(cell);
          cell.append(field);
          tr.append(cell);
        });
      });
      grid.append(table);
      if(!this.readOnly){
        const plus=(isRow:boolean)=>{
          const button=this.button(isRow?'Добавить строку':'Добавить столбец',
            ()=>insert(isRow,isRow?rows.length:rows[0].length),'');
          button.className=isRow?'b-grid-add-row':'b-grid-add-column';
          button.innerHTML=icon('M12 7v10M7 12h10');
          return button;
        };
        grid.append(plus(false),plus(true),rowHandle,columnHandle,menu);
        this.bindColumnResize(table,data);
        this.bindTableSelection(grid,table,data);
      }
      this.element.append(grid);
      this.appendParagraphTarget('Написать под таблицей');
    }
    private bindColumnResize(table:HTMLTableElement,data:ArticleTable){
      const columns=Array.from(table.querySelectorAll('col'));
      const handles=new Map<number,HTMLElement[]>();
      let current=tableColumnWidths(data);
      const apply=(widths:number[])=>{
        current=data.columnWidths=widths;
        columns.forEach((column,i)=>column.style.width=widths[i]+'%');
        handles.forEach((segments,i)=>segments.forEach(segment=>
          segment.setAttribute('aria-valuenow',String(Math.round(widths[i])))));
        controls.changed();
      };
      for(const cell of Array.from(table.querySelectorAll<HTMLTableCellElement>('td,th'))){
        const index=Number(cell.dataset.column)+cell.colSpan-1;
        if(index>=columns.length-1)continue;
        const handle=document.createElement('span');
        handle.className='b-grid-divider';
        handle.setAttribute('role','separator');
        handle.setAttribute('aria-orientation','vertical');
        handle.setAttribute('aria-label','Ширина столбца '+(index+1));
        handle.setAttribute('aria-valuenow',String(Math.round(current[index])));
        // A merged cell has no internal borders. Only expose the visible segments.
        const segments=handles.get(index)??[];
        handle.tabIndex=segments.length?-1:0;
        segments.push(handle);
        handles.set(index,segments);
        cell.append(handle);
        const resize=(initial:number[],pixels:number,tableWidth:number)=>{
          if(!tableWidth||!controls.canEdit())return;
          const pair=initial[index]+initial[index+1];
          const minimum=Math.min(48*100/tableWidth,pair/2,initial[index],initial[index+1]);
          const left=Math.max(minimum,Math.min(pair-minimum,initial[index]+pixels*100/tableWidth));
          if(Math.abs(left-current[index])<0.0001)return;
          const next=initial.slice();
          next[index]=left;
          next[index+1]=pair-left;
          apply(next);
        };
        handle.onpointerdown=event=>{
          if(event.button!==0||!controls.canEdit())return;
          event.preventDefault();
          event.stopPropagation();
          const initial=current;
          const tableWidth=table.getBoundingClientRect().width;
          const start=event.clientX;
          handle.setPointerCapture(event.pointerId);
          segments.forEach(segment=>segment.dataset.resizing='true');
          const finish=(cancel:boolean)=>{
            handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null;
            segments.forEach(segment=>delete segment.dataset.resizing);
            if(cancel&&current!==initial)apply(initial);
          };
          handle.onpointermove=move=>{
            if(move.pointerId!==event.pointerId)return;
            move.stopPropagation();
            resize(initial,move.clientX-start,tableWidth);
          };
          handle.onpointerup=up=>{
            if(up.pointerId!==event.pointerId)return;
            resize(initial,up.clientX-start,tableWidth);
            finish(false);
          };
          handle.onpointercancel=handle.onlostpointercapture=()=>finish(true);
        };
        handle.onkeydown=event=>{
          if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
          event.preventDefault();
          event.stopPropagation();
          resize(current,event.key==='ArrowLeft'?-8:8,table.getBoundingClientRect().width);
        };
      }
    }
    private openGridMenu(grid:HTMLElement,button:HTMLButtonElement,menu:HTMLElement){
      menu.showPopover();
      this.positionGridMenu(grid,button,menu);
    }
    private positionGridMenu(grid:HTMLElement,button:HTMLButtonElement,menu:HTMLElement){
      const anchor=button.getBoundingClientRect();
      const bounds=grid.getBoundingClientRect();
      const left=Math.max(8,Math.min(anchor.left,bounds.right-menu.offsetWidth,window.innerWidth-menu.offsetWidth-8));
      const top=anchor.bottom+menu.offsetHeight<=window.innerHeight?anchor.bottom:anchor.top-menu.offsetHeight;
      menu.style.left=left+'px';
      menu.style.top=Math.max(0,top)+'px';
      menu.querySelector('button:not([hidden])')?.focus({preventScroll:true});
    }
    private bindTableSelection(grid:HTMLElement,table:HTMLTableElement,data:ArticleTable){
      const cells=Array.from(table.querySelectorAll<HTMLTableCellElement>('td,th'));
      const bounds=(cell:HTMLTableCellElement):TableSpan=>({
        row:(cell.parentElement as HTMLTableRowElement).rowIndex,column:Number(cell.dataset.column),
        width:cell.colSpan,height:cell.rowSpan,
      });
      let anchor:HTMLTableCellElement|undefined;
      let last:HTMLTableCellElement|undefined;
      let selection:TableSpan|undefined;
      let selectedCells:{cell:HTMLTableCellElement;span:TableSpan}[]=[];
      let dragging=false;
      const actions=document.createElement('div');
      actions.className='b-grid-actions';
      actions.setAttribute('popover','auto');
      actions.setAttribute('role','group');
      actions.setAttribute('aria-label','Действия с ячейками');
      const menuButton=(name:string,menu:HTMLElement)=>{
        const button=this.button(name,undefined,'');
        button.popoverTargetElement=menu;
        menu.addEventListener('toggle',()=>{
          if(menu.matches(':popover-open'))this.positionGridMenu(grid,button,menu);
        });
        return button;
      };
      const trigger=menuButton('Меню ячейки',actions);
      trigger.className='b-grid-trigger';
      trigger.innerHTML=icon('M5 12h.1 M12 12h.1 M19 12h.1');
      const action=this.button('Объединить ячейки',()=>{
        if(!selection)return;
        actions.hidePopover?.();
        const {row,column,width,height=1}=selection;
        const spans=(data.spans??[]).filter(s=>!tableSpansOverlap(s,selection!));
        if(action.dataset.split!=='true')spans.push({row,column,width,...(height>1?{height}:{})});
        if(spans.length)data.spans=spans;
        else delete data.spans;
        this.change('Строка '+(row+1)+', столбец '+(column+1));
      });
      action.className='b-grid-merge';
      const applySelection=(apply:(span:TableSpan,cell:HTMLTableCellElement)=>void)=>{
        if(!selectedCells.length||!controls.canEdit())return;
        const spans=new Set(data.spans);
        for(const {cell,span} of selectedCells){
          apply(span,cell);
          if(hasCellFormatting(span)||span.width*(span.height??1)>1)spans.add(span);
          else spans.delete(span);
        }
        if(spans.size)data.spans=Array.from(spans);
        else delete data.spans;
        updateControls();
        controls.changed();
      };
      const alignmentGroup=<T extends string>(
        name:string,choices:[T,string,string][],current:(span:TableSpan)=>T,
        apply:(span:TableSpan,cell:HTMLTableCellElement,value:T)=>void,
      )=>{
        const group=document.createElement('div');
        group.className='b-grid-alignment';
        group.setAttribute('role','group');
        group.setAttribute('aria-label',name);
        const label=document.createElement('span');
        label.textContent=name;
        group.append(label);
        for(const [value,label,path] of choices){
          const button=this.button(label,()=>applySelection((span,cell)=>apply(span,cell,value)),'');
          button.dataset.align=value;
          button.innerHTML=icon(path);
          group.append(button);
        }
        const update=()=>{
          if(!selectedCells.length)return;
          const values=new Set<string>(selectedCells.map(({span})=>current(span)));
          for(const button of group.querySelectorAll('button')){
            button.setAttribute('aria-pressed',String(values.size===1&&values.has(button.getAttribute('data-align')!)));
          }
        };
        actions.append(group);
        return update;
      };
      const updateHorizontal=alignmentGroup<CellAlignment>('По горизонтали',[
        ['left','По левому краю','M3 5h18 M3 10h11 M3 15h18 M3 20h11'],
        ['center','По центру','M3 5h18 M6 10h12 M3 15h18 M6 20h12'],
        ['right','По правому краю','M3 5h18 M10 10h11 M3 15h18 M10 20h11'],
      ],span=>span.align??'left',(span,cell,value)=>{
        span.align=value;
        cell.querySelector('textarea')!.style.textAlign=value;
      });
      const updateVertical=alignmentGroup<VerticalCellAlignment>('По вертикали',[
        ['top','Сверху','M3 3h18 M12 21V7 M7 12l5-5 5 5'],
        ['middle','По центру по вертикали','M3 12h18 M12 2v6 M9 5l3 3 3-3 M12 22v-6 M9 19l3-3 3 3'],
        ['bottom','Снизу','M3 21h18 M12 3v14 M7 12l5 5 5-5'],
      ],span=>span.verticalAlign??'top',(span,cell,value)=>{
        span.verticalAlign=value;
        cell.style.verticalAlign=value;
      });
      const palette=document.createElement('div');
      palette.className='b-grid-palette';
      palette.setAttribute('popover','auto');
      palette.setAttribute('role','group');
      palette.setAttribute('aria-label','Цвет фона ячеек');
      const background=menuButton('Цвет фона',palette);
      background.className='b-grid-background';
      background.innerHTML=icon('M3 10l7-7 9 9-7 7z M3 10h14 M7 2l6 6 M20 15q-4 6 0 6t0-6')+'<span>Цвет фона</span>';
      const setBackground=(color?:string)=>{
        if(palette.contains(document.activeElement))background.focus({preventScroll:true});
        palette.hidePopover?.();
        applySelection((span,cell)=>{
          if(color)span.backgroundColor=color;
          else delete span.backgroundColor;
          paintCell(cell,color);
        });
      };
      for(const [name,color] of cellPalette){
        const swatch=this.button(name,()=>setBackground(color),'');
        swatch.dataset.color=color;
        swatch.style.backgroundColor=color;
        palette.append(swatch);
      }
      const custom=document.createElement('input');
      custom.type='color';
      custom.setAttribute('aria-label','Свой цвет');
      custom.onchange=()=>setBackground(custom.value);
      const customLabel=document.createElement('label');
      customLabel.append(custom,'Свой цвет');
      const reset=this.button('Без фона',()=>setBackground());
      reset.dataset.color='';
      palette.append(customLabel,reset);
      const updateControls=()=>{
        updateHorizontal();
        updateVertical();
        const colors=new Set(selectedCells.map(({span})=>span.backgroundColor??''));
        const color=colors.size===1?[...colors][0]:undefined;
        background.style.setProperty('--cell-color',color||'transparent');
        custom.value=color||'#ffffff';
        for(const swatch of palette.querySelectorAll<HTMLButtonElement>('[data-color]')){
          swatch.setAttribute('aria-pressed',String(swatch.dataset.color===color));
        }
      };
      const erase=this.button('Очистить текст',()=>{
        if(!erase.hasAttribute('data-confirm')){
          erase.dataset.confirm='true';
          erase.textContent='Подтвердить очистку';
          erase.setAttribute('aria-label',erase.textContent);
          return;
        }
        for(const {span,cell} of selectedCells){
          cell.querySelector('textarea')!.value='';
          for(let row=span.row;row<span.row+(span.height??1);row++){
            data.rows[row].fill('',span.column,span.column+span.width);
          }
        }
        actions.hidePopover();
        controls.changed();
      });
      erase.className='b-grid-erase';
      const resetErase=()=>{
        delete erase.dataset.confirm;
        erase.innerHTML=icon('M3 15l10-11 8 7-8 9H8z M8 10l8 7 M13 20h8')+'<span>Очистить текст</span>';
        erase.setAttribute('aria-label','Очистить текст');
      };
      actions.addEventListener('toggle',resetErase);
      resetErase();
      actions.append(background,action,erase,palette);
      grid.append(actions);
      const clear=()=>{
        selection=undefined;
        selectedCells=[];
        actions.hidePopover?.();
        trigger.remove();
        delete grid.dataset.selection;
        cells.forEach(cell=>cell.removeAttribute('data-selected'));
      };
      const selectRange=(end:HTMLTableCellElement)=>{
        if(!anchor||!controls.canEdit())return;
        const a=bounds(anchor),b=bounds(end);
        const row=Math.min(a.row,b.row),column=Math.min(a.column,b.column);
        const bottom=Math.max(a.row+(a.height??1),b.row+(b.height??1));
        const right=Math.max(a.column+a.width,b.column+b.width);
        const area={row,column,width:right-column,height:bottom-row};
        const overlaps=(data.spans??[]).filter(s=>tableSpansOverlap(s,area));
        // A rectangle cannot cut through a previously merged cell.
        if(overlaps.some(s=>s.row<row||s.column<column||s.row+(s.height??1)>bottom||s.column+s.width>right)){
          clear();
          return;
        }
        const single=anchor===end;
        const split=single&&area.width*area.height>1;
        selection=area;
        selectedCells=[];
        const byPosition=new Map(overlaps.map(span=>[span.row+':'+span.column,span]));
        for(const cell of cells){
          const position=bounds(cell);
          const selected=tableSpansOverlap(position,area);
          cell.toggleAttribute('data-selected',selected&&(!single||split));
          if(!selected)continue;
          const span=byPosition.get(position.row+':'+position.column)??{row:position.row,column:position.column,width:1};
          selectedCells.push({cell,span});
        }
        const corner=selectedCells.find(({span})=>span.row===row&&span.column+span.width===right);
        const target=corner?.cell??end;
        if(trigger.parentElement!==target)target.append(trigger);
        trigger.title=single?'Меню ячейки':'Меню выделенных ячеек';
        trigger.setAttribute('aria-label',trigger.title);
        updateControls();
        action.hidden=single&&!split;
        action.dataset.split=String(split);
        action.title=split?'Разделить ячейку':'Объединить ячейки';
        action.innerHTML=icon(split?'M3 4h18v16H3z M12 4v16 M3 12h18':'M3 4h18v16H3z M6 12h4 M8 10l2 2-2 2 M18 12h-4 M16 10l-2 2 2 2')+'<span>'+action.title+'</span>';
        action.setAttribute('aria-label',action.title);
        if(action.hidden)delete grid.dataset.selection;
        else grid.dataset.selection='true';
      };
      const cellAt=(node:EventTarget|null)=>node instanceof Element?node.closest<HTMLTableCellElement>('td,th'):null;
      table.onpointerdown=event=>{
        if(event.target instanceof Node&&trigger.contains(event.target))return;
        const cell=cellAt(event.target);
        if(!cell||event.button!==0||!controls.canEdit())return;
        if(event.shiftKey&&anchor){
          event.preventDefault();
          selectRange(cell);
          return;
        }
        anchor=cell;
        last=cell;
        dragging=true;
        selectRange(cell);
      };
      table.onpointermove=event=>{
        if(!dragging||!event.buttons){dragging=false;return;}
        const cell=cellAt(document.elementFromPoint?.(event.clientX,event.clientY)??event.target);
        if(!cell||!table.contains(cell)||cell===last)return;
        last=cell;
        selectRange(cell);
        if(cell!==anchor){
          window.getSelection()?.removeAllRanges();
          if(!table.hasPointerCapture?.(event.pointerId))table.setPointerCapture?.(event.pointerId);
        }
      };
      table.onpointerup=()=>{dragging=false;};
      table.onpointercancel=()=>{dragging=false;clear();};
      table.addEventListener('focusin',event=>{
        if(event.target===trigger)return;
        const cell=cellAt(event.target);
        if(!cell||dragging)return;
        anchor=cell;
        selectRange(cell);
      });
      grid.addEventListener('focusout',event=>{
        if(!dragging&&!(event.relatedTarget instanceof Node&&grid.contains(event.relatedTarget)))clear();
      });
      grid.onkeydown=event=>{
        if(event.isComposing)return;
        if(event.key==='Tab'&&event.target instanceof HTMLTextAreaElement){
          const current=cellAt(event.target);
          const next=current&&cells[cells.indexOf(current)+(event.shiftKey?-1:1)];
          if(next){
            event.preventDefault();
            next.querySelector('textarea')!.focus();
          }
        }
        if(event.key==='Escape'&&selection){
          event.stopPropagation();
          if(!actions.matches(':popover-open'))clear();
        }
      };
    }
    private fileBlock(data:Extract<ArticleBlock,{kind:'file'}>){
      const el=this.element;
      const input=document.createElement('input');
      input.type='file';
      input.accept='application/pdf,.pdf';
      input.hidden=true;
      input.setAttribute('aria-label','Загрузить PDF в статью');
      const choose=this.button(data.assetId?'Заменить PDF':'Загрузить PDF',()=>input.click());
      const status=document.createElement('span');
      status.setAttribute('role','status');
      input.onchange=async()=>{
        const file=input.files?.[0];
        if(!file)return;
        input.value='';
        if(!file.size||file.size>10*1024*1024){status.textContent='Выберите PDF размером до 10 МБ';return;}
        choose.disabled=true;
        status.textContent='Загрузка…';
        try {
          const asset=await controls.uploadPdf(file);
          if(!el.isConnected)return;
          data.assetId=asset.id;
          data.download=asset.path;
          data.url='';
          data.title=file.name;
          this.change();
        } catch {
          status.textContent='Не удалось загрузить файл. Выберите PDF до 10 МБ и повторите.';
          choose.disabled=false;
        }
      };
      el.append(input,choose,status);
      if(data.assetId&&data.download){
        const link=document.createElement('a');
        link.href=data.download;
        link.download='';
        link.textContent='Скачать PDF';
        el.append(link);
      }else{
        const url=this.field('Ссылка на файл',data.url,value=>data.url=value);
        url.setAttribute('type','url');
        url.onblur=()=>url.setCustomValidity(!data.url||postUrl(data.url)?'':'Укажите адрес http:// или https://');
        el.append(url);
      }
      el.append(this.field('Название файла',data.title,value=>data.title=value));
    }
    private mediaBlock(data:Extract<ArticleBlock,{ids:string[]}>){
      const el=this.element;
      const picker=document.createElement('input');
      picker.type='file';
      picker.accept='image/*,.heic,.heif,video/mp4';
      picker.multiple=true;
      picker.hidden=true;
      picker.setAttribute('aria-label','Загрузить фото или видео в статью');
      picker.onchange=()=>{
        const files=Array.from(picker.files||[]);
        if(!files.length)return;
        const add=el.querySelector<HTMLButtonElement>('.b-article-add');
        if(add){add.disabled=true;add.textContent='…';add.setAttribute('aria-label','Загрузка…');}
        controls.upload(files,media=>{
          if(!el.isConnected)return;
          data.ids.push(...media.map(m=>m.id));
          data.videos.push(...media.filter(isArticleVideo).map(m=>m.id));
          this.change();
        });
      };
      el.append(picker);
      const add=this.button('Добавить фото или видео',()=>picker.click(),'');
      add.className='b-article-add';
      add.innerHTML=icon('M12 5v14M5 12h14');
      const frame=document.createElement('div');
      frame.className='b-article-frame';
      frame.dataset.background=data.background;
      frame.classList.toggle('has-border',data.border);
      frame.classList.toggle('is-stretched',data.stretch);
      frame.classList.toggle('is-gallery',data.ids.length>1);
      if(!data.ids.length){
        frame.classList.add('is-empty');
        frame.append(add);
        el.append(frame);
        return;
      }
      const gallery=data.ids.length>1;
      const strip=gallery?document.createElement('div'):frame;
      if(gallery){
        strip.className='b-article-strip';
        strip.classList.toggle('has-more',data.ids.length>2);
        frame.append(strip);
      }
      for(const id of data.ids){
        const current=controls.media().find(m=>m.id===id);
        if(!current)continue;
        const tile=document.createElement('div');
        tile.className='b-article-tile';
        const video=data.videos.includes(id);
        if(video){
          const player=document.createElement('video');
          player.controls=true;
          player.preload='metadata';
          player.src=current.path;
          tile.append(player);
        }else{
          const image=document.createElement('img');
          image.draggable=false;
          image.loading='lazy';
          image.decoding='async';
          image.onload=()=>{image.dataset.loaded='true';};
          image.src=current.path;
          image.alt=data.details?.[id]?.alt??(data.caption||'Фото в статье');
          image.title=data.details?.[id]?.title??'';
          tile.append(image);
        }
        const buttons=document.createElement('div');
        buttons.className='b-article-photo-buttons';
        if(!video && !this.readOnly && controls.editImage){
          const info=this.button('Сведения об изображении',()=>{
            controls.editImage?.({
              value:imageDetails(data,id),
              featured:this.api.blocks.getBlockIndex(this.block.id)===0 && featuredImage(data)===id,
              save:({caption,...details})=>{
                if(!controls.canEdit() || !el.isConnected || !data.ids.includes(id))return;
                if(data.ids.length===1)data.caption=caption;
                data.details={...data.details,[id]:{...details,
                  ...(caption!==data.caption?{caption}:{})}};
                this.change();
              },
            });
          },'');
          info.className='b-article-info';
          info.setAttribute('aria-haspopup','dialog');
          info.innerHTML=icon('M12 11v6 M12 7h.01');
          buttons.append(info);
        }
        const remove=this.button(video?'Убрать видео':'Убрать фото',()=>{
          data.ids=data.ids.filter(m=>m!==id);
          data.videos=data.videos.filter(m=>m!==id);
          if(data.details){
            delete data.details[id];
            const remaining=data.details[data.ids[0]];
            if(data.ids.length===1 && remaining?.caption!==undefined){
              data.caption=remaining.caption;
              delete remaining.caption;
            }
          }
          this.change();
        },'');
        remove.className='b-article-remove';
        remove.innerHTML=icon(paths.trash);
        buttons.append(remove);
        tile.append(buttons);
        strip.append(tile);
      }
      const first=frame.querySelector('.b-article-photo-buttons')||frame;
      first.prepend(add);
      if(!this.readOnly){
        const settings=this.button('Настройки блока',()=>{
          // Editor.js selects the block on pointer down. Moving the caret to the
          // caption here would scroll a tall photo out of view.
          if(this.api.blocks.getCurrentBlockIndex()!==this.api.blocks.getBlockIndex(this.block.id))return;
          this.api.toolbar.toggleBlockSettings();
        },'');
        settings.className='b-article-settings';
        settings.setAttribute('aria-haspopup','true');
        const gear=referenceIcons.settings;
        settings.innerHTML='<svg viewBox="'+gear.viewBox+'" fill="'+gear.fill+'" stroke-width="1.5" aria-hidden="true">'+gear.body+'</svg>';
        add.after(settings);
      }
      if(gallery){
        if(!this.readOnly)bindGalleryDrag(strip,(from,to)=>{
          if(!controls.canEdit())return;
          const [id]=data.ids.splice(from,1);
          data.ids.splice(to,0,id);
          controls.reorder?.(data.ids);
          this.galleryScroll=strip.scrollLeft;
          this.change();
        });
        if(data.ids.length>2){
          const scroll=(step:number)=>strip.scrollBy({left:step*strip.clientWidth*.8,behavior:'smooth'});
          const previous=this.button('Предыдущие файлы',()=>scroll(-1),'');
          const next=this.button('Следующие файлы',()=>scroll(1),'');
          previous.innerHTML=icon('M15 6l-6 6 6 6');
          next.innerHTML=icon('M9 6l6 6-6 6');
          const actions=document.createElement('div');
          actions.className='b-article-media-actions';
          actions.append(previous,next);
          frame.append(actions);
          const sync=()=>{
            this.galleryScroll=strip.scrollLeft;
            previous.disabled=strip.scrollLeft<1;
            next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
          };
          strip.onscroll=sync;
          requestAnimationFrame(()=>{
            if(!strip.isConnected)return;
            strip.scrollLeft=this.galleryScroll;
            sync();
          });
        }
      }else{
        this.galleryScroll=0;
      }
      const caption=this.field('Подпись',data.caption,value=>data.caption=value);
      caption.placeholder=data.ids.length>1?'Описание галереи':'Подпись';
      el.append(frame,caption);
      this.appendParagraphTarget('Написать под фото или видео');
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
      if(data.kind==='gallery'){
        settings.push(action('border','Обводка','M4 4h16v16H4z',()=>{data.border=!data.border;this.draw();},false,data.border),
          action('stretch','На всю ширину','M3 12h18 M8 7l-5 5 5 5 M16 7l5 5-5 5',()=>{
            data.stretch=!data.stretch;
            if(data.stretch)data.background='none';
            this.draw();
          },false,data.stretch),
          action('background',photoBackgrounds[data.background],'M3 4h18v16H3z M3 12h18',()=>{
            data.background=data.background==='none'?'blue':'none';
            this.draw();
          },data.stretch,data.background==='blue'));
      }
      if(data.kind==='table')settings.push(action('headings','Первая строка — заголовки',paths.table,
        ()=>{data.headings=!data.headings;delete data.headerRows;this.draw();},false,data.headings));
      if(data.kind!=='gallery')settings.push(action('paragraph','Добавить текст ниже','M12 5v14 M5 12h14',()=>this.insertParagraph()));
      return [...settings,
        action('move-up','Переместить вверх','M12 20V4m-7 7 7-7 7 7',()=>this.api.blocks.move(index-1,index),index===0),
        action('move-down','Переместить вниз','M12 4v16m-7-7 7 7 7-7',()=>this.api.blocks.move(index+1,index),index>=this.api.blocks.getBlocksCount()-1),
        action('delete','Удалить блок',paths.trash,()=>{
          this.api.blocks.delete(index);
        }),
      ];
    }
  };
}
