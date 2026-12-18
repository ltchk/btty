'use client';
import React from 'react';
import Link from 'next/link';
import { useBttyData } from './api';
import { useCaseAssets } from './media';
import { dateText, LoadState, platforms, Status, freshnessState } from './ui';
import { BttyIcon } from './icons';
import { formatLabels } from './publications';
// Parse the summary in an inert template: no external media are mounted/fetched.
export function articleExcerpt(body: string, format: string) {
  if (format !== 'html') return body.slice(0, 600);
  if (typeof document === 'undefined') return '';
  const node = document.createElement('template');
  node.innerHTML = body;
  node.content
    .querySelectorAll('script,style,iframe,object,embed')
    .forEach((e) => e.remove());
  node.content
    .querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,div,br')
    .forEach((e) => e.after(document.createTextNode(' ')));
  return (node.content.textContent || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}
export const sourceUrl = (value: string) =>
  /^https:\/\/(?:docs|drive)\.google\.com\//.test(value) ? value : undefined;
export function CaseOverview({
  card,
  publications,
  select,
}: {
  card: any;
  publications: any[];
  select: (tab: string) => void;
}) {
  const master = useBttyData('/cases/' + card.id + '/master'),
    ctx = useCaseAssets();
  const derived = publications.filter((p) => p.kind === 'DERIVED');
  const versions = (ctx?.assets || [])
    .filter((a: any) => !a.archivedAt)
    .map((a: any) => a.versions[0])
    .filter(Boolean);
  const cover = versions.find((v: any) => v.mime.startsWith('image/'));
  const article = master.error ? undefined : master.data?.revision;
  const stale = derived.filter((p) => !p.fresh).length;
  const review = publications.filter(
    (p) => p.editorialStatus === 'IN_REVIEW'
  ).length;
  return (
    <>
      <section className="b-a-casehero">
        <div>
          <span className="b-a-eyebrow">
            Объект · {dateText(card.workDate?.slice(0, 10))}
          </span>
          <h1>{card.title}</h1>
          <p>{card.address || 'Адрес не указан'}</p>
          <div className="b-a-hero-meta">
            <span className={'b-a-tag ' + (stale ? 'amber' : 'green')}>
              {derived.length
                ? stale
                  ? stale + ' требуют актуализации'
                  : 'Актуальность без замечаний'
                : 'Производных пока нет'}
            </span>
            <span className="b-a-muted">
              {derived.length} производных публикаций
            </span>
          </div>
        </div>
        {cover ? (
          <img
            className="b-a-case-cover"
            src={ctx.url(cover.id)}
            alt={cover.media?.originalName || 'Фотография объекта'}
          />
        ) : (
          <div
            className="b-a-case-cover empty"
            aria-label="У объекта пока нет общей фотографии"
          >
            <BttyIcon name="leaf" />
          </div>
        )}
      </section>
      <div className="b-a-casegrid">
        <div className="b-a-stack">
          <section className="b-a-surface b-a-master">
            <div className="b-a-master-heading">
              <span className="b-a-wordpress" aria-hidden="true">
                W
              </span>
              <div>
                <h2>Основная статья</h2>
                <p>Канонический материал для сайта</p>
              </div>
              {article && (
                <span className="b-a-tag blue">Редакция {article.number}</span>
              )}
            </div>
            <LoadState {...master} />
            {article && (
              <>
                <h2 className="b-a-article-title">
                  {article.title || 'Статья пока без заголовка'}
                </h2>
                <p className="b-a-excerpt">
                  {articleExcerpt(article.body || '', article.format) ||
                    'Начните с этой статьи. От неё происходят публикации для всех площадок.'}
                </p>
              </>
            )}
            <div className="b-a-master-actions">
              <button
                className="b-a-button primary"
                onClick={() => select('article')}
              >
                <BttyIcon name="edit" />
                Открыть основную статью
              </button>
              <button
                className="b-a-button"
                disabled
                title="Content Sync Agent пока не реализован"
              >
                Синхронизировать публикации
              </button>
            </div>
            <p className="b-a-footnote">
              Работа со статьёй доступна без подключения WordPress.
              ИИ-синхронизация пока недоступна.
            </p>
          </section>
          <section className="b-a-surface">
            <div className="b-a-sectionhead">
              <h2>Исходные материалы</h2>
              <button
                className="b-a-textlink"
                onClick={() => select('sources')}
              >
                Сведения и источники <BttyIcon name="chevron" />
              </button>
            </div>
            <div className="b-a-pad">
              <h3>Описание работ</h3>
              {card.sourceDescription ? (
                <details className="b-a-description">
                  <summary>Прочитать исходное описание</summary>
                  <p>{card.sourceDescription}</p>
                </details>
              ) : (
                <p className="b-a-muted">Описание пока не добавлено.</p>
              )}
              <div className="b-a-source-list">
                {(card.sourceMaterials || []).map((s: any, i: number) => (
                  <div className="b-a-source" key={i}>
                    <BttyIcon name={s.kind === 'drive' ? 'doc' : 'media'} />
                    <div>
                      {s.kind === 'drive' && sourceUrl(s.url) ? (
                        <a
                          href={sourceUrl(s.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {s.label || 'Исходный документ ' + (i + 1)}
                        </a>
                      ) : (
                        <span>{s.label || 'Исходный материал ' + (i + 1)}</span>
                      )}
                      <small>
                        {s.kind === 'drive'
                          ? 'Ссылка на Google Drive · без импорта'
                          : 'Материал Postiz'}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <section className="b-a-surface">
            <div className="b-a-sectionhead">
              <h2>Фотографии и видео</h2>
              <button className="b-a-textlink" onClick={() => select('media')}>
                Все материалы <BttyIcon name="chevron" />
              </button>
            </div>
            <div className="b-a-pad">
              <LoadState {...ctx} />
              {versions.length ? (
                <div className="b-a-media-strip">
                  {versions.slice(0, 4).map((v: any) => (
                    <button
                      onClick={() => select('media')}
                      key={v.id}
                      aria-label={
                        'Открыть материалы: ' +
                        (v.media?.originalName || 'файл')
                      }
                    >
                      {v.mime.startsWith('image/') ? (
                        <img
                          src={ctx.url(v.id)}
                          alt={v.media?.originalName || 'Материал объекта'}
                          loading="lazy"
                        />
                      ) : (
                        <span>
                          <BttyIcon name="video" />
                          Видео
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                !ctx?.loading && (
                  <p className="b-a-muted">Общие медиа пока не добавлены.</p>
                )
              )}
            </div>
          </section>
        </div>
        <aside className="b-a-stack">
          <section className="b-a-surface">
            <div className="b-a-sectionhead">
              <h2>Публикации по статье</h2>
              <span className="b-a-tag">{derived.length}</span>
            </div>
            {derived.length ? (
              derived.map((p) => (
                <button
                  className="b-a-publication-row"
                  onClick={() => select('publications')}
                  key={p.id}
                >
                  <div>
                    <strong>{platforms[p.platformKey] || p.platformKey}</strong>
                    <small>{formatLabels[p.formatKey] || p.formatKey}</small>
                  </div>
                  <Status value={freshnessState(p)} group="freshness" />
                </button>
              ))
            ) : (
              <p className="b-a-pad b-a-muted">
                Производные публикации пока не созданы.
              </p>
            )}
          </section>
          <section className="b-a-surface">
            <div className="b-a-sectionhead">
              <h2>Проверка и результаты</h2>
            </div>
            <div className="b-a-results">
              <button onClick={() => select('review')}>
                <span>На согласовании</span>
                <strong>{review}</strong>
              </button>
              <button onClick={() => select('review')}>
                <span>Одобрено</span>
                <strong>
                  {
                    publications.filter((p) => p.editorialStatus === 'APPROVED')
                      .length
                  }
                </strong>
              </button>
            </div>
            <div className="b-a-pad">
              <Link
                className="b-a-button"
                href={'/btty/review?case=' + card.id}
              >
                Проверить материалы
              </Link>
              <p className="b-a-footnote">
                Одобрение и отправка — отдельные действия. Подробные результаты
                доступны в журнале.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
