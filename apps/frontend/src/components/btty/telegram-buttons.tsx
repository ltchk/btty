import React,{useState} from 'react';
import {telegramButtons,telegramUrl,type TelegramButton} from '@gitroom/helpers/utils/telegram-plan';
import type {PostAttachments} from './social-versions';
import {BttyIcon} from './icons';
import {SocialToolIcon} from './social-tool-icons';
import './telegram-buttons.css';

type Position={row:number;column:number};
type Keyboard=NonNullable<PostAttachments['button']>;

export function TelegramButtons({button,disabled,change}:{
  button:Keyboard;
  disabled:boolean;
  change:(button:Keyboard)=>void;
}) {
  const rows=button.rows || (button.label || button.url ? telegramButtons(button) : []);
  const [form,setForm]=useState<Position>();
  const [draft,setDraft]=useState<TelegramButton>({label:'',url:''});
  const [drag,setDrag]=useState<Position>();
  const canAdd=rows.flat().length<100;
  const valid=!!draft.label.trim() && !!telegramUrl(draft.url);
  const edit=(row:number,column:number)=>{
    setForm({row,column});
    setDraft(rows[row]?.[column] || {label:'',url:''});
  };
  function commit(value?:TelegramButton) {
    if (!form) return;
    const next=rows.map(row=>[...row]);
    const row=next[form.row] || (next[form.row]=[]);
    if (value) row[form.column]=value;
    else row.splice(form.column,1);
    change({label:'',url:'',rows:next.filter(row=>row.length)});
    setForm(undefined);
  }
  function move(from:Position,to:Position) {
    setDrag(undefined);
    if (disabled || !rows[from.row]?.[from.column] || !rows[to.row] ||
        from.row!==to.row && rows[to.row].length>=8) return;
    const next=rows.map(row=>[...row]);
    const [item]=next[from.row].splice(from.column,1);
    next[to.row].splice(to.column,0,item);
    change({label:'',url:'',rows:next.filter(row=>row.length)});
  }
  const add=(row:number,column:number)=><button type="button" disabled={disabled || !canAdd}
    aria-label={column?'Добавить кнопку в ряд '+(row+1):'Добавить ряд кнопок'}
    onClick={()=>edit(row,column)}><BttyIcon name="plus"/></button>;
  return <div className="b-telegram-buttons">
    {rows.map((row,i)=><div className="b-telegram-button-row" key={i}>
      {row.map((item,j)=><div key={j} className="b-telegram-button" draggable={!disabled}
        onDragStart={e=>{
          e.dataTransfer.setData('text/plain','button');
          setDrag({row:i,column:j});
          setForm(undefined);
        }} onDragEnd={()=>setDrag(undefined)}
        onDragOver={e=>{if(drag)e.preventDefault()}}
        onDrop={e=>{if(drag){e.preventDefault();move(drag,{row:i,column:j});}}}>
        <button type="button" disabled={disabled} onClick={()=>edit(i,j)} title={item.label}
          onKeyDown={event=>{
            if (!event.altKey) return;
            const target={row:i+(event.key==='ArrowUp'?-1:event.key==='ArrowDown'?1:0),
              column:j+(event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0)};
            if (target.column>=0 && target.column<=(rows[target.row]?.length||0)) move({row:i,column:j},target);
          }}>{item.label}</button>
        <button type="button" disabled={disabled} aria-label={'Изменить кнопку «'+item.label+'»'}
          onClick={()=>edit(i,j)}><BttyIcon name="edit"/></button>
      </div>)}
      {row.length<8 && add(i,row.length)}
    </div>)}
    {add(rows.length,0)}
    {form && <form className="b-telegram-button-form" onKeyDown={e=>{if(e.key==='Escape')setForm(undefined)}}
      onSubmit={event=>{event.preventDefault();if(valid)commit({label:draft.label.trim(),url:telegramUrl(draft.url)!});}}>
      <input aria-label="Название" placeholder="Название" autoFocus maxLength={256} value={draft.label}
        onChange={event=>setDraft({...draft,label:event.target.value})}/>
      <input type="url" aria-label="Ссылка" placeholder="Ссылка" maxLength={2048} value={draft.url}
        aria-invalid={!!draft.url && !telegramUrl(draft.url)}
        onChange={event=>setDraft({...draft,url:event.target.value})}/>
      <footer>
        {rows[form.row]?.[form.column] && <button type="button" aria-label="Удалить кнопку" onClick={()=>commit()}>
          <SocialToolIcon name="trash"/>
        </button>}
        <button type="submit" disabled={!valid || disabled}>Сохранить</button>
      </footer>
    </form>}
  </div>;
}
