'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useBtty } from './api';
import { Action, Field } from './ui';
import { useUnsaved } from './unsaved';

export function CreateCase({
  done,
  onDirty,
}: {
  done: (id: string) => void;
  onDirty: (v: boolean) => void;
}) {
  const { run, request, busy } = useBtty();
  const [title, setTitle] = useState(''),
    [address, setAddress] = useState(''),
    [date, setDate] = useState('');
  const dirty = Boolean(title || address || date);
  useUnsaved(dirty);
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  const key = useRef('');
  useEffect(() => {
    key.current = crypto.randomUUID();
  }, [title, address, date]);
  return (
    <div className="b-a-dialog-body">
      <form
        className="b-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const c = await request(
              '/cases',
              'POST',
              { title, address: address || null, workDate: date || null },
              key.current
            );
            done(c.id);
          }, 'Объект создан');
        }}
      >
        <Field label="Название объекта">
          <input
            required
            maxLength={300}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <div className="b-grid two">
          <Field label="Адрес">
            <input
              maxLength={2000}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Field>
          <Field label="Дата работ">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>
        <p className="b-muted">
          Основная статья WordPress будет создана вместе с объектом. Подключать
          канал не требуется.
        </p>
        <Action
          type="submit"
          className="b-a-save"
          loading={busy}
          disabled={!title.trim()}
        >
          Создать
        </Action>
      </form>
    </div>
  );
}
