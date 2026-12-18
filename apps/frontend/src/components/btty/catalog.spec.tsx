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
import { Overview, Catalog } from './catalog';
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
        drafts: 7,
        stale: 2,
        review: 1,
        scheduled: 4,
        testPublished: 5,
        manualPublished: 6,
        errors: 0,
      },
      recent: [],
    },
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  render(<Overview />);
  expect(screen.getByText('Тестовые отправки')).toBeTruthy();
  expect(screen.getByText('Опубликовано вручную')).toBeTruthy();
  expect(screen.getByText('7')).toBeTruthy();
});
test('catalog shows actual case counts and server errors instead of demo rows', () => {
  mockData.mockReturnValue({
    data: {
      rows: [
        { id: 'one', title: 'Берёзовый парк', publications: 8, attention: 2 },
      ],
      total: 1,
    },
    error: '',
    loading: false,
    reload: jest.fn(),
  });
  render(<Catalog />);
  expect(screen.getByText('Берёзовый парк')).toBeTruthy();
  expect(screen.getByText(/Материалов: 8/)).toBeTruthy();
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
  expect(screen.queryByRole('button', { name: 'Создать объект' })).toBeNull();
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
  fireEvent.click(screen.getByRole('button', { name: 'Создать объект' }));
  const d = within(screen.getByRole('dialog'));
  fireEvent.change(d.getByLabelText('Название объекта'), {
    target: { value: 'Новая липа' },
  });
  fireEvent.click(d.getByRole('button', { name: 'Создать объект' }));
  await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(1));
  const first = mockRequest.mock.calls[0];
  expect(first[0]).toBe('/cases');
  expect(first[2]).toEqual({
    title: 'Новая липа',
    address: null,
    workDate: null,
  });
  expect(first[3]).toBeTruthy();
  fireEvent.click(d.getByRole('button', { name: 'Создать объект' }));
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
  fireEvent.click(screen.getByRole('button', { name: 'Создать объект' }));
  const d = within(screen.getByRole('dialog'));
  fireEvent.change(d.getByLabelText('Название объекта'), {
    target: { value: 'Не терять' },
  });
  fireEvent.click(d.getByRole('button', { name: 'Закрыть' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(mockRequest).not.toHaveBeenCalled();
});
