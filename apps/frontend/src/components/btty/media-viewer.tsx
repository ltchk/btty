'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Dialog } from './dialog';
import { Action } from './ui';
import { BttyIcon } from './icons';

export function MediaViewer({
  item,
  index,
  total,
  url,
  move,
  close,
}: {
  item: { id: string; label: string; mime?: string; number?: number };
  index: number;
  total: number;
  url: string;
  move: (delta: number) => void;
  close: () => void;
}) {
  const [failed, setFailed] = useState(false),
    root = useRef<HTMLDivElement>(null);
  useEffect(() => setFailed(false), [item.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as Element | null;
      const dialog = root.current?.closest('[role="dialog"]');
      if (
        !target ||
        !dialog?.contains(target) ||
        target.closest('input,textarea,select,video')
      )
        return;
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        move(-1);
      }
      if (e.key === 'ArrowRight' && index < total - 1) {
        e.preventDefault();
        move(1);
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [index, total, move]);
  return (
    <Dialog title="Просмотр медиа" close={close}>
      <div className="b-media-viewer" ref={root}>
        <div className="b-row">
          <strong>{item.label}</strong>
          <span className="b-muted">
            {index + 1} из {total}
            {item.number ? ' · версия ' + item.number : ''}
          </span>
        </div>
        <div className="b-media-stage">
          {failed ? (
            <p role="alert">
              Не удалось загрузить защищённый файл. Проверьте доступ и состояние
              сервера.
            </p>
          ) : item.mime?.startsWith('video/') ? (
            <video
              key={item.id}
              src={url}
              controls
              preload="metadata"
              aria-label={item.label}
              onError={() => setFailed(true)}
            />
          ) : item.mime?.startsWith('image/') ? (
            <img
              key={item.id}
              src={url}
              alt={item.label}
              onError={() => setFailed(true)}
            />
          ) : (
            <p className="b-muted">
              Предпросмотр этой исторической версии недоступен. Можно скачать
              файл.
            </p>
          )}
        </div>
        <div className="b-row">
          <div className="b-actions">
            <Action secondary disabled={index === 0} onClick={() => move(-1)}>
              <BttyIcon name="arrow" />
              Предыдущий файл
            </Action>
            <Action
              secondary
              disabled={index === total - 1}
              onClick={() => move(1)}
            >
              Следующий файл
              <BttyIcon name="chevron" />
            </Action>
          </div>
          <a className="b-a-textlink" href={url} download>
            Скачать эту версию
          </a>
        </div>
      </div>
    </Dialog>
  );
}
