'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBtty, useBttyData } from './api';
import {
  Action,
  dateText,
  Empty,
  Field,
  LoadState,
  Panel,
  WriteOnly,
} from './ui';
const filters = [
  ['all', 'Все объекты'],
  ['attention', 'Требуют внимания'],
  ['draft', 'Есть черновики'],
  ['review', 'На согласовании'],
  ['scheduled', 'Есть расписание'],
  ['published', 'Есть результаты'],
  ['errors', 'Ошибки отправки'],
];
export function Overview() {
  const state = useBttyData('/workspace'),
    { data } = state;
  const cards = data
    ? [
        ['Объекты', data.counts.cases, '/btty/cases'],
        ['Черновики', data.counts.drafts, '/btty/cases?filter=draft'],
        [
          'Нужна актуализация',
          data.counts.stale,
          '/btty/cases?filter=attention',
        ],
        ['На согласовании', data.counts.review, '/btty/review'],
        ['Запланировано · тест', data.counts.scheduled, '/btty/calendar'],
        [
          'Опубликовано вручную',
          data.counts.manualPublished,
          '/btty/cases?filter=published',
        ],
        [
          'Тестовые отправки',
          data.counts.testPublished,
          '/btty/cases?filter=published',
        ],
        [
          'Требуют проверки отправки',
          data.counts.errors,
          '/btty/cases?filter=errors',
        ],
      ]
    : [];
  return (
    <>
      <div className="b-row">
        <div>
          <h1>Рабочий обзор</h1>
          <p className="b-muted">
            Начните с объекта — основная статья объединяет все материалы.
          </p>
        </div>
        <Link className="b-link" href="/btty/cases?new=1">
          Создать объект +
        </Link>
      </div>
      <LoadState {...state} />
      {data && (
        <>
          <div className="b-grid" style={{ marginTop: 24 }}>
            {cards.map(([label, count, href]) => (
              <Link className="b-panel" key={label} href={href}>
                <span className="b-stat">{count}</span>
                <span>{label}</span>
              </Link>
            ))}
          </div>
          <Panel title="Последние изменения">
            {data.recent.length ? (
              data.recent.map((c: any) => (
                <Link
                  className="b-case"
                  key={c.id}
                  href={'/btty/cases/' + c.id}
                >
                  <div className="b-row">
                    <h3>{c.title}</h3>
                    <span className="b-muted">
                      {dateText(c.lastActivityAt || c.updatedAt)}
                    </span>
                  </div>
                  <p className="b-muted">{c.address || 'Адрес не указан'}</p>
                </Link>
              ))
            ) : (
              <Empty>Объектов пока нет. Создайте первый кейс.</Empty>
            )}
          </Panel>
          <p className="b-muted">
            Счётчики относятся к текущему рабочему пространству. Тестовые
            отправки не являются публикациями в социальных сетях.
          </p>
        </>
      )}
    </>
  );
}
export function Catalog() {
  const router = useRouter();
  const [q, setQ] = useState(''),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [sort, setSort] = useState('updated'),
    [offset, setOffset] = useState(0),
    [creating, setCreating] = useState(false);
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
    { data } = state;
  return (
    <>
      <div className="b-row">
        <div>
          <h1>Объекты и кейсы</h1>
          <p className="b-muted">
            Исходные материалы, одна основная статья и её публикации.
          </p>
        </div>
        <WriteOnly>
          <Action onClick={() => setCreating(!creating)}>
            {creating ? 'Закрыть форму' : 'Создать объект'}
          </Action>
        </WriteOnly>
      </div>
      {creating && (
        <CreateCase done={(id) => router.push('/btty/cases/' + id)} />
      )}
      <div className="b-grid" style={{ margin: '24px 0' }}>
        <Field label="Поиск по названию или адресу">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Название или адрес"
          />
        </Field>
        <Field label="Состояние объекта">
          <select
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
        </Field>
        <Field label="Сортировка">
          <select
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
        </Field>
      </div>
      <LoadState {...state} />
      {data && (
        <>
          <p className="b-muted">Найдено объектов: {data.total}</p>
          <div className="b-stack" style={{ margin: '16px 0' }}>
            {data.rows.map((c: any) => (
              <Link className="b-case" key={c.id} href={'/btty/cases/' + c.id}>
                <div className="b-row">
                  <h2 style={{ margin: 0 }}>{c.title}</h2>
                  <span className="b-badge">
                    {c.attention ? 'Требует внимания' : 'Материалы в работе'}
                  </span>
                </div>
                <p style={{ margin: '12px 0' }}>
                  {c.address || 'Адрес не указан'}
                </p>
                <div className="b-row b-muted">
                  <span>Работы: {dateText(c.workDate?.slice(0, 10))}</span>
                  <span>
                    Материалов: {c.publications} · Требуют внимания:{' '}
                    {c.attention}
                  </span>
                  <span>
                    Изменён: {dateText(c.lastActivityAt || c.updatedAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
          {!data.rows.length && (
            <Empty>
              Ничего не найдено. Измените фильтры или создайте объект.
            </Empty>
          )}
          <div className="b-row">
            <Action
              secondary
              disabled={offset === 0 || state.loading}
              onClick={() => setOffset(Math.max(0, offset - 20))}
            >
              Назад
            </Action>
            <span className="b-muted">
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
    </>
  );
}
function CreateCase({ done }: { done: (id: string) => void }) {
  const { run, request, busy } = useBtty();
  const [title, setTitle] = useState(''),
    [address, setAddress] = useState(''),
    [date, setDate] = useState('');
  const key = useRef('');
  useEffect(() => {
    key.current = crypto.randomUUID();
  }, [title, address, date]);
  return (
    <Panel title="Новый объект">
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
        <Action type="submit" loading={busy} disabled={!title.trim()}>
          Создать объект
        </Action>
      </form>
    </Panel>
  );
}
