'use client';
import { CaseAssetsProvider, CaseMedia, MediaSelection } from './media';
import { ReviewQueue } from './review';
import { Publications, formatLabels } from './publications';
import { insertAsset, visualSafe } from './article-editor';
import React, { useCallback, useEffect, useState } from 'react';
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
import { MasterPane } from './master';
import { useUnsaved } from './unsaved';
export function Workbench({ caseId }: { caseId: string }) {
  return (
    <CaseAssetsProvider caseId={caseId}>
      <WorkbenchBody caseId={caseId} />
    </CaseAssetsProvider>
  );
}
function WorkbenchBody({ caseId }: { caseId: string }) {
  const state = useBttyData('/cases/' + caseId + '/workbench'),
    [tab, setTab] = useState('article'),
    [dirty, setDirty] = useState(false),
    { role } = useBtty();
  const setDirtyStable = useCallback((v: boolean) => setDirty(v), []);
  const tabs = [
    ['article', 'Основная статья'],
    ['publications', 'Публикации'],
    ['media', 'Медиа объекта'],
    ['review', 'Согласование и результаты'],
    ['sources', 'Исходные материалы'],
    ['history', 'История объекта'],
  ];
  const select = (value: string) => {
    if (value === tab) return;
    if (
      dirty &&
      !window.confirm('Есть несохранённые изменения. Закрыть редактор?')
    )
      return;
    setTab(value);
    setDirty(false);
  };
  const derived =
    state.data?.publications.filter((p: any) => p.kind === 'DERIVED') || [];
  return (
    <>
      <Link className="b-link" href="/btty/cases">
        ← Все объекты
      </Link>
      <LoadState {...state} />
      {state.data && (
        <>
          <div className="b-row">
            <div>
              <h1>{state.data.card.title}</h1>
              <p>
                {state.data.card.address || 'Адрес не указан'} · Работы:{' '}
                {dateText(state.data.card.workDate?.slice(0, 10))}
              </p>
              <p className="b-muted">
                Материалов: {state.data.publications.length} · Требуют
                актуализации: {derived.filter((p: any) => !p.fresh).length}
              </p>
            </div>
            <Link className="b-link" href={'/btty/review?case=' + caseId}>
              Перейти к согласованию
            </Link>
          </div>
          <nav className="b-detail-tabs" aria-label="Разделы объекта">
            {tabs.map(([value, label]) => (
              <Action
                key={value}
                secondary
                aria-selected={tab === value}
                onClick={() => select(value)}
              >
                {label}
              </Action>
            ))}
          </nav>
          {tab === 'article' && (
            <>
              <MasterPane
                caseId={caseId}
                onSaved={state.reload}
                onDirty={setDirtyStable}
                extra={({ media, setMedia, editor, format, body }) => (
                  <MediaSelection
                    value={media}
                    readonly={!['ADMIN', 'SUPERADMIN'].includes(role)}
                    onChange={setMedia}
                    onInsert={
                      format === 'html' && visualSafe(body)
                        ? (id, label) => insertAsset(editor, id, label)
                        : undefined
                    }
                  />
                )}
              />
              <Panel title="Производные материалы">
                {derived.length ? (
                  derived.map((p: any) => (
                    <div className="b-history-row b-row" key={p.id}>
                      <span>
                        {platforms[p.platformKey] || p.platformKey} ·{' '}
                        {formatLabels[p.formatKey] || p.formatKey}
                      </span>
                      <div className="b-actions">
                        <Status value={freshnessState(p)} group="freshness" />
                        <Status value={p.editorialStatus} group="review" />
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty>Материалы для площадок пока не подготовлены.</Empty>
                )}
                <Action secondary onClick={() => select('publications')}>
                  Открыть публикации по площадкам
                </Action>
              </Panel>
            </>
          )}
          {tab === 'sources' && (
            <CaseDetails
              key={state.data.card.version}
              card={state.data.card}
              reload={state.reload}
              onDirty={setDirtyStable}
            />
          )}{' '}
          {tab === 'media' && <CaseMedia />}
          {tab === 'publications' && (
            <Publications
              rows={derived}
              caseId={caseId}
              reload={state.reload}
              onDirty={setDirtyStable}
            />
          )}{' '}
          {tab === 'review' && <ReviewQueue caseId={caseId} embedded />}
          {tab === 'history' && (
            <CaseHistory card={state.data.card} reload={state.reload} />
          )}
        </>
      )}
    </>
  );
}
function CaseDetails({
  card: c,
  reload,
  onDirty,
}: {
  card: any;
  reload: () => Promise<unknown>;
  onDirty: (value: boolean) => void;
}) {
  const { run, request, busy } = useBtty();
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
          void run(async () => {
            await request('/cases/' + c.id, 'PATCH', {
              expectedVersion: c.version,
              title,
              address: address || null,
              workDate: date || null,
              sourceDescription: description || null,
              sourceMaterials: sources,
            });
            await reload();
          });
        }}
      >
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
        <WriteOnly>
          <div className="b-actions">
            <Action
              secondary
              disabled={sources.length >= 100}
              onClick={() =>
                setSources([...sources, { kind: 'drive', url: '', label: '' }])
              }
            >
              Добавить документ
            </Action>
            <Action type="submit" loading={busy} disabled={!dirty}>
              Сохранить карточку
            </Action>
          </div>
        </WriteOnly>
      </form>
    </Panel>
  );
}
function CaseHistory({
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
