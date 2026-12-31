'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, useBtty, useBttyData } from './api';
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
import { ArticleEditor } from './article-editor';
import { RevisionHistory } from './history';
import { RevisionDiff, RichPreview, bodyToText } from './content';
import { AssetPreview, MediaSelection, useCaseAssets } from './media';
import { Dialog } from './dialog';
import { BttyIcon } from './icons';
import { useUnsaved } from './unsaved';
import './publication-media.css';
export const formatLabels: Record<string, string> = {
  post: 'Публикация',
  short_video: 'Короткое видео',
  story: 'История',
  article: 'Статья',
};
const noop = (_v: boolean) => {};
export function Publications({
  rows,
  caseId,
  reload,
  onDirty = noop,
}: {
  rows: any[];
  caseId: string;
  reload: () => Promise<unknown>;
  onDirty?: (v: boolean) => void;
}) {
  const catalog = useBttyData('/platforms'),
    { busy } = useBtty();
  const [selected, setSelected] = useState<string>(),
    [create, setCreate] = useState(false),
    [platform, setPlatform] = useState('telegram'),
    [dirty, setDirty] = useState(false);
  const reportDirty = useCallback(
    (v: boolean) => {
      setDirty(v);
      onDirty(v);
    },
    [onDirty]
  );
  const mayLeave = () =>
    !busy &&
    (!dirty ||
      window.confirm(
        'Есть несохранённые изменения публикации. Закрыть редактор?'
      ));
  const change = (id?: string) => {
    if (id === selected || !mayLeave()) return;
    setSelected(id);
    setCreate(false);
    reportDirty(false);
  };
  const startCreate = (key = 'telegram') => {
    if (!mayLeave()) return;
    setSelected(undefined);
    setPlatform(key);
    setCreate(true);
    reportDirty(false);
  };
  const closeCreate = () => {
    if (!mayLeave()) return;
    setCreate(false);
    reportDirty(false);
    void reload();
  };
  const keys = Array.from(
    new Set([
      ...(catalog.data || []).map((p: any) => p.key),
      ...rows.map((p) => p.platformKey),
    ])
  ) as string[];
  return (
    <section className="b-publications">
      <header className="b-a-sectionhead">
        <div>
          <h2>Публикации по основной статье</h2>
          <p className="b-muted">
            Материалы площадок связаны с одной статьёй. Ручная корректировка
            доступна по необходимости.
          </p>
        </div>
        <WriteOnly>
          <Action secondary disabled={busy} onClick={() => startCreate()}>
            Добавить черновик
          </Action>
        </WriteOnly>
      </header>
      {create && (
        <Dialog
          title="Новый производный черновик"
          close={closeCreate}
          busy={busy}
        >
          <CreatePublication
            caseId={caseId}
            initialPlatform={platform}
            onDirty={reportDirty}
            done={async (id) => {
              reportDirty(false);
              setCreate(false);
              setSelected(id);
              await reload();
            }}
          />
        </Dialog>
      )}
      {selected ? (
        <>
          <Action secondary disabled={busy} onClick={() => change(undefined)}>
            <BttyIcon name="arrow" />К площадкам
          </Action>
          <PublicationDetail
            key={selected}
            id={selected}
            caseId={caseId}
            reload={reload}
            onDirty={reportDirty}
          />
        </>
      ) : (
        <>
          <LoadState {...catalog} />
          <div className="b-platform-grid">
            {keys.map((key) => {
              const materials = rows.filter((p) => p.platformKey === key);
              return (
                <section
                  className="b-platform-group"
                  key={key}
                  aria-label={platforms[key] || key}
                >
                  <div className="b-a-sectionhead">
                    <h3>{platforms[key] || key}</h3>
                    <span className="b-muted">
                      {materials.length} материалов
                    </span>
                  </div>
                  {materials.map((p, index) => {
                    const media = p.revisionContent?.media || [];
                    return (
                      <article className="b-derived-card" key={p.id}>
                        <div className="b-derived-heading">
                          <h4>
                            {p.revisionTitle ||
                              formatLabels[p.formatKey] ||
                              p.formatKey}
                          </h4>
                          <span className="b-badge">
                            {formatLabels[p.formatKey] || p.formatKey}
                            {index ? ' · вариант ' + (index + 1) : ''}
                          </span>
                        </div>
                        <div
                          className="b-derived-states"
                          aria-label="Состояния материала"
                        >
                          <div>
                            <small>Актуальность</small>
                            <Status
                              value={freshnessState(p)}
                              group="freshness"
                            />
                          </div>
                          <div>
                            <small>Согласование</small>
                            <Status value={p.editorialStatus} group="review" />
                          </div>
                          <div>
                            <small>Отправка</small>
                            {p.deliveryMode === 'TELEGRAM' && p.deliveryStatus === 'SENT' ? (
                              <span>Опубликовано в Telegram</span>
                            ) : p.deliveryStatus ? (
                              <Status
                                value={p.deliveryStatus}
                                group="delivery"
                              />
                            ) : (
                              <span className="b-muted">Не назначена</span>
                            )}
                          </div>
                        </div>
                        {!!media.length && (
                          <div className="b-derived-media">
                            {media.slice(0, 3).map((m: any) => (
                              <AssetPreview
                                key={m.assetVersionId}
                                id={m.assetVersionId}
                                ids={media.map((x: any) => x.assetVersionId)}
                              />
                            ))}
                            {media.length > 3 && (
                              <span className="b-muted">
                                Ещё {media.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                        <p className="b-muted">
                          {p.scheduledAt
                            ? 'Запланировано: ' + dateText(p.scheduledAt)
                            : 'Изменено: ' + dateText(p.updatedAt)}
                          {p.deliveryMode === 'FAKE' ? ' · тестовый режим' : ''}
                        </p>
                        <Action
                          secondary
                          disabled={busy}
                          onClick={() => change(p.id)}
                        >
                          Открыть материал
                        </Action>
                      </article>
                    );
                  })}
                  {!materials.length && (
                    <div className="b-platform-empty">
                      <p className="b-muted">
                        Материал пока не подготовлен. Подключение канала не
                        требуется.
                      </p>
                      <WriteOnly>
                        <button
                          className="b-a-textlink"
                          disabled={busy}
                          onClick={() => startCreate(key)}
                        >
                          Добавить черновик
                        </button>
                      </WriteOnly>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
          {!keys.length && !catalog.loading && (
            <Empty>
              Площадки недоступны. Обновите список перед созданием черновика.
            </Empty>
          )}
        </>
      )}
    </section>
  );
}
export function CreatePublication({
  caseId,
  initialPlatform = 'telegram',
  fixedFormat,
  done,
  onDirty = noop,
}: {
  caseId: string;
  initialPlatform?: string;
  fixedFormat?: 'post' | 'story' | 'short_video';
  done: (id: string) => Promise<void>;
  onDirty?: (v: boolean) => void;
}) {
  const { request, run, busy, role } = useBtty(),
    catalog = useBttyData('/platforms');
  const [platform, setPlatform] = useState(initialPlatform),
    [format, setFormat] = useState<string>(fixedFormat || 'post'),
    [title, setTitle] = useState(''),
    [body, setBody] = useState(''),
    [submitted, setSubmitted] = useState(false);
  const key = useRef(''),
    snapshot = useRef<any>(undefined),
    createdId = useRef<string | undefined>(undefined);
  const allowedPlatforms: { key: string; formats: string[] }[] = (catalog.data || []).filter(
    (p: { key: string; formats: string[] }) => !fixedFormat ||
      (fixedFormat === 'story' ? p.key === 'instagram' : p.formats.includes(fixedFormat))
  );
  const platformFormats = allowedPlatforms.find(p => p.key === platform)?.formats;
  const formats = platformFormats ? (fixedFormat ? [fixedFormat] : platformFormats) : [];
  const allowed = formats.includes(format),
    writable = ['ADMIN', 'SUPERADMIN'].includes(role);
  const dirty =
    !!title ||
    !!body ||
    platform !== initialPlatform ||
    format !== (fixedFormat || 'post') ||
    submitted;
  useUnsaved(dirty || busy);
  useEffect(() => {
    key.current = crypto.randomUUID();
  }, []);
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  useEffect(() => {
    if (!submitted && formats.length && !formats.includes(format))
      setFormat(formats[0]);
  }, [platform, catalog.data, format, submitted]);
  const locked = !writable || busy || submitted;
  return (
    <form
      className="b-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!writable || busy || !allowed || !!catalog.error || catalog.loading)
          return;
        void run(async () => {
          if (createdId.current) {
            await done(createdId.current);
            return;
          }
          if (!snapshot.current) {
            const master = await request('/cases/' + caseId + '/master');
            snapshot.current = {
              variantKey: 'ui-' + key.current,
              platformKey: platform,
              formatKey: format,
              sourceMasterRevisionId: master.revision.id,
              content: { title, body, format: 'text' },
            };
          }
          setSubmitted(true);
          try {
            const p = await request(
              '/cases/' + caseId + '/publications',
              'POST',
              snapshot.current
            );
            createdId.current = p.id;
            await done(p.id);
          } catch (e) {
            if (
              e instanceof ApiError &&
              [400, 422].includes(e.status) &&
              !createdId.current
            ) {
              snapshot.current = undefined;
              setSubmitted(false);
            }
            throw e;
          }
        }, 'Производный черновик создан');
      }}
    >
      <LoadState {...catalog} />
      <div className="b-grid two">
        <Field label="Площадка черновика">
          <select
            value={platform}
            disabled={locked || catalog.loading}
            onChange={(e) => setPlatform(e.target.value)}
          >
            {allowedPlatforms.map(p => (
              <option key={p.key} value={p.key}>
                {platforms[p.key] || p.key}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Формат публикации">
          <select
            value={allowed ? format : ''}
            disabled={locked || !!fixedFormat || !formats.length}
            onChange={(e) => setFormat(e.target.value)}
          >
            {formats.map((f) => (
              <option key={f} value={f}>
                {formatLabels[f] || f}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Заголовок нового черновика">
        <input
          value={title}
          maxLength={500}
          disabled={locked}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Field label="Подготовленный текст">
        <textarea
          value={body}
          maxLength={100000}
          rows={6}
          disabled={locked}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      <p className="b-muted">
        Это ручное создание, не генерация ИИ. Сначала нужна сохранённая основная
        статья; подключать канал не требуется.
      </p>
      {submitted && (
        <p className="b-alert" role="status">
          Если ответ не получен, повтор использует те же данные и идентификатор.
          Не создавайте второй черновик вместо повторения.
        </p>
      )}
      <Action
        type="submit"
        loading={busy}
        disabled={!writable || catalog.loading || !!catalog.error || !allowed}
      >
        {submitted ? 'Повторить создание' : 'Создать черновик'}
      </Action>
    </form>
  );
}
export function PublicationDetail({
  id,
  caseId,
  reload,
  onDirty = () => {},
}: {
  id: string;
  caseId: string;
  reload: () => Promise<unknown>;
  onDirty?: (v: boolean) => void;
}) {
  const state = useBttyData('/cases/' + caseId + '/publications/' + id);
  return (
    <>
      <LoadState {...state} />
      {state.data && (
        <PublicationForm
          publication={state.data}
          caseId={caseId}
          onDirty={onDirty}
          reload={async () => {
            await state.reload();
            await reload();
          }}
        />
      )}
    </>
  );
}
export function PublicationForm({
  publication: p,
  caseId,
  reload,
  onDirty,
}: {
  publication: any;
  caseId: string;
  reload: () => Promise<unknown>;
  onDirty: (v: boolean) => void;
}) {
  const { request, run, busy, role } = useBtty(),
    assets = useCaseAssets();
  const [base, setBase] = useState(p),
    [draft, setDraft] = useState(p.revision.fullContent),
    [edit, setEdit] = useState(false),
    [history, setHistory] = useState(false),
    [freshness, setFreshness] = useState(false),
    [conflicted, setConflicted] = useState(false),
    [conflict, setConflict] = useState<any>();
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(base.revision.fullContent);
  useUnsaved(dirty);
  useEffect(() => {
    onDirty(dirty);
    return () => {
      onDirty(false);
    };
  }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty) {
      setBase(p);
      setDraft(p.revision.fullContent);
    } else if (p.version !== base.version) setConflicted(true);
  }, [p]);
  const writable = ['ADMIN', 'SUPERADMIN'].includes(role);
  return (
    <>
      <Panel>
        <div className="b-row">
          <h2>
            {platforms[p.platformKey] || p.platformKey} ·{' '}
            {formatLabels[p.formatKey] || p.formatKey}
          </h2>
          <p className="b-muted">Редакция {base.version}</p>
        </div>
        <div className="b-actions">
          <span>Актуальность:</span>
          <Status value={freshnessState(p)} group="freshness" />
          <span>Согласование:</span>
          <Status value={p.editorialStatus} group="review" />
          <span>Отправка:</span>
          {p.deliveryStatus ? (
            <Status value={p.deliveryStatus} group="delivery" />
          ) : (
            <a
              className="b-link"
              href={'/btty/cases/' + caseId + '?tab=review'}
            >
              Смотреть результаты
            </a>
          )}
        </div>
        <div className="b-actions" style={{ margin: '20px 0' }}>
          <WriteOnly>
            <Action secondary disabled={busy} onClick={() => setEdit(!edit)}>
              {edit ? 'Предпросмотр материала' : 'Ручная корректировка'}
            </Action>
            {!p.fresh && (
              <Action
                secondary
                disabled={dirty || busy || conflicted}
                onClick={() => setFreshness(!freshness)}
              >
                Проверить актуальность вручную
              </Action>
            )}
          </WriteOnly>
          <Action secondary onClick={() => setHistory(!history)}>
            История редакций
          </Action>
          <Action
            secondary
            onClick={() =>
              void run(async () => {
                await navigator.clipboard.writeText(
                  bodyToText(draft.body, draft.format)
                );
              }, 'Текст скопирован')
            }
          >
            Скопировать текст
          </Action>
        </div>
        {conflicted && (
          <div className="b-alert b-danger" role="alert">
            Другая редакция уже сохранена или материал заблокирован отправкой.
            Ваши правки остались на экране. Загрузите серверную редакцию для
            сравнения; автоматической перезаписи не будет.
          </div>
        )}
        {freshness && (
          <ManualFreshness
            publication={p}
            caseId={caseId}
            done={async () => {
              setFreshness(false);
              await reload();
            }}
          />
        )}
        {edit ? (
          <div className="b-stack">
            <Field label="Заголовок публикации">
              <input
                value={draft.title}
                maxLength={500}
                disabled={!writable || busy}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </Field>
            <Field label="Краткое описание">
              <textarea
                value={draft.summary}
                maxLength={10000}
                disabled={!writable || busy}
                onChange={(e) =>
                  setDraft({ ...draft, summary: e.target.value })
                }
              />
            </Field>
            <Field label="Разметка публикации">
              <select
                value={draft.format}
                disabled={!writable || busy}
                onChange={(e) => setDraft({ ...draft, format: e.target.value })}
              >
                <option value="text">Обычный текст</option>
                <option value="html">HTML</option>
                <option value="markdown">Markdown</option>
              </select>
            </Field>
            <ArticleEditor
              assetUrl={assets?.url}
              body={draft.body}
              format={draft.format}
              label="Текст производной публикации"
              disabled={!writable || busy}
              onChange={(body) => setDraft((d: any) => ({ ...d, body }))}
            />
            <Field label="Хештеги через пробел">
              <input
                value={draft.hashtags.join(' ')}
                disabled={!writable || busy}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    hashtags: e.target.value.split(/\s+/).filter(Boolean),
                  })
                }
              />
            </Field>
            <Field label="Ссылки · по одной в строке">
              <textarea
                value={draft.links.join('\n')}
                disabled={!writable || busy}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    links: e.target.value
                      .split('\n')
                      .map((x: string) => x.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Field>
            <MediaSelection
              value={draft.media}
              readonly={!writable || busy}
              onChange={(media) => setDraft((d: any) => ({ ...d, media }))}
            />
            <p className="b-muted">
              Дополнительные параметры площадки сохраняются. Ручная правка
              отзовёт одобрение и будет защищена от перезаписи будущей
              синхронизацией.
            </p>
            <p role="status">
              {dirty ? 'Есть несохранённые изменения' : 'Изменения сохранены'}
            </p>
            <Action
              disabled={
                !writable || !dirty || conflicted || draft.body.length > 100000
              }
              loading={busy}
              onClick={() =>
                void run(async () => {
                  if (!writable || busy || conflicted || !dirty) return;
                  try {
                    const next = await request(
                      '/cases/' + caseId + '/publications/' + p.id,
                      'PATCH',
                      { expectedVersion: base.version, content: draft }
                    );
                    setBase(next);
                    setDraft(next.revision.fullContent);
                    setEdit(false);
                    await reload();
                  } catch (e) {
                    if (e instanceof ApiError && e.status === 409)
                      setConflicted(true);
                    throw e;
                  }
                }, 'Публикация сохранена как ручная редакция')
              }
            >
              Сохранить корректировку
            </Action>
            <Action
              secondary
              disabled={busy}
              onClick={() =>
                void run(
                  async () =>
                    setConflict(
                      await request(
                        '/cases/' + caseId + '/publications/' + p.id
                      )
                    ),
                  'Серверная редакция загружена для сравнения'
                )
              }
            >
              Сравнить с сервером
            </Action>
            {conflict && (
              <section className="b-stack">
                <h3>Серверная редакция {conflict.version} и ваши изменения</h3>
                <RevisionDiff before={conflict.revision} after={draft} />
                <Action
                  secondary
                  disabled={busy}
                  onClick={() => {
                    if (
                      dirty &&
                      !window.confirm(
                        'Заменить несохранённые правки серверной редакцией?'
                      )
                    )
                      return;
                    setBase(conflict);
                    setDraft(conflict.revision.fullContent);
                    setConflict(undefined);
                    setConflicted(false);
                  }}
                >
                  Взять серверную редакцию
                </Action>
              </section>
            )}
          </div>
        ) : (
          <>
            <h3>{draft.title}</h3>
            {draft.summary && <p>{draft.summary}</p>}
            <RichPreview
              body={draft.body}
              format={draft.format}
              assetUrl={assets?.url}
            />
            <p>{draft.hashtags.join(' ')}</p>
            {draft.links.map((link: string) => (
              <a
                key={link}
                className="b-link"
                href={/^https?:\/\//i.test(link) ? link : undefined}
                target="_blank"
                rel="noopener noreferrer"
              >
                {link}
              </a>
            ))}
            <MediaSelection readonly value={draft.media} onChange={() => {}} />
          </>
        )}
      </Panel>
      {history && (
        <RevisionHistory
          path={'/cases/' + caseId + '/publications/' + p.id + '/history'}
          current={{ ...draft, number: base.version }}
          assetUrl={assets?.url}
          onRestore={async (number) => {
            if (!writable || busy) return;
            try {
              const next = await request(
                '/cases/' + caseId + '/publications/' + p.id + '/restore',
                'POST',
                { expectedVersion: base.version, revisionNumber: number }
              );
              setBase(next);
              setDraft(next.revision.fullContent);
              setConflicted(false);
              setConflict(undefined);
              await reload();
            } catch (e) {
              if (e instanceof ApiError && e.status === 409)
                setConflicted(true);
              throw e;
            }
          }}
        />
      )}
      <Provenance publication={p} caseId={caseId} />
    </>
  );
}
function Provenance({
  publication: p,
  caseId,
}: {
  publication: any;
  caseId: string;
}) {
  const state = useBttyData('/cases/' + caseId + '/revisions/' + p.revision.id),
    jobs = useBttyData(
      '/cases/' + caseId + '/publications/' + p.id + '/sync-jobs?limit=20'
    );
  return (
    <Panel title="Происхождение и проверки">
      <LoadState {...state} />
      {state.data && (
        <>
          <p>
            Основа:{' '}
            {state.data.sourceMasterRevision
              ? 'редакция статьи №' + state.data.sourceMasterRevision.number
              : 'источник не указан'}
          </p>
          <p className="b-muted">
            Создано: {dateText(state.data.createdAt)} ·{' '}
            {
              (
                {
                  MANUAL: 'вручную',
                  IMPORT: 'импорт',
                  RESTORE: 'восстановление',
                  SYNC: 'применение результата проверки',
                } as Record<string, string>
              )[state.data.origin]
            }
          </p>
          {state.data.manualChanges?.protected && (
            <p>Ручные правки защищены от автоматической перезаписи.</p>
          )}
          <details>
            <summary>Что изменено</summary>
            <p>
              {(state.data.provenance?.changedFields || [])
                .map(
                  (f: string) =>
                    ((
                      {
                        title: 'заголовок',
                        body: 'текст',
                        format: 'разметка',
                        media: 'медиа',
                        hashtags: 'хештеги',
                        links: 'ссылки',
                        summary: 'описание',
                        settings: 'параметры',
                      } as Record<string, string>
                    )[f] || 'параметры')
                )
                .join(', ') || 'Первоначальная версия'}
            </p>
          </details>
        </>
      )}
      <LoadState {...jobs} />
      {jobs.data?.map((j: any) => (
        <div className="b-history-row" key={j.id}>
          <span>{dateText(j.createdAt)}</span> ·{' '}
          {(
            {
              PENDING: 'Проверка начата',
              NO_CHANGE: 'Содержимое менять не требуется',
              CHANGED: 'Предложение применено',
              INCOMING: 'Есть входящее предложение',
              CONFLICT: 'Конфликт',
              ERROR: 'Ошибка проверки',
              STALE: 'Устаревший результат не применён',
            } as Record<string, string>
          )[j.status] || 'Результат проверки'}
          {j.result?.explanation && (
            <p className="b-muted">{j.result.explanation}</p>
          )}
        </div>
      ))}
    </Panel>
  );
}
export function ManualFreshness({
  publication: p,
  caseId,
  done,
}: {
  publication: any;
  caseId: string;
  done: () => Promise<void>;
}) {
  const current = useBttyData(
      '/cases/' + caseId + '/revisions/' + p.currentMasterRevisionId
    ),
    previous = useBttyData(
      p.revision.sourceMasterRevisionId
        ? '/cases/' + caseId + '/revisions/' + p.revision.sourceMasterRevisionId
        : null
    ),
    { request, run, busy, role } = useBtty();
  const [checked, setChecked] = useState(false),
    [note, setNote] = useState('');
  const blocked =
    busy ||
    !['ADMIN', 'SUPERADMIN'].includes(role) ||
    current.loading ||
    !!current.error ||
    previous.loading ||
    !!previous.error ||
    !current.data ||
    current.data.id !== p.currentMasterRevisionId;
  useEffect(
    () => setChecked(false),
    [p.version, p.currentMasterRevisionId, current.data?.id]
  );
  return (
    <Panel title="Ручная проверка актуальности">
      <p>
        ИИ не используется. Сравните основную статью и текущую публикацию.
        Подтверждайте только если публикация соответствует всем новым фактам.
      </p>
      <LoadState {...current} />
      <LoadState {...previous} />
      {current.data && (
        <RevisionDiff
          before={
            previous.data || {
              body: 'Источник первоначальной редакции не указан',
            }
          }
          after={current.data}
        />
      )}
      <label className="b-checkbox">
        <input
          type="checkbox"
          checked={checked}
          disabled={blocked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        Я проверил материал по этой редакции статьи; текст менять не требуется.
      </label>
      <Field label="Комментарий к проверке">
        <textarea
          value={note}
          disabled={blocked}
          maxLength={9000}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Action
        disabled={blocked || !checked || !note.trim()}
        loading={busy}
        onClick={() =>
          void run(async () => {
            if (blocked || !checked || !note.trim()) return;
            const job = await request(
              '/cases/' + caseId + '/publications/' + p.id + '/sync-jobs',
              'POST',
              {
                expectedVersion: p.version,
                expectedMasterRevisionId: current.data.id,
              }
            );
            const result = await request(
              '/cases/' +
                caseId +
                '/publications/' +
                p.id +
                '/sync-jobs/' +
                job.id +
                '/result',
              'POST',
              { outcome: 'no_change', explanation: 'Ручная проверка: ' + note }
            );
            if (!['NO_CHANGE'].includes(result.status))
              throw new Error(
                'Проверка устарела. Состояние публикации не подтверждено; обновите данные.'
              );
            await done();
          }, 'Актуальность подтверждена вручную без новой текстовой редакции')
        }
      >
        Подтвердить актуальность
      </Action>
    </Panel>
  );
}
