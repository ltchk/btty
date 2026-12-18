'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import { BttyIcon } from './icons';
import { useArticleFocus } from './focus-mode';
import './editor-layout.css';
export function ArticleOutline({
  editor,
  available,
}: {
  editor: Editor | null;
  available: boolean;
}) {
  const [headings, setHeadings] = useState<
    { text: string; pos: number; level: number }[]
  >([]);
  useEffect(() => {
    if (!editor) return;
    const collect = () => {
      const rows: typeof headings = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading' && rows.length < 50)
          rows.push({
            text: node.textContent || 'Без названия',
            pos,
            level: node.attrs.level,
          });
      });
      setHeadings(rows);
    };
    collect();
    const changed = ({ transaction }: any) => {
      if (transaction.docChanged) collect();
    };
    editor.on('transaction', changed);
    return () => {
      editor.off('transaction', changed);
    };
  }, [editor]);
  return (
    <section className="b-article-outline" aria-label="Структура статьи">
      <h3>В этой статье</h3>
      {!available ? (
        <p>Структура доступна в визуальном редакторе HTML.</p>
      ) : headings.length ? (
        headings.map((h) => (
          <button
            key={h.pos}
            type="button"
            style={{ paddingLeft: h.level > 2 ? 12 : 0 }}
            onClick={() =>
              editor
                ?.chain()
                .focus()
                .setTextSelection(h.pos + 1)
                .scrollIntoView()
                .run()
            }
          >
            {h.text}
          </button>
        ))
      ) : (
        <p>Добавьте заголовки — здесь появится структура.</p>
      )}
    </section>
  );
}
export function EditorLayout({
  children,
  actions,
  sidebar,
  footer,
  onSave,
}: {
  children: React.ReactNode;
  actions: React.ReactNode;
  sidebar: React.ReactNode;
  footer: React.ReactNode;
  onSave: () => void;
}) {
  const root = useRef<HTMLDivElement>(null),
    { focus, change } = useArticleFocus(root);
  return (
    <div
      ref={root}
      className="b-article-layout"
      data-focus={focus ? 'true' : 'false'}
      onKeyDown={(e) => {
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === 's' &&
          !e.altKey &&
          !e.nativeEvent.isComposing &&
          !(e.target as Element).closest('[role="dialog"]') &&
          !document.querySelector('[aria-modal="true"]')
        ) {
          e.preventDefault();
          onSave();
        }
      }}
    >
      <header className="b-article-top">
        <div>
          <span className="b-article-wp" aria-hidden>
            W
          </span>
          <div>
            <h2>Основная статья</h2>
            <p>Единый источник контента · WordPress подключать не требуется</p>
          </div>
        </div>
        <div className="b-article-tools">
          {actions}
          <button
            type="button"
            className="b-a-button"
            aria-pressed={focus}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => change(!focus)}
          >
            <BttyIcon name={focus ? 'arrow' : 'focus'} />
            {focus ? 'Вернуться к объекту' : 'Фокус'}
          </button>
        </div>
      </header>
      <div className="b-article-grid">
        <aside className="b-article-side">{sidebar}</aside>
        <div className="b-article-main">
          {children}
          <footer className="b-article-savebar">{footer}</footer>
        </div>
      </div>
    </div>
  );
}
