'use client';
import { RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
// Presentation only. Never reload, re-key the editor or mutate publication data.
export function useArticleFocus(root: RefObject<HTMLDivElement | null>) {
  const [focus, setFocus] = useState(false),
    scroll = useRef(0);
  useEffect(() => {
    setFocus(new URL(location.href).searchParams.get('focus') === '1');
  }, []);
  useLayoutEffect(() => {
    const shell = root.current?.closest('.b-shell-root');
    if (focus) shell?.classList.add('b-article-focus');
    window.scrollTo({ top: scroll.current });
    return () => {
      shell?.classList.remove('b-article-focus');
    };
  }, [focus, root]);
  const change = (next: boolean) => {
    scroll.current = window.scrollY;
    setFocus(next);
    const url = new URL(location.href);
    if (next) url.searchParams.set('focus', '1');
    else url.searchParams.delete('focus');
    window.history.replaceState(window.history.state, '', url);
  };
  useEffect(() => {
    if (!focus) return;
    const escape = (e: KeyboardEvent) => {
      if (
        e.key !== 'Escape' ||
        e.isComposing ||
        e.defaultPrevented ||
        (e.target as Element)?.closest?.(
          '[role="dialog"],select,[data-editor-layer]'
        ) ||
        document.querySelector('[aria-modal="true"]')
      )
        return;
      e.preventDefault();
      change(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [focus]);
  return { focus, change };
}
