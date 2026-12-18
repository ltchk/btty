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
export function TargetControl({
  publication: p,
  reload,
}: {
  publication: any;
  reload: () => Promise<unknown>;
}) {
  const { role } = useBtty();
  return (
    <details className="b-history-row">
      <summary>
        Способ публикации:{' '}
        {p.deliveryConfig?.mode === 'FAKE'
          ? 'тестовый провайдер'
          : p.deliveryConfig?.mode === 'MANUAL'
          ? 'ручная публикация'
          : 'не настроен'}
      </summary>
      <p className="b-muted">
        Реальные провайдеры закрыты. Смена получателя отзывает одобрение и
        блокирует ожидающие команды.
      </p>
      {['ADMIN', 'SUPERADMIN'].includes(role) ? (
        <TargetForm key={p.deliveryVersion} publication={p} reload={reload} />
      ) : (
        <p>{p.deliveryConfig?.label || 'Получатель не выбран'}</p>
      )}
    </details>
  );
}
function TargetForm({
  publication: p,
  reload,
}: {
  publication: any;
  reload: () => Promise<unknown>;
}) {
  const { request, run, busy } = useBtty();
  const [mode, setMode] = useState(p.deliveryConfig?.mode || 'MANUAL'),
    [recipient, setRecipient] = useState(
      p.deliveryConfig?.recipientKey?.startsWith('fake:')
        ? ''
        : p.deliveryConfig?.recipientKey || ''
    ),
    [label, setLabel] = useState(p.deliveryConfig?.label || ''),
    [simulation, setSimulation] = useState(
      p.deliveryConfig?.simulation || 'success'
    );
  return (
    <form
      className="b-stack"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await request(
            '/cases/' + p.caseId + '/publications/' + p.id + '/target',
            'PATCH',
            {
              expectedVersion: p.version,
              expectedDeliveryVersion: p.deliveryVersion,
              target:
                mode === 'FAKE'
                  ? {
                      mode,
                      recipientKey:
                        'fake:' + (p.platformKey || 'wordpress') + ':' + p.id,
                      label,
                      simulation,
                    }
                  : {
                      mode,
                      recipientKey: recipient,
                      label: label || recipient,
                    },
            }
          );
          await reload();
        }, 'Способ публикации сохранён. Материал возвращён в черновик.');
      }}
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
            value={recipient}
            maxLength={128}
            placeholder="Например: мой канал Telegram"
            onChange={(e) => setRecipient(e.target.value)}
          />
        </Field>
      )}
      <Field label="Понятное название получателя">
        <input
          required
          value={label}
          maxLength={300}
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
      <Action type="submit" loading={busy}>
        Сохранить способ публикации
      </Action>
    </form>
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
      kind: 'reschedule' | 'retry';
    }>();
  useEffect(() => {
    if (
      !state.data?.some((c: any) => ['READY', 'EXECUTING'].includes(c.status))
    )
      return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void state.reload();
    }, 5000);
    return () => clearInterval(timer);
  }, [state.data, state.reload]);
  return (
    <Panel title="Отправка и попытки">
      <div className="b-row">
        <p className="b-muted">
          Результаты тестового API и ручные отметки различаются.
        </p>
        <Action secondary onClick={() => state.reload()}>
          Обновить журнал
        </Action>
      </div>
      <LoadState {...state} />
      {state.data?.map((c: any) => (
        <section className="b-history-row b-stack" key={c.id}>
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
                    onClick={() => {
                      if (
                        window.confirm(
                          'Отменить запланированную тестовую команду до начала попытки?'
                        )
                      )
                        void run(async () => {
                          try {
                            await request(
                              '/dispatch/' + c.id + '/cancel',
                              'POST',
                              {
                                expectedVersion: c.version,
                                key: crypto.randomUUID(),
                              }
                            );
                          } finally {
                            await state.reload();
                            await onChange?.();
                          }
                        }, 'Запланированная команда отменена');
                    }}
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
          {!c.attempts.length && (
            <p className="b-muted">
              Попытки ещё не начинались. Для ожидающей команды отмена
              проверяется сервером до захвата worker.
            </p>
          )}
        </section>
      ))}
      {state.data?.length === 0 && (
        <Empty>
          Распоряжений отправкой пока нет. Одобрение само по себе их не создаёт.
        </Empty>
      )}
      <div className="b-actions">
        <Action
          secondary
          disabled={!offset}
          onClick={() => setOffset(Math.max(0, offset - 20))}
        >
          Предыдущие команды
        </Action>
        <Action
          secondary
          disabled={(state.data?.length || 0) < 20}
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
            setAction(undefined);
            await state.reload();
            await onChange?.();
          }}
        />
      )}
    </Panel>
  );
}
function CommandTime({
  command: c,
  kind,
  close,
  done,
}: {
  command: any;
  kind: 'reschedule' | 'retry';
  close: () => void;
  done: () => Promise<void>;
}) {
  const { request } = useBtty(),
    [zone, setZone] = useState(c.timeZone || defaultZone()),
    [at, setAt] = useState(() =>
      localInput(
        kind === 'reschedule' ? c.scheduledAt : new Date(Date.now() + 60000),
        c.timeZone || defaultZone()
      )
    ),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    attempt = useRef<any>(undefined);
  return (
    <Dialog
      title={
        kind === 'retry'
          ? 'Явный повтор безопасной тестовой попытки'
          : 'Изменить время тестовой команды'
      }
      close={close}
      busy={busy}
    >
      <form
        className="b-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          void (async () => {
            try {
              attempt.current ??= {
                expectedVersion: c.version,
                key: crypto.randomUUID(),
                at: zonedISO(at, zone),
                timeZone: zone,
              };
              await request(
                '/dispatch/' + c.id + '/' + kind,
                'POST',
                attempt.current
              );
              await done();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          })();
        }}
      >
        {error && (
          <p role="alert" className="b-alert b-danger">
            {error}
          </p>
        )}
        <Field label="Новая дата и время">
          <input
            type="datetime-local"
            required
            value={at}
            disabled={!!attempt.current}
            onChange={(e) => setAt(e.target.value)}
          />
        </Field>
        <Field label="Часовой пояс команды">
          <input
            required
            list="command-zones"
            value={zone}
            disabled={!!attempt.current}
            onChange={(e) => setZone(e.target.value)}
          />
          <datalist id="command-zones">
            {timeZones.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
        </Field>
        <p className="b-muted">
          Сервер повторно проверит одобрение, актуальность, получателя и
          отсутствие конфликта. Для неизвестного результата повтор не
          предлагается.
        </p>
        <Action type="submit" loading={busy}>
          {kind === 'retry'
            ? 'Подтвердить явный повтор'
            : 'Сохранить новое время'}
        </Action>
      </form>
    </Dialog>
  );
}
