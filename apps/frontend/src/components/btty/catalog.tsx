'use client';
import './case-pages.css';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBtty, useBttyData } from './api';
import { Action, dateText, Empty, LoadState, WriteOnly } from './ui';
import { BttyIcon } from './icons';
import { Dialog } from './dialog';
import { CreateCase } from './create-case';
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
    { busy, role } = useBtty();
  const [q, setQ] = useState(''),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [sort, setSort] = useState('updated'),
    [offset, setOffset] = useState(0),
    [creating, setCreating] = useState(false),
    [createDirty, setCreateDirty] = useState(false);
  const onDirty = useCallback((v: boolean) => setCreateDirty(v), []);
  useEffect(() => {
    const u = new URL(window.location.href);
    setCreating(u.searchParams.get('new') === '1');
    const f = u.searchParams.get('filter');
    if (filters.some((x) => x[0] === f)) setFilter(f!);
  }, []);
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
    state = useBttyData('/catalog/cases?' + params),
    data = state.error ? undefined : state.data;
  const close = () => {
    if (
      !busy &&
      (!createDirty ||
        window.confirm(
          'Есть несохранённые изменения. Закрыть создание объекта?'
        ))
    )
      setCreating(false);
  };
  return (
    <section className="b-a-page">
      <header className="b-a-pagehead">
        <div>
          <h1>Контент</h1>
          <p>От исходных материалов до опубликованной истории.</p>
        </div>
        <WriteOnly>
          <button
            className="b-a-button primary b-create-object"
            onClick={() => setCreating(true)}
          >
            Создать
          </button>
        </WriteOnly>
      </header>
      {creating && ['ADMIN', 'SUPERADMIN'].includes(role) && (
        <Dialog title="Новый объект" close={close} busy={busy}>
          <CreateCase
            onDirty={onDirty}
            done={(id) => router.push('/btty/cases/' + id)}
          />
        </Dialog>
      )}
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
          <option value="workDate">Дата работ · новые</option>
        </select>
        {data && <span className="b-a-muted">Найдено: {data.total}</span>}
      </div>
      <LoadState {...state} />
      {data && (
        <>
          <section className="b-a-surface">
            <table className="b-a-case-table">
              <thead>
                <tr>
                  <th>Название и адрес</th>
                  <th>Дата работ</th>
                  <th>Материалы</th>
                  <th>Состояние материалов</th>
                  <th className="b-a-updated">Изменён</th>
                  <th>
                    <span className="b-a-sr">Переход</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((c: any) => (
                  <tr key={c.id}>
                    <td>
                      <Link
                        className="b-a-case-title"
                        href={'/btty/cases/' + c.id}
                      >
                        <span className="b-a-object-icon">
                          <BttyIcon name="cases" />
                        </span>
                        <span>
                          <strong>{c.title}</strong>
                          <small>{c.address || 'Адрес не указан'}</small>
                        </span>
                      </Link>
                    </td>
                    <td data-label="Работы">
                      {dateText(c.workDate?.slice(0, 10))}
                    </td>
                    <td data-label="Материалы">
                      <span>Материалов: {c.publications}</span>
                      <small className="b-a-table-note">
                        Статья и публикации
                      </small>
                    </td>
                    <td data-label="Внимание">
                      <span
                        className={
                          'b-a-tag ' + (c.attention ? 'amber' : 'green')
                        }
                      >
                        {c.attention
                          ? 'Требуют внимания: ' + c.attention
                          : 'Без замечаний'}
                      </span>
                    </td>
                    <td className="b-a-updated">
                      {dateText(c.lastActivityAt || c.updatedAt)}
                    </td>
                    <td className="b-a-open">
                      <Link
                        href={'/btty/cases/' + c.id}
                        className="b-a-icon-button"
                        aria-label={'Открыть объект: ' + c.title}
                      >
                        <BttyIcon name="chevron" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.rows.length && (
              <div className="b-a-pad">
                <Empty>
                  Ничего не найдено. Измените фильтры или создайте объект.
                </Empty>
              </div>
            )}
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
