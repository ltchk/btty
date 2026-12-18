'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import Link from 'next/link';
import { useBtty, useBttyData } from './api';
import {
  Action,
  dateText,
  Empty,
  Field,
  LoadState,
  Panel,
  platforms,
  Status,
  freshnessState,
  WriteOnly,
} from './ui';
import { Dialog } from './dialog';
import { RichPreview } from './content';
import { defaultZone, localInput, timeZones, zonedISO } from './time';
import { DeliveryJournal, TargetControl } from './delivery';
import { formatLabels } from './publications';
export const reviewActions: Record<string, string> = {
  SUBMIT: 'Передать на согласование',
  APPROVE: 'Одобрить',
  RETURN: 'Вернуть на доработку',
  REVOKE: 'Отозвать одобрение',
  DISPATCH_NOW: 'Тестовая отправка сейчас',
  SCHEDULE: 'Запланировать тестовую отправку',
  MANUAL_RECORD: 'Отметить ручную публикацию',
};
const reasons: Record<string, string> = {
  STALE: 'Требует актуализации',
  MANUAL_OR_UNCONFIGURED: 'Ручной режим или не выбран получатель',
  UNAPPROVED: 'Нет действующего одобрения',
  DELIVERY_ALREADY_COMMITTED: 'Уже есть команда или зафиксированный результат',
};
type Flow = { action: string; selection: any; rows: any[] };
export function ReviewQueue({
  caseId: initialCaseId,
  embedded = false,
}: { caseId?: string; embedded?: boolean } = {}) {
  const [caseId, setCaseId] = useState<string | null>(initialCaseId || null),
    [filter, setFilter] = useState('review'),
    [q, setQ] = useState(''),
    [offset, setOffset] = useState(0),
    [bulkAction, setBulkAction] = useState('APPROVE'),
    [selected, setSelected] = useState<Record<string, any>>({}),
    [flow, setFlow] = useState<Flow>();
  useEffect(() => {
    if (!initialCaseId)
      setCaseId(new URL(window.location.href).searchParams.get('case'));
  }, [initialCaseId]);
  const query = new URLSearchParams({
      filter,
      q,
      limit: '20',
      offset: String(offset),
    }),
    state = useBttyData(
      caseId
        ? '/cases/' + caseId + '/workbench'
        : '/catalog/publications?' + query
    ),
    rows = caseId ? state.data?.publications : state.data?.rows,
    selectedRows = Object.values(selected),
    { busy } = useBtty();
  useEffect(() => {
    if (
      !rows?.some((p: any) => ['READY', 'EXECUTING'].includes(p.deliveryStatus))
    )
      return;
    const timer = setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        !busy &&
        !flow &&
        !state.loading
      )
        void state.reload();
    }, 5000);
    return () => clearInterval(timer);
  }, [rows, state.reload, state.loading, busy, flow]);
  const open = (action: string, all = false, one?: any) =>
    setFlow({
      action,
      selection: all
        ? { kind: 'ALL_CURRENT_CASE', caseId }
        : {
            kind: 'SELECTED',
            publicationIds: one ? [one.id] : selectedRows.map((p) => p.id),
          },
      rows: all ? rows || [] : one ? [one] : selectedRows,
    });
  const Heading = embedded ? 'h2' : 'h1';
  return (
    <>
      <div className="b-row">
        <div>
          <Heading>Согласование и результаты</Heading>
          <p className="b-muted">
            Сначала одобрение конкретной редакции. Отправка — отдельное
            распоряжение.
          </p>
        </div>
        <Action
          secondary
          disabled={state.loading || busy}
          onClick={() => void state.reload()}
        >
          Обновить состояния
        </Action>
        {caseId && !embedded && (
          <Link className="b-link" href={'/btty/cases/' + caseId}>
            ← В объект
          </Link>
        )}
      </div>
      {!caseId && (
        <div className="b-grid two" style={{ margin: '20px 0' }}>
          <Field label="Поиск материалов">
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setOffset(0);
                setSelected({});
              }}
            />
          </Field>
          <Field label="Очередь материалов">
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setOffset(0);
                setSelected({});
              }}
            >
              <option value="review">Ожидают согласования</option>
              <option value="draft">Черновики</option>
              <option value="attention">Требуют внимания</option>
              <option value="all">Все материалы</option>
            </select>
          </Field>
        </div>
      )}
      <LoadState {...state} />
      {caseId && state.data && (
        <Panel title={state.data.card.title}>
          <WriteOnly>
            <div className="b-actions">
              <Action disabled={busy} onClick={() => open('APPROVE', true)}>
                Одобрить все актуальные материалы объекта
              </Action>
              <Action
                secondary
                disabled={busy}
                onClick={() => open('SCHEDULE', true)}
              >
                Запланировать комплект · тест
              </Action>
            </div>
          </WriteOnly>
          <p className="b-muted">
            Перед подтверждением будет показан точный перечень редакций и
            исключённых материалов.
          </p>
        </Panel>
      )}
      {selectedRows.length > 0 && (
        <div className="b-selection b-stack">
          <strong>Выбрано: {selectedRows.length} /100</strong>
          <WriteOnly>
            <div className="b-actions">
              <Field label="Действие с выбранными материалами">
                <select
                  value={bulkAction}
                  onChange={(e) => setBulkAction(e.target.value)}
                >
                  {Object.entries(reviewActions).map(([action, label]) => (
                    <option
                      key={action}
                      value={action}
                      disabled={
                        action === 'MANUAL_RECORD' && selectedRows.length !== 1
                      }
                    >
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Action
                disabled={
                  busy ||
                  (bulkAction === 'MANUAL_RECORD' && selectedRows.length !== 1)
                }
                onClick={() => open(bulkAction)}
              >
                Проверить выбор и продолжить
              </Action>
              <Action secondary onClick={() => setSelected({})}>
                Снять выбор
              </Action>
            </div>
          </WriteOnly>
        </div>
      )}
      <div className="b-stack" style={{ marginTop: 20 }}>
        {rows?.map((p: any) => (
          <Panel key={p.id}>
            <div className="b-row">
              <label className="b-checkbox">
                <input
                  type="checkbox"
                  checked={!!selected[p.id]}
                  disabled={!selected[p.id] && selectedRows.length >= 100}
                  onChange={(e) =>
                    setSelected((prev) => {
                      const next = { ...prev };
                      if (e.target.checked) next[p.id] = p;
                      else delete next[p.id];
                      return next;
                    })
                  }
                />
                <strong>
                  {p.kind === 'MASTER'
                    ? 'Основная статья · WordPress'
                    : (platforms[p.platformKey] || p.platformKey) +
                      ' · ' +
                      (formatLabels[p.formatKey] || p.formatKey)}
                </strong>
              </label>
              <span className="b-muted">Редакция {p.version}</span>
            </div>
            <h3 style={{ marginTop: 12 }}>
              {p.revisionTitle || 'Без заголовка'}
            </h3>
            <Link className="b-link" href={'/btty/cases/' + p.caseId}>
              {p.caseTitle || state.data?.card?.title || 'Открыть объект'} ↗
            </Link>
            <div className="b-actions">
              <Status value={freshnessState(p)} group="freshness" />
              <Status value={p.editorialStatus} group="review" />
              <Status value={p.deliveryStatus || ''} group="delivery" />
            </div>
            <WriteOnly>
              <div className="b-actions" style={{ margin: '16px 0' }}>
                <Action
                  secondary
                  disabled={busy}
                  onClick={() => open('SUBMIT', false, p)}
                >
                  На согласование
                </Action>
                <Action
                  disabled={!p.fresh || busy}
                  onClick={() => open('APPROVE', false, p)}
                >
                  Одобрить
                </Action>
                <Action
                  secondary
                  disabled={busy}
                  onClick={() => open('RETURN', false, p)}
                >
                  На доработку
                </Action>
                <Action
                  secondary
                  disabled={!p.activeApprovalId || busy}
                  onClick={() => open('REVOKE', false, p)}
                >
                  Отозвать
                </Action>
              </div>
            </WriteOnly>
            {!p.fresh && (
              <p className="b-alert">
                Материал устарел относительно основной статьи. Одобрение и
                отправка заблокированы до проверки актуальности.
              </p>
            )}
            <WriteOnly>
              <div className="b-actions" style={{ marginBottom: 16 }}>
                <Action
                  secondary
                  disabled={
                    busy ||
                    !p.fresh ||
                    !p.activeApprovalId ||
                    p.deliveryConfig?.mode !== 'FAKE'
                  }
                  onClick={() => open('DISPATCH_NOW', false, p)}
                >
                  Тестовая отправка
                </Action>
                <Action
                  secondary
                  disabled={
                    busy ||
                    !p.fresh ||
                    !p.activeApprovalId ||
                    p.deliveryConfig?.mode !== 'FAKE'
                  }
                  onClick={() => open('SCHEDULE', false, p)}
                >
                  Запланировать · тест
                </Action>
                <Action
                  secondary
                  disabled={
                    busy ||
                    !p.fresh ||
                    !p.activeApprovalId ||
                    p.deliveryConfig?.mode !== 'MANUAL'
                  }
                  onClick={() => open('MANUAL_RECORD', false, p)}
                >
                  Отметить вручную
                </Action>
              </div>
            </WriteOnly>
            <TargetControl publication={p} reload={state.reload} />
            <PublicationJournal publication={p} reload={state.reload} />
          </Panel>
        ))}
      </div>
      {rows?.length === 0 && (
        <Empty>
          Материалов в этой очереди нет. Откройте объект или измените фильтр.
        </Empty>
      )}
      {!caseId && state.data && (
        <div className="b-row">
          <Action
            secondary
            disabled={!offset || state.loading}
            onClick={() => setOffset(Math.max(0, offset - 20))}
          >
            Предыдущие
          </Action>
          <span className="b-muted">Всего: {state.data.total}</span>
          <Action
            secondary
            disabled={offset + 20 >= state.data.total || state.loading}
            onClick={() => setOffset(offset + 20)}
          >
            Далее
          </Action>
        </div>
      )}
      {flow && (
        <ReviewWorkflow
          flow={flow}
          close={() => setFlow(undefined)}
          done={async () => {
            setFlow(undefined);
            setSelected({});
            await state.reload();
          }}
        />
      )}
    </>
  );
}
function PublicationJournal({
  publication: p,
  reload,
}: {
  publication: any;
  reload: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const version = [
    p.revisionId,
    p.activeApprovalId,
    p.editorialStatus,
    p.deliveryVersion,
    p.commandId,
    p.deliveryStatus,
  ].join(':');
  return (
    <details
      style={{ marginTop: 16 }}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>История согласования и журнал отправки</summary>
      {open && (
        <React.Fragment key={version}>
          <ReviewHistory publicationId={p.id} />
          <DeliveryJournal publicationId={p.id} onChange={reload} />
        </React.Fragment>
      )}
    </details>
  );
}
export function ReviewHistory({ publicationId }: { publicationId: string }) {
  const [offset, setOffset] = useState(0),
    state = useBttyData(
      '/publications/' +
        publicationId +
        '/review-history?limit=20&offset=' +
        offset
    );
  const labels: Record<string, string> = {
    SUBMIT: 'Передано на согласование',
    APPROVE: 'Одобрена конкретная редакция',
    RETURN: 'Возвращено на доработку',
    REVOKE: 'Одобрение отозвано',
    TARGET_CONFIGURED: 'Изменён способ публикации',
    COMMAND_BLOCKED: 'Команда заблокирована',
    DISPATCH_REQUESTED: 'Выдано распоряжение',
    EXTERNAL_BOUNDARY: 'Начало попытки · отмена не гарантируется',
    DISPATCH_SENT: 'Тестовая отправка выполнена',
    DISPATCH_UNKNOWN: 'Результат неизвестен',
    MANUAL_PUBLICATION_RECORDED: 'Публикация подтверждена пользователем',
  };
  return (
    <section className="b-panel">
      <h3>История согласований</h3>
      <LoadState {...state} />
      {state.data?.approvals.map((a: any) => (
        <div className="b-history-row" key={a.id}>
          <p>
            Одобрение редакции {a.revision?.number || 'снимка'} ·{' '}
            {dateText(a.createdAt)}
          </p>
          <p className="b-muted">
            {platforms[a.snapshot.platform] || a.snapshot.platform} ·{' '}
            {a.snapshot.target?.label || a.snapshot.target?.recipientKey} ·
            медиа: {a.snapshot.media?.length || 0}
          </p>
          <details>
            <summary>Сведения о согласованном снимке</summary>
            <p>Редакция: {a.revisionId}</p>
            <p>Автор согласования: {a.actorId}</p>
            <code style={{ overflowWrap: 'anywhere' }}>{a.snapshotHash}</code>
          </details>
        </div>
      ))}
      {state.data?.events.map((e: any) => (
        <p className="b-history-row" key={e.id}>
          {dateText(e.createdAt)} ·{' '}
          {labels[e.action] || 'Действие с материалом'}
          {e.details?.note && (
            <span className="b-muted"> · {e.details.note}</span>
          )}
        </p>
      ))}
      {state.data &&
        !state.data.approvals.length &&
        !state.data.events.length && (
          <p className="b-muted">Истории согласования пока нет.</p>
        )}
      <div className="b-actions">
        <Action
          secondary
          disabled={!offset}
          onClick={() => setOffset(Math.max(0, offset - 20))}
        >
          Предыдущие события
        </Action>
        <Action
          secondary
          disabled={
            Math.max(
              state.data?.approvals.length || 0,
              state.data?.events.length || 0
            ) < 20
          }
          onClick={() => setOffset(offset + 20)}
        >
          Более ранние события
        </Action>
      </div>
    </section>
  );
}
export function ReviewWorkflow({
  flow,
  close,
  done,
}: {
  flow: Flow;
  close: () => void;
  done: () => Promise<void>;
}) {
  const { request } = useBtty(),
    { backendUrl } = useVariables(),
    [view, setView] = useState<any>(),
    [prepared, setPrepared] = useState<any>(),
    [revisions, setRevisions] = useState<Record<string, any>>({}),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [confirming, setConfirming] = useState(false),
    [checked, setChecked] = useState(false),
    [note, setNote] = useState(''),
    [stage, setStage] = useState(
      ['SCHEDULE', 'MANUAL_RECORD'].includes(flow.action)
        ? 'compose'
        : 'preview'
    );
  const sequence = useRef(0),
    attempt = useRef<any>(undefined);
  const [zone, setZone] = useState(defaultZone),
    [at, setAt] = useState(() =>
      localInput(
        new Date(Date.now() + (flow.action === 'MANUAL_RECORD' ? 0 : 3600000))
      )
    ),
    [url, setUrl] = useState(''),
    [times, setTimes] = useState<Record<string, string>>({});
  const purpose =
    flow.action === 'DISPATCH_NOW' || flow.action === 'SCHEDULE'
      ? 'DISPATCH'
      : flow.action;
  useEffect(() => {
    if (
      stage === 'preview' &&
      !['SCHEDULE', 'MANUAL_RECORD'].includes(flow.action)
    )
      void load({ purpose, selection: flow.selection });
    return () => {
      sequence.current++;
    };
  }, []);
  async function load(input: any) {
    const n = ++sequence.current;
    setLoading(true);
    setError('');
    try {
      const next = await request('/review/preview', 'POST', input),
        resolved = await Promise.all(
          next.members.map((m: any) =>
            request(
              '/cases/' + m.caseId + '/revisions/' + m.snapshot.revisionId
            )
          )
        );
      if (n === sequence.current) {
        setView(next);
        setPrepared(input);
        setRevisions(Object.fromEntries(resolved.map((r) => [r.id, r])));
        setStage('preview');
        setChecked(false);
        attempt.current = undefined;
      }
    } catch (e) {
      if (n === sequence.current) setError((e as Error).message);
    } finally {
      if (n === sequence.current) setLoading(false);
    }
  }
  const eligible = flow.rows.filter((p) => p.deliveryConfig?.mode === 'FAKE');
  const confirm = async () => {
    if (confirming) return;
    setConfirming(true);
    setError('');
    attempt.current ??= { token: view.token, key: crypto.randomUUID(), note };
    try {
      await request(
        purpose === 'DISPATCH' || purpose === 'MANUAL_RECORD'
          ? '/dispatch/confirm'
          : '/review/confirm',
        'POST',
        attempt.current
      );
      await done();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setConfirming(false);
    }
  };
  const requiresCurrent = ['APPROVE', 'DISPATCH', 'MANUAL_RECORD'].includes(
      purpose
    ),
    invalid = view?.members.some(
      (m: any) => requiresCurrent && (!m.fresh || !m.snapshot.target)
    );
  return (
    <Dialog
      title={reviewActions[flow.action]}
      close={close}
      busy={confirming || loading}
    >
      {error && (
        <p role="alert" className="b-alert b-danger">
          {error}
        </p>
      )}
      {stage === 'compose' ? (
        <form
          className="b-stack"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              if (flow.action === 'MANUAL_RECORD') {
                if (flow.rows.length !== 1)
                  throw new Error('Для ручной отметки выберите один материал.');
                void load({
                  purpose,
                  selection: flow.selection,
                  manual: { at: zonedISO(at, zone), timeZone: zone, url },
                });
              } else {
                void load({
                  purpose,
                  selection: flow.selection,
                  plans: eligible.map((p) => ({
                    publicationId: p.id,
                    when: 'SCHEDULE',
                    at: zonedISO(times[p.id] || at, zone),
                    timeZone: zone,
                  })),
                });
              }
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <p className="b-alert">
            {flow.action === 'SCHEDULE'
              ? 'Только тестовая отправка. Для каждой площадки можно задать своё время; реальные провайдеры закрыты.'
              : 'Это подтверждение факта пользователем, а не результат API. Материал должен быть одобрен и актуален.'}
          </p>
          <Field label="Часовой пояс расписания">
            <input
              required
              list="btty-zones"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
            />
            <datalist id="btty-zones">
              {timeZones.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          </Field>
          {flow.action === 'MANUAL_RECORD' ? (
            <>
              <Field label="Дата ручной публикации">
                <input
                  required
                  type="datetime-local"
                  value={at}
                  onChange={(e) => setAt(e.target.value)}
                />
              </Field>
              <Field label="URL опубликованного материала">
                <input
                  required
                  type="url"
                  placeholder="https://…"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </Field>
            </>
          ) : (
            eligible.map((p) => (
              <Field
                key={p.id}
                label={
                  (p.kind === 'MASTER'
                    ? 'WordPress'
                    : platforms[p.platformKey] || p.platformKey) +
                  ' · ' +
                  (p.revisionTitle || formatLabels[p.formatKey] || 'Материал')
                }
              >
                <input
                  required
                  type="datetime-local"
                  value={times[p.id] || at}
                  onChange={(e) =>
                    setTimes({ ...times, [p.id]: e.target.value })
                  }
                />
              </Field>
            ))
          )}
          {flow.action === 'SCHEDULE' && !eligible.length && (
            <p className="b-alert">
              У выбранных материалов нет тестовых получателей. Настройте способ
              публикации перед планированием.
            </p>
          )}
          <p className="b-muted">
            Время относится к выбранному поясу. Следующий шаг покажет точный
            перечень редакций.
          </p>
          <Action
            type="submit"
            loading={loading}
            disabled={flow.action === 'SCHEDULE' && !eligible.length}
          >
            Проверить перечень перед подтверждением
          </Action>
        </form>
      ) : (
        <>
          {loading && <p role="status">Проверяем редакции и медиаматериалы…</p>}
          {view && (
            <>
              <p className="b-alert">
                {purpose === 'APPROVE'
                  ? 'Одобрение не запускает отправку. Повторное одобрение заменит прежнее и заблокирует ещё не начатые команды с ним.'
                  : purpose === 'DISPATCH'
                  ? 'Вы подтверждаете отдельное тестовое распоряжение. Реальной публикации в социальной сети не произойдёт.'
                  : purpose === 'MANUAL_RECORD'
                  ? 'Будет записано ваше подтверждение ручной публикации конкретной редакции.'
                  : 'Действие относится только к перечисленным редакциям. Уже опубликованные результаты останутся в истории.'}
              </p>
              <p>
                Материалов к подтверждению:{' '}
                <strong>{view.members.length}</strong>. Перечень действителен до{' '}
                {dateText(view.expiresAt)}.
              </p>
              {view.members.map((m: any) => {
                const r = revisions[m.snapshot.revisionId];
                return (
                  <section className="b-panel b-stack" key={m.publicationId}>
                    <div className="b-row">
                      <h3>
                        {platforms[m.snapshot.platform] || m.snapshot.platform}{' '}
                        · редакция {r?.number || m.version}
                      </h3>
                      <Status value={m.editorialStatus} group="review" />
                    </div>
                    <p>
                      {r?.publication?.case?.title} ·{' '}
                      {r?.title || 'Без заголовка'}
                    </p>
                    {purpose === 'DISPATCH' && (
                      <p>
                        <strong>Время:</strong>{' '}
                        {prepared?.plans?.find(
                          (p: any) => p.publicationId === m.publicationId
                        )?.at
                          ? dateText(
                              prepared.plans.find(
                                (p: any) => p.publicationId === m.publicationId
                              ).at,
                              prepared.plans.find(
                                (p: any) => p.publicationId === m.publicationId
                              ).timeZone
                            ) +
                            ' · ' +
                            prepared.plans.find(
                              (p: any) => p.publicationId === m.publicationId
                            ).timeZone
                          : 'Сразу после подтверждения'}
                      </p>
                    )}
                    {purpose === 'MANUAL_RECORD' && (
                      <p>
                        <strong>Ручная публикация:</strong>{' '}
                        {dateText(
                          prepared?.manual?.at,
                          prepared?.manual?.timeZone
                        )}{' '}
                        · {prepared?.manual?.timeZone}
                        <br />
                        {prepared?.manual?.url}
                      </p>
                    )}
                    <p>
                      <strong>Получатель:</strong>{' '}
                      {m.snapshot.target?.label ||
                        m.snapshot.target?.recipientKey ||
                        'Не настроен'}{' '}
                      ·{' '}
                      {m.snapshot.target?.mode === 'FAKE'
                        ? 'ТЕСТ'
                        : m.snapshot.target?.mode === 'MANUAL'
                        ? 'Ручная публикация'
                        : 'Нужна настройка'}
                    </p>
                    {!m.fresh && (
                      <p className="b-alert b-danger">
                        Устаревший материал — требуется актуализация.
                      </p>
                    )}
                    <details>
                      <summary>Проверить текст и медиа этой редакции</summary>
                      {r?.content?.summary && <p>{r.content.summary}</p>}
                      <p>{r?.content?.hashtags?.join(' ')}</p>
                      {r?.content?.links?.map((link: string) => (
                        <p key={link}>{link}</p>
                      ))}
                      {Object.keys(r?.content?.settings || {}).length > 0 && (
                        <details>
                          <summary>Дополнительные параметры материала</summary>
                          {Object.entries(r.content.settings).map(([k, v]) => (
                            <p key={k}>
                              {k}: {String(v)}
                            </p>
                          ))}
                        </details>
                      )}
                      <RichPreview
                        body={r?.body || ''}
                        format={r?.format || 'text'}
                        assetUrl={(id) =>
                          backendUrl +
                          '/btty/v1/cases/' +
                          m.caseId +
                          '/asset-versions/' +
                          id +
                          '/download'
                        }
                      />
                      <div className="b-media-grid">
                        {m.snapshot.media.map((asset: any) => (
                          <div
                            className="b-media-card"
                            key={asset.assetVersionId}
                          >
                            {asset.mime.startsWith('video/') ? (
                              <video
                                controls
                                preload="none"
                                src={
                                  backendUrl +
                                  '/btty/v1/cases/' +
                                  m.caseId +
                                  '/asset-versions/' +
                                  asset.assetVersionId +
                                  '/download'
                                }
                              />
                            ) : (
                              <img
                                loading="lazy"
                                alt={'Медиа ' + (asset.position + 1)}
                                src={
                                  backendUrl +
                                  '/btty/v1/cases/' +
                                  m.caseId +
                                  '/asset-versions/' +
                                  asset.assetVersionId +
                                  '/download'
                                }
                              />
                            )}
                            <span>
                              {asset.position + 1}.{' '}
                              {asset.cover ? 'Обложка' : 'Медиа'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </details>
                  </section>
                );
              })}
              {view.excluded.length > 0 && (
                <Panel title="Не включены в действие">
                  {view.excluded.map((e: any) => (
                    <p key={e.publicationId}>
                      {platforms[
                        view.observed.find(
                          (m: any) => m.publicationId === e.publicationId
                        )?.snapshot.platform
                      ] || 'Материал'}{' '}
                      · {reasons[e.reason] || 'Требуется проверка'}
                    </p>
                  ))}
                </Panel>
              )}
              {invalid && (
                <p role="alert" className="b-alert b-danger">
                  Нужны актуальная редакция и настроенный получатель. Закройте
                  просмотр и исправьте материалы.
                </p>
              )}
              <Field label="Комментарий к действию">
                <textarea
                  value={note}
                  maxLength={2000}
                  disabled={!!attempt.current}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              <label className="b-checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={confirming}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                {purpose === 'MANUAL_RECORD'
                  ? 'Я опубликовал этот материал вручную и проверил дату и URL.'
                  : 'Я проверил точный перечень редакций, текст, медиа и получателей.'}
              </label>
              <Action
                disabled={!checked || invalid || loading}
                loading={confirming}
                onClick={() => void confirm()}
              >
                {reviewActions[flow.action]} · подтвердить
              </Action>
            </>
          )}
          {!view && !loading && (
            <p className="b-muted">
              Не удалось получить перечень. Закройте окно, обновите данные и
              повторите просмотр.
            </p>
          )}
        </>
      )}
    </Dialog>
  );
}
