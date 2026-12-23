'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {DNDProvider} from '@gitroom/frontend/components/launches/helpers/dnd.provider';
import { Calendar } from '@gitroom/frontend/components/launches/calendar';
import { CalendarContext } from '@gitroom/frontend/components/launches/calendar.context';
import { ProtectedCalendar } from '@gitroom/frontend/components/launches/calendar.protected';
import { inTimezone, newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { useBtty, useBttyData } from './api';
import { Action, Field, LoadState } from './ui';
import { Dialog } from './dialog';
import { defaultZone, localInput, timeZones, zonedISO } from './time';
import { ScheduleTime, resolveScheduleTime } from './schedule-time';
import './protected-calendar.css';
import { BttyNativeLocale } from './native-locale';
import { BttyIcon } from './icons';
export function ProtectedBttyCalendar() {
  const router = useRouter(),
    { request, run, busy, role } = useBtty(),
    [date, setDate] = useState(() => newDayjs().format('YYYY-MM-DD')),
    [display, setDisplay] = useState<'month' | 'week' | 'day' | 'list'>('month'),
    [zone, setZone] = useState(defaultZone),
    [moving, setMoving] = useState<any>(),
    [clock, setClock] = useState(() => newDayjs());
  useEffect(() => {
    const timer = setInterval(() => setClock(newDayjs()), 60000);
    return () => clearInterval(timer);
  }, []);
  const range=display==='list'?'month':display;
  useEffect(()=>{if(window.matchMedia('(max-width:720px)').matches)setDisplay('list');},[]);
  const start = newDayjs(date).startOf(
      range === 'week' ? 'isoWeek' : range
    ),
    end = newDayjs(date).endOf(range === 'week' ? 'isoWeek' : range),
    params = new URLSearchParams({
      filter: 'all',
      from: new Date(
        zonedISO(start.format('YYYY-MM-DD') + 'T00:00', zone)
      ).toISOString(),
      to: new Date(
        zonedISO(end.add(1, 'day').format('YYYY-MM-DD') + 'T00:00', zone)
      ).toISOString(),
      limit: '100',
    }),
    state = useBttyData('/calendar?' + params),
    rows = state.data?.rows || [];
  const posts = useMemo(
    () =>
      rows.map((c: any) => ({
        id: c.id,
        group: c.contentItemId,
        content:
          c.revision.title || c.publication.contentItem.title || 'Без названия',
        publishDate: c.scheduledAt,
        state:
          c.status === 'SENT' || c.status === 'MANUAL_RECORDED'
            ? 'PUBLISHED'
            : c.status === 'READY'
            ? 'QUEUE'
            : 'ERROR',
        image: '[]',
        tags: [] as any[],
        integration: {
          ...c.publication.integration,
          id: c.publication.integration?.id || c.publicationId,
          providerIdentifier: c.platformKey,
          name: c.publication.integration?.name || c.platformKey,
        },
        bttyCommand: c,
      })),
    [state.data]
  );
  const open = async (post: any, duplicate = false) => {
    const c = post.bttyCommand,
      owner = c.contentItemId || c.publication.contentItemId;
    if (duplicate) {
      await run(async () => {
        const item = await request('/content/' + owner),
          copy = await request(
            '/content/' + owner + '/duplicate',
            'POST',
            { expectedVersion: item.version },
            crypto.randomUUID()
          );
        router.push(
          copy.type === 'ARTICLE'
            ? '/btty/cases/' + copy.id
            : '/btty/content/' + copy.id
        );
      }, 'Создан черновик без прежних согласований и отправок');
      return;
    }
    router.push(
      c.caseId
        ? '/btty/cases/' + c.caseId + '?tab=review'
        : '/btty/content/' + owner
    );
  };
  const actions = {
    timeZone: zone,
    readonly: !['ADMIN', 'SUPERADMIN'].includes(role),
    open,
    create: () => router.push('/btty/content/new?format=post'),
    move: async (post: any, day: any) => {
      if (
        !['ADMIN', 'SUPERADMIN'].includes(role) ||
        post.bttyCommand.status !== 'READY'
      )
        return;
      setMoving({
        command: post.bttyCommand,
        at:
          day.format('YYYY-MM-DD') +
          'T' +
          localInput(post.bttyCommand.scheduledAt, zone).slice(11),
      });
    },
    cancel: async (post: any) => {
      if (!window.confirm('Отменить запланированную тестовую отправку?'))
        return;
      await run(async () => {
        const c = post.bttyCommand;
        await request('/dispatch/' + c.id + '/cancel', 'POST', {
          expectedVersion: c.version,
          key: crypto.randomUUID(),
        });
        await state.reload();
      }, 'Тестовая отправка отменена');
    },
  };
  const value: any = {
    startDate: start.format('YYYY-MM-DD'),
    endDate: end.format('YYYY-MM-DD'),
    loading: state.loading,
    posts,
    postDates: new Map(
      posts.map((p: any) => [p, inTimezone(p.publishDate,zone)])
    ),
    display,
    integrations: posts.map((p: any) => ({
      ...p.integration,
      identifier: p.integration.providerIdentifier,
      time: [],
    })),
    sets: [],
    comments: [],
    signature: null,
    currentHour: inTimezone(clock,zone).startOf('hour'),
    reloadCalendarView: state.reload,
    changeDate: () => {},
    listPosts: posts,
    listPage: 0,
    listTotalPages: 1,
    setListPage: () => {},
    listState: 'all',
    setListState: () => {},
    selectedChannels: null,
    setSelectedChannels: () => {},
    setFilters: () => {},
    customer: null,
    trendings: [],
  };
  return (
    <BttyNativeLocale><div className="b-stack">
      <div className="b-calendar-toolbar" aria-label="Управление календарём">
        <div className="b-calendar-navigation">
        <Action
          secondary aria-label="Предыдущий период" title="Предыдущий период" className="b-calendar-arrow b-calendar-previous"
          onClick={() =>
            setDate(start.subtract(1, range).format('YYYY-MM-DD'))
          }
        >
          <BttyIcon name="chevron" />
        </Action>
        <Field label="Дата">
          <input
            type="date"
            value={date}
            onChange={(e) => {if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value))setDate(e.target.value);}}
          />
        </Field>
        <Action
          secondary aria-label="Следующий период" title="Следующий период" className="b-calendar-arrow"
          onClick={() => setDate(start.add(1, range).format('YYYY-MM-DD'))}
        >
          <BttyIcon name="chevron" />
        </Action>
        <Action secondary onClick={() => setDate(inTimezone(clock,zone).format('YYYY-MM-DD'))}>Сегодня</Action>
        </div>
        <Field label="Вид">
          <select
            value={display}
            onChange={(e) => setDisplay(e.target.value as any)}
          >
            <option value="month">Месяц</option>
            <option value="week">Неделя</option>
            <option value="day">День</option><option value="list">Список</option>
          </select>
        </Field>
        <Field label="Часовой пояс">
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            {Array.from(new Set([zone, ...timeZones])).map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </Field>
      </div>
      <LoadState {...state} />
      {state.data?.total > 100 && (
        <p role="status">
          Показаны первые 100 событий. Выберите неделю или день для полного
          списка.
        </p>
      )}
      <ProtectedCalendar.Provider value={actions}>
        <CalendarContext.Provider value={value}>
          <DNDProvider>
            <div className="b-protected-calendar" data-view={display}>
              <Calendar />
            </div>
          </DNDProvider>
        </CalendarContext.Provider>
      </ProtectedCalendar.Provider>
      {moving && (
        <Dialog
          title="Перенести тестовую отправку"
          close={() => setMoving(undefined)}
          busy={busy}
        >
          <div className="b-a-dialog-body b-stack">
            <Field label={'Новое время · ' + zone}>
              <ScheduleTime
                value={moving.at}
                zone={zone}
                resolved={moving.resolved}
                onChange={(at, resolved) =>
                  setMoving({ ...moving, at, resolved })
                }
              />
            </Field>
            <Action
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await request(
                    '/dispatch/' + moving.command.id + '/reschedule',
                    'POST',
                    {
                      expectedVersion: moving.command.version,
                      key: crypto.randomUUID(),
                      at: resolveScheduleTime(moving.at, zone, moving.resolved),
                      timeZone: zone,
                    }
                  );
                  setMoving(undefined);
                  await state.reload();
                }, 'Расписание изменено')
              }
            >
              Подтвердить перенос
            </Action>
          </div>
        </Dialog>
      )}
    </div></BttyNativeLocale>
  );
}
