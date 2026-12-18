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
import { BttyIcon, BttyIconName } from './icons';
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
  studio = false,
}: {
  body: string;
  format: string;
  studio?: boolean;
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
  const [, refreshToolbar] = useState(0);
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
  useEffect(() => {
    if (!editor || !studio) return;
    const refresh = () => refreshToolbar((v) => v + 1);
    editor.on('selectionUpdate', refresh);
    return () => {
      editor.off('selectionUpdate', refresh);
    };
  }, [editor, studio]);
  const safe = mounted && visualSafe(body),
    useSource = source || format !== 'html' || !safe;
  if (!mounted) return <p className="b-muted">Загрузка редактора…</p>;
  return (
    <div className="b-editor">
      <div
        className={studio ? 'b-article-editor-meta' : 'b-row'}
        style={studio ? undefined : { marginBottom: 12 }}
      >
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
          <div
            className={studio ? 'b-article-toolbar' : 'b-toolbar'}
            role="toolbar"
            aria-label="Форматирование статьи"
          >
            {studio && (
              <select
                aria-label="Стиль блока"
                disabled={disabled}
                value={
                  editor?.isActive('heading')
                    ? 'h' + editor.getAttributes('heading').level
                    : 'p'
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'p') editor?.chain().focus().setParagraph().run();
                  else
                    editor
                      ?.chain()
                      .focus()
                      .toggleHeading({
                        level: Number(v.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6,
                      })
                      .run();
                }}
              >
                <option value="p">Обычный текст</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={'h' + n}>
                    Заголовок {n}
                  </option>
                ))}
              </select>
            )}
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
            ]
              .filter(
                ([label]) =>
                  !studio || !['Заголовок', 'Абзац'].includes(label as string)
              )
              .map(([label, action]) => (
                <Action
                  aria-label={label as string}
                  title={label as string}
                  aria-pressed={
                    studio &&
                    !['Отменить ввод', 'Повторить ввод'].includes(
                      label as string
                    )
                      ? editor?.isActive(
                          (
                            {
                              Жирный: 'bold',
                              Курсив: 'emphasis',
                              Подчёркнутый: 'underline',
                              Список: 'bulletList',
                              Нумерация: 'orderedList',
                            } as Record<string, string>
                          )[label as string]
                        )
                      : undefined
                  }
                  onMouseDown={studio ? (e) => e.preventDefault() : undefined}
                  key={label as string}
                  secondary
                  disabled={disabled}
                  onClick={action as () => void}
                >
                  {studio ? (
                    <BttyIcon
                      name={
                        (
                          {
                            Жирный: 'bold',
                            Курсив: 'italic',
                            Подчёркнутый: 'underline',
                            Список: 'bullet',
                            Нумерация: 'ordered',
                            'Отменить ввод': 'undo',
                            'Повторить ввод': 'redo',
                          } as Record<string, BttyIconName>
                        )[label as string]
                      }
                    />
                  ) : (
                    (label as string)
                  )}
                </Action>
              ))}
            <Action
              secondary
              aria-label="Ссылка"
              title="Ссылка"
              disabled={disabled}
              onMouseDown={studio ? (e) => e.preventDefault() : undefined}
              onClick={() => {
                setLink(editor?.getAttributes('link').href || '');
                setLinkOpen(!linkOpen);
              }}
            >
              {studio ? <BttyIcon name="link" /> : 'Ссылка'}
            </Action>
          </div>
          {linkOpen && (
            <div
              className="b-panel b-stack"
              data-editor-layer
              onKeyDown={(e) => {
                if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.stopPropagation();
                  setLinkOpen(false);
                  editor?.commands.focus();
                }
              }}
            >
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
