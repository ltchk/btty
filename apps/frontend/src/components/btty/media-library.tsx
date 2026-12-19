'use client';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useBtty, useBttyData } from './api';
import { CaseAssetsProvider, CaseMedia } from './media';
import { Action, Empty, LoadState } from './ui';
import { BttyIcon } from './icons';
import './publication-media.css';

export function MediaLibrary() {
  const { busy } = useBtty();
  const [query, setQuery] = useState(''),
    [search, setSearch] = useState(''),
    [offset, setOffset] = useState(0),
    [selected, setSelected] = useState(''),
    [title, setTitle] = useState('Выбранный объект'),
    [dirty, setDirty] = useState(false);
  const onDirty = useCallback((v: boolean) => setDirty(v), []);
  useEffect(() => {
    const id = new URL(window.location.href).searchParams.get('case') || '';
    if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
      setSelected(id);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query);
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);
  const params = new URLSearchParams({
    q: search,
    limit: '20',
    offset: String(offset),
    sort: 'updated',
    direction: 'desc',
  });
  const state = useBttyData('/catalog/cases?' + params),
    data = state.error ? undefined : state.data;
  const choose = (c: any) => {
    if (busy || c.id === selected) return;
    if (
      dirty &&
      !window.confirm(
        'Есть загруженный файл без подтверждённой привязки. Перейти к другому объекту? Файл останется в Postiz.'
      )
    )
      return;
    setDirty(false);
    setSelected(c.id);
    setTitle(c.title);
    const url = new URL(window.location.href);
    url.searchParams.set('case', c.id);
    window.history.replaceState(window.history.state, '', url);
  };
  return (
    <section className="b-a-page">
      <header className="b-a-pagehead">
        <div>
          <h1>Медиатека</h1>
          <p>
            Общие фотографии и видео каждого объекта. Один файл используется в
            нескольких материалах.
          </p>
        </div>
        <Link className="b-a-textlink" href="/media">
          Медиатека Postiz
          <BttyIcon name="chevron" />
        </Link>
      </header>
      <div className="b-library-layout">
        <aside
          className="b-library-cases"
          aria-label="Выбор объекта для медиатеки"
        >
          <label className="b-stack">
            Найти объект
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Название или адрес"
            />
          </label>
          <LoadState {...state} />
          {data?.rows.map((c: any) => (
            <button
              key={c.id}
              className="b-library-case"
              aria-pressed={selected === c.id}
              disabled={busy}
              onClick={() => choose(c)}
            >
              <strong>{c.title}</strong>
              <span className="b-muted">{c.address || 'Адрес не указан'}</span>
            </button>
          ))}
          {data?.total === 0 && <Empty>Объекты не найдены.</Empty>}
          {data && (
            <div className="b-row">
              <Action
                secondary
                disabled={!offset || state.loading || busy}
                onClick={() => setOffset(Math.max(0, offset - 20))}
              >
                Назад
              </Action>
              <span className="b-muted">
                {data.total ? offset + 1 : 0}–
                {Math.min(offset + 20, data.total)} из {data.total}
              </span>
              <Action
                secondary
                disabled={offset + 20 >= data.total || state.loading || busy}
                onClick={() => setOffset(offset + 20)}
              >
                Далее
              </Action>
            </div>
          )}
        </aside>
        <div className="b-library-content">
          {selected ? (
            <>
              <div className="b-a-sectionhead">
                <h2>
                  {data?.rows.find((c: any) => c.id === selected)?.title ||
                    title}
                </h2>
                <Link
                  className="b-a-textlink"
                  href={'/btty/cases/' + selected + '?tab=media'}
                >
                  Карточка объекта
                  <BttyIcon name="chevron" />
                </Link>
              </div>
              <CaseAssetsProvider key={selected} caseId={selected}>
                <CaseMedia onDirty={onDirty} />
              </CaseAssetsProvider>
            </>
          ) : (
            <Empty>
              Выберите объект, чтобы открыть его фотографии, видео и версии
              файлов.
            </Empty>
          )}
        </div>
      </div>
    </section>
  );
}
