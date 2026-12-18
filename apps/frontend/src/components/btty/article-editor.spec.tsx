import React from 'react';
import { Editor } from '@tiptap/react';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { articleExtensions, ArticleEditor, visualSafe } from './article-editor';
import { changedSpan, RichPreview } from './content';
jest.mock('@gitroom/react/helpers/variable.context', () => ({
  useVariables: () => ({ backendUrl: '/api' }),
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} />
  ),
}));
afterEach(cleanup);
test('loading, source updates and locking the editor never create content edits', async () => {
  const changed = jest.fn();
  const view = render(
    <ArticleEditor body="" format="html" disabled onChange={changed} />
  );
  await screen.findByRole('textbox', { name: 'Текст основной статьи' });
  view.rerender(<ArticleEditor body="" format="html" onChange={changed} />);
  view.rerender(
    <ArticleEditor
      body="<p>Сохранённый текст</p>"
      format="html"
      disabled
      onChange={changed}
    />
  );
  view.rerender(
    <ArticleEditor
      body="<p>Сохранённый текст</p>"
      format="html"
      onChange={changed}
    />
  );
  await waitFor(() =>
    expect(
      screen.getByRole('textbox', { name: 'Текст основной статьи' }).textContent
    ).toBe('Сохранённый текст')
  );
  expect(changed).not.toHaveBeenCalled();
});
test('Tiptap canonical schema round-trips article structures and a long Cyrillic body', () => {
  const long = 'Длинный текст. '.repeat(5000),
    html =
      '<h2>Парк</h2><p><strong>Факт</strong> <em>смысл</em> <a href="https://example.invalid">Источник</a></p><ol start="3"><li>Один</li><li>Два</li></ol><img src="https://btty-assets.invalid/00000000-0000-4000-8000-000000000001" alt="Схема"><p>' +
      long +
      '</p>';
  const editor = new Editor({ extensions: articleExtensions(), content: html });
  const result = editor.getHTML();
  expect(result).toContain('<h2>Парк</h2>');
  expect(result).toContain('<em>смысл</em>');
  expect(result).toContain('<ol start="3">');
  expect(result).toContain('alt="Схема"');
  expect(editor.getText()).toContain(long.trim());
  editor.destroy();
});
test('unsupported article markup stays available as source without silent conversion', () => {
  const body =
    '<table><tbody><tr><td>Сохранить таблицу</td></tr></tbody></table>';
  expect(visualSafe(body)).toBe(false);
  render(<ArticleEditor body={body} format="html" onChange={jest.fn()} />);
  expect(
    (screen.getByLabelText('Исходный HTML статьи') as HTMLTextAreaElement).value
  ).toBe(body);
});
test('revision comparison is bounded and keeps complete Unicode characters', () => {
  const diff = changedSpan('А🌳Б', 'А🌲Б');
  expect(diff).toEqual({
    prefix: 'А',
    removed: '🌳',
    added: '🌲',
    suffix: 'Б',
  });
  const long = 'я'.repeat(100000);
  expect(changedSpan(long, long + '!').added).toBe('!');
});
test('preview never mounts active content or remote image requests', () => {
  const { container } = render(
    <RichPreview
      format="html"
      body={
        '<script>alert(1)</script><p>Безопасно</p><img src="https://example.invalid/image.png"><a href="javascript:alert(1)">ссылка</a>'
      }
    />
  );
  expect(container.querySelector('script')).toBeNull();
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('a')).toBeNull();
  expect(screen.getByText('Безопасно')).toBeTruthy();
});
