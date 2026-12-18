import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from '@testing-library/react';
import { Workbench, caseTab } from './workbench';
import { CaseDetails, CaseHistory } from './case-details';
import { ApiError } from './api';
import { sourceUrl, articleExcerpt } from './case-overview';
const mockRequest = jest.fn(),
  mockReload = jest.fn();
let mockRole = 'SUPERADMIN';
const card = {
  id: 'case-one',
  version: 3,
  title: 'Липа во дворе',
  address: 'Учебный участок',
  workDate: '2026-12-18T00:00:00Z',
  sourceDescription: 'Осмотр и уход',
  sourceMaterials: [],
};
const publications = [
  { id: 'master', kind: 'MASTER', editorialStatus: 'APPROVED' },
  {
    id: 'p1',
    kind: 'DERIVED',
    platformKey: 'telegram',
    formatKey: 'post',
    fresh: false,
    syncStatus: 'NEEDS_SYNC',
  },
];
const mockData = jest.fn((path: string): any => ({
  data: path.endsWith('/workbench')
    ? { card, publications }
    : path.endsWith('/master')
    ? {
        revision: {
          title: 'Основная статья',
          body: 'Подтверждённое описание',
          format: 'text',
          number: 4,
        },
      }
    : [],
  loading: false,
  error: '',
  reload: mockReload,
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href, ...p }: any) => (
    <a href={href} {...p}>
      {children}
    </a>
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
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  useBttyData: (path: string) => mockData(path),
  useBtty: () => ({
    role: mockRole,
    busy: false,
    request: mockRequest,
    run: async (fn: () => Promise<void>) => {
      try {
        await fn();
      } catch {}
    },
  }),
}));
jest.mock('./media', () => ({
  CaseAssetsProvider: ({ children }: any) => <>{children}</>,
  CaseMedia: () => <span>Медиатека E</span>,
  MediaSelection: () => null,
  useCaseAssets: () => ({
    assets: [],
    loading: false,
    error: '',
    reload: jest.fn(),
    url: (id: string) => '/api/protected/' + id,
  }),
}));
jest.mock('./master', () => ({ MasterPane: () => <span>Редактор E</span> }));
jest.mock('./review', () => ({
  ReviewQueue: () => <span>Согласование E</span>,
}));
jest.mock('./publications', () => ({
  Publications: () => <span>Производные E</span>,
  formatLabels: { post: 'Пост' },
}));
jest.mock('./article-editor', () => ({
  insertAsset: jest.fn(),
  visualSafe: () => true,
}));
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  mockRole = 'SUPERADMIN';
  mockRequest.mockReset();
  mockReload.mockReset();
  window.history.replaceState(null, '', '/btty/cases/case-one');
});
test('case opens a master-first hub and does not mount every editor', () => {
  render(<Workbench caseId="case-one" />);
  expect(screen.getByRole('heading', { name: 'Липа во дворе' })).toBeTruthy();
  expect(screen.getByText('Подтверждённое описание')).toBeTruthy();
  expect(screen.queryByText('Редактор E')).toBeNull();
  expect(
    (
      screen.getByRole('button', {
        name: 'Синхронизировать публикации',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  fireEvent.click(
    screen.getByRole('button', { name: 'Открыть основную статью' })
  );
  expect(screen.getByText('Редактор E')).toBeTruthy();
  expect(window.location.search).toContain('tab=article');
});
test('initial article link and unknown tab keep safe existing views', () => {
  expect(caseTab('javascript:alert(1)')).toBe('overview');
  window.history.replaceState(null, '', '/btty/cases/case-one?tab=article');
  render(<Workbench caseId="case-one" />);
  expect(screen.getByText('Редактор E')).toBeTruthy();
  expect(screen.queryByText('Подтверждённое описание')).toBeNull();
});
test('case edits send expected version and preserve local form on conflict', async () => {
  mockRequest.mockImplementation((path: string, method: string) =>
    method === 'PATCH'
      ? Promise.reject(new ApiError(409, ''))
      : Promise.resolve({
          ...card,
          title: 'Правка из другого окна',
          version: 4,
        })
  );
  render(<CaseDetails card={card} reload={mockReload} onDirty={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Название объекта'), {
    target: { value: 'Моя правка' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить карточку' }));
  await screen.findByText('Карточка уже изменена в другом окне.');
  expect(
    (screen.getByLabelText('Название объекта') as HTMLInputElement).value
  ).toBe('Моя правка');
  expect(mockRequest.mock.calls[0][2].expectedVersion).toBe(3);
  expect(mockReload).not.toHaveBeenCalled();
  expect(
    (
      screen.getByRole('button', {
        name: 'Сохранить карточку',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
});
test('case save preserves source provenance and closes only after success', async () => {
  const done = jest.fn();
  mockRequest.mockResolvedValue({});
  render(
    <CaseDetails
      card={{
        ...card,
        sourceMaterials: [
          {
            kind: 'drive',
            url: 'https://drive.google.com/file/d/demo',
            label: 'Исходник',
            sourceId: 'external-1',
          },
        ],
      }}
      reload={done}
      onDirty={jest.fn()}
    />
  );
  fireEvent.change(screen.getByLabelText('Адрес объекта'), {
    target: { value: 'Другой учебный адрес' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить карточку' }));
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(mockRequest.mock.calls[0][2].sourceMaterials[0].sourceId).toBe(
    'external-1'
  );
});
test('reader sees protected summary but has no editing/history write controls', () => {
  mockRole = 'USER';
  render(<Workbench caseId="case-one" />);
  expect(
    screen.queryByRole('button', { name: 'Изменить сведения' })
  ).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Открыть основную статью' })
  ).toBeTruthy();
});
test('only existing Google document hosts become source links', () => {
  expect(sourceUrl('javascript:alert(1)')).toBeUndefined();
  expect(sourceUrl('https://drive.google.com.evil.example/a')).toBeUndefined();
  expect(sourceUrl('https://docs.google.com/document/d/demo')).toBeTruthy();
});

test('card restore sends current expected version and refreshes append-only history', async () => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  mockRequest.mockResolvedValue({});
  mockData.mockReturnValueOnce({
    data: [
      {
        id: 'revision',
        number: 1,
        createdAt: '2026-12-18T10:00:00Z',
        snapshot: { ...card },
      },
    ],
    loading: false,
    error: '',
    reload: mockReload,
  });
  render(<CaseHistory card={card} reload={mockReload} />);
  fireEvent.click(screen.getByText(/Редакция 1/));
  fireEvent.click(
    screen.getByRole('button', { name: /Восстановить карточку/ })
  );
  await waitFor(() =>
    expect(mockRequest).toHaveBeenCalledWith(
      '/cases/case-one/restore',
      'POST',
      { expectedVersion: 3, revisionNumber: 1 }
    )
  );
});

test('master summary is plain text and never mounts external markup', () => {
  expect(
    articleExcerpt(
      '<p>Липа &amp; уход</p><img src="https://example.invalid/a"><script>secret()</script>',
      'html'
    )
  ).toBe('Липа & уход');
  expect(
    articleExcerpt('<h2>Работы</h2><p>Осмотр<br>Уход</p><p>Уборка</p>', 'html')
  ).toBe('Работы Осмотр Уход Уборка');
  expect(
    document.querySelector('img[src="https://example.invalid/a"]')
  ).toBeNull();
});
