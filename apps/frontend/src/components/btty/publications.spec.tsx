import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from '@testing-library/react';
import {
  CreatePublication,
  PublicationForm,
  ManualFreshness,
} from './publications';
import { ApiError } from './api';
let mockRole = 'SUPERADMIN',
  mockBusy = false;
const mockRequest = jest.fn(),
  mockDone = jest.fn(),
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
  useBttyData: (path: string) => ({
    loading: false,
    error: '',
    reload: jest.fn(),
    data:
      path === '/platforms'
        ? [
            { key: 'telegram', formats: ['post'] },
            { key: 'tiktok', formats: ['short_video'] },
            { key: 'dzen', formats: ['article'] },
          ]
        : path.includes('sync-jobs')
        ? []
        : path.includes('/revisions/m')
        ? {
            id: path.split('/').pop(),
            title: 'Основная статья',
            body: 'Факты ' + path.split('/').pop(),
            format: 'text',
          }
        : {
            origin: 'MANUAL',
            sourceMasterRevision: { number: 2 },
            provenance: { changedFields: ['body'] },
            manualChanges: { protected: true },
          },
  }),
}));
jest.mock('@gitroom/react/helpers/variable.context', () => ({
  useVariables: () => ({ backendUrl: '/api' }),
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} />
  ),
}));
jest.mock('./article-editor', () => ({
  ArticleEditor: ({ body, onChange, label, disabled }: any) => (
    <textarea
      aria-label={label}
      value={body}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));
jest.mock('./media', () => ({
  AssetPreview: () => null,
  useCaseAssets: () => ({ url: (id: string) => '/protected/' + id }),
  MediaSelection: ({ value, readonly, onChange }: any) => (
    <button
      disabled={readonly}
      onClick={() =>
        onChange([...value, { assetVersionId: 'v2', cover: false }])
      }
    >
      Выбрать файл для теста
    </button>
  ),
}));
jest.mock('./history', () => ({
  RevisionHistory: ({ onRestore }: any) => (
    <button onClick={() => void mockRun(() => onRestore(1))}>
      Восстановить входящую редакцию
    </button>
  ),
}));
const publication = (version = 2, title = 'Исходный заголовок') => {
  const fullContent = {
    title,
    body: 'Текст материала',
    summary: '',
    format: 'text',
    hashtags: ['#деревья'],
    links: ['https://example.invalid'],
    media: [{ assetVersionId: 'v1', cover: true }],
    settings: { original: true },
  };
  return {
    id: 'p1',
    version,
    platformKey: 'telegram',
    formatKey: 'post',
    fresh: true,
    syncStatus: 'CURRENT',
    editorialStatus: 'DRAFT',
    revision: {
      id: 'r' + version,
      number: version,
      ...fullContent,
      content: fullContent,
      fullContent,
      sourceMasterRevisionId: 'm2',
    },
  };
};
const uuidDescriptor = Object.getOwnPropertyDescriptor(crypto, 'randomUUID');
beforeAll(() =>
  Object.defineProperty(crypto, 'randomUUID', {
    configurable: true,
    value: () => '11111111-1111-4111-8111-111111111111',
  })
);
afterAll(() => {
  if (uuidDescriptor)
    Object.defineProperty(crypto, 'randomUUID', uuidDescriptor);
  else delete (crypto as any).randomUUID;
});
beforeEach(() => {
  mockRole = 'SUPERADMIN';
  mockBusy = false;
  mockRequest.mockReset();
  mockDone.mockReset().mockResolvedValue(undefined);
  mockDirty.mockReset();
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});
test('creation resets format for its platform and uses the master revision without an integration', async () => {
  mockRequest.mockImplementation(async (path: string) =>
    path.endsWith('/master') ? { revision: { id: 'm2' } } : { id: 'p1' }
  );
  render(<CreatePublication caseId="case" done={mockDone} />);
  fireEvent.change(screen.getByLabelText('Площадка черновика'), {
    target: { value: 'tiktok' },
  });
  await waitFor(() =>
    expect(
      (screen.getByLabelText('Формат публикации') as HTMLSelectElement).value
    ).toBe('short_video')
  );
  fireEvent.click(screen.getByRole('button', { name: 'Создать черновик' }));
  await waitFor(() => expect(mockDone).toHaveBeenCalledWith('p1'));
  expect(mockRequest.mock.calls[1]).toEqual([
    '/cases/case/publications',
    'POST',
    {
      variantKey: 'ui-11111111-1111-4111-8111-111111111111',
      platformKey: 'tiktok',
      formatKey: 'short_video',
      sourceMasterRevisionId: 'm2',
      content: { title: '', body: '', format: 'text' },
    },
  ]);
});
test('ambiguous create retries the same frozen payload even if the master changes', async () => {
  let attempts = 0;
  mockRequest.mockImplementation(async (path: string) => {
    if (path.endsWith('/master')) return { revision: { id: 'm2' } };
    if (++attempts === 1) throw new Error('timeout');
    return { id: 'p1' };
  });
  render(
    <CreatePublication caseId="case" done={mockDone} onDirty={mockDirty} />
  );
  fireEvent.change(screen.getByLabelText('Подготовленный текст'), {
    target: { value: 'Мои факты' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Создать черновик' }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Повторить создание' })
    ).toBeTruthy()
  );
  expect(
    (screen.getByLabelText('Подготовленный текст') as HTMLTextAreaElement)
      .disabled
  ).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Повторить создание' }));
  await waitFor(() => expect(mockDone).toHaveBeenCalledWith('p1'));
  const writes = mockRequest.mock.calls.filter((c) => c[1] === 'POST');
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
  expect(
    mockRequest.mock.calls.filter((c) => c[0].endsWith('/master'))
  ).toHaveLength(1);
});
test('validation failure unlocks the draft, while reader submission never issues a request', async () => {
  mockRequest.mockImplementation(async (path: string) => {
    if (path.endsWith('/master')) return { revision: { id: 'm2' } };
    throw new ApiError(422, 'validation');
  });
  const view = render(<CreatePublication caseId="case" done={mockDone} />);
  fireEvent.click(screen.getByRole('button', { name: 'Создать черновик' }));
  await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(2));
  await waitFor(() =>
    expect(
      (screen.getByLabelText('Подготовленный текст') as HTMLTextAreaElement)
        .disabled
    ).toBe(false)
  );
  view.unmount();
  mockRole = 'USER';
  mockRequest.mockClear();
  render(<CreatePublication caseId="case" done={mockDone} />);
  fireEvent.submit(
    screen.getByRole('button', { name: 'Создать черновик' }).closest('form')!
  );
  expect(mockRequest).not.toHaveBeenCalled();
});
test('manual save preserves immutable media/settings and submits an expected revision', async () => {
  const p = publication();
  mockRequest.mockResolvedValue(publication(3, 'Моя правка'));
  render(
    <PublicationForm
      publication={p}
      caseId="case"
      reload={mockDone}
      onDirty={mockDirty}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Ручная корректировка' }));
  fireEvent.change(screen.getByLabelText('Заголовок публикации'), {
    target: { value: 'Моя правка' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Сохранить корректировку' })
  );
  await waitFor(() => expect(mockDone).toHaveBeenCalled());
  expect(mockRequest).toHaveBeenCalledWith(
    '/cases/case/publications/p1',
    'PATCH',
    {
      expectedVersion: 2,
      content: { ...p.revision.fullContent, title: 'Моя правка' },
    }
  );
});
test('409 retains manual text and forbids another save until explicit server comparison/discard', async () => {
  mockRequest.mockImplementation(async (_path: string, method: string) => {
    if (method === 'PATCH') throw new ApiError(409, 'BTTY_VERSION_CONFLICT');
    return publication(3, 'Правка коллеги');
  });
  render(
    <PublicationForm
      publication={publication()}
      caseId="case"
      reload={mockDone}
      onDirty={mockDirty}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Ручная корректировка' }));
  fireEvent.change(screen.getByLabelText('Заголовок публикации'), {
    target: { value: 'Мой черновик' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Сохранить корректировку' })
  );
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain(
      'Ваши правки остались'
    )
  );
  expect(
    (screen.getByLabelText('Заголовок публикации') as HTMLInputElement).value
  ).toBe('Мой черновик');
  expect(
    (
      screen.getByRole('button', {
        name: 'Сохранить корректировку',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Сравнить с сервером' }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Взять серверную редакцию' })
    ).toBeTruthy()
  );
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(
    screen.getByRole('button', { name: 'Взять серверную редакцию' })
  );
  expect(
    (screen.getByLabelText('Заголовок публикации') as HTMLInputElement).value
  ).toBe('Мой черновик');
  confirm.mockReturnValue(true);
  fireEvent.click(
    screen.getByRole('button', { name: 'Взять серверную редакцию' })
  );
  expect(
    (screen.getByLabelText('Заголовок публикации') as HTMLInputElement).value
  ).toBe('Правка коллеги');
  expect(mockRequest.mock.calls.filter((c) => c[1] === 'PATCH')).toHaveLength(
    1
  );
});
test('restore requests append-only restoration of an exact revision, not a content overwrite', async () => {
  mockRequest.mockResolvedValue(publication(4, 'Восстановленный материал'));
  render(
    <PublicationForm
      publication={publication()}
      caseId="case"
      reload={mockDone}
      onDirty={mockDirty}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'История редакций' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Восстановить входящую редакцию' })
  );
  await waitFor(() => expect(mockDone).toHaveBeenCalled());
  expect(mockRequest).toHaveBeenCalledWith(
    '/cases/case/publications/p1/restore',
    'POST',
    { expectedVersion: 2, revisionNumber: 1 }
  );
  expect(screen.getByText('Восстановленный материал')).toBeTruthy();
});
test('busy editing locks format, links, tags and media while preserving the draft', () => {
  const p = publication(),
    view = render(
      <PublicationForm
        publication={p}
        caseId="case"
        reload={mockDone}
        onDirty={mockDirty}
      />
    );
  fireEvent.click(screen.getByRole('button', { name: 'Ручная корректировка' }));
  mockBusy = true;
  view.rerender(
    <PublicationForm
      publication={p}
      caseId="case"
      reload={mockDone}
      onDirty={mockDirty}
    />
  );
  for (const label of [
    'Разметка публикации',
    'Хештеги через пробел',
    'Ссылки · по одной в строке',
  ])
    expect((screen.getByLabelText(label) as HTMLInputElement).disabled).toBe(
      true
    );
  expect(
    (
      screen.getByRole('button', {
        name: 'Выбрать файл для теста',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  expect(mockRequest).not.toHaveBeenCalled();
});
test('detail does not claim delivery is unassigned when its API lacks a delivery projection', () => {
  render(
    <PublicationForm
      publication={publication()}
      caseId="case"
      reload={mockDone}
      onDirty={mockDirty}
    />
  );
  expect(screen.queryByText('Не назначена')).toBeNull();
  expect(
    screen
      .getByRole('link', { name: 'Смотреть результаты' })
      .getAttribute('href')
  ).toBe('/btty/cases/case?tab=review');
});
test('manual freshness acknowledgement resets for a new article or publication snapshot', () => {
  const props = (master: string, version = 2) => ({
    ...publication(version),
    currentMasterRevisionId: master,
  });
  const view = render(
    <ManualFreshness publication={props('m3')} caseId="case" done={mockDone} />
  );
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(screen.getByLabelText('Комментарий к проверке'), {
    target: { value: 'Сохранённый комментарий' },
  });
  expect(
    (
      screen.getByRole('button', {
        name: 'Подтвердить актуальность',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(false);
  view.rerender(
    <ManualFreshness publication={props('m4')} caseId="case" done={mockDone} />
  );
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(
    false
  );
  expect(
    (screen.getByLabelText('Комментарий к проверке') as HTMLTextAreaElement)
      .value
  ).toBe('Сохранённый комментарий');
  fireEvent.click(screen.getByRole('checkbox'));
  view.rerender(
    <ManualFreshness
      publication={props('m4', 3)}
      caseId="case"
      done={mockDone}
    />
  );
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(
    false
  );
  mockRole = 'USER';
  view.rerender(
    <ManualFreshness
      publication={props('m4', 3)}
      caseId="case"
      done={mockDone}
    />
  );
  expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(
    true
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Подтвердить актуальность' })
  );
  expect(mockRequest).not.toHaveBeenCalled();
});
test('manual no-change check submits exact snapshot versions without creating text or approval', async () => {
  mockRequest.mockImplementation(async (path: string) =>
    path.endsWith('/result') ? { status: 'NO_CHANGE' } : { id: 'j1' }
  );
  render(
    <ManualFreshness
      publication={{ ...publication(), currentMasterRevisionId: 'm3' }}
      caseId="case"
      done={mockDone}
    />
  );
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(screen.getByLabelText('Комментарий к проверке'), {
    target: { value: 'Проверено' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Подтвердить актуальность' })
  );
  await waitFor(() => expect(mockDone).toHaveBeenCalled());
  expect(mockRequest.mock.calls).toEqual([
    [
      '/cases/case/publications/p1/sync-jobs',
      'POST',
      { expectedVersion: 2, expectedMasterRevisionId: 'm3' },
    ],
    [
      '/cases/case/publications/p1/sync-jobs/j1/result',
      'POST',
      { outcome: 'no_change', explanation: 'Ручная проверка: Проверено' },
    ],
  ]);
});
