'use client';
import './case-pages.css';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CaseAssetsProvider, CaseMedia, MediaSelection } from './media';
import { ReviewQueue } from './review';
import { Publications } from './publications';
import { insertAsset, visualSafe } from './article-editor';
import { useBtty, useBttyData } from './api';
import { LoadState, WriteOnly } from './ui';
import { MasterPane } from './master';
import { Dialog } from './dialog';
import { BttyIcon } from './icons';
import { CaseOverview } from './case-overview';
import { CaseDetails, CaseHistory } from './case-details';
const tabs = [
  ['overview', 'Объект'],
  ['article', 'Основная статья'],
  ['publications', 'Публикации'],
  ['media', 'Медиа объекта'],
  ['review', 'Согласование и результаты'],
  ['sources', 'Сведения и источники'],
  ['history', 'История объекта'],
];
export const caseTab = (value: string | null) =>
  tabs.some((x) => x[0] === value) ? value! : 'overview';
export function Workbench({ caseId }: { caseId: string }) {
  return (
    <CaseAssetsProvider key={caseId} caseId={caseId}>
      <WorkbenchBody caseId={caseId} />
    </CaseAssetsProvider>
  );
}
function WorkbenchBody({ caseId }: { caseId: string }) {
  const state = useBttyData('/cases/' + caseId + '/workbench'),
    [tab, setTab] = useState('overview'),
    [dirty, setDirty] = useState(false),
    [editing, setEditing] = useState(false),
    { role, busy } = useBtty();
  const setDirtyStable = useCallback((v: boolean) => setDirty(v), []);
  useEffect(() => {
    setTab(caseTab(new URL(window.location.href).searchParams.get('tab')));
  }, [caseId]);
  const select = (value: string) => {
    if (busy || value === tab) return;
    if (
      dirty &&
      !window.confirm('Есть несохранённые изменения. Закрыть редактор?')
    )
      return;
    if (tab === 'sources') void state.reload();
    setTab(caseTab(value));
    setDirty(false);
    const u = new URL(window.location.href);
    u.searchParams.set('tab', caseTab(value));
    window.history.replaceState(window.history.state, '', u);
  };
  const closeEdit = () => {
    if (
      !busy &&
      (!dirty ||
        window.confirm(
          'Есть несохранённые изменения. Закрыть сведения объекта?'
        ))
    ) {
      setEditing(false);
      setDirty(false);
      void state.reload();
    }
  };
  const data = state.error ? undefined : state.data,
    derived = data?.publications.filter((p: any) => p.kind === 'DERIVED') || [];
  return (
    <section className={tab === 'overview' ? 'b-a-page' : 'b-a-workbench'}>
      <div className="b-a-case-toolbar">
        <Link href="/btty/cases" className="b-a-textlink">
          <BttyIcon name="arrow" /> Весь контент
        </Link>
        <div>
          {tab === 'overview' ? (
            <WriteOnly>
              <button className="b-a-button" onClick={() => setEditing(true)}>
                <BttyIcon name="edit" />
                Изменить сведения
              </button>
            </WriteOnly>
          ) : (
            <button className="b-a-button" onClick={() => select('overview')}>
              К объекту
            </button>
          )}
        </div>
      </div>
      <LoadState {...state} />
      {data && (
        <>
          <nav className="b-a-case-tabs" aria-label="Разделы объекта">
            {tabs.map(([value, label]) => (
              <button
                key={value}
                aria-current={tab === value ? 'page' : undefined}
                onClick={() => select(value)}
              >
                {label}
                {value === 'publications' ? ' · ' + derived.length : ''}
              </button>
            ))}
          </nav>
          {tab === 'overview' && (
            <CaseOverview
              card={data.card}
              publications={data.publications}
              select={select}
            />
          )}
          {tab !== 'overview' && (
            <header className="b-a-context">
              <span>Объект</span>
              <h1>{data.card.title}</h1>
            </header>
          )}
          {editing && (
            <Dialog title="Сведения об объекте" close={closeEdit} busy={busy}>
              <CaseDetails
                card={data.card}
                onDirty={setDirtyStable}
                reload={async () => {
                  await state.reload();
                  setEditing(false);
                  setDirty(false);
                }}
              />
            </Dialog>
          )}
          {tab === 'article' && (
            <MasterPane
              caseCard={data.card}
              caseId={caseId}
              onSaved={state.reload}
              onDirty={setDirtyStable}
              extra={({ media, setMedia, editor, format, body }) => (
                <MediaSelection
                  value={media}
                  readonly={!['ADMIN', 'SUPERADMIN'].includes(role) || busy}
                  onChange={setMedia}
                  onInsert={
                    format === 'html' && visualSafe(body)
                      ? (id, label) => insertAsset(editor, id, label)
                      : undefined
                  }
                />
              )}
            />
          )}
          {tab === 'sources' && (
            <CaseDetails
              key={data.card.version}
              card={data.card}
              reload={state.reload}
              onDirty={setDirtyStable}
            />
          )}
          {tab === 'media' && <CaseMedia onDirty={setDirtyStable} />}
          {tab === 'publications' && (
            <Publications
              rows={derived}
              caseId={caseId}
              reload={state.reload}
              onDirty={setDirtyStable}
            />
          )}
          {tab === 'review' && <ReviewQueue caseId={caseId} embedded />}
          {tab === 'history' && (
            <CaseHistory card={data.card} reload={state.reload} />
          )}
        </>
      )}
    </section>
  );
}
