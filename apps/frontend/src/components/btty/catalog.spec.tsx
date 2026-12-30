import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
  within,
} from '@testing-library/react';
import { Catalog } from './catalog';
import { Overview } from './home';
import { errorText } from './api';
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href, ...p }: any) => (
    <a href={href} {...p}>
      {children}
    </a>
  ),
}));
const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@gitroom/frontend/components/layout/user.context', () => ({
  useUser: () => ({ id: 'editor', name: 'Павел' }),
}));
jest.mock('@gitroom/react/helpers/variable.context', () => ({
  useVariables: () => ({ backendUrl: '/api' }),
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} />
  ),
}));
const mockData = jest.fn(),
  mockRequest = jest.fn();
let mockRole = 'SUPERADMIN';
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  useBttyData: (...args: any[]) => mockData(...args),
  useBtty: () => ({
    role: mockRole,
    request: mockRequest,
    busy: false,
  }),
}));
afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
  mockRequest.mockReset();
  mockRouter.push.mockReset();
  mockRouter.replace.mockReset();
  mockRole = 'SUPERADMIN';
  window.history.replaceState(null, '', '/btty/cases');
});
test('overview renders server counts and distinguishes test from manual publication', () => {
  mockData.mockReturnValue({
    data: {
      counts: {
        cases: 3,
        draftCases: 2,
        stale: 2,
        review: 1,
        scheduled: 4,
        testPublished: 5,
        manualPublished: 6,
        failed: 1,
        unknown: 2,
      },
      channels: [],
      materials: [],
    },
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  render(<Overview />);
  expect(screen.getByText('Тестовые отправки')).toBeTruthy();
  expect(screen.getByText('Ручные отметки')).toBeTruthy();
  expect(screen.getByText('Черновиков: 2')).toBeTruthy();
  expect(screen.getByText('Итог отправки неизвестен')).toBeTruthy();
  expect(screen.getByText('Ошибки отправки')).toBeTruthy();
});
test('overview renders one card per server material and keeps write controls hidden from readers', () => {
  mockRole = 'USER';
  mockData.mockReturnValue({
    data: {
      counts: {
        cases: 1,
        draftCases: 0,
        review: 1,
        unknown: 1,
        failed: 1,
        stale: 0,
        scheduled: 0,
        manualPublished: 0,
        testPublished: 0,
      },
      channels: [],
      materials: [
        {
          id: 'one',
          title: 'Парк',
          updatedAt: '2026-12-20T12:00:00Z',
          review: true,
          unknown: true,
          failed: true,
          stale: false,
          body: 'Текст статьи',
          format: 'text',
          platforms: ['telegram', 'telegram', 'vk'],
          photos: ['a', 'b', 'c'],
          photoCount: 4,
        },
      ],
    },
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  const { container } = render(<Overview />);
  expect(container.querySelectorAll('article')).toHaveLength(1);
  expect(
    within(screen.getByRole('region', { name: 'На согласовании' })).getByText(
      'Парк'
    )
  ).toBeTruthy();
  expect(screen.getAllByRole('img', { name: 'Telegram' })).toHaveLength(1);
  expect(screen.getByText('+1')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Создать пост' })
  ).toBeNull();
  expect(
    screen.getByRole('img', { name: 'Итог отправки неизвестен' })
  ).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Ошибка отправки' })).toBeTruthy();
});
test('catalog shows actual case counts and server errors instead of demo rows', () => {
  mockData.mockReturnValue({
    data: {
      rows: [
        { id: 'one', type: 'SOCIAL', title: 'Берёзовый парк', body: 'Без подключённых каналов', format: 'text', updatedAt: '2026-12-21T12:00:00Z', platforms: [], photos: [], photoCount: 0 },
      ],
      total: 1,
    },
    error: '',
    loading: false,
    reload: jest.fn(),
  });
  render(<Catalog />);
  expect(screen.getByText('Берёзовый парк')).toBeTruthy();
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.queryByRole('img', {name:'WordPress'})).toBeNull();
  fireEvent.change(screen.getByLabelText('Состояние объекта'), {
    target: { value: 'attention' },
  });
  expect(mockData.mock.calls.at(-1)[0]).toContain('filter=attention');
});
test('auth and conflicting send outcomes have distinct user messages', () => {
  expect(errorText(401)).toMatch(/Войдите/);
  expect(errorText(409, 'BTTY_EXTERNAL_MAY_HAVE_STARTED')).toMatch(
    /не гарантируется/
  );
  expect(errorText(409, 'BTTY_RECONCILIATION_REQUIRED')).toMatch(/сверка/);
  expect(errorText(409)).toMatch(/Ваш текст сохранён/);
});

test('catalog debounces server search and resets page when filters change', async () => {
  jest.useFakeTimers();
  mockData.mockReturnValue({
    data: { rows: [], total: 42 },
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  render(<Catalog />);
  fireEvent.click(screen.getByText('Далее'));
  expect(mockData.mock.calls.at(-1)[0]).toContain('offset=20');
  fireEvent.change(screen.getByLabelText('Поиск по названию или адресу'), {
    target: { value: 'Липа' },
  });
  act(() => {
    jest.advanceTimersByTime(300);
  });
  expect(
    new URLSearchParams(mockData.mock.calls.at(-1)[0].split('?')[1]).get('q')
  ).toBe('Липа');
  expect(mockData.mock.calls.at(-1)[0]).toContain('offset=0');
  fireEvent.change(screen.getByLabelText('Сортировка'), {
    target: { value: 'title' },
  });
  expect(mockData.mock.calls.at(-1)[0]).toContain('direction=asc');
});
test('catalog never presents retained results as current after server error', () => {
  mockData.mockReturnValue({
    data: { rows: [{ id: 'one', title: 'Устаревший ответ' }], total: 1 },
    loading: false,
    error: 'Нет доступа',
    reload: jest.fn(),
  });
  render(<Catalog />);
  expect(screen.getByRole('alert').textContent).toContain('Нет доступа');
  expect(screen.queryByText('Устаревший ответ')).toBeNull();
});
test('reader cannot open creation from query or overview action', () => {
  mockRole = 'USER';
  window.history.replaceState(null, '', '/btty/cases?new=1');
  mockData.mockReturnValue({
    data: { rows: [], total: 0 },
    error: '',
    loading: false,
    reload: jest.fn(),
  });
  render(<Catalog />);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Создать пост' })).toBeNull();
  expect(mockRouter.replace).not.toHaveBeenCalled();
});
test.each([
  ['overview', <Overview />, 1],
  ['empty overview', <Overview />, 0],
  ['catalog', <Catalog />, 0],
] as const)('%s opens the same new post from both parts of Create', (_, page, cases) => {
  mockData.mockReturnValue({
    data: { counts: { cases }, channels: [], materials: [], rows: [], total: 0 },
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  render(page);
  const control = within(screen.getByRole('group', { name: 'Создать материал' }));
  fireEvent.click(control.getByRole('button', { name: 'Создать пост' }));
  const menu = control.getByLabelText('Другие форматы материалов');
  fireEvent.click(menu);
  const formats = within(menu.parentElement!).getAllByRole('button');
  expect(formats.map(button => button.textContent)).toEqual([
    'Пост', 'История', 'Reels/Shorts/Clips',
  ]);
  formats.forEach((button, index) => {
    if (index) fireEvent.click(menu);
    fireEvent.click(button);
  });
  expect(mockRouter.push.mock.calls).toEqual([
    ['/btty/content/new?format=post'],
    ['/btty/content/new?format=post'],
    ['/btty/content/new?format=story'],
    ['/btty/content/new?format=short_video'],
  ]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(mockRequest).not.toHaveBeenCalled();
});

test('the old catalog creation link opens a post without creating an object', () => {
  window.history.replaceState(null, '', '/btty/cases?new=1');
  mockData.mockReturnValue({ data: { rows: [], total: 0 }, loading: false, error: '' });
  render(<Catalog />);
  expect(mockRouter.replace).toHaveBeenCalledWith('/btty/content/new?format=post');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(mockRequest).not.toHaveBeenCalled();
});
