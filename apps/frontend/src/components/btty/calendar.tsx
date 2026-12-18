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
import { defaultZone, localInput, zonedISO } from './time';
const NativeCalendar = dynamic(
  () =>
    import('@gitroom/frontend/components/launches/launches.component').then(
      (v) => v.LaunchesComponent
    ),
  { ssr: false, loading: () => <p role="status">Загрузка календаря Postiz…</p> }
);
export function EditorialCalendar() {
  const [native, setNative] = useState(false),
    [month, setMonth] = useState(() => localInput(new Date()).slice(0, 7)),
    [all, setAll] = useState(false),
    [filter, setFilter] = useState('scheduled'),
    [offset, setOffset] = useState(0);
  const zone = defaultZone();
  let bounds: any = {},
    error = '';
  try {
    if (!all) {
      const [y, m] = month.split('-').map(Number),
        nextMonth =
          m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
      bounds = {
        from: new Date(zonedISO(month + '-01T00:00', zone)).toISOString(),
        to: new Date(zonedISO(nextMonth + '-01T00:00', zone)).toISOString(),
      };
    }
  } catch {
    error = 'Укажите месяц календаря.';
  }
  const params = new URLSearchParams({
      ...bounds,
      filter,
      offset: String(offset),
      limit: '30',
    }),
    state = useBttyData(error ? null : '/calendar?' + params);
  return (
    <>
      <h1>Календарь и расписание</h1>
      <p className="b-muted">
        Расписание Бэтти не создаёт штатные Postiz Posts и не обходит
        согласование. Календарь Postiz сохранён отдельной вкладкой.
      </p>
      <div className="b-detail-tabs">
        <Action
          secondary
          aria-pressed={!native}
          onClick={() => setNative(false)}
        >
          Расписание Бэтти
        </Action>
        <Action secondary aria-pressed={native} onClick={() => setNative(true)}>
          Календарь Postiz
        </Action>
        <Link className="b-link" href="/launches">
          Открыть Postiz отдельно ↗
        </Link>
      </div>
      {native ? (
        <div className="b-native-calendar">
          <NativeCalendar />
        </div>
      ) : (
        <>
          <div className="b-grid" style={{ marginBottom: 24 }}>
            <Field label="Месяц расписания">
              <input
                type="month"
                value={month}
                disabled={all}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setOffset(0);
                }}
              />
            </Field>
            <Field label="Показывать команды">
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setOffset(0);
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
            <label className="b-checkbox">
              <input
                type="checkbox"
                checked={all}
                onChange={(e) => {
                  setAll(e.target.checked);
                  setOffset(0);
                }}
              />
              Все даты
            </label>
          </div>
          <p className="b-muted">
            Период календаря: {zone}. У каждой команды сохраняется собственный
            пояс.
          </p>
          {error && <p className="b-alert b-danger">{error}</p>}
          <LoadState {...state} />
          {state.data?.rows.map((c: any) => (
            <Panel key={c.id}>
              <div className="b-row">
                <h3>{c.publication.case.title}</h3>
                <Status group="delivery" value={c.status} />
              </div>
              <p>
                {platforms[c.platformKey] || c.platformKey} ·{' '}
                {c.revision.title || 'Без заголовка'} · редакция{' '}
                {c.revision.number}
              </p>
              <p>
                {dateText(c.scheduledAt, c.timeZone)} · {c.timeZone}
              </p>
              <p className="b-muted">
                {c.mode === 'FAKE'
                  ? 'Тестовый провайдер · не реальная публикация'
                  : 'Ручная отметка пользователя'}
              </p>
              <Link className="b-link" href={'/btty/review?case=' + c.caseId}>
                Открыть управление и журнал ↗
              </Link>
            </Panel>
          ))}
          {state.data?.rows.length === 0 && (
            <Empty>
              В выбранном периоде команд нет. Включите «Все даты» или задайте
              расписание в разделе согласования.
            </Empty>
          )}
          {state.data && (
            <div className="b-row">
              <Action
                secondary
                disabled={!offset}
                onClick={() => setOffset(Math.max(0, offset - 30))}
              >
                Предыдущие
              </Action>
              <span>Всего: {state.data.total}</span>
              <Action
                secondary
                disabled={offset + 30 >= state.data.total}
                onClick={() => setOffset(offset + 30)}
              >
                Далее
              </Action>
            </div>
          )}
        </>
      )}
    </>
  );
}
export function Channels() {
  const state = useBttyData('/platforms');
  return (
    <>
      <h1>Каналы и способы публикации</h1>
      <p className="b-alert">
        Реальные провайдеры остаются заблокированными. На этом этапе доступны
        черновики без аккаунтов, тестовый провайдер и ручная отметка.
      </p>
      <Panel title="WordPress · основная статья">
        <p>
          Каноническая статья существует внутри объекта независимо от
          подключения WordPress. Её редактирование — главное действие в Бэтти.
        </p>
      </Panel>
      <LoadState {...state} />
      <div className="b-grid">
        {state.data?.map((p: any) => (
          <Panel key={p.key} title={platforms[p.key] || p.key}>
            <p className="b-muted">
              Материалы и редакции доступны без подключения аккаунта.
            </p>
            <p>Форматов: {p.formats.length}</p>
          </Panel>
        ))}
      </div>
      <Panel title="Существующие подключения Postiz">
        <p>
          Штатные функции управления каналами сохранены в Postiz. Просмотр не
          разрешает внешнюю отправку. Реальные аккаунты сейчас не подключаем.
        </p>
        <Link className="b-link" href="/launches">
          Просмотреть подключения в Postiz ↗
        </Link>
      </Panel>
    </>
  );
}
