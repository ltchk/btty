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
import { useReceiptAction } from './receipt-action';
import { useUnsaved } from './unsaved';
import './review-delivery.css';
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
    [flow, setFlow] = useState<Flow>(),
    [focus, setFocus] = useState('');
  useEffect(() => {
    if (!initialCaseId) {
      const params = new URL(window.location.href).searchParams;
      const id = params.get('case') || '';
      if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
        setCaseId(id);
      setFocus(params.get('publication') || '');
    } else setCaseId(initialCaseId);
    setSelected({});
    setFlow(undefined);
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
    data = state.error ? undefined : state.data,
    allRows = caseId ? data?.publications : data?.rows,
    rows = focus ? allRows?.filter((p: any) => p.id === focus) : allRows,
    selectedRows = Object.values(selected),
    { busy, role } = useBtty();
  const writable = ['ADMIN', 'SUPERADMIN'].includes(role);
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
  const open = (action: string, all = false, one?: any) => {
    if (!writable || busy || state.loading || state.error || !rows?.length)
      return;
    setFlow({
      action,
      selection: all
        ? { kind: 'ALL_CURRENT_CASE', caseId }
        : {
            kind: 'SELECTED',
            publicationIds: one ? [one.id] : selectedRows.map((p) => p.id),
          },
      rows: all ? allRows || [] : one ? [one] : selectedRows,
    });
  };
  const Heading = embedded ? 'h2' : 'h1';
  return (
    <>
      <div className="b-row">
        <div>
          <Heading>Согласование</Heading>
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
      {caseId && data && (
        <Panel title={data.card.title}>
          <WriteOnly>
            <div className="b-actions">
              <Action
                disabled={busy || state.loading}
                onClick={() => open('APPROVE', true)}
              >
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
      {selectedRows.length > 0 && data && (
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
      {focus && (
        <div className="b-row">
          <p className="b-muted">Материал из календаря</p>
          <Action
            secondary
            onClick={() => {
              setFocus('');
              setSelected({});
            }}
          >
            Все материалы объекта
          </Action>
        </div>
      )}
      <div className="b-stack b-review-list" style={{ marginTop: 20 }}>
        {rows?.map((p: any) => (
          <Panel key={p.id} className="b-review-card">
            <div className="b-row">
              <label className="b-checkbox">
                <input
                  type="checkbox"
                  checked={!!selected[p.id]}
                  disabled={
                    !writable ||
                    busy ||
                    state.loading ||
                    (!selected[p.id] && selectedRows.length >= 100)
                  }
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
              <span className="b-muted">Версия материала {p.version}</span>
            </div>
            <h3 style={{ marginTop: 12 }}>
              {p.revisionTitle || 'Без заголовка'}
            </h3>
            <Link
              className="b-link"
              href={
                p.caseId
                  ? '/btty/cases/' + p.caseId
                  : '/btty/content/' + p.contentItemId
              }
            >
              {p.caseTitle || data?.card?.title || 'Открыть объект'} ↗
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
            <details>
              <summary>Публикация и получатель</summary>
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
            </details>
            <PublicationJournal
              key={p.id}
              publication={p}
              reload={state.reload}
              initiallyOpen={focus === p.id}
            />
          </Panel>
        ))}
      </div>
      {rows?.length === 0 && (
        <Empty>
          Материалов в этой очереди нет. Откройте объект или измените фильтр.
        </Empty>
      )}
      {!caseId && data && (
        <div className="b-row">
          <Action
            secondary
            disabled={!offset || state.loading}
            onClick={() => setOffset(Math.max(0, offset - 20))}
          >
            Предыдущие
          </Action>
          <span className="b-muted">Всего: {data.total}</span>
          <Action
            secondary
            disabled={offset + 20 >= data.total || state.loading}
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
  initiallyOpen = false,
}: {
  publication: any;
  reload: () => Promise<unknown>;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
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
      open={open}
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
  const data = state.error ? undefined : state.data;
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
      {data?.approvals.map((a: any) => (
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
      {data?.events.map((e: any) => (
        <p className="b-history-row" key={e.id}>
          {dateText(e.createdAt)} ·{' '}
          {labels[e.action] || 'Действие с материалом'}
          {e.details?.note && (
            <span className="b-muted"> · {e.details.note}</span>
          )}
        </p>
      ))}
      {data && !data.approvals.length && !data.events.length && (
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
            Math.max(data?.approvals.length || 0, data?.events.length || 0) < 20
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
  const { request, role, busy: workspaceBusy } = useBtty(),
    operation = useReceiptAction(),
    { backendUrl } = useVariables(),
    [view, setView] = useState<any>(),
    [prepared, setPrepared] = useState<any>(),
    [revisions, setRevisions] = useState<Record<string, any>>({}),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [checked, setChecked] = useState(false),
    [note, setNote] = useState(''),
    [stage, setStage] = useState(
      ['SCHEDULE', 'MANUAL_RECORD'].includes(flow.action)
        ? 'compose'
        : 'preview'
    );
  const sequence = useRef(0);
  const confirming = operation.busy,
    allowed = ['ADMIN', 'SUPERADMIN'].includes(role);
  const [clock, setClock] = useState(Date.now);
  useUnsaved(
    loading || confirming || operation.pending || !!note || stage === 'compose'
  );
  useEffect(() => {
    if (!view) return;
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [view]);
  const [zone, setZone] = useState(defaultZone),
    [at, setAt] = useState(() =>
      localInput(
        new Date(Date.now() + (flow.action === 'MANUAL_RECORD' ? 0 : 3600000))
      )
    ),
    [url, setUrl] = useState(''),
    [times, setTimes] = useState<Record<string, string>>({}),
    [zones, setZones] = useState<Record<string, string>>({});
  const purpose =
    flow.action === 'DISPATCH_NOW' || flow.action === 'SCHEDULE'
      ? 'DISPATCH'
      : flow.action;
  useEffect(() => {
    if (
      allowed &&
      stage === 'preview' &&
      !['SCHEDULE', 'MANUAL_RECORD'].includes(flow.action)
    )
      void load({ purpose, selection: flow.selection });
    return () => {
      sequence.current++;
    };
  }, [allowed]);
  async function load(input: any) {
    if (
      !allowed ||
      loading ||
      confirming ||
      operation.pending ||
      operation.completed
    )
      return;
    operation.reset();
    setView(undefined);
    setChecked(false);
    const n = ++sequence.current;
    setLoading(true);
    setError('');
    try {
      const next = await request('/review/preview', 'POST', input),
        resolved = await Promise.all(
          next.members.map((m: any) =>
            request(
              (m.caseId
                ? '/cases/' + m.caseId
                : '/content/' + m.contentItemId) +
                '/revisions/' +
                m.snapshot.revisionId
            )
          )
        );
      if (n === sequence.current) {
        setView(next);
        setPrepared(input);
        setRevisions(Object.fromEntries(resolved.map((r) => [r.id, r])));
        setStage('preview');
        setChecked(false);
        setClock(Date.now());
      }
    } catch (e) {
      if (n === sequence.current) setError((e as Error).message);
    } finally {
      if (n === sequence.current) setLoading(false);
    }
  }
  const eligible = flow.rows.filter((p) => p.deliveryConfig?.mode === 'FAKE');
  const expired = !!view && new Date(view.expiresAt).getTime() <= clock;
  const confirm = async () => {
    if (
      !allowed ||
      workspaceBusy ||
      !view ||
      loading ||
      confirming ||
      operation.blocked
    )
      return;
    if (
      !operation.completed &&
      (!checked ||
        invalid ||
        (new Date(view.expiresAt).getTime() <= Date.now() &&
          !operation.pending))
    ) {
      setClock(Date.now());
      return;
    }
    await operation.submit(
      () => ({ token: view.token, key: crypto.randomUUID(), note }),
      (body) =>
        request(
          purpose === 'DISPATCH' || purpose === 'MANUAL_RECORD'
            ? '/dispatch/confirm'
            : '/review/confirm',
          'POST',
          body
        ),
      done
    );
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
      close={() => {
        if (
          operation.pending &&
          !window.confirm(
            'Результат запроса ещё не подтверждён. Закрыть окно и проверить историю перед новым действием?'
          )
        )
          return;
        close();
      }}
      busy={confirming || loading}
    >
      {(error || operation.error) && (
        <p role="alert" className="b-alert b-danger">
          {error || operation.error}
        </p>
      )}
      {!allowed ? (
        <p role="alert">Недостаточно прав для согласования и отправки.</p>
      ) : stage === 'compose' ? (
        <form
          className="b-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (loading || confirming || workspaceBusy) return;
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
                    at: zonedISO(times[p.id] || at, zones[p.id] || zone),
                    timeZone: zones[p.id] || zone,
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
          <fieldset
            disabled={loading || confirming}
            className="b-stack b-flow-fields"
          >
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
                <section key={p.id} className="b-stack">
                  <h3>
                    {(p.kind === 'MASTER'
                      ? 'WordPress'
                      : platforms[p.platformKey] || p.platformKey) +
                      ' · ' +
                      (p.revisionTitle ||
                        formatLabels[p.formatKey] ||
                        'Материал')}
                  </h3>
                  <div className="b-plan-fields">
                    <Field label="Часовой пояс материала">
                      <input
                        required
                        list="btty-zones"
                        value={zones[p.id] || zone}
                        onChange={(e) =>
                          setZones({ ...zones, [p.id]: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Дата и время материала">
                      <input
                        required
                        type="datetime-local"
                        value={times[p.id] || at}
                        onChange={(e) =>
                          setTimes({ ...times, [p.id]: e.target.value })
                        }
                      />
                    </Field>
                  </div>
                </section>
              ))
            )}
          </fieldset>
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
                          '/btty/v1/content/' +
                          (m.contentItemId || m.caseId) +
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
                                  '/btty/v1/content/' +
                                  (m.contentItemId || m.caseId) +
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
                                  '/btty/v1/content/' +
                                  (m.contentItemId || m.caseId) +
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
              {(operation.blocked || (expired && !operation.pending)) && (
                <p role="alert" className="b-alert b-danger">
                  Перечень больше нельзя подтвердить. Получите новый просмотр и
                  проверьте редакции повторно.
                </p>
              )}
              {operation.pending && !confirming && (
                <p className="b-alert">
                  Ответ не подтверждён. Повтор использует то же распоряжение;
                  данные запроса заморожены.
                </p>
              )}
              {!operation.pending && !operation.completed && (
                <div className="b-actions">
                  <Action
                    secondary
                    disabled={loading || confirming}
                    onClick={() =>
                      void load(
                        prepared || { purpose, selection: flow.selection }
                      )
                    }
                  >
                    Получить новый просмотр
                  </Action>
                  {['SCHEDULE', 'MANUAL_RECORD'].includes(flow.action) && (
                    <Action
                      secondary
                      disabled={loading || confirming}
                      onClick={() => {
                        operation.reset();
                        setView(undefined);
                        setChecked(false);
                        setStage('compose');
                      }}
                    >
                      Изменить параметры
                    </Action>
                  )}
                </div>
              )}
              <Field label="Комментарий к действию">
                <textarea
                  value={note}
                  maxLength={2000}
                  disabled={operation.locked}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              <label className="b-checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={operation.locked || loading}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                {purpose === 'MANUAL_RECORD'
                  ? 'Я опубликовал этот материал вручную и проверил дату и URL.'
                  : 'Я проверил точный перечень редакций, текст, медиа и получателей.'}
              </label>
              <Action
                disabled={
                  !allowed ||
                  workspaceBusy ||
                  operation.blocked ||
                  (!operation.completed &&
                    (!checked ||
                      invalid ||
                      loading ||
                      (expired && !operation.pending)))
                }
                loading={confirming}
                onClick={() => void confirm()}
              >
                {operation.completed
                  ? 'Обновить результат выполненного действия'
                  : reviewActions[flow.action] + ' · подтвердить'}
              </Action>
            </>
          )}
          {!view && !loading && (
            <p className="b-muted">
              Не удалось получить перечень.{' '}
              <Action
                secondary
                disabled={loading}
                onClick={() =>
                  void load(prepared || { purpose, selection: flow.selection })
                }
              >
                Повторить просмотр
              </Action>
            </p>
          )}
        </>
      )}
    </Dialog>
  );
}
