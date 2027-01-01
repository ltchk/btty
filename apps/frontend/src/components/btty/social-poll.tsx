import React, {useRef, useState} from 'react';
import type {SocialPoll} from './social-versions';
import {SocialToolIcon} from './social-tool-icons';

// Keep quiz answers tied to the same options through moves and deletions.
function reorderPoll(poll: SocialPoll, from: number, to?: number): SocialPoll {
  const order = poll.options.map((_,index)=>index);
  order.splice(from,1);
  if (to!==undefined) order.splice(to,0,from);
  return {
    ...poll,
    options:order.map(index=>poll.options[index]),
    correct:order.flatMap((index,position)=>poll.correct?.includes(index)?[position]:[]),
  };
}

function PollCheck({label,hint,checked,disabled,change}: {
  label:string; hint?:string; checked:boolean; disabled:boolean; change:(value:boolean)=>void;
}) {
  return <label className="b-social-setting-row">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={event=>change(event.target.checked)}/>
    <span className="b-social-setting-check" aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7"/></svg>
    </span>
    <span>{label}{hint && <small>{hint}</small>}</span>
  </label>;
}

export function SocialPollEditor({poll,disabled,change,telegram}: {
  telegram?:boolean;
  poll:SocialPoll; disabled:boolean; change:(poll:SocialPoll)=>void;
}) {
  const rows=useRef<HTMLDivElement>(null);
  const [drag,setDrag]=useState<{from:number;to:number;pointer:number}>();
  const move=(from:number,to:number)=>{
    if (!disabled && to>=0 && to<poll.options.length && to!==from) change(reorderPoll(poll,from,to));
  };
  const indexAt=(y:number)=>{
    const items=Array.from(rows.current?.children || []);
    const next=items.findIndex(row=>y<row.getBoundingClientRect().bottom);
    return next===-1?items.length-1:next;
  };
  const chooseCorrect=(index:number,checked:boolean)=>{
    const correct=poll.correct || [];
    change({...poll,correct:checked ? (poll.multiple && !telegram?[...correct,index]:[index]) : correct.filter(i=>i!==index)});
  };
  return <div className="b-social-poll-editor">
    <input aria-label="Вопрос" placeholder="Впишите вопрос" value={poll.question} maxLength={300} disabled={disabled}
      onChange={event=>change({...poll,question:event.target.value})}/>
    <div ref={rows} className="b-social-poll-options">
      {poll.options.map((option,index)=><div key={index} className="b-social-poll-option"
        data-drop={drag?.to===index && drag.from!==index ? (drag.from>index?'before':'after') : undefined}>
        <button type="button" className="b-social-poll-drag" disabled={disabled||poll.options.length<2}
          aria-label={'Переместить вариант '+(index+1)} title="Перетащите или используйте стрелки вверх и вниз"
          onKeyDown={event=>{
            if (event.key!=='ArrowUp' && event.key!=='ArrowDown') return;
            event.preventDefault();
            const to=index+(event.key==='ArrowUp'?-1:1);
            move(index,to);
            rows.current?.children[to]?.querySelector('button')?.focus();
          }}
          onPointerDown={event=>{
            if (event.button!==0 || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            setDrag({from:index,to:index,pointer:event.pointerId});
          }}
          onPointerMove={event=>{
            if (drag?.pointer!==event.pointerId) return;
            const to=indexAt(event.clientY);
            if (to!==drag.to) setDrag({...drag,to});
          }}
          onPointerUp={event=>{
            if (drag?.pointer!==event.pointerId) return;
            move(drag.from,indexAt(event.clientY));
            setDrag(undefined);
          }}
          onLostPointerCapture={()=>setDrag(undefined)}>
          <SocialToolIcon name="drag"/>
        </button>
        {poll.quiz && <input type={telegram?'radio':'checkbox'} className="b-social-quiz-answer" disabled={disabled}
          aria-label={'Правильный ответ '+(index+1)} title="Правильный ответ" checked={poll.correct?.includes(index) || false}
          onChange={event=>chooseCorrect(index,event.target.checked)}/>}
        <input aria-label={'Вариант '+(index+1)} placeholder="Вариант ответа" value={option} disabled={disabled}
          maxLength={100} onChange={event=>change({...poll,
            options:poll.options.map((value,i)=>i===index?event.target.value:value)})}/>
        <button type="button" aria-label={'Удалить вариант '+(index+1)} title="Удалить вариант" disabled={disabled}
          onClick={()=>change(reorderPoll(poll,index))}><SocialToolIcon name="trash"/></button>
      </div>)}
    </div>
    {poll.quiz && telegram && <>
      <input aria-label="Объяснение" placeholder="Объяснение" disabled={disabled} maxLength={200}
        value={poll.explanation || ''} onChange={event=>change({...poll,explanation:event.target.value})}/>
      <small>Текст, который отображается, когда пользователь выбирает неправильный ответ. Необязательное поле.</small>
    </>}
    {poll.options.length<(telegram?12:10) && <button className="b-social-poll-add" type="button" disabled={disabled}
      onClick={()=>change({...poll,options:[...poll.options,'']})}>Добавить вариант ответа</button>}
    {poll.options.length<2 && <small>Для опроса нужны хотя бы два варианта ответа.</small>}
    {poll.quiz && !poll.correct?.length && <small>Отметьте правильный ответ для викторины.</small>}
    <div className="b-social-poll-settings">
      <PollCheck label="Анонимное голосование" checked={!!poll.anonymous} disabled={disabled}
        change={anonymous=>change({...poll,anonymous})}/>
      <PollCheck label="Опрос позволяет несколько ответов" checked={!!poll.multiple} disabled={disabled || !!telegram && !!poll.quiz}
        change={multiple=>change({...poll,multiple,correct:multiple?poll.correct:poll.correct?.slice(0,1)})}/>
      <PollCheck label="Викторина" hint="Telegram" checked={!!poll.quiz} disabled={disabled}
        change={quiz=>change({...poll,quiz,correct:[],...(telegram && quiz ? {multiple:false} : {}),...(quiz ? {} : {explanation:undefined})})}/>
      {!telegram && <PollCheck label="Результаты будут видны только после голосования" hint="Odnoklassniki"
        checked={!!poll.hideResults} disabled={disabled} change={hideResults=>change({...poll,hideResults})}/>}
    </div>
  </div>;
}

export function SocialPollPreview({poll,platform}: {poll:SocialPoll;platform:string}) {
  const quiz = platform==='telegram' && poll.quiz;
  const hidden = ['ok','odnoklassniki'].includes(platform) && poll.hideResults;
  return <section className="b-social-poll-preview" aria-label="Предпросмотр опроса">
    <strong>{poll.question || 'Впишите вопрос'}</strong>
    <small>{platform==='telegram' ? (poll.anonymous?(quiz?'Анонимная викторина':'Анонимный опрос'):(quiz?'Викторина':'Опрос')) : [quiz?'Викторина':'Опрос',poll.anonymous?'Анонимное голосование':'',poll.multiple?'Несколько ответов':''].filter(Boolean).join(' · ')}</small>
    <ol data-multiple={!!poll.multiple}>
      {poll.options.map((option,index)=><li key={index}>{option || 'Вариант ответа'}</li>)}
    </ol>
    <small>{quiz?'Ответов пока нет':hidden?'Результаты будут видны только после голосования':'Нет голосов'}</small>
  </section>;
}
