'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useBttyData } from './api';
import {
  Action,
  dateText,
  Empty,
  Field,
  LoadState,
  Panel,
  platforms,
  Status,
} from './ui';
import { defaultZone, localInput, timeZones, zonedISO } from './time';
import './review-delivery.css';
const NativeCalendar = dynamic(
  () => import('./protected-calendar').then((v) => v.ProtectedBttyCalendar),
  { ssr: false, loading: () => <p role="status">Загрузка календаря Postiz…</p> }
);
export function EditorialCalendar() {
  const [native, setNative] = useState(true),
    [month, setMonth] = useState(() => localInput(new Date()).slice(0, 7)),
    [all, setAll] = useState(false),
    [filter, setFilter] = useState('scheduled'),
    [offset, setOffset] = useState(0),
    [zone, setZone] = useState(defaultZone),
    [grid, setGrid] = useState(false),
    [day, setDay] = useState('');
  let bounds: any = {},
    error = '';
  try {
    if (!all) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
        throw Error('Укажите месяц календаря.');
      const [y, m] = month.split('-').map(Number),
        next =
          m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
      bounds = {
        from: new Date(zonedISO(month + '-01T00:00', zone)).toISOString(),
        to: new Date(zonedISO(next + '-01T00:00', zone)).toISOString(),
      };
    } else new Intl.DateTimeFormat('ru', { timeZone: zone }).format(new Date());
  } catch (e) {
    error = (e as Error).message;
  }
  const params = new URLSearchParams({
      ...bounds,
      filter,
      offset: String(offset),
      limit: '30',
    }),
    state = useBttyData(error ? null : '/calendar?' + params),
    data = error || state.error ? undefined : state.data,
    shown = day
      ? data?.rows.filter(
          (c: any) => localInput(c.scheduledAt, zone).slice(0, 10) === day
        )
      : data?.rows;
  const reset = () => {
    setOffset(0);
    setDay('');
  };
  return (
    <div className="b-stack b-calendar-page">
      <div className="b-row">
        <div>
          <h1>Календарь</h1>
          <p className="b-muted">
            Расписание тестовых отправок и ручные отметки. У каждой команды свой
            часовой пояс.
          </p>
        </div>
        {!native && <Action
          secondary
          disabled={state.loading}
          onClick={() => void state.reload()}
        >
          Обновить расписание
        </Action>}
      </div>
      <div className="b-detail-tabs">
        <Action
          secondary
          aria-pressed={!native}
          onClick={() => setNative(false)}
        >
          Расписание Бэтти
        </Action>
        <Action secondary aria-pressed={native} onClick={() => setNative(true)}>
          Календарь
        </Action>
      </div>
      {native ? (
        <div className="b-native-calendar">
          <NativeCalendar />
        </div>
      ) : (
        <>
          <div className="b-calendar-filters">
            <Field label="Месяц расписания">
              <input
                type="month"
                value={month}
                disabled={all}
                onChange={(e) => {
                  setMonth(e.target.value);
                  reset();
                }}
              />
            </Field>
            <Field label="Показывать команды">
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  reset();
                }}
              >
                <option value="scheduled">Запланированные</option>
                <option value="published">
                  Результаты · тест и ручные отметки
                </option>
                <option value="errors">Требуют проверки</option>
                <option value="all">Все состояния</option>
              </select>
            </Field>
            <Field label="Часовой пояс просмотра">
              <input
                list="calendar-zones"
                value={zone}
                onChange={(e) => {
                  setZone(e.target.value);
                  reset();
                }}
              />
              <datalist id="calendar-zones">
                {timeZones.map((z) => (
                  <option key={z} value={z} />
                ))}
              </datalist>
            </Field>
            <label className="b-checkbox">
              <input
                type="checkbox"
                checked={all}
                onChange={(e) => {
                  setAll(e.target.checked);
                  reset();
                }}
              />
              Все даты
            </label>
          </div>
          <div className="b-row">
            <p className="b-muted">
              Период: {zone}. В карточках указано время команды в её собственном
              поясе.
            </p>
            <div className="b-actions">
              <Action
                secondary
                aria-pressed={!grid}
                onClick={() => setGrid(false)}
              >
                Список
              </Action>
              <Action
                secondary
                aria-pressed={grid}
                disabled={all}
                onClick={() => setGrid(true)}
              >
                Месяц
              </Action>
            </div>
          </div>
          {error && (
            <p role="alert" className="b-alert b-danger">
              {error}
            </p>
          )}
          <LoadState {...state} />
          {data && (
            <p className="b-muted">
              Показано {data.rows.length ? offset + 1 : 0}–
              {offset + data.rows.length} из {data.total}. Сетка месяца отражает
              только эту страницу расписания.
            </p>
          )}
          {grid && !all && data && (
            <MonthGrid
              month={month}
              zone={zone}
              rows={data.rows}
              selected={day}
              choose={setDay}
            />
          )}
          {day && (
            <div className="b-row">
              <strong>{day} · события текущей страницы</strong>
              <Action secondary onClick={() => setDay('')}>
                Показать всю страницу
              </Action>
            </div>
          )}
          <div className="b-stack">
            {shown?.map((c: any) => (
              <Panel key={c.id} className="b-schedule-card">
                <div className="b-row">
                  <h3>
                    {c.publication.contentItem?.title ||
                      c.publication.case?.title ||
                      c.revision.title}
                  </h3>
                  <Status group="delivery" value={c.status} />
                </div>
                <p>
                  {platforms[c.platformKey] || c.platformKey} ·{' '}
                  {c.revision.title || 'Без заголовка'} · редакция{' '}
                  {c.revision.number}
                </p>
                <p>
                  <strong>{dateText(c.scheduledAt, c.timeZone)}</strong> ·{' '}
                  {c.timeZone}
                </p>
                {c.timeZone !== zone && (
                  <p className="b-muted">
                    В поясе просмотра: {dateText(c.scheduledAt, zone)} · {zone}
                  </p>
                )}
                <p className="b-muted">
                  {c.mode === 'FAKE'
                    ? 'Тестовый провайдер · не реальная публикация'
                    : 'Ручная отметка пользователя'}
                </p>
                {c.status === 'UNKNOWN' && (
                  <p className="b-alert">
                    Результат неизвестен. Сначала нужна сверка; слепой повтор
                    запрещён.
                  </p>
                )}
                <Link
                  className="b-a-textlink"
                  href={
                    c.caseId
                      ? '/btty/review?case=' +
                        c.caseId +
                        '&publication=' +
                        c.publicationId
                      : '/btty/content/' + c.publication.contentItemId
                  }
                >
                  Открыть материал и журнал ↗
                </Link>
              </Panel>
            ))}
          </div>
          {shown?.length === 0 && (
            <Empty>
              В выбранном периоде или дне команд нет. Измените фильтр или
              задайте расписание в разделе согласования.
            </Empty>
          )}
          {data && (
            <div className="b-row">
              <Action
                secondary
                disabled={!offset || state.loading}
                onClick={() => {
                  setOffset(Math.max(0, offset - 30));
                  setDay('');
                }}
              >
                Предыдущие
              </Action>
              <span>Всего: {data.total}</span>
              <Action
                secondary
                disabled={offset + 30 >= data.total || state.loading}
                onClick={() => {
                  setOffset(offset + 30);
                  setDay('');
                }}
              >
                Далее
              </Action>
            </div>
          )}
        </>
      )}
    </div>
  );
}
export function MonthGrid({
  month,
  zone,
  rows,
  selected,
  choose,
}: {
  month: string;
  zone: string;
  rows: any[];
  selected: string;
  choose: (day: string) => void;
}) {
  const [y, m] = month.split('-').map(Number),
    start = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7,
    days = new Date(Date.UTC(y, m, 0)).getUTCDate(),
    length = Math.ceil((start + days) / 7) * 7;
  return (
    <div
      className="b-month-grid"
      role="group"
      aria-label="Сетка месяца текущей страницы"
    >
      {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
        <span className="b-muted" key={d}>
          {d}
        </span>
      ))}
      {Array.from({ length }, (_, i) => {
        const n = i - start + 1;
        if (n < 1 || n > days) return <span key={i} />;
        const date = month + '-' + String(n).padStart(2, '0'),
          items = rows.filter(
            (c) => localInput(c.scheduledAt, zone).slice(0, 10) === date
          );
        return (
          <button
            key={i}
            type="button"
            disabled={!items.length}
            aria-pressed={selected === date}
            aria-label={date + ' · событий ' + items.length}
            onClick={() => choose(date)}
          >
            <strong>{n}</strong>
            <span>{items.length ? items.length + ' событий' : '—'}</span>
          </button>
        );
      })}
    </div>
  );
}
export function Channels() {
  const state = useBttyData('/platforms'),
    data = state.error ? undefined : state.data;
  return (
    <div className="b-stack">
      <div>
        <h1>Каналы</h1>
        <p className="b-muted">
          Материалы для площадок доступны без подключённого аккаунта.
        </p>
      </div>
      <p className="b-alert">
        Реальные провайдеры заблокированы. Доступны тестовый провайдер и
        подтверждение ручной публикации. Подключать реальные аккаунты пока не
        нужно.
      </p>
      <Panel title="WordPress · основная статья">
        <p>
          Одна каноническая статья — источник содержания объекта. Подключение
          WordPress для редактирования не требуется.
        </p>
        <Link className="b-a-textlink" href="/btty/cases">
          Открыть контент →
        </Link>
      </Panel>
      <LoadState {...state} />
      <div className="b-channel-grid">
        {data?.map((p: any) => (
          <Panel key={p.key} title={platforms[p.key] || p.key}>
            <p className="b-muted">
              Черновики, согласование и медиа без подключения аккаунта.
            </p>
            <p>
              Форматы:{' '}
              {p.formats
                .map(
                  (f: any) =>
                    ((
                      {
                        post: 'Публикация',
                        short_video: 'Короткое видео',
                        article: 'Статья',
                      } as Record<string, string>
                    )[typeof f === 'string' ? f : f.key] ||
                    (typeof f === 'string' ? f : f.key))
                )
                .join(', ')}
            </p>
          </Panel>
        ))}
      </div>
      <Panel title="Подключения Postiz">
        <p>
          Статус существующих подключений доступен в штатном разделе. Его
          открытие не разрешает внешнюю отправку.
        </p>
        <Link className="b-a-textlink" href="/launches">
          Просмотреть подключения в Postiz ↗
        </Link>
      </Panel>
    </div>
  );
}
