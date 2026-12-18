'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { ArticleEditor } from './article-editor';
import { RevisionHistory } from './history';
import { RevisionDiff, RichPreview, bodyToText } from './content';
import { AssetThumbnail, MediaSelection, useCaseAssets } from './media';
import { useUnsaved } from './unsaved';
export const formatLabels: Record<string, string> = {
  post: 'Публикация',
  short_video: 'Короткое видео',
  article: 'Статья',
};
export function Publications({
  rows,
  caseId,
  reload,
  onDirty,
}: {
  rows: any[];
  caseId: string;
  reload: () => Promise<unknown>;
  onDirty?: (v: boolean) => void;
}) {
  const catalog = useBttyData('/platforms'),
    [selected, setSelected] = useState<string>(),
    [create, setCreate] = useState(false),
    [dirty, setDirty] = useState(false);
  const reportDirty = useCallback(
    (v: boolean) => {
      setDirty(v);
      onDirty?.(v);
    },
    [onDirty]
  );
  const change = (id?: string) => {
    if (id === selected) return;
    if (
      dirty &&
      !window.confirm(
        'Есть несохранённые изменения публикации. Закрыть редактор?'
      )
    )
      return;
    setSelected(id);
    reportDirty(false);
  };
  const keys = Array.from(
    new Set([
      ...(catalog.data || []).map((p: any) => p.key),
      ...rows.map((p) => p.platformKey),
    ])
  ) as string[];
  return (
    <>
      <div className="b-row" style={{ marginBottom: 20 }}>
        <div>
          <h2>Публикации по площадкам</h2>
          <p className="b-muted">
            Основной сценарий — редактировать одну статью. Ручная правка
            отдельного материала — дополнительное действие.
          </p>
        </div>
        <WriteOnly>
          <Action secondary onClick={() => setCreate(!create)}>
            Добавить черновик
          </Action>
        </WriteOnly>
      </div>
      {create && (
        <CreatePublication
          caseId={caseId}
          done={async (id) => {
            setCreate(false);
            await reload();
            change(id);
          }}
        />
      )}
      {selected ? (
        <>
          <Action secondary onClick={() => change(undefined)}>
            ← К площадкам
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
        keys.map((key) => (
          <Panel key={key} title={platforms[key] || key}>
            {rows
              .filter((p) => p.platformKey === key)
              .map((p, index) => (
                <article className="b-case b-stack" key={p.id}>
                  <div className="b-row">
                    <h3>
                      {p.revisionTitle ||
                        formatLabels[p.formatKey] ||
                        p.formatKey}{' '}
                      · {formatLabels[p.formatKey] || p.formatKey}
                      {index > 0 ? ' · вариант ' + (index + 1) : ''}
                    </h3>
                    <span className="b-muted">
                      Изменена: {dateText(p.updatedAt)}
                    </span>
                  </div>
                  <div className="b-actions">
                    <span>Актуальность:</span>
                    <Status value={freshnessState(p)} group="freshness" />
                    <span>Согласование:</span>
                    <Status value={p.editorialStatus} group="review" />
                    <span>Отправка:</span>
                    <Status value={p.deliveryStatus || ''} group="delivery" />
                  </div>
                  {p.scheduledAt && (
                    <p className="b-muted">
                      Расписание: {dateText(p.scheduledAt)}
                      {p.deliveryMode === 'FAKE' ? ' · тестовый режим' : ''}
                    </p>
                  )}
                  <div className="b-media-grid">
                    {(p.revisionContent?.media || [])
                      .slice(0, 4)
                      .map((m: any) => (
                        <AssetThumbnail
                          compact
                          key={m.assetVersionId}
                          id={m.assetVersionId}
                        />
                      ))}
                  </div>
                  <Action secondary onClick={() => change(p.id)}>
                    Открыть материал и историю
                  </Action>
                </article>
              ))}
            {!rows.some((p) => p.platformKey === key) && (
              <p className="b-muted">
                Материалы для этой площадки пока не подготовлены.
              </p>
            )}
          </Panel>
        ))
      )}
    </>
  );
}
function CreatePublication({
  caseId,
  done,
}: {
  caseId: string;
  done: (id: string) => Promise<void>;
}) {
  const { request, run, busy } = useBtty(),
    catalog = useBttyData('/platforms');
  const [platform, setPlatform] = useState('telegram'),
    [format, setFormat] = useState('post'),
    [title, setTitle] = useState(''),
    [body, setBody] = useState('');
  const key = useRef('');
  useEffect(() => {
    key.current = crypto.randomUUID();
  }, []);
  return (
    <Panel title="Новый производный черновик">
      <form
        className="b-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const master = await request('/cases/' + caseId + '/master');
            const p = await request(
              '/cases/' + caseId + '/publications',
              'POST',
              {
                variantKey: 'ui-' + key.current,
                platformKey: platform,
                formatKey: format,
                sourceMasterRevisionId: master.revision.id,
                content: { title, body, format: 'text' },
              }
            );
            await done(p.id);
          }, 'Производный черновик создан');
        }}
      >
        <div className="b-grid two">
          <Field label="Площадка черновика">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              {catalog.data?.map((p: any) => (
                <option key={p.key} value={p.key}>
                  {platforms[p.key] || p.key}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Формат публикации">
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              {(
                catalog.data?.find((p: any) => p.key === platform)?.formats || [
                  'post',
                  'short_video',
                  'article',
                ]
              ).map((f: string) => (
                <option value={f} key={f}>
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
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field label="Подготовленный текст">
          <textarea
            value={body}
            maxLength={100000}
            rows={6}
            onChange={(e) => setBody(e.target.value)}
          />
        </Field>
        <p className="b-muted">
          Это ручное создание, не генерация ИИ. Подключать аккаунт площадки не
          требуется.
        </p>
        <Action type="submit" loading={busy}>
          Создать черновик
        </Action>
      </form>
    </Panel>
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
function PublicationForm({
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
    }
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
          <Status value={freshnessState(p)} group="freshness" />
          <Status value={p.editorialStatus} group="review" />
        </div>
        <div className="b-actions" style={{ margin: '20px 0' }}>
          <WriteOnly>
            <Action secondary onClick={() => setEdit(!edit)}>
              {edit ? 'Предпросмотр материала' : 'Ручная корректировка'}
            </Action>
            {!p.fresh && (
              <Action
                secondary
                disabled={dirty}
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
              readonly={!writable}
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
              disabled={!writable || !dirty || draft.body.length > 100000}
              loading={busy}
              onClick={() =>
                void run(async () => {
                  const next = await request(
                    '/cases/' + caseId + '/publications/' + p.id,
                    'PATCH',
                    { expectedVersion: base.version, content: draft }
                  );
                  setBase(next);
                  setDraft(next.revision.fullContent);
                  setEdit(false);
                  await reload();
                }, 'Публикация сохранена как ручная редакция')
              }
            >
              Сохранить корректировку
            </Action>
            <Action
              secondary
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
              <RevisionDiff before={conflict.revision} after={draft} />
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
            const next = await request(
              '/cases/' + caseId + '/publications/' + p.id + '/restore',
              'POST',
              { expectedVersion: base.version, revisionNumber: number }
            );
            setBase(next);
            setDraft(next.revision.fullContent);
            await reload();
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
function ManualFreshness({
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
    { request, run, busy } = useBtty();
  const [checked, setChecked] = useState(false),
    [note, setNote] = useState('');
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
          onChange={(e) => setChecked(e.target.checked)}
        />
        Я проверил материал по этой редакции статьи; текст менять не требуется.
      </label>
      <Field label="Комментарий к проверке">
        <textarea
          value={note}
          maxLength={9000}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Action
        disabled={
          !checked ||
          !note.trim() ||
          !current.data ||
          !!current.error ||
          previous.loading ||
          !!previous.error
        }
        loading={busy}
        onClick={() =>
          void run(async () => {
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
