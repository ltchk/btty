'use client';
import React, { useState } from 'react';
import { useBtty, useBttyData } from './api';
import { Action, dateText, Empty, LoadState, Panel, WriteOnly } from './ui';
import { MediaSelection } from './media';
import { RevisionDiff, RichPreview } from './content';
const origins: Record<string, string> = {
  MANUAL: 'Ручная правка',
  IMPORT: 'Импорт',
  SYNC: 'Синхронизация',
  RESTORE: 'Восстановление',
};
export function RevisionHistory({
  path,
  current,
  onRestore,
  assetUrl,
}: {
  path: string;
  current: any;
  onRestore: (number: number) => Promise<void>;
  assetUrl?: (id: string) => string;
}) {
  const [offset, setOffset] = useState(0),
    state = useBttyData(path + '?limit=20&offset=' + offset),
    [selected, setSelected] = useState<any>(),
    { busy, run } = useBtty();
  const caseId = path.split('/')[2],
    resolved = useBttyData(
      selected ? '/cases/' + caseId + '/revisions/' + selected.id : null
    );
  return (
    <Panel title="История редакций">
      <LoadState {...state} />
      {state.data?.map((r: any) => (
        <div className="b-history-row" key={r.id}>
          <div className="b-row">
            <div>
              <strong>Редакция {r.number}</strong> ·{' '}
              {origins[r.origin] || 'Изменение карточки'}
              <p className="b-muted">
                {dateText(r.createdAt)}
                {r.disposition === 'INCOMING'
                  ? ' · Входящее предложение, не текущий текст'
                  : ''}
                {r.restoredFromRevisionId ? ' · Из предыдущей редакции' : ''}
              </p>
            </div>
            <Action
              secondary
              onClick={() => setSelected(selected?.id === r.id ? null : r)}
            >
              Просмотр и сравнение · {r.number}
            </Action>
          </div>
        </div>
      ))}
      {state.data?.length === 0 && <Empty>История пока пуста.</Empty>}
      <div className="b-actions" style={{ marginTop: 16 }}>
        <Action
          secondary
          disabled={offset === 0 || state.loading}
          onClick={() => setOffset(Math.max(0, offset - 20))}
        >
          Предыдущие
        </Action>
        <Action
          secondary
          disabled={state.loading || (state.data?.length || 0) < 20}
          onClick={() => setOffset(offset + 20)}
        >
          Более ранние
        </Action>
      </div>
      {selected && (
        <section style={{ marginTop: 24 }}>
          <h3>
            Редакция {selected.number} · {selected.title || 'Без заголовка'}
          </h3>
          <RichPreview
            body={selected.body || ''}
            format={selected.format}
            assetUrl={assetUrl}
          />
          <LoadState {...resolved} />
          {resolved.data?.sourceMasterRevision && (
            <p className="b-muted">
              Основа: редакция основной статьи №
              {resolved.data.sourceMasterRevision.number}
            </p>
          )}
          <MediaSelection
            readonly
            value={selected.content?.media || []}
            onChange={() => {}}
          />
          <RevisionDiff before={selected} after={current} />
          <p className="b-muted">
            Восстановление создаёт новую редакцию. История останется.
          </p>
          <WriteOnly>
            <Action
              secondary
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Восстановить редакцию ' +
                      selected.number +
                      '? Будет создана новая редакция; несохранённые правки на экране будут заменены.'
                  )
                )
                  void run(async () => {
                    await onRestore(selected.number);
                    setSelected(null);
                    await state.reload();
                  }, 'Предыдущая редакция восстановлена как новая');
              }}
            >
              Восстановить редакцию {selected.number}
            </Action>
          </WriteOnly>
        </section>
      )}
    </Panel>
  );
}
