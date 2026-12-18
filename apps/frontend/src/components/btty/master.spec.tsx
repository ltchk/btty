import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
  act,
} from '@testing-library/react';
import { Editor } from '@tiptap/react';
import { MasterForm } from './master';
import { ApiError } from './api';
let mockRole = 'SUPERADMIN',
  mockBusy = false;
const mockRequest = jest.fn(),
  mockSaved = jest.fn(),
  mockDirty = jest.fn();
const mockRun = async (fn: () => Promise<void>) => {
  try {
    await fn();
  } catch {}
};
jest.mock('./api', () => ({
  ApiError: class extends Error {
    constructor(public status: number, public code: string) {
      super(code);
    }
  },
  useBtty: () => ({
    role: mockRole,
    busy: mockBusy,
    request: mockRequest,
    run: mockRun,
  }),
  useBttyData: () => ({ data: null }),
}));
jest.mock('./history', () => ({
  RevisionHistory: ({ onRestore, current }: any) => (
    <>
      <span>Сравнение с {current.title}</span>
      <button onClick={() => void mockRun(() => onRestore(1))}>
        Восстановить тестовую редакцию
      </button>
    </>
  ),
}));
jest.mock('@gitroom/react/helpers/variable.context', () => ({
  useVariables: () => ({ backendUrl: '/api' }),
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} />
  ),
}));
const publication = {
  id: 'master',
  version: 2,
  editorialStatus: 'APPROVED',
  revision: {
    id: 'r2',
    number: 2,
    title: 'Уход за липой',
    body: '<h2>Осмотр</h2><p>Сухие ветви удалены.</p>',
    format: 'html',
    createdAt: '2026-12-18T10:00:00Z',
    content: { media: [] },
  },
};
let editor: Editor | null = null;
const props = () => ({
  publication,
  caseId: 'case',
  onSaved: mockSaved,
  onDirty: mockDirty,
  extra: (v: any) => {
    editor = v.editor;
    return (
      <button
        onClick={() =>
          v.setMedia([{ assetVersionId: 'frozen-media', cover: true }])
        }
      >
        Выбрать тестовое медиа
      </button>
    );
  },
});
const mount = async (p: any = {}) => {
  const view = render(
    <div className="b-shell-root">
      <MasterForm {...props()} {...p} />
    </div>
  );
  await waitFor(() => expect(editor).toBeTruthy());
  return view;
};
beforeEach(() => {
  mockRole = 'SUPERADMIN';
  mockBusy = false;
  mockRequest.mockReset();
  mockSaved.mockReset();
  mockDirty.mockReset();
  editor = null;
  window.history.replaceState({}, '', '/btty/cases/case?tab=article');
  jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});
const edit = () =>
  act(() => {
    editor!.chain().setTextSelection(2).insertContent('Правка ').run();
  });
test('A↔C keeps the same editor, selection, title, media, undo and draft without requests or setContent', async () => {
  await mount();
  const original = editor;
  edit();
  fireEvent.change(screen.getByLabelText('Заголовок статьи'), {
    target: { value: 'Мой заголовок' },
  });
  fireEvent.click(screen.getByText('Выбрать тестовое медиа'));
  const selection = editor!.state.selection.toJSON(),
    setContent = jest.spyOn(editor!.commands, 'setContent');
  fireEvent.click(screen.getByRole('button', { name: 'Фокус' }));
  expect(location.search).toContain('focus=1');
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к объекту' }));
  expect(location.search).not.toContain('focus=');
  expect(editor).toBe(original);
  expect(editor!.state.selection.toJSON()).toEqual(selection);
  expect(setContent).not.toHaveBeenCalled();
  expect(mockRequest).not.toHaveBeenCalled();
  expect(
    (screen.getByLabelText('Заголовок статьи') as HTMLTextAreaElement).value
  ).toBe('Мой заголовок');
  act(() => {
    editor!.commands.undo();
  });
  expect(editor!.getText()).not.toContain('Правка');
  mockRequest.mockResolvedValueOnce({
    ...publication,
    version: 3,
    revision: {
      ...publication.revision,
      title: 'Мой заголовок',
      body: editor!.getHTML(),
      content: { media: [{ assetVersionId: 'frozen-media', cover: true }] },
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить статью' }));
  await waitFor(() => expect(mockRequest).toHaveBeenCalled());
  expect(mockRequest.mock.calls[0][2]).toMatchObject({
    expectedVersion: 2,
    title: 'Мой заголовок',
    media: [{ assetVersionId: 'frozen-media', cover: true }],
  });
});
test('focus URL and Escape/IME/dialog ordering do not create edits or unmount the editor', async () => {
  window.history.replaceState({}, '', '?tab=article&focus=1');
  const view = await mount();
  await screen.findByRole('button', { name: 'Вернуться к объекту' });
  const original = editor;
  fireEvent.keyDown(document, { key: 'Escape', isComposing: true });
  expect(
    screen.getByRole('button', { name: 'Вернуться к объекту' })
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Предпросмотр' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Вернуться к объекту' })
  ).toBeTruthy();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('button', { name: 'Фокус' })).toBeTruthy();
  expect(editor).toBe(original);
  expect(mockRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Фокус' }));
  view.unmount();
  expect(document.querySelector('.b-article-focus')).toBeNull();
});
test('link Escape closes the layer before leaving focus', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: 'Фокус' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ссылка', exact: true }));
  fireEvent.keyDown(screen.getByLabelText('Адрес ссылки'), { key: 'Escape' });
  expect(screen.queryByLabelText('Адрес ссылки')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Вернуться к объекту' })
  ).toBeTruthy();
});
test('409 preserves the draft in both modes and blocks another save until explicit server acceptance', async () => {
  await mount();
  edit();
  mockRequest.mockRejectedValueOnce(new ApiError(409, 'BTTY_VERSION_CONFLICT'));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить статью' }));
  await screen.findByText('Обнаружено параллельное изменение');
  fireEvent.click(screen.getByRole('button', { name: 'Фокус' }));
  expect(editor!.getText()).toContain('Правка');
  expect(
    (
      screen.getByRole('button', {
        name: 'Сохранить статью',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  const server = {
    ...publication,
    version: 3,
    revision: {
      ...publication.revision,
      body: '<p>Текст из другого окна.</p>',
    },
  };
  mockRequest.mockResolvedValueOnce(server);
  fireEvent.click(screen.getByRole('button', { name: 'Сравнить с сервером' }));
  await screen.findByText('Принять серверную редакцию');
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(screen.getByText('Принять серверную редакцию'));
  expect(editor!.getText()).toContain('Правка');
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByText('Принять серверную редакцию'));
  await waitFor(() => expect(editor!.getText()).toBe('Текст из другого окна.'));
});
test('history restoration uses CAS, returns a new revision and keeps focus', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: 'Фокус' }));
  fireEvent.click(screen.getByRole('button', { name: 'История редакций' }));
  mockRequest.mockResolvedValueOnce({
    ...publication,
    version: 3,
    revision: { ...publication.revision, body: '<p>Восстановлено.</p>' },
  });
  fireEvent.click(screen.getByText('Восстановить тестовую редакцию'));
  await waitFor(() => expect(mockSaved).toHaveBeenCalled());
  expect(mockRequest).toHaveBeenCalledWith(
    '/cases/case/master/restore',
    'POST',
    { expectedVersion: 2, revisionNumber: 1 }
  );
  expect(editor!.getText()).toBe('Восстановлено.');
  expect(
    screen.getByRole('button', { name: 'Вернуться к объекту' })
  ).toBeTruthy();
});
test('a stale restore cannot replace a local draft', async () => {
  await mount();
  edit();
  fireEvent.click(screen.getByRole('button', { name: 'История редакций' }));
  mockRequest.mockRejectedValueOnce(new ApiError(409, 'BTTY_VERSION_CONFLICT'));
  fireEvent.click(screen.getByText('Восстановить тестовую редакцию'));
  await screen.findByText('Обнаружено параллельное изменение');
  expect(editor!.getText()).toContain('Правка');
  expect(mockSaved).not.toHaveBeenCalled();
});
test('reader keyboard saves never write, source fallback survives focus unchanged', async () => {
  mockRole = 'USER';
  const body = '<table><tr><td>Исходная таблица</td></tr></table>';
  await mount({
    publication: {
      ...publication,
      revision: { ...publication.revision, body },
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Фокус' }));
  expect(
    (screen.getByLabelText('Исходный HTML статьи') as HTMLTextAreaElement).value
  ).toBe(body);
  fireEvent.keyDown(screen.getByLabelText('Исходный HTML статьи'), {
    key: 's',
    ctrlKey: true,
  });
  expect(mockRequest).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Сохранить статью' })).toBeNull();
});
test('Ctrl+S sends the current draft with expectedVersion, loading does not change it', async () => {
  await mount();
  edit();
  mockRequest.mockResolvedValueOnce({
    ...publication,
    version: 3,
    revision: { ...publication.revision, body: editor!.getHTML() },
  });
  fireEvent.keyDown(
    screen.getByRole('textbox', { name: 'Текст основной статьи' }),
    { key: 's', ctrlKey: true }
  );
  await waitFor(() => expect(mockSaved).toHaveBeenCalled());
  expect(mockRequest.mock.calls[0][2].expectedVersion).toBe(2);
});

test('revision labels use immutable revision numbers while writes keep publication CAS versions', async () => {
  await mount({ publication: { ...publication, version: 9 } });
  expect(screen.getByText(/КАНОНИЧЕСКАЯ СТАТЬЯ/).textContent).toContain(
    'Редакция 2'
  );
  edit();
  mockRequest.mockResolvedValueOnce({
    ...publication,
    version: 10,
    revision: { ...publication.revision, number: 3, body: editor!.getHTML() },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить статью' }));
  await waitFor(() => expect(mockSaved).toHaveBeenCalled());
  expect(mockRequest.mock.calls[0][2].expectedVersion).toBe(9);
});

test('outline follows source and restored content even when setContent suppresses update events', async () => {
  await mount();
  act(() => {
    editor!.commands.setContent(
      '<h2>Новый раздел из исходника</h2><p>Текст</p>',
      { emitUpdate: false }
    );
  });
  await screen.findByRole('button', {
    name: 'Новый раздел из исходника',
    exact: true,
  });
  act(() => {
    editor!.commands.setContent('<h2>Восстановленный раздел</h2><p>Ранее</p>', {
      emitUpdate: false,
    });
  });
  await screen.findByRole('button', {
    name: 'Восстановленный раздел',
    exact: true,
  });
  expect(
    screen.queryByRole('button', {
      name: 'Новый раздел из исходника',
      exact: true,
    })
  ).toBeNull();
});
test('busy prevents keyboard writes and media changes while a request is in flight', async () => {
  const view = await mount();
  edit();
  mockBusy = true;
  view.rerender(
    <div className="b-shell-root">
      <MasterForm {...props()} />
    </div>
  );
  fireEvent.click(screen.getByText('Выбрать тестовое медиа'));
  fireEvent.keyDown(
    screen.getByRole('textbox', { name: 'Текст основной статьи' }),
    { key: 's', ctrlKey: true }
  );
  expect(mockRequest).not.toHaveBeenCalled();
  expect(
    (
      screen.getByRole('button', {
        name: 'История редакций',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  mockBusy = false;
  view.rerender(
    <div className="b-shell-root">
      <MasterForm {...props()} />
    </div>
  );
  mockRequest.mockResolvedValueOnce({
    ...publication,
    version: 3,
    revision: { ...publication.revision, body: editor!.getHTML() },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить статью' }));
  await waitFor(() => expect(mockSaved).toHaveBeenCalled());
  expect(mockRequest.mock.calls[0][2].media).toEqual([]);
});
