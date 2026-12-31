'use client';
import React, { useState } from 'react';
import { useBtty } from './api';
import type { Column, Post } from './content-feed';
import { reviewCard } from './post-menu';

type BoardEntry = { post: Post; telegram: boolean; card: React.ReactNode };
type BoardColumn = { key: Column; title: string; entries: BoardEntry[] };
type Drag = { entry: BoardEntry; from: Column; over?: Column; before?: string; height: number };

function canMove(entry:BoardEntry, from:Column, to:Column) {
  if (to!=='draft' && to!=='review') return false;
  const {post}=entry;
  return from===to || (!!post.integrationId && !post.caseId && !post.removalId && post.id===post.publicationId);
}

export function ContentBoard({columns,reload}:{
  columns:BoardColumn[];reload:()=>Promise<void>;
}) {
  const {request,role}=useBtty();
  const writable=role==='ADMIN'||role==='SUPERADMIN';
  const [drag,setDrag]=useState<Drag>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  async function move(entry:BoardEntry, to:Column) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await reviewCard(request,entry.post,to==='review'?'SUBMIT':'REVOKE',entry.telegram);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await reload();
      setBusy(false);
    }
  }

  function drop(entry:BoardEntry,from:Column,to:Column) {
    setDrag(undefined);
    setError('');
    // The board is chronological. Releasing in the same column leaves the date intact.
    if (from===to || !canMove(entry,from,to)) return;
    void move(entry,to);
  }

  function hover(event:React.DragEvent<HTMLElement>,column:BoardColumn) {
    if (!drag || !canMove(drag.entry,drag.from,column.key)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect='move';
    const rows=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-board-card]'));
    const before=rows.find(row=>{
      const box=row.getBoundingClientRect();
      return row.dataset.boardCard!==drag.entry.post.id && event.clientY<box.top+box.height/2;
    })?.dataset.boardCard;
    if (drag.over!==column.key || drag.before!==before) setDrag({...drag,over:column.key,before});
  }

  return <>
    {error && <p role="alert">{error}</p>}
    <div className="b-feed-board" data-dragging={!!drag} aria-busy={busy}>
      {columns.map(({key,title,entries},index)=>{
        const over=drag?.over===key;
        return <section key={key} data-status={key} data-over={over}
          style={drag && over ? {'--b-drag-height':drag.height+'px'} as React.CSSProperties : undefined}
          onDragOver={event=>hover(event,columns[index])}
          onDragLeave={event=>{
            if (drag && over && !event.currentTarget.contains(event.relatedTarget as Node)) {
              setDrag({...drag,over:undefined});
            }
          }}
          onDrop={event=>{
            if (!drag || !canMove(drag.entry,drag.from,key)) return;
            event.preventDefault();
            drop(drag.entry,drag.from,key);
          }}>
          <h2>{title}</h2>
          {entries.map(entry=>{
            const id=entry.post.id;
            const editable=writable && !busy && !entry.post.removalPending && canMove(entry,key,key);
            return <div key={id} data-board-card={id} draggable={editable}
              data-moving={drag?.entry.post.id===id} data-before={over && drag?.before===id}
              onDragStart={event=>{
                if (!editable || (event.target as Element).closest('button,summary,footer')) {
                  event.preventDefault();
                  return;
                }
                event.dataTransfer.effectAllowed='move';
                event.dataTransfer.setData('text/plain',id);
                setDrag({entry,from:key,height:event.currentTarget.getBoundingClientRect().height});
              }}
              onDragEnd={()=>setDrag(undefined)}
              onKeyDown={event=>{
                if (!editable || !event.altKey || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
                const next=columns[index+(event.key==='ArrowLeft'?-1:1)];
                if (!next || !canMove(entry,key,next.key)) return;
                event.preventDefault();
                drop(entry,key,next.key);
              }}>{entry.card}</div>;
          })}
          {over && !drag?.before && <div className="b-board-end"/>}
        </section>;
      })}
    </div>
  </>;
}
