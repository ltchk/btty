'use client';
import { useRef, useState } from 'react';
import { ApiError } from './api';

// Keep one immutable request through an ambiguous response. A successful write
// is not repeated when only refreshing its result failed.
export function useReceiptAction() {
  const attempt = useRef<any>(undefined),
    applied = useRef(false),
    lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [completed, setCompleted] = useState(false),
    [blocked, setBlocked] = useState(false);
  const reset = () => {
    if (lock.current || (attempt.current && !applied.current && !blocked))
      return;
    attempt.current = undefined;
    applied.current = false;
    setError('');
    setPending(false);
    setCompleted(false);
    setBlocked(false);
  };
  const submit = async (
    payload: () => any,
    send: (body: any) => Promise<any>,
    done: () => Promise<unknown>
  ) => {
    if (lock.current || blocked) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!applied.current) {
        attempt.current ??= payload();
        setPending(true);
        await send(attempt.current);
        applied.current = true;
        setCompleted(true);
        setPending(false);
      }
      await done();
    } catch (e) {
      setError((e as Error).message);
      if (
        !applied.current &&
        e instanceof ApiError &&
        [400, 401, 403, 404, 409, 413, 422].includes(e.status)
      ) {
        setBlocked(true);
        setPending(false);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return {
    busy,
    error,
    pending,
    completed,
    blocked,
    locked: busy || pending || completed || blocked,
    submit,
    reset,
  };
}
