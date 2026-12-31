'use client';
import React, { createElement, useEffect, useMemo, useState } from 'react';
import {useSocialTextBudget,richSocialTextBudget,limitedSocialText} from './social-text-limit-preview';
import {socialTextBlock,socialTextIgnored} from './social-text-limits';
export const frozenImage = (id: string) => 'https://btty-assets.invalid/' + id;
export const imageId = (src: string) =>
  /^https:\/\/btty-assets\.invalid\/([a-f0-9-]{36})$/i.exec(src)?.[1];
export function changedSpan(before: string, after: string) {
  const a = Array.from(before),
    b = Array.from(after);
  let start = 0,
    end = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++;
  return {
    prefix: a.slice(0, start).join(''),
    removed: a.slice(start, a.length - end).join(''),
    added: b.slice(start, b.length - end).join(''),
    suffix: end ? a.slice(a.length - end).join('') : '',
  };
}
const allowed = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'span',
  'hr',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
]);
export function RichPreview({
  body,
  format,
  assetUrl,
  telegramSpoilers = false,
}: {
  body: string;
  format: string;
  assetUrl?: (id: string) => string;
  telegramSpoilers?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const textBudget=useSocialTextBudget();
  useEffect(() => setReady(true), []);
  const content = useMemo(() => {
    if(format!=='html')return limitedSocialText(body,textBudget);
    if (!ready) return body;
    const doc = new DOMParser().parseFromString(body, 'text/html');
    const budget=richSocialTextBudget(textBudget);
    const render = (node: Node, key: number): React.ReactNode => {
      if (node.nodeType === 3) return textBudget ? budget.text(node.textContent||'',key) : node.textContent;
      if (node.nodeType !== 1) return null;
      const e = node as Element,tag = e.tagName.toLowerCase();
      if (['script','style','iframe','object','embed','svg'].includes(tag)||textBudget&&socialTextIgnored.has(tag))
        return null;
      if(textBudget&&socialTextBlock.test(tag)&&!(textBudget.platform==='telegram'&&tag==='pre'))budget.boundary();
      const blockStart=budget.position;
      if(textBudget&&tag==='br')budget.boundary(true);
      const children = Array.from(e.childNodes).map((n, i) => render(n, i));
      if(textBudget&&socialTextBlock.test(tag)&&!(textBudget.platform==='telegram'&&tag==='pre'))budget.boundary(budget.position===blockStart);
      // Opt-in Telegram presentation only. Never forward user-supplied classes,
      // styles or handlers; the original markup stays in the material snapshot.
      if (telegramSpoilers && (tag === 'tg-spoiler' ||
        (tag === 'span' && e.hasAttribute('data-btty-spoiler')))) {
        return <span key={key} className="b-telegram-spoiler" title="Спойлер">{children}</span>;
      }
      if (tag === 'a') {
        const href = e.getAttribute('href') || '';
        return /^(https?:|mailto:|#)/i.test(href) ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ) : (
          <span key={key}>{children}</span>
        );
      }
      if (tag === 'img') {
        const src = e.getAttribute('src') || '',
          id = imageId(src);
        return id && assetUrl ? (
          <img
            key={key}
            loading="lazy"
            src={assetUrl(id)}
            alt={e.getAttribute('alt') || 'Изображение статьи'}
          />
        ) : (
          <span key={key} className="b-alert">
            Изображение:{' '}
            {e.getAttribute('alt') ||
              'внешняя ссылка сохранена, загрузка отключена'}
          </span>
        );
      }
      return allowed.has(tag) ? (
        createElement(
          tag,
          {
            key,
            ...(e.getAttribute('dir') ? { dir: e.getAttribute('dir') } : {}),
            ...(tag === 'ol' && e.getAttribute('start')
              ? { start: Number(e.getAttribute('start')) }
              : {}),
            ...(tag === 'td' || tag === 'th'
              ? {
                  colSpan: Number(e.getAttribute('colspan') || 1),
                  rowSpan: Number(e.getAttribute('rowspan') || 1),
                }
              : {}),
          },
          ...children
        )
      ) : (
        <React.Fragment key={key}>{children}</React.Fragment>
      );
    };
    return Array.from(doc.body.childNodes).map((n, i) => render(n, i));
  }, [body, format, ready, assetUrl, telegramSpoilers,textBudget?.platform,textBudget?.limit]);
  return <div className="b-preview">{content}</div>;
}
export function RevisionDiff({ before, after }: { before: any; after: any }) {
  const change = changedSpan(before?.body || '', after?.body || '');
  return (
    <div className="b-stack">
      <div className="b-split">
        <section>
          <h3>До · редакция {before?.number || 'на экране'}</h3>
          <p>{before?.title}</p>
          <RichPreview body={before?.body || ''} format={before?.format} />
        </section>
        <section>
          <h3>
            После ·{' '}
            {after?.number ? 'редакция ' + after.number : 'текущий текст'}
          </h3>
          <p>{after?.title}</p>
          <RichPreview body={after?.body || ''} format={after?.format} />
        </section>
      </div>
      <details>
        <summary>Изменённый фрагмент исходного текста</summary>
        {change.removed || change.added ? (
          <pre>
            <span>{change.prefix.slice(-160)}</span>
            <del style={{ background: '#c45a5a30' }}>{change.removed}</del>
            <ins style={{ background: '#40896030' }}>{change.added}</ins>
            <span>{change.suffix.slice(0, 160)}</span>
          </pre>
        ) : (
          <p>Текст совпадает.</p>
        )}
        <p className="b-muted">
          Медиа до: {(before?.content?.media || before?.media || []).length} ·
          после: {(after?.content?.media || after?.media || []).length}.
          Исторические файлы сохраняются.
        </p>
      </details>
    </div>
  );
}
export function bodyToText(body: string, format: string) {
  if (format !== 'html' || typeof DOMParser === 'undefined') return body;
  const doc = new DOMParser().parseFromString(body, 'text/html');
  doc.querySelectorAll('script,style,iframe').forEach((e) => e.remove());
  doc.querySelectorAll('a[href]').forEach((e) => {
    const href = e.getAttribute('href') || '';
    if (/^https?:/i.test(href) && e.textContent !== href)
      e.append(' (' + href + ')');
  });
  doc.querySelectorAll('br').forEach((e) => e.replaceWith('\n'));
  doc
    .querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,tr')
    .forEach((e) => e.append('\n'));
  return (doc.body.textContent || '').trim();
}
