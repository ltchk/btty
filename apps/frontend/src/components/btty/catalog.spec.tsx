import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
  waitFor,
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
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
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
const mockRun = async (fn: () => Promise<void>) => {
  try {
    await fn();
  } catch {}
};
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  useBttyData: (...args: any[]) => mockData(...args),
  useBtty: () => ({
    role: mockRole,
    run: mockRun,
    request: mockRequest,
    busy: false,
  }),
}));
beforeAll(() => {
  let n = 0;
  Object.defineProperty(window.crypto, 'randomUUID', {
    configurable: true,
    value: () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0'),
  });
});
afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
  mockRequest.mockReset();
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
    screen.queryByRole('button', { name: 'Создать статью для WordPress' })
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
  expect(screen.queryByRole('button', { name: 'Создать' })).toBeNull();
});
test('create dialog keeps payload and receipt key when a request fails', async () => {
  mockRequest.mockRejectedValue(new Error('offline'));
  mockData.mockReturnValue({
    data: { rows: [], total: 0 },
    error: '',
    loading: false,
    reload: jest.fn(),
  });
  render(<Catalog />);
  fireEvent.click(screen.getByRole('button', { name: 'Создать статью для WordPress' }));
  const d = within(screen.getByRole('dialog'));
  fireEvent.change(d.getByLabelText('Название объекта'), {
    target: { value: 'Новая липа' },
  });
  fireEvent.click(d.getByRole('button', { name: 'Создать' }));
  await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(1));
  const first = mockRequest.mock.calls[0];
  expect(first[0]).toBe('/cases');
  expect(first[2]).toEqual({
    title: 'Новая липа',
    address: null,
    workDate: null,
  });
  expect(first[3]).toBeTruthy();
  fireEvent.click(d.getByRole('button', { name: 'Создать' }));
  await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(2));
  expect(mockRequest.mock.calls[1]).toEqual(first);
  expect((d.getByLabelText('Название объекта') as HTMLInputElement).value).toBe(
    'Новая липа'
  );
});
test('dirty create dialog remains open after cancelled close', () => {
  jest.spyOn(window, 'confirm').mockReturnValue(false);
  mockData.mockReturnValue({
    data: { rows: [], total: 0 },
    error: '',
    loading: false,
    reload: jest.fn(),
  });
  render(<Catalog />);
  fireEvent.click(screen.getByRole('button', { name: 'Создать статью для WordPress' }));
  const d = within(screen.getByRole('dialog'));
  fireEvent.change(d.getByLabelText('Название объекта'), {
    target: { value: 'Не терять' },
  });
  fireEvent.click(d.getByRole('button', { name: 'Закрыть' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(mockRequest).not.toHaveBeenCalled();
});
