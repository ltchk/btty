'use client';
import './case-pages.css';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useBtty, useBttyData } from './api';
import { Action, LoadState } from './ui';
import { BttyIcon } from './icons';
import { CreateControl, MaterialCard } from './home';
import type { Material } from './home';
const filters = [
  ['all', 'Все состояния'],
  ['attention', 'Требуют внимания'],
  ['draft', 'Есть черновики'],
  ['review', 'На согласовании'],
  ['scheduled', 'Есть расписание'],
  ['published', 'Есть результаты'],
  ['errors', 'Ошибки отправки'],
];
export function Catalog() {
  const router = useRouter(),
    { role } = useBtty();
  const [q, setQ] = useState(''),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [sort, setSort] = useState('updated'),
    [offset, setOffset] = useState(0);
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get('new') === '1' && ['ADMIN', 'SUPERADMIN'].includes(role)) {
      router.replace('/btty/content/new?format=post');
      return;
    }
    const f = u.searchParams.get('filter');
    if (filters.some((x) => x[0] === f)) setFilter(f!);
  }, [role, router]);
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q);
      setOffset(0);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const params = new URLSearchParams({
      q: search,
      filter,
      sort,
      offset: String(offset),
      limit: '20',
      direction: sort === 'title' ? 'asc' : 'desc',
    }),
    state = useBttyData<{ rows: Material[]; total: number }>('/catalog/materials?' + params),
    data = state.error ? undefined : state.data;
  return (
    <section className="b-a-page">
      <header className="b-a-pagehead">
        <div>
          <h1>Контент</h1>
          <p>От исходных материалов до опубликованной истории.</p>
        </div>
        <CreateControl />
      </header>
      <div className="b-a-filterbar">
        <label className="b-a-search">
          <BttyIcon name="search" />
          <input
            type="search"
            aria-label="Поиск по названию или адресу"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Название или адрес"
          />
        </label>
        <select
          aria-label="Состояние объекта"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setOffset(0);
          }}
        >
          {filters.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
        <select
          aria-label="Сортировка"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setOffset(0);
          }}
        >
          <option value="updated">Недавно изменённые</option>
          <option value="title">Название · А–Я</option>
        </select>
        {data && <span className="b-a-muted">Найдено: {data.total}</span>}
      </div>
      <LoadState {...state} />
      {data && (
        <>
          <section className="b-home-grid" aria-label="Материалы">
            {data.rows.map((material) => (
              <MaterialCard key={material.id} material={material} />
            ))}
          </section>
          <div className="b-a-pagination">
            <Action
              secondary
              disabled={offset === 0 || state.loading}
              onClick={() => setOffset(Math.max(0, offset - 20))}
            >
              Назад
            </Action>
            <span>
              {data.total ? offset + 1 : 0}–{Math.min(offset + 20, data.total)}{' '}
              из {data.total}
            </span>
            <Action
              secondary
              disabled={offset + 20 >= data.total || state.loading}
              onClick={() => setOffset(offset + 20)}
            >
              Далее
            </Action>
          </div>
        </>
      )}
    </section>
  );
}
