import React, { useEffect, useRef, useState } from 'react';
import { SocialToolIcon } from './social-tool-icons';

type Drag = {
  pointer: number;
  from: number;
  to: number;
  startX: number;
  startY: number;
  startTop: number;
  step: number;
  x: number;
  y: number;
};

export function ChannelOrder<T extends { id: string; name: string }>({
  items,
  editable,
  reorder,
  children,
}: {
  items: T[];
  editable: boolean;
  reorder: (ids: string[]) => void;
  children: (item: T) => React.ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag>();
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    const ids = items.map(item => item.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    reorder(ids);
  };

  useEffect(() => {
    if (!drag) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrag(undefined);
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [!!drag]);

  function start(event: React.PointerEvent<HTMLButtonElement>, from: number) {
    if (event.button !== 0 || !event.isPrimary || !list.current || items.length < 2) return;
    const rows = list.current.children;
    const first = rows[0].getBoundingClientRect();
    const step = rows[1].getBoundingClientRect().top - first.top;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      pointer: event.pointerId, from, to: from, step,
      startX: event.clientX, startY: event.clientY,
      startTop: first.top, x: 0, y: 0,
    });
  }

  function update(event: React.PointerEvent<HTMLButtonElement>) {
    if (!drag || drag.pointer !== event.pointerId || !list.current) return;
    const x = event.clientX - drag.startX;
    const y = event.clientY - drag.startY + drag.startTop - list.current.getBoundingClientRect().top;
    const to = Math.max(0, Math.min(items.length - 1, drag.from + Math.round(y / drag.step)));
    setDrag({ ...drag, x, y, to });
  }

  function position(index: number) {
    if (!drag) return;
    if (index === drag.from) return { translate: drag.x + 'px ' + drag.y + 'px' };
    if (index > drag.from && index <= drag.to) return { translate: '0 ' + -drag.step + 'px' };
    if (index < drag.from && index >= drag.to) return { translate: '0 ' + drag.step + 'px' };
  }

  return (
    <div className="b-channel-accounts" ref={list}>
      {items.map((item, index) => (
        <div
          key={item.id}
          className="b-channel-account"
          data-dragging={drag?.from === index}
          style={position(index)}
        >
          {editable && (
            <button
              type="button"
              className="b-channel-grip"
              aria-label={'Переместить ' + item.name}
              disabled={items.length < 2}
              onPointerDown={event => start(event, index)}
              onPointerMove={update}
              onPointerUp={event => {
                if (drag?.pointer !== event.pointerId) return;
                setDrag(undefined);
                move(drag.from, drag.to);
              }}
              onPointerCancel={() => setDrag(undefined)}
              onLostPointerCapture={() => setDrag(undefined)}
              onKeyDown={event => {
                if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
                event.preventDefault();
                move(index, index + (event.key === 'ArrowUp' ? -1 : 1));
              }}
            >
              <SocialToolIcon name="drag" />
            </button>
          )}
          {children(item)}
        </div>
      ))}
    </div>
  );
}
