'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useBtty, useBttyData } from './api';
import {
  Action,
  dateText,
  Empty,
  Field,
  LoadState,
  Panel,
  Status,
  WriteOnly,
} from './ui';
import { Dialog } from './dialog';
import { defaultZone, localInput, timeZones, zonedISO } from './time';
import { useReceiptAction } from './receipt-action';
import { useUnsaved } from './unsaved';
import './review-delivery.css';
export function TargetControl({
  publication: p,
  reload,
}: {
  publication: any;
  reload: () => Promise<unknown>;
}) {
  const { role, busy } = useBtty(),
    [editing, setEditing] = useState<any>();
  return (
    <div className="b-target-control">
      <span className="b-muted">
        Способ публикации:{' '}
        {p.deliveryConfig?.mode === 'FAKE'
          ? 'тестовый провайдер'
          : p.deliveryConfig?.mode === 'MANUAL'
          ? 'ручная публикация'
          : 'не настроен'}
      </span>
      {['ADMIN', 'SUPERADMIN'].includes(role) && (
        <Action secondary disabled={busy} onClick={() => setEditing(p)}>
          Настроить получателя
        </Action>
      )}
      {editing && (
        <TargetForm
          publication={editing}
          reload={reload}
          close={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}
export function TargetForm({
  publication: p,
  reload,
  close,
}: {
  publication: any;
  reload: () => Promise<unknown>;
  close: () => void;
}) {
  const { request, role, busy: workspaceBusy } = useBtty(),
    operation = useReceiptAction();
  const capabilities = useBttyData<any[]>('/content/capabilities');
  const [integrationId, setIntegrationId] = useState(p.integrationId || '');
  const [mode, setMode] = useState(p.deliveryConfig?.mode || 'FAKE'),
    [recipient, setRecipient] = useState(
      p.deliveryConfig?.recipientKey?.startsWith('fake:')
        ? ''
        : p.deliveryConfig?.recipientKey || ''
    ),
    [label, setLabel] = useState(p.deliveryConfig?.label || ''),
    [simulation, setSimulation] = useState(
      p.deliveryConfig?.simulation || 'success'
    ),
    [dirty, setDirty] = useState(false);
  useUnsaved(dirty || operation.busy || operation.pending);
  const writable = ['ADMIN', 'SUPERADMIN'].includes(role);
  const leave = () => {
    if (
      !operation.completed &&
      (dirty || operation.pending) &&
      !window.confirm(
        'Закрыть настройку? При неизвестном ответе сначала проверьте текущего получателя и историю.'
      )
    )
      return;
    close();
  };
  return (
    <Dialog
      title="Способ публикации и получатель"
      close={leave}
      busy={operation.busy}
    >
      <form
        className="b-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!writable || workspaceBusy || operation.busy || operation.blocked)
            return;
          void operation.submit(
            () => ({
              expectedVersion: p.version,
              expectedDeliveryVersion: p.deliveryVersion,
              ...(integrationId ? { integrationId } : {}),
              target:
                mode === 'FAKE'
                  ? {
                      mode,
                      recipientKey:
                        'fake:' + (p.platformKey || 'wordpress') + ':' + p.id,
                      label,
                      simulation,
                      providerSettings:
                        p.deliveryConfig?.providerSettings ||
                        (p.kind === 'MASTER' ? { type: 'post' } : {}),
                    }
                  : {
                      mode,
                      recipientKey: recipient,
                      label: label || recipient,
                      providerSettings:
                        p.deliveryConfig?.providerSettings ||
                        (p.kind === 'MASTER' ? { type: 'post' } : {}),
                    },
            }),
            (body) =>
              request(
                (p.caseId
                  ? '/cases/' + p.caseId
                  : '/content/' + p.contentItemId) +
                  '/publications/' +
                  p.id +
                  '/target',
                'PATCH',
                body
              ),
            async () => {
              await reload();
              close();
            }
          );
        }}
      >
        <Field label="Аккаунт">
          <select
            required
            value={integrationId}
            onChange={(e) => {
              setDirty(true);
              setIntegrationId(e.target.value);
            }}
          >
            <option value="">Выберите аккаунт</option>
            {capabilities.data
              ?.filter((a) => a.platformKey === (p.platformKey || 'wordpress'))
              .map((a) => (
                <option key={a.integrationId} value={a.integrationId}>
                  {a.name || a.platformKey}
                  {a.status !== 'VERIFIED' ? ' · требует проверки' : ''}
                </option>
              ))}
          </select>
        </Field>
        <p className="b-alert">
          Смена получателя отзывает одобрение и блокирует ожидающие команды.
          Реальные провайдеры закрыты.
        </p>
        {operation.error && (
          <p role="alert" className="b-alert b-danger">
            {operation.error}
          </p>
        )}
        {operation.pending && !operation.busy && (
          <p className="b-alert">
            Ответ не подтверждён. Повтор сохраняет прежнего получателя и
            ожидаемые версии.
          </p>
        )}
        {operation.blocked && (
          <p role="alert">
            Настройки изменились или не приняты. Закройте окно, обновите данные
            и сравните получателя перед новым действием.
          </p>
        )}
        <fieldset
          className="b-stack b-flow-fields"
          disabled={!writable || operation.locked || workspaceBusy}
          onChange={() => setDirty(true)}
        >
          <Field label="Способ публикации материала">
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="MANUAL">Публикую вручную</option>
              <option value="FAKE">
                Тестовый провайдер · без внешней отправки
              </option>
            </select>
          </Field>
          {mode === 'MANUAL' && (
            <Field label="Получатель · сайт, канал или сообщество">
              <input
                required
                maxLength={128}
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
              />
            </Field>
          )}
          <Field label="Понятное название получателя">
            <input
              required
              maxLength={300}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </Field>
          {mode === 'FAKE' && (
            <details>
              <summary>Сценарий тестового провайдера</summary>
              <Field label="Результат тестовой попытки">
                <select
                  value={simulation}
                  onChange={(e) => setSimulation(e.target.value)}
                >
                  <option value="success">Успех без внешнего вызова</option>
                  <option value="safe_error">Отказ без внешнего эффекта</option>
                  <option value="reject_once">
                    Отказ, затем успех при явном повторе
                  </option>
                  <option value="timeout_before">
                    Неизвестный результат до эффекта
                  </option>
                  <option value="timeout_after">
                    Неизвестный результат после тестового эффекта
                  </option>
                  <option value="slow_success">Задержка и успех</option>
                </select>
              </Field>
            </details>
          )}
        </fieldset>
        <Action
          type="submit"
          loading={operation.busy}
          disabled={!writable || workspaceBusy || operation.blocked}
        >
          {operation.completed
            ? 'Обновить результат'
            : 'Сохранить способ публикации'}
        </Action>
      </form>
    </Dialog>
  );
}
export function DeliveryJournal({
  publicationId,
  onChange,
}: {
  publicationId: string;
  onChange?: () => Promise<unknown>;
}) {
  const [offset, setOffset] = useState(0),
    state = useBttyData(
      '/publications/' + publicationId + '/dispatches?limit=20&offset=' + offset
    ),
    { request, run, busy } = useBtty(),
    [action, setAction] = useState<{
      command: any;
      kind: 'reschedule' | 'retry' | 'cancel';
    }>();
  const data = state.error ? undefined : state.data;
  useEffect(() => {
    if (action || busy || state.loading) return;
    if (!data?.some((c: any) => ['READY', 'EXECUTING'].includes(c.status)))
      return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void state.reload();
    }, 5000);
    return () => clearInterval(timer);
  }, [data, state.reload, state.loading, busy, action]);
  return (
    <Panel title="Отправка и попытки">
      <div className="b-row">
        <p className="b-muted">
          Результаты тестового API и ручные отметки различаются.
        </p>
        <Action
          secondary
          disabled={busy || state.loading || !!action}
          onClick={() => state.reload()}
        >
          Обновить журнал
        </Action>
      </div>
      <LoadState {...state} />
      {data?.map((c: any) => (
        <section className="b-history-row b-stack b-command-card" key={c.id}>
          <div className="b-row">
            <Status value={c.status} group="delivery" />
            <strong>
              {c.mode === 'FAKE'
                ? 'ТЕСТ · реальной публикации нет'
                : 'Подтверждение пользователя'}
            </strong>
          </div>
          <p>
            {dateText(c.scheduledAt, c.timeZone)} · {c.timeZone}
          </p>
          <p className="b-muted">
            Редакция {c.revision?.number || 'снимка'} ·{' '}
            {c.revision?.title || 'Материал'}
          </p>
          <p className="b-muted">Получатель: {c.recipientKey}</p>
          {c.status === 'EXECUTING' && (
            <p className="b-alert">
              Попытка уже началась. Отмена внешней отправки больше не
              гарантируется.
            </p>
          )}
          {c.status === 'UNKNOWN' && (
            <p className="b-alert b-danger">
              Результат неизвестен. Сначала нужна сверка; слепой повтор
              заблокирован. В этом этапе провайдер исключительно тестовый.
            </p>
          )}
          <WriteOnly>
            <div className="b-actions">
              {c.status === 'READY' && (
                <>
                  <Action
                    secondary
                    disabled={busy}
                    onClick={() =>
                      setAction({ command: c, kind: 'reschedule' })
                    }
                  >
                    Изменить время
                  </Action>
                  <Action
                    secondary
                    disabled={busy}
                    onClick={() => setAction({ command: c, kind: 'cancel' })}
                  >
                    Отменить команду
                  </Action>
                </>
              )}
              {c.status === 'FAILED_SAFE' && (
                <Action
                  secondary
                  disabled={busy}
                  onClick={() => setAction({ command: c, kind: 'retry' })}
                >
                  Явно повторить безопасную попытку
                </Action>
              )}
            </div>
          </WriteOnly>
          <details className="b-command-attempts">
            <summary>Попытки и результаты · {c.attempts.length}</summary>
            {c.attempts.map((a: any) => (
              <div className="b-panel b-stack" key={a.id}>
                <strong>
                  Попытка {a.number} ·{' '}
                  <Status value={a.status} group="delivery" />
                </strong>
                <p className="b-muted">
                  Начало: {dateText(a.startedAt, c.timeZone)} · Завершение:{' '}
                  {dateText(a.completedAt, c.timeZone)} · {c.timeZone}
                </p>
                {a.publishedAt && (
                  <p>
                    Дата публикации: {dateText(a.publishedAt, c.timeZone)} ·{' '}
                    {c.timeZone}
                  </p>
                )}
                {a.remoteUrl &&
                  (a.resultSource === 'USER_CONFIRMATION' ? (
                    <a
                      className="b-link"
                      href={a.remoteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Открыть URL ручной публикации ↗
                    </a>
                  ) : (
                    <p className="b-muted">Тестовый адрес: {a.remoteUrl}</p>
                  ))}
                {a.errorCode && (
                  <div className="b-alert b-danger">
                    {a.status === 'UNKNOWN'
                      ? 'Исход попытки не установлен.'
                      : a.status === 'FAILED_SAFE'
                      ? 'Провайдер подтвердил отказ без публикации.'
                      : 'Проверка безопасности не разрешила вызов.'}
                    <details>
                      <summary>Сведения об ошибке</summary>
                      <code>{a.errorCode}</code>
                      <p>{a.errorMessage}</p>
                    </details>
                  </div>
                )}
                <p className="b-muted">
                  {a.resultSource === 'USER_CONFIRMATION'
                    ? 'Источник: пользователь подтвердил ручную публикацию'
                    : 'Источник: тестовый API · внешнего вызова не было'}{' '}
                  ·{' '}
                  {a.retryStatus === 'RECONCILE_REQUIRED'
                    ? 'Нужна сверка'
                    : a.retryStatus === 'SAFE_TO_RETRY'
                    ? 'Разрешён только явный повтор'
                    : 'Автоматический повтор не выполняется'}
                </p>
                <details>
                  <summary>Идентификаторы попытки</summary>
                  <p>Команда: {c.id}</p>
                  <p>Редакция: {a.revisionId}</p>
                  <p>Внешний ID: {a.externalId || 'не получен'}</p>
                </details>
              </div>
            ))}
          </details>
          <details>
            <summary>Идентификатор команды и получатель</summary>
            <p>{c.id}</p>
            <p>{c.recipientKey}</p>
          </details>
          {!c.attempts.length && (
            <p className="b-muted">
              Попытки ещё не начинались. Для ожидающей команды отмена
              проверяется сервером до захвата worker.
            </p>
          )}
        </section>
      ))}
      {data?.length === 0 && (
        <Empty>
          Распоряжений отправкой пока нет. Одобрение само по себе их не создаёт.
        </Empty>
      )}
      <div className="b-actions">
        <Action
          secondary
          disabled={!offset || state.loading || busy || !!action}
          onClick={() => setOffset(Math.max(0, offset - 20))}
        >
          Предыдущие команды
        </Action>
        <Action
          secondary
          disabled={
            state.loading || busy || !!action || (data?.length || 0) < 20
          }
          onClick={() => setOffset(offset + 20)}
        >
          Более ранние команды
        </Action>
      </div>
      {action && (
        <CommandTime
          command={action.command}
          kind={action.kind}
          close={() => setAction(undefined)}
          done={async () => {
            await state.reload();
            await onChange?.();
            setAction(undefined);
          }}
        />
      )}
    </Panel>
  );
}
export function CommandTime({
  command: c,
  kind,
  close,
  done,
}: {
  command: any;
  kind: 'reschedule' | 'retry' | 'cancel';
  close: () => void;
  done: () => Promise<void>;
}) {
  const { request, role, busy: workspaceBusy } = useBtty(),
    operation = useReceiptAction(),
    [zone, setZone] = useState(c.timeZone || defaultZone()),
    [at, setAt] = useState(() =>
      localInput(
        kind === 'reschedule' ? c.scheduledAt : new Date(Date.now() + 60000),
        c.timeZone || defaultZone()
      )
    );
  const allowed = ['ADMIN', 'SUPERADMIN'].includes(role),
    supported =
      kind === 'retry' ? c.status === 'FAILED_SAFE' : c.status === 'READY',
    cancel = kind === 'cancel';
  useUnsaved(operation.busy || operation.pending);
  return (
    <Dialog
      title={
        cancel
          ? 'Отменить тестовую команду'
          : kind === 'retry'
          ? 'Явный повтор безопасной тестовой попытки'
          : 'Изменить время тестовой команды'
      }
      busy={operation.busy}
      close={() => {
        if (
          operation.pending &&
          !window.confirm(
            'Ответ не подтверждён. Закрыть окно и проверить журнал перед новым действием?'
          )
        )
          return;
        close();
      }}
    >
      <form
        className="b-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!allowed || workspaceBusy || !supported || operation.blocked)
            return;
          void operation.submit(
            () => ({
              expectedVersion: c.version,
              key: crypto.randomUUID(),
              ...(!cancel ? { at: zonedISO(at, zone), timeZone: zone } : {}),
            }),
            (body) => request('/dispatch/' + c.id + '/' + kind, 'POST', body),
            done
          );
        }}
      >
        <p>
          Редакция {c.revision?.number || 'снимка'} ·{' '}
          {c.revision?.title || 'Материал'}
        </p>
        <p className="b-muted">
          {c.recipientKey} · {dateText(c.scheduledAt, c.timeZone)} ·{' '}
          {c.timeZone}
        </p>
        {operation.error && (
          <p role="alert" className="b-alert b-danger">
            {operation.error}
          </p>
        )}
        {!supported && (
          <p role="alert" className="b-alert b-danger">
            Состояние команды не допускает это действие. После начала попытки
            отмена не гарантируется; для неизвестного результата нужна сверка.
          </p>
        )}
        {operation.blocked && (
          <p role="alert">
            Команда изменилась или действие отклонено. Закройте окно и обновите
            журнал. Ожидаемая версия не подменяется автоматически.
          </p>
        )}
        {operation.pending && !operation.busy && (
          <p className="b-alert">
            Ответ не подтверждён. Повтор использует ту же команду, версию и
            ключ.
          </p>
        )}
        {cancel ? (
          <p className="b-alert">
            Сервер отменит команду только до начала попытки. Если отправка уже
            началась, проверьте достоверный результат в журнале.
          </p>
        ) : (
          <fieldset
            disabled={operation.locked || !allowed || workspaceBusy}
            className="b-stack b-flow-fields"
          >
            <Field label="Новая дата и время">
              <input
                required
                type="datetime-local"
                value={at}
                onChange={(e) => setAt(e.target.value)}
              />
            </Field>
            <Field label="Часовой пояс команды">
              <input
                required
                list="command-zones"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              />
              <datalist id="command-zones">
                {timeZones.map((z) => (
                  <option key={z} value={z} />
                ))}
              </datalist>
            </Field>
          </fieldset>
        )}
        <Action
          type="submit"
          loading={operation.busy}
          disabled={
            !allowed || workspaceBusy || !supported || operation.blocked
          }
        >
          {operation.completed
            ? 'Обновить результат выполненного действия'
            : cancel
            ? 'Подтвердить отмену'
            : kind === 'retry'
            ? 'Подтвердить явный повтор'
            : 'Сохранить новое время'}
        </Action>
      </form>
    </Dialog>
  );
}
