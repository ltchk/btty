'use client';
import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Action } from './ui';
import { BttyIcon } from './icons';
export function Dialog({
  title,
  children,
  close,
  busy = false,
  className = '',
  headerAction,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  busy?: boolean;
  className?: string;
  headerAction?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null),
    id = useId(),
    callback = useRef(close);
  callback.current = close;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="btty b-pmp b-dialog-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) callback.current();
      }}
    >
      <div
        className={'b-dialog '+className}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        ref={ref}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !busy) callback.current();
          if (e.key === 'Tab') {
            const nodes = Array.from(
              ref.current?.querySelectorAll<HTMLElement>(
                'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled)'
              ) || []
            ).filter((n) => n.getClientRects().length);
            const first = nodes[0],
              last = nodes[nodes.length - 1];
            if (
              e.shiftKey &&
              (document.activeElement === first ||
                document.activeElement === ref.current)
            ) {
              e.preventDefault();
              last?.focus();
            } else if (
              !e.shiftKey &&
              (document.activeElement === last ||
                document.activeElement === ref.current)
            ) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="b-row b-dialog-header">
          <h2 id={id}>{title}</h2>
          {headerAction}
          {className.split(' ').includes('b-post-dialog') ? <button type="button" className="b-post-close" aria-label="Закрыть" disabled={busy} onClick={close}>
            <BttyIcon name="editorClose"/>
          </button> : <Action secondary disabled={busy} onClick={close}>
            Закрыть
          </Action>}
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
