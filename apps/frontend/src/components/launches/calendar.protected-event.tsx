'use client';
import React, { useRef, useState } from 'react';

/** Top-layer menu stays outside the calendar scroller without losing theme variables. */
export function ProtectedCalendarEvent({ post, date, display, actions, editPost, duplicatePost, deletePost, dragRef, opacity }: any) {
  const command = post.bttyCommand;
  const time = new Intl.DateTimeFormat('ru-RU', {
    timeZone: actions.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(post.publishDate));
  const menu = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const labels: Record<string, string> = { READY: 'Запланировано', FAILED_SAFE: 'Ошибка отправки', SENT: 'Выполнено', BLOCKED: 'Заблокировано', CANCELLED: 'Отменено', EXECUTING: 'Выполняется' };
  const status = command?.status === 'UNKNOWN' ? 'UNKNOWN · требуется проверка' : command?.mode === 'FAKE' ? 'TEST · ' + (labels[command.status] || command.status) : 'Ручная отметка';
  const close = () => { menu.current?.hidePopover(); trigger.current?.focus(); };
  return <div ref={dragRef} className="b-protected-event" data-display={display} data-status={command.status} style={{ opacity }}>
    <button type="button" className="b-protected-event-open" onClick={editPost} title={post.content + ' · ' + post.integration.name + ' · ' + status}>
      <span className="b-protected-event-time">{time} · {post.integration.name}</span>
      <strong className="b-protected-event-title">{post.content}</strong>
      <span className="b-protected-event-status">{status}</span>
    </button>
    <button ref={trigger} type="button" className="b-protected-event-trigger" aria-haspopup="menu" aria-label="Действия с запланированной публикацией"
      onClick={() => {
        const rect = trigger.current!.getBoundingClientRect();
        setPosition({ left: Math.max(8, Math.min(rect.right - 240, window.innerWidth - 248)), top: rect.bottom + 5 + 190 > window.innerHeight ? Math.max(8, rect.top - 190) : rect.bottom + 5 });
        menu.current?.togglePopover();
        menu.current?.querySelector('button')?.focus();
      }}>···</button>
    <div ref={menu} popover="auto" role="menu" aria-label="Действия с публикацией" className="b-protected-event-menu" style={position}
      onKeyDown={e => {
        const buttons = Array.from(e.currentTarget.querySelectorAll('button'));
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          buttons[e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : (index + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length]?.focus();
        }
      }}>
      <button role="menuitem" onClick={() => { close(); editPost(); }}>Открыть материал</button>
      {!actions.readonly && <button role="menuitem" onClick={() => { close(); duplicatePost(); }}>Дублировать</button>}
      {command.status === 'READY' && !actions.readonly && <>
        <button role="menuitem" onClick={() => { close(); actions.move(post, date); }}>Изменить время</button>
        <button role="menuitem" onClick={() => { close(); deletePost(); }}>Отменить тестовую отправку</button>
      </>}
    </div>
  </div>;
}
