'use client';
import React, { useEffect, useState } from 'react';
import { ApiError, useBtty, useBttyData } from './api';
import { Action, dateText, Field, LoadState, Panel, WriteOnly } from './ui';
import { useUnsaved } from './unsaved';
export function CaseDetails({
  card: c,
  reload,
  onDirty,
}: {
  card: any;
  reload: () => Promise<unknown>;
  onDirty: (value: boolean) => void;
}) {
  const { run, request, busy, role } = useBtty();
  const readonly = !['ADMIN', 'SUPERADMIN'].includes(role);
  const [conflict, setConflict] = useState<any>();
  const [title, setTitle] = useState(c.title),
    [address, setAddress] = useState(c.address || ''),
    [date, setDate] = useState(c.workDate?.slice(0, 10) || ''),
    [description, setDescription] = useState(c.sourceDescription || ''),
    [sources, setSources] = useState<any[]>(c.sourceMaterials || []);
  const dirty =
    title !== c.title ||
    address !== (c.address || '') ||
    date !== (c.workDate?.slice(0, 10) || '') ||
    description !== (c.sourceDescription || '') ||
    JSON.stringify(sources) !== JSON.stringify(c.sourceMaterials || []);
  useUnsaved(dirty);
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  return (
    <Panel title="Карточка и исходные материалы">
      <form
        className="b-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy || readonly || conflict || !dirty) return;
          void run(async () => {
            try {
              await request('/cases/' + c.id, 'PATCH', {
                expectedVersion: c.version,
                title,
                address: address || null,
                workDate: date || null,
                sourceDescription: description || null,
                sourceMaterials: sources,
              });
              await reload();
            } catch (e) {
              if (e instanceof ApiError && e.status === 409) {
                setConflict({ pending: true });
                try {
                  setConflict(await request('/cases/' + c.id));
                } catch {
                  setConflict({ unavailable: true });
                }
              }
              throw e;
            }
          });
        }}
      >
        {conflict && (
          <div role="alert" className="b-a-conflict">
            <strong>Карточка уже изменена в другом окне.</strong>
            <p>
              Ваши правки сохранены в этой форме. Автоматическая перезапись
              отключена.
            </p>
            {conflict.title && (
              <p>
                Текущая серверная версия: «{conflict.title}» · редакция{' '}
                {conflict.version}. Адрес: {conflict.address || 'не указан'}.
              </p>
            )}
            <p>
              Скопируйте нужные правки перед закрытием формы и загрузкой текущей
              карточки.
            </p>
          </div>
        )}
        <fieldset disabled={busy || readonly} className="b-a-fields">
          <Field label="Название объекта">
            <input
              value={title}
              required
              maxLength={300}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <div className="b-grid two">
            <Field label="Адрес объекта">
              <input
                value={address}
                maxLength={2000}
                onChange={(e) => setAddress(e.target.value)}
              />
            </Field>
            <Field label="Дата выполнения работ">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Исходное описание">
            <textarea
              value={description}
              maxLength={100000}
              rows={7}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <h3>Исходные документы</h3>
          <p className="b-muted">
            Ссылки на Google Drive сохраняются как источники. Подключение и
            загрузка документов не выполняются.
          </p>
          {sources.map((s, i) => (
            <div className="b-panel b-stack" key={i}>
              {s.kind === 'drive' ? (
                <>
                  <Field label={'Название документа ' + (i + 1)}>
                    <input
                      value={s.label || ''}
                      maxLength={300}
                      onChange={(e) =>
                        setSources(
                          sources.map((x, j) =>
                            j === i ? { ...x, label: e.target.value } : x
                          )
                        )
                      }
                    />
                  </Field>
                  <Field label={'Ссылка Google Drive ' + (i + 1)}>
                    <input
                      type="url"
                      required
                      value={s.url}
                      onChange={(e) =>
                        setSources(
                          sources.map((x, j) =>
                            j === i
                              ? {
                                  kind: 'drive',
                                  url: e.target.value,
                                  label: x.label,
                                }
                              : x
                          )
                        )
                      }
                    />
                  </Field>
                  <a
                    href={
                      /^https:\/\/(?:docs|drive)\.google\.com\//.test(s.url)
                        ? s.url
                        : undefined
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="b-link"
                  >
                    Открыть исходный документ ↗
                  </a>
                </>
              ) : (
                <p>Медиа из Postiz · {s.label || 'Исходный файл'}</p>
              )}
              <WriteOnly>
                <Action
                  secondary
                  onClick={() => setSources(sources.filter((_, j) => j !== i))}
                >
                  Убрать ссылку из карточки
                </Action>
              </WriteOnly>
            </div>
          ))}
        </fieldset>
        <WriteOnly>
          <div className="b-actions">
            <Action
              secondary
              disabled={busy || Boolean(conflict) || sources.length >= 100}
              onClick={() =>
                setSources([...sources, { kind: 'drive', url: '', label: '' }])
              }
            >
              Добавить документ
            </Action>
            <Action
              type="submit"
              className="b-a-save"
              loading={busy}
              disabled={busy || Boolean(conflict) || !dirty}
            >
              Сохранить карточку
            </Action>
          </div>
        </WriteOnly>
      </form>
    </Panel>
  );
}
export function CaseHistory({
  card,
  reload,
}: {
  card: any;
  reload: () => Promise<unknown>;
}) {
  const [offset, setOffset] = useState(0),
    state = useBttyData(
      '/cases/' + card.id + '/history?limit=20&offset=' + offset
    ),
    { request, run, busy } = useBtty();
  return (
    <Panel title="История карточки">
      <LoadState {...state} />
      {state.data?.map((r: any) => (
        <details className="b-history-row" key={r.id}>
          <summary>
            Редакция {r.number} · {dateText(r.createdAt)}
          </summary>
          <div className="b-stack">
            <h3>{r.snapshot.title}</h3>
            <p>
              {r.snapshot.address || 'Без адреса'} ·{' '}
              {dateText(r.snapshot.workDate)}
            </p>
            <p className="b-preview">{r.snapshot.sourceDescription}</p>
            <p className="b-muted">
              Исходных ссылок: {r.snapshot.sourceMaterials?.length || 0}
            </p>
            <WriteOnly>
              <Action
                secondary
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      'Восстановить карточку? Будет создана новая редакция.'
                    )
                  )
                    void run(async () => {
                      await request('/cases/' + card.id + '/restore', 'POST', {
                        expectedVersion: card.version,
                        revisionNumber: r.number,
                      });
                      await reload();
                      await state.reload();
                    });
                }}
              >
                Восстановить карточку · {r.number}
              </Action>
            </WriteOnly>
          </div>
        </details>
      ))}
      <div className="b-actions">
        <Action
          secondary
          disabled={!offset}
          onClick={() => setOffset(Math.max(0, offset - 20))}
        >
          Предыдущие
        </Action>
        <Action
          secondary
          disabled={(state.data?.length || 0) < 20}
          onClick={() => setOffset(offset + 20)}
        >
          Более ранние
        </Action>
      </div>
    </Panel>
  );
}
