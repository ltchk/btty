import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { EditorialCalendar, MonthGrid, Channels } from './calendar';
import { EditorialSettings } from './settings';
jest.mock('next/dynamic', () => () => () => <div>Штатный календарь</div>);
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...p }: any) => (
    <a href={href} {...p}>
      {children}
    </a>
  ),
}));
jest.mock('@gitroom/frontend/components/layout/mode.component', () => ({
  __esModule: true,
  default: () => <button>Штатная смена темы</button>,
}));
jest.mock('@gitroom/frontend/components/layout/set.timezone', () => ({
  getTimezone: () => 'Europe/Moscow',
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} disabled={p.disabled || loading} />
  ),
}));
const mockData = jest.fn();
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  useBttyData: (...p: any[]) => mockData(...p),
}));
afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});
const row = {
  id: 'd1',
  caseId: 'c1',
  publicationId: 'p1',
  status: 'UNKNOWN',
  mode: 'FAKE',
  platformKey: 'telegram',
  scheduledAt: '2030-01-31T22:30:00Z',
  timeZone: 'UTC',
  revision: { title: 'Демо-публикация', number: 3 },
  publication: { case: { title: 'Демо-объект' } },
};
test('calendar sends IANA month bounds and links to the exact material journal', () => {
  mockData.mockReturnValue({
    data: { rows: [row], total: 1 },
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  render(<EditorialCalendar />);
  fireEvent.change(screen.getByLabelText('Месяц расписания'), {
    target: { value: '2030-01' },
  });
  const path = mockData.mock.calls.at(-1)![0],
    query = new URLSearchParams(path.split('?')[1]);
  expect(query.get('from')).toBe('2029-12-31T21:00:00.000Z');
  expect(query.get('to')).toBe('2030-01-31T21:00:00.000Z');
  expect(
    screen
      .getByRole('link', { name: 'Открыть материал и журнал ↗' })
      .getAttribute('href')
  ).toBe('/btty/review?case=c1&publication=p1');
  expect(screen.getByText(/Сначала нужна сверка/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Календарь Postiz' }));
  expect(screen.getByText('Штатный календарь')).toBeTruthy();
});
test('month grid groups UTC boundaries by the chosen display zone', () => {
  const choose = jest.fn();
  render(
    <MonthGrid
      month="2030-02"
      zone="Europe/Moscow"
      rows={[row]}
      selected=""
      choose={choose}
    />
  );
  fireEvent.click(
    screen.getByRole('button', { name: '2030-02-01 · событий 1' })
  );
  expect(choose).toHaveBeenCalledWith('2030-02-01');
  expect(
    (
      screen.getByRole('button', {
        name: '2030-02-02 · событий 0',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
});
test('pagination is explicit and access errors hide old commands', () => {
  let error = '';
  mockData.mockImplementation(() => ({
    data: { rows: [row], total: 61 },
    loading: false,
    error,
    reload: jest.fn(),
  }));
  const v = render(<EditorialCalendar />);
  expect(
    screen.getByText(/Сетка месяца отражает только эту страницу/)
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Далее' }));
  expect(mockData.mock.calls.at(-1)![0]).toContain('offset=30');
  error = 'Нет доступа';
  v.rerender(<EditorialCalendar />);
  expect(screen.queryByText('Демо-объект')).toBeNull();
  expect(
    screen.queryByRole('link', { name: 'Открыть материал и журнал ↗' })
  ).toBeNull();
});
test('channels use real catalog formats and settings preserve native controls/links', () => {
  mockData.mockReturnValue({
    data: [{ key: 'telegram', formats: ['post', 'short_video'] }],
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  const v = render(<Channels />);
  expect(screen.getByText('Telegram')).toBeTruthy();
  expect(
    screen
      .getByRole('link', { name: 'Просмотреть подключения в Postiz ↗' })
      .getAttribute('href')
  ).toBe('/launches');
  expect(screen.queryByRole('button', { name: /подключить/i })).toBeNull();
  v.unmount();
  render(<EditorialSettings />);
  expect(
    screen.getByRole('button', { name: 'Штатная смена темы' })
  ).toBeTruthy();
  expect(
    screen
      .getByRole('link', { name: 'Открыть настройки Postiz ↗' })
      .getAttribute('href')
  ).toBe('/settings');
});
