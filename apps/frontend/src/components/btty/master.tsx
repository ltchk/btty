'use client';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { Editor } from '@tiptap/react';
import { ApiError, useBtty, useBttyData } from './api';
import {
  Action,
  dateText,
  Field,
  LoadState,
  Panel,
  Status,
  WriteOnly,
} from './ui';
import { ArticleEditor } from './article-editor';
import { RevisionDiff, RichPreview } from './content';
import { RevisionHistory } from './history';
import { useUnsaved } from './unsaved';
import { EditorLayout, ArticleOutline } from './editor-layout';
import { Dialog } from './dialog';
import { BttyIcon } from './icons';
import { visualSafe } from './article-editor';
export function MasterPane({
  caseId,
  onSaved,
  onDirty,
  extra,
  caseCard,
}: {
  caseId: string;
  caseCard?: any;
  onSaved: () => Promise<unknown>;
  onDirty: (dirty: boolean) => void;
  extra?: (props: {
    media: any[];
    setMedia: (v: any[]) => void;
    editor: Editor | null;
    format: string;
    body: string;
  }) => React.ReactNode;
}) {
  const state = useBttyData('/cases/' + caseId + '/master');
  return (
    <>
      <LoadState {...state} />
      {state.data && (
        <MasterForm
          key={state.data.id}
          publication={state.data}
          caseId={caseId}
          onSaved={async () => {
            await state.reload();
            await onSaved();
          }}
          onDirty={onDirty}
          extra={extra}
          caseCard={caseCard}
        />
      )}
    </>
  );
}
function draftFrom(p: any) {
  return {
    title: p.revision.title,
    body: p.revision.body,
    format: p.revision.format,
    media: p.revision.content?.media || [],
  };
}
export function MasterForm({
  publication: p,
  caseId,
  onSaved,
  onDirty,
  extra,
  caseCard,
}: any) {
  const { run, request, busy, role } = useBtty(),
    { backendUrl } = useVariables();
  const [base, setBase] = useState(p),
    [draft, setDraft] = useState(() => draftFrom(p)),
    [latest, setLatest] = useState<any>(),
    [conflict, setConflict] = useState(false),
    [panel, setPanel] = useState<'history' | 'preview' | null>(null),
    [editor, setEditor] = useState<Editor | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftFrom(base));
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
      setDraft(draftFrom(p));
    } else if (p.version !== base.version) {
      setLatest(p);
      setConflict(true);
    }
  }, [p]);
  const writable = ['ADMIN', 'SUPERADMIN'].includes(role),
    assetUrl = useCallback(
      (id: string) =>
        backendUrl +
        '/btty/v1/cases/' +
        caseId +
        '/asset-versions/' +
        id +
        '/download',
      [backendUrl, caseId]
    );
  const save = (): void => {
    if (!writable || busy || conflict || !dirty || draft.body.length > 100000)
      return;
    void run(async () => {
      try {
        const next = await request('/cases/' + caseId + '/master', 'PATCH', {
          expectedVersion: base.version,
          ...draft,
        });
        setBase(next);
        setDraft(draftFrom(next));
        setConflict(false);
        setLatest(null);
        await onSaved();
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) setConflict(true);
        throw e;
      }
    }, 'Статья сохранена. Проверьте актуальность производных публикаций.');
  };
  const titleRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const e = titleRef.current;
      if (e) {
        e.style.height = 'auto';
        e.style.height = e.scrollHeight + 'px';
      }
    };
    fit();
    window.addEventListener('resize', fit);
    let width = -1;
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver((entries) => {
            const next = entries[0].contentRect.width;
            if (next !== width) {
              width = next;
              fit();
            }
          });
    if (titleRef.current) observer?.observe(titleRef.current);
    return () => {
      window.removeEventListener('resize', fit);
      observer?.disconnect();
    };
  }, [draft.title]);
  return (
    <EditorLayout
      onSave={save}
      actions={
        <>
          <button
            type="button"
            className="b-a-button"
            disabled={busy}
            onClick={() => setPanel('history')}
          >
            <BttyIcon name="history" />
            История редакций
          </button>
          <button
            type="button"
            className="b-a-button"
            disabled={busy}
            onClick={() => setPanel('preview')}
          >
            <BttyIcon name="eye" />
            Предпросмотр
          </button>
        </>
      }
      sidebar={
        <>
          <section className="b-article-sources">
            <h3>Источники объекта</h3>
            <strong>{caseCard?.title || 'Основная статья'}</strong>
            {caseCard?.sourceDescription && (
              <details>
                <summary>Описание работ</summary>
                <p>{caseCard.sourceDescription}</p>
              </details>
            )}
            {(caseCard?.sourceMaterials || [])
              .filter(
                (x: any) =>
                  x.kind === 'drive' &&
                  /^https:\/\/(?:docs|drive)\.google\.com\//.test(x.url)
              )
              .map((x: any, i: number) => (
                <a
                  key={i}
                  href={x.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {x.label || 'Исходный документ'} <BttyIcon name="external" />
                </a>
              ))}
            <a href={'/btty/cases/' + caseId + '?tab=sources'}>
              Все сведения и источники <BttyIcon name="chevron" />
            </a>
          </section>
          <ArticleOutline
            editor={editor}
            available={draft.format === 'html' && visualSafe(draft.body)}
          />
          <details>
            <summary>
              <BttyIcon name="media" />
              Материалы статьи · {draft.media.length}
            </summary>
            {extra?.({
              media: draft.media,
              setMedia: (media: any[]) => {
                if (writable && !busy) setDraft((v: any) => ({ ...v, media }));
              },
              editor,
              format: draft.format,
              body: draft.body,
            })}
            <a href={'/btty/cases/' + caseId + '?tab=media'}>
              Общие медиа объекта <BttyIcon name="chevron" />
            </a>
          </details>
        </>
      }
      footer={
        <>
          <span role="status" className={dirty ? 'b-error-note' : 'b-muted'}>
            {dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены'}
          </span>
          <WriteOnly>
            <div>
              <Action
                className="b-a-save"
                onClick={save}
                disabled={!dirty || conflict || draft.body.length > 100000}
                loading={busy}
              >
                Сохранить статью
              </Action>
              <Action secondary disabled title="ИИ-агент ещё не реализован">
                Сохранить и синхронизировать
              </Action>
            </div>
            <p>
              Сохранение статьи потребует проверки актуальности производных.
              ИИ-синхронизация пока недоступна.
            </p>
          </WriteOnly>
        </>
      }
    >
      <section className="b-article-paper">
        <div className="b-article-paper-meta">
          <span>
            КАНОНИЧЕСКАЯ СТАТЬЯ · Редакция {base.revision.number} ·{' '}
            {dateText(base.revision.createdAt)}
          </span>
          {dirty ? (
            <span>Изменения ещё не согласованы</span>
          ) : (
            <Status value={p.editorialStatus} group="review" />
          )}
        </div>
        <div className="b-article-title">
          <label htmlFor={'master-title-' + caseId}>Заголовок статьи</label>
          <textarea
            ref={titleRef}
            id={'master-title-' + caseId}
            rows={2}
            maxLength={500}
            placeholder="Заголовок основной статьи"
            value={draft.title}
            disabled={!writable || busy}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </div>
        <details className="b-article-formats">
          <summary>Формат текста</summary>
          <Field label="Формат статьи">
            <select
              value={draft.format}
              disabled={!writable || busy}
              onChange={(e) => {
                if (
                  window.confirm(
                    'Сменить формат? Текст не будет автоматически преобразован. Проверьте разметку перед сохранением.'
                  )
                )
                  setDraft({ ...draft, format: e.target.value });
              }}
            >
              <option value="html">Форматированная статья (HTML)</option>
              <option value="text">Обычный текст</option>
              <option value="markdown">Markdown</option>
            </select>
          </Field>
        </details>
        <ArticleEditor
          studio
          assetUrl={assetUrl}
          body={draft.body}
          format={draft.format}
          disabled={!writable || busy}
          onChange={(body) => setDraft((d: any) => ({ ...d, body }))}
          onReady={setEditor}
        />
      </section>
      {conflict && (
        <div className="b-alert b-danger b-article-conflict" role="alert">
          <h3>Обнаружено параллельное изменение</h3>
          <p>
            Ваш текст остался в редакторе. Загрузите серверную редакцию для
            сравнения.
          </p>
          <Action
            secondary
            disabled={busy}
            onClick={() =>
              void run(async () => {
                setLatest(await request('/cases/' + caseId + '/master'));
              }, 'Серверная редакция загружена для сравнения')
            }
          >
            Сравнить с сервером
          </Action>
          {latest && (
            <>
              <RevisionDiff before={latest.revision} after={draft} />
              <Action
                secondary
                onClick={() => {
                  if (
                    window.confirm(
                      'Заменить текст на экране серверной редакцией? Несохранённые правки будут отменены.'
                    )
                  ) {
                    setBase(latest);
                    setDraft(draftFrom(latest));
                    setLatest(null);
                    setConflict(false);
                  }
                }}
              >
                Принять серверную редакцию
              </Action>
            </>
          )}
        </div>
      )}

      {panel && (
        <Dialog
          title={
            panel === 'preview'
              ? 'Предпросмотр статьи'
              : 'История основной статьи'
          }
          close={() => setPanel(null)}
          busy={busy}
        >
          {panel === 'preview' ? (
            <section>
              <h2>{draft.title}</h2>
              <RichPreview
                body={draft.body}
                format={draft.format}
                assetUrl={assetUrl}
              />
            </section>
          ) : (
            <RevisionHistory
              path={'/cases/' + caseId + '/master/history'}
              current={{ ...draft, number: base.revision.number }}
              assetUrl={assetUrl}
              onRestore={async (number) => {
                try {
                  const next = await request(
                    '/cases/' + caseId + '/master/restore',
                    'POST',
                    { expectedVersion: base.version, revisionNumber: number }
                  );
                  setBase(next);
                  setDraft(draftFrom(next));
                  setConflict(false);
                  setLatest(null);
                  await onSaved();
                } catch (e) {
                  if (e instanceof ApiError && e.status === 409) {
                    setConflict(true);
                    setPanel(null);
                  }
                  throw e;
                }
              }}
            />
          )}
        </Dialog>
      )}
    </EditorLayout>
  );
}
