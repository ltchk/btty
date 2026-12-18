'use client';
import './case-pages.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBtty, useBttyData } from './api';
import { Action, dateText, Empty, Field, LoadState, WriteOnly } from './ui';
import { BttyIcon, BttyIconName } from './icons';
import { Dialog } from './dialog';
import { useUnsaved } from './unsaved';
const filters = [
  ['all', 'Все состояния'],
  ['attention', 'Требуют внимания'],
  ['draft', 'Есть черновики'],
  ['review', 'На согласовании'],
  ['scheduled', 'Есть расписание'],
  ['published', 'Есть результаты'],
  ['errors', 'Ошибки отправки'],
];
export function Overview() {
  const state = useBttyData('/workspace'),
    data = state.error ? undefined : state.data;
  const metrics: [string, number, string, BttyIconName][] = data
    ? [
        ['Объекты', data.counts.cases, '/btty/cases', 'cases'],
        ['Черновики', data.counts.drafts, '/btty/cases?filter=draft', 'edit'],
        [
          'Нужна актуализация',
          data.counts.stale,
          '/btty/cases?filter=attention',
          'history',
        ],
        ['На согласовании', data.counts.review, '/btty/review', 'review'],
      ]
    : [];
  const current = data?.recent?.[0];
  return (
    <section className="b-a-page">
      <header className="b-a-pagehead">
        <div>
          <h1>Редакционный день</h1>
          <p>Одна основная статья объединяет все материалы объекта.</p>
        </div>
        <WriteOnly>
          <Link className="b-a-button primary" href="/btty/cases?new=1">
            <BttyIcon name="plus" />
            Создать объект
          </Link>
        </WriteOnly>
      </header>
      <LoadState {...state} />
      {data && (
        <>
          <div className="b-a-stats">
            {metrics.map(([label, count, href, icon]) => (
              <Link className="b-a-surface b-a-stat" href={href} key={label}>
                <span>
                  {label}
                  <BttyIcon name={icon} />
                </span>
                <strong>{count}</strong>
                <small>
                  {label === 'Объекты'
                    ? 'В рабочем пространстве'
                    : 'Материалы редакции'}
                </small>
              </Link>
            ))}
          </div>
          <div className="b-a-dashboard">
            <div className="b-a-stack">
              <section className="b-a-surface">
                <div className="b-a-sectionhead">
                  <h2>Продолжить работу</h2>
                  <span className="b-a-tag blue">Основная статья</span>
                </div>
                {current ? (
                  <div className="b-a-feature">
                    <div className="b-a-feature-icon">
                      <BttyIcon name="leaf" />
                    </div>
                    <div>
                      <span className="b-a-eyebrow">
                        Последний изменённый объект
                      </span>
                      <h2>{current.title}</h2>
                      <p>{current.address || 'Адрес не указан'}</p>
                      <Link
                        className="b-a-button primary"
                        href={'/btty/cases/' + current.id + '?tab=article'}
                      >
                        <BttyIcon name="edit" />
                        Открыть основную статью
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="b-a-pad">
                    <Empty>Объектов пока нет. Создайте первый кейс.</Empty>
                  </div>
                )}
              </section>
              <section className="b-a-surface">
                <div className="b-a-sectionhead">
                  <h2>Последние объекты</h2>
                  <Link className="b-a-textlink" href="/btty/cases">
                    Все объекты <BttyIcon name="chevron" />
                  </Link>
                </div>
                {data.recent.map((c: any) => (
                  <Link
                    className="b-a-listrow"
                    href={'/btty/cases/' + c.id}
                    key={c.id}
                  >
                    <span className="b-a-object-icon">
                      <BttyIcon name="cases" />
                    </span>
                    <div>
                      <h3>{c.title}</h3>
                      <p>{c.address || 'Адрес не указан'}</p>
                      <small>{dateText(c.lastActivityAt || c.updatedAt)}</small>
                    </div>
                    <BttyIcon name="chevron" />
                  </Link>
                ))}
              </section>
            </div>
            <aside className="b-a-stack">
              <section className="b-a-surface">
                <div className="b-a-sectionhead">
                  <h2>Требуют внимания</h2>
                </div>
                <Link
                  className="b-a-attention"
                  href="/btty/cases?filter=attention"
                >
                  <BttyIcon name="history" />
                  <div>
                    <strong>Актуальность публикаций</strong>
                    <p>
                      {data.counts.stale} требуют проверки после изменений
                      статьи
                    </p>
                  </div>
                </Link>
                <Link className="b-a-attention" href="/btty/review">
                  <BttyIcon name="review" />
                  <div>
                    <strong>Проверка материалов</strong>
                    <p>{data.counts.review} на согласовании</p>
                  </div>
                </Link>
                <Link
                  className="b-a-attention"
                  href="/btty/cases?filter=errors"
                >
                  <BttyIcon name="info" />
                  <div>
                    <strong>Результаты отправки</strong>
                    <p>{data.counts.errors} требуют проверки</p>
                  </div>
                </Link>
              </section>
              <section className="b-a-surface">
                <div className="b-a-sectionhead">
                  <h2>Расписание и результаты</h2>
                </div>
                <div className="b-a-results">
                  <Link href="/btty/calendar">
                    <span>Запланировано · тест</span>
                    <strong>{data.counts.scheduled}</strong>
                  </Link>
                  <Link href="/btty/cases?filter=published">
                    <span>Опубликовано вручную</span>
                    <strong>{data.counts.manualPublished}</strong>
                  </Link>
                  <Link href="/btty/cases?filter=published">
                    <span>Тестовые отправки</span>
                    <strong>{data.counts.testPublished}</strong>
                  </Link>
                </div>
                <p className="b-a-footnote">
                  Тестовый провайдер не публикует материалы в социальных сетях.
                </p>
              </section>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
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
          <h1>Объекты</h1>
          <p>От исходных материалов до опубликованной истории.</p>
        </div>
        <WriteOnly>
          <button
            className="b-a-button primary"
            onClick={() => setCreating(true)}
          >
            <BttyIcon name="plus" />
            Создать объект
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
function CreateCase({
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
          Создать объект
        </Action>
      </form>
    </div>
  );
}
