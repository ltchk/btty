'use client';
import React, { useEffect, useRef, useState } from 'react';
import {
  useEditor,
  EditorContent,
  Mark,
  Node as TiptapNode,
  mergeAttributes,
  Editor,
} from '@tiptap/react';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Bold from '@tiptap/extension-bold';
import Underline from '@tiptap/extension-underline';
import Heading from '@tiptap/extension-heading';
import HardBreak from '@tiptap/extension-hard-break';
import Link from '@tiptap/extension-link';
import { History } from '@tiptap/extension-history';
import { BulletList, ListItem, OrderedList } from '@tiptap/extension-list';
import { Action, Field } from './ui';
import { frozenImage, imageId } from './content';
const Emphasis = Mark.create({
  name: 'emphasis',
  parseHTML: () => [{ tag: 'em' }, { tag: 'i' }],
  renderHTML: () => ['em', 0],
});
const Strike = Mark.create({
  name: 'strike',
  parseHTML: () => [{ tag: 's' }],
  renderHTML: () => ['s', 0],
});
const Code = Mark.create({
  name: 'code',
  code: true,
  parseHTML: () => [{ tag: 'code' }],
  renderHTML: () => ['code', 0],
});
const Quote = TiptapNode.create({
  name: 'blockquote',
  group: 'block',
  content: 'block+',
  parseHTML: () => [{ tag: 'blockquote' }],
  renderHTML: () => ['blockquote', 0],
});
const Rule = TiptapNode.create({
  name: 'horizontalRule',
  group: 'block',
  parseHTML: () => [{ tag: 'hr' }],
  renderHTML: () => ['hr'],
});
const ArticleImage = TiptapNode.create({
  name: 'articleImage',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: '' },
      'data-btty-asset-version': { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'img' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes(HTMLAttributes)];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'b-alert';
      dom.textContent = 'Изображение · ' + (node.attrs.alt || 'без подписи');
      dom.setAttribute('contenteditable', 'false');
      return { dom };
    };
  },
});
export function articleExtensions(assetUrl?: (id: string) => string) {
  const image = ArticleImage.extend({
    addNodeView() {
      return ({ node }) => {
        const dom = document.createElement('figure'),
          id = imageId(node.attrs.src || '');
        dom.setAttribute('contenteditable', 'false');
        if (id && assetUrl) {
          const img = document.createElement('img');
          img.src = assetUrl(id);
          img.alt = node.attrs.alt || 'Изображение статьи';
          img.loading = 'lazy';
          img.style.maxHeight = '320px';
          img.style.objectFit = 'contain';
          dom.append(img);
        } else {
          dom.className = 'b-alert';
          dom.textContent =
            'Изображение · ' + (node.attrs.alt || 'внешняя ссылка сохранена');
        }
        return { dom };
      };
    },
  });
  return [
    Document,
    Paragraph,
    Text,
    Bold,
    Underline,
    Emphasis,
    Strike,
    Code,
    Quote,
    Rule,
    Heading.configure({ levels: [1, 2, 3, 4, 5, 6] }),
    HardBreak,
    History,
    BulletList,
    OrderedList,
    ListItem,
    image,
    Link.configure({
      openOnClick: false,
      autolink: false,
      protocols: ['http', 'https', 'mailto'],
      isAllowedUri: (url) => /^(https?:|mailto:|#)/i.test(url),
    }),
  ];
}
export function visualSafe(body: string) {
  if (typeof DOMParser === 'undefined') return false;
  const doc = new DOMParser().parseFromString(body, 'text/html');
  const tags = new Set([
    'P',
    'BR',
    'STRONG',
    'B',
    'EM',
    'I',
    'U',
    'S',
    'CODE',
    'BLOCKQUOTE',
    'HR',
    'H1',
    'H2',
    'H3',
    'H4',
    'H5',
    'H6',
    'UL',
    'OL',
    'LI',
    'IMG',
    'A',
  ]);
  return Array.from(doc.body.querySelectorAll('*')).every(
    (e) =>
      tags.has(e.tagName) &&
      Array.from(e.attributes).every((a) =>
        [
          'src',
          'alt',
          'href',
          'target',
          'rel',
          'start',
          'data-btty-asset-version',
        ].includes(a.name)
      )
  );
}
export function ArticleEditor({
  body,
  format,
  onChange,
  disabled = false,
  onReady,
  label = 'Текст основной статьи',
  assetUrl,
}: {
  body: string;
  format: string;
  label?: string;
  assetUrl?: (id: string) => string;
  onChange: (body: string) => void;
  disabled?: boolean;
  onReady?: (editor: Editor | null) => void;
}) {
  const [source, setSource] = useState(false),
    [link, setLink] = useState(''),
    [linkOpen, setLinkOpen] = useState(false),
    [mounted, setMounted] = useState(false);
  const current = useRef(onChange);
  current.current = onChange;
  const editor = useEditor({
    extensions: articleExtensions(assetUrl),
    content: body,
    immediatelyRender: false,
    editable: !disabled,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor, transaction }) => {
      if (transaction.docChanged) current.current(editor.getHTML());
    },
  });
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    onReady?.(editor);
    return () => onReady?.(null);
  }, [editor, onReady]);
  useEffect(() => {
    if (editor && editor.getHTML() !== body)
      editor.commands.setContent(body, { emitUpdate: false });
  }, [body, editor]);
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);
  const safe = mounted && visualSafe(body),
    useSource = source || format !== 'html' || !safe;
  if (!mounted) return <p className="b-muted">Загрузка редактора…</p>;
  return (
    <div className="b-editor">
      <div className="b-row" style={{ marginBottom: 12 }}>
        <span className="b-muted">
          {body.length.toLocaleString('ru-RU')} / 100 000 знаков
        </span>
        {format === 'html' && safe && (
          <Action secondary onClick={() => setSource(!source)}>
            {source ? 'Визуальный редактор' : 'Исходный HTML'}
          </Action>
        )}
      </div>
      {!safe && format === 'html' && (
        <p className="b-alert">
          В статье есть сложная разметка. Она сохранена без преобразования;
          редактируйте исходный HTML, чтобы не потерять содержимое.
        </p>
      )}
      {useSource ? (
        <Field
          label={
            format === 'html'
              ? 'Исходный HTML статьи'
              : format === 'markdown'
              ? 'Текст Markdown'
              : 'Текст статьи'
          }
        >
          <textarea
            value={body}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            maxLength={100000}
            rows={18}
          />
        </Field>
      ) : (
        <>
          <div className="b-toolbar" aria-label="Форматирование статьи">
            {[
              ['Жирный', () => editor?.chain().focus().toggleBold().run()],
              [
                'Курсив',
                () => editor?.chain().focus().toggleMark('emphasis').run(),
              ],
              [
                'Подчёркнутый',
                () => editor?.chain().focus().toggleUnderline().run(),
              ],
              [
                'Список',
                () => editor?.chain().focus().toggleBulletList().run(),
              ],
              [
                'Нумерация',
                () => editor?.chain().focus().toggleOrderedList().run(),
              ],
              [
                'Заголовок',
                () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
              ],
              ['Абзац', () => editor?.chain().focus().setParagraph().run()],
              ['Отменить ввод', () => editor?.chain().focus().undo().run()],
              ['Повторить ввод', () => editor?.chain().focus().redo().run()],
            ].map(([label, action]) => (
              <Action
                key={label as string}
                secondary
                disabled={disabled}
                onClick={action as () => void}
              >
                {label as string}
              </Action>
            ))}
            <Action
              secondary
              disabled={disabled}
              onClick={() => {
                setLink(editor?.getAttributes('link').href || '');
                setLinkOpen(!linkOpen);
              }}
            >
              Ссылка
            </Action>
          </div>
          {linkOpen && (
            <div className="b-panel b-stack">
              <Field label="Адрес ссылки">
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://…"
                />
              </Field>
              <div className="b-actions">
                <Action
                  disabled={!/^(https?:|mailto:|#)/i.test(link)}
                  onClick={() => {
                    editor
                      ?.chain()
                      .focus()
                      .extendMarkRange('link')
                      .setLink({ href: link })
                      .run();
                    setLinkOpen(false);
                  }}
                >
                  Применить ссылку
                </Action>
                <Action
                  secondary
                  onClick={() => {
                    editor
                      ?.chain()
                      .focus()
                      .extendMarkRange('link')
                      .unsetLink()
                      .run();
                    setLinkOpen(false);
                  }}
                >
                  Убрать ссылку
                </Action>
              </div>
            </div>
          )}
          <EditorContent editor={editor} />
        </>
      )}
    </div>
  );
}
export function insertAsset(editor: Editor | null, id: string, alt: string) {
  editor
    ?.chain()
    .focus()
    .insertContent({
      type: 'articleImage',
      attrs: { src: frozenImage(id), alt, 'data-btty-asset-version': id },
    })
    .run();
}
