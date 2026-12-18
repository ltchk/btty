'use client';
import { useEffect } from 'react';
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element)?.closest?.('a');
      if (
        a &&
        !a.hasAttribute('download') &&
        a.target !== '_blank' &&
        a.href &&
        !a.getAttribute('href')?.startsWith('#') &&
        !window.confirm('Есть несохранённые изменения. Покинуть редактор?')
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
    };
  }, [dirty]);
}
