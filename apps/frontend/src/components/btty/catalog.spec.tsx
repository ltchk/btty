import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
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
const mockData = jest.fn();
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  useBttyData: (...args: any[]) => mockData(...args),
  useBtty: () => ({ role: 'SUPERADMIN', run: jest.fn(), busy: false }),
}));
afterEach(cleanup);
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
