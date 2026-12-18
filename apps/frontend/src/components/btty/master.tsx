'use client';
import React, { useCallback, useEffect, useState } from 'react';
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
export function MasterPane({
  caseId,
  onSaved,
  onDirty,
  extra,
}: {
  caseId: string;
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
function MasterForm({ publication: p, caseId, onSaved, onDirty, extra }: any) {
  const { run, request, busy, role } = useBtty(),
    { backendUrl } = useVariables();
  const [base, setBase] = useState(p),
    [draft, setDraft] = useState(() => draftFrom(p)),
    [latest, setLatest] = useState<any>(),
    [conflict, setConflict] = useState(false),
    [history, setHistory] = useState(false),
    [preview, setPreview] = useState(false),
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
  const save = (): void =>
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
  return (
    <>
      <Panel className="b-master">
        <div className="b-row">
          <div>
            <span className="b-eyebrow">ГЛАВНЫЙ МАТЕРИАЛ · WORDPRESS</span>
            <h2 style={{ marginTop: 8 }}>Основная статья</h2>
            <p className="b-muted">
              Редакция {base.version} · {dateText(base.revision.createdAt)} ·
              подключение WordPress не требуется
            </p>
          </div>
          <Status value={p.editorialStatus} group="review" />
        </div>
        <div className="b-stack" style={{ marginTop: 20 }}>
          <Field label="Заголовок статьи">
            <input
              maxLength={500}
              value={draft.title}
              disabled={!writable || busy}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </Field>
          <details>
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
            assetUrl={assetUrl}
            body={draft.body}
            format={draft.format}
            disabled={!writable || busy}
            onChange={(body) => setDraft((d: any) => ({ ...d, body }))}
            onReady={setEditor}
          />
          {extra?.({
            media: draft.media,
            setMedia: (media: any[]) => setDraft((v: any) => ({ ...v, media })),
            editor,
            format: draft.format,
            body: draft.body,
          })}
          <div className="b-row">
            <span role="status" className={dirty ? 'b-error-note' : 'b-muted'}>
              {dirty
                ? 'Есть несохранённые изменения'
                : 'Все изменения сохранены'}
            </span>
            <div className="b-actions">
              <Action secondary onClick={() => setPreview(!preview)}>
                {preview ? 'Скрыть предпросмотр' : 'Предпросмотр'}
              </Action>
              <Action secondary onClick={() => setHistory(!history)}>
                История редакций
              </Action>
            </div>
          </div>
          <WriteOnly>
            <div className="b-actions b-save-actions">
              <Action
                onClick={save}
                disabled={!dirty || draft.body.length > 100000}
                loading={busy}
              >
                Сохранить статью
              </Action>
              <Action secondary disabled title="ИИ-агент ещё не реализован">
                Сохранить и синхронизировать
              </Action>
            </div>
            <p className="b-muted">
              Интеллектуальная синхронизация пока недоступна. Сохранение статьи
              помечает производные публикации как требующие актуализации.
            </p>
          </WriteOnly>
        </div>
        {conflict && (
          <div className="b-alert b-danger" role="alert">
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
        {preview && (
          <Panel title="Предпросмотр статьи">
            <h3>{draft.title}</h3>
            <RichPreview
              body={draft.body}
              format={draft.format}
              assetUrl={assetUrl}
            />
          </Panel>
        )}
      </Panel>
      {history && (
        <RevisionHistory
          path={'/cases/' + caseId + '/master/history'}
          current={{ ...draft, number: base.version }}
          assetUrl={assetUrl}
          onRestore={async (number) => {
            const next = await request(
              '/cases/' + caseId + '/master/restore',
              'POST',
              { expectedVersion: base.version, revisionNumber: number }
            );
            setBase(next);
            setDraft(draftFrom(next));
            setConflict(false);
            await onSaved();
          }}
        />
      )}
    </>
  );
}
