'use client';
import { useEffect, useRef } from 'react';
const dirtyEditors = new Set<symbol>();
let confirmedReload = false;
export const confirmWorkspaceChange = () =>
  !dirtyEditors.size ||
  window.confirm(
    'Есть несохранённые изменения. Сменить рабочее пространство и закрыть редактор?'
  );
// Called only after the existing organization endpoint accepts the switch.
export const allowWorkspaceReload = () => {
  confirmedReload = true;
};
export function useUnsaved(dirty: boolean, canUnload?: () => boolean) {
  const canLeave = useRef(canUnload);
  canLeave.current = canUnload;
  useEffect(() => {
    if (!dirty) return;
    const token = Symbol();
    dirtyEditors.add(token);
    const unload = (e: BeforeUnloadEvent) => {
      if (confirmedReload || canLeave.current?.()) return;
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
      dirtyEditors.delete(token);
      if (!dirtyEditors.size) confirmedReload = false;
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
    };
  }, [dirty]);
}
