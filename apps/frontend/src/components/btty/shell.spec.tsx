import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from '@testing-library/react';
import { BttyShell } from './shell';
import { isBttyRoute, activeNavigation } from './navigation';
import { OrganizationSelector } from '../layout/organization.selector';
import { useUnsaved, confirmWorkspaceChange } from './unsaved';

let mockPath = '/btty/cases/object',
  mockRole = 'USER';
const mockFetch = jest.fn();
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href, ...p }: any) => (
    <a href={href} {...p}>
      {children}
    </a>
  ),
}));
jest.mock('next/navigation', () => ({ usePathname: () => mockPath }));
jest.mock('@gitroom/frontend/components/layout/user.context', () => ({
  useUser: () => ({ orgId: 'one', role: mockRole }),
}));
jest.mock('@gitroom/react/helpers/variable.context', () => ({
  useVariables: () => ({ billingEnabled: false }),
}));
jest.mock('@gitroom/helpers/utils/custom.fetch', () => ({
  useFetch: () => mockFetch,
}));
jest.mock('swr', () => ({
  __esModule: true,
  default: () => ({
    isLoading: false,
    data: [
      { id: 'one', name: 'Первое пространство' },
      { id: 'two', name: 'Второе пространство' },
    ],
  }),
}));
jest.mock('@gitroom/frontend/components/layout/mode.component', () => ({
  __esModule: true,
  default: () => <button>Тема</button>,
}));
jest.mock(
  '@gitroom/frontend/components/notifications/notification.component',
  () => ({ __esModule: true, default: () => <button>Уведомления</button> })
);
jest.mock('@gitroom/frontend/components/layout/top.menu', () => ({
  useMenuItem: () => ({
    all: [
      { path: '/launches', name: 'Календарь Postiz' },
      { path: '/admin', name: 'Администрирование', role: ['SUPERADMIN'] },
      { path: '/billing', name: 'Платежи', requireBilling: true },
      { path: '/hidden', name: 'Скрыто', hide: true },
    ],
  }),
}));
jest.mock('./api', () => ({
  BttyProvider: ({ children }: any) => <>{children}</>,
  useBtty: () => ({ busy: false, role: mockRole }),
}));
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  mockFetch.mockReset();
  mockRole = 'USER';
});

test.each([
  ['/btty', true],
  ['/btty/cases/123', true],
  ['/btty-other', false],
  ['/launches', false],
])('chrome scope %s', (path, expected) =>
  expect(isBttyRoute(path)).toBe(expected)
);
test('nested case activates Objects, not Overview or a similar prefix', () => {
  expect(activeNavigation('/btty/cases/123', '/btty/cases')).toBe(true);
  expect(activeNavigation('/btty/cases/123', '/btty')).toBe(false);
  expect(activeNavigation('/btty/cases-old', '/btty/cases')).toBe(false);
});
test('shell retains content/workspace and filters native menu with existing roles/billing', () => {
  render(
    <BttyShell>
      <input aria-label="Черновик" defaultValue="Текст статьи" />
    </BttyShell>
  );
  expect((screen.getByLabelText('Черновик') as HTMLInputElement).value).toBe(
    'Текст статьи'
  );
  expect(
    screen
      .getAllByRole('link', { name: 'Контент' })[0]
      .getAttribute('aria-current')
  ).toBe('page');
  expect(
    screen.getByRole('link', { name: 'Календарь Postiz' }).getAttribute('href')
  ).toBe('/launches');
  expect(screen.queryByText('Администрирование')).toBeNull();
  expect(screen.queryByText('Платежи')).toBeNull();
  expect(screen.queryByText('Скрыто')).toBeNull();
  expect(screen.getByRole('navigation', { name: 'Выбор проекта' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Первое пространство' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByRole('button', { name: 'Создать проект' })).toBeNull();
});
test('allowed native function stays available to its role', () => {
  mockRole = 'SUPERADMIN';
  render(<BttyShell>Объект</BttyShell>);
  expect(screen.getByText('Администрирование')).toBeTruthy();
});
test('mobile menu closes on Escape without remounting an edited field', () => {
  render(
    <BttyShell>
      <input aria-label="Черновик" defaultValue="Исходный" />
    </BttyShell>
  );
  fireEvent.change(screen.getByLabelText('Черновик'), {
    target: { value: 'Моя правка' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Открыть меню' }));
  expect(screen.getByRole('dialog', { name: 'Меню Бэтти' })).toBeTruthy();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect((screen.getByLabelText('Черновик') as HTMLInputElement).value).toBe(
    'Моя правка'
  );
});
function DirtyWorkspace() {
  useUnsaved(true);
  return <OrganizationSelector btty beforeChange={confirmWorkspaceChange} />;
}
test('cancelling workspace switch protects dirty text before any server request', () => {
  jest.spyOn(window, 'confirm').mockReturnValue(false);
  render(<DirtyWorkspace />);
  fireEvent.change(screen.getByLabelText('Рабочее пространство'), {
    target: { value: 'two' },
  });
  expect(window.confirm).toHaveBeenCalledTimes(1);
  expect(mockFetch).not.toHaveBeenCalled();
});
test('workspace server denial preserves current selection and never authorizes reload', async () => {
  const beforeReload = jest.fn();
  mockFetch.mockResolvedValue({ ok: false });
  render(<OrganizationSelector btty beforeReload={beforeReload} />);
  fireEvent.change(screen.getByLabelText('Рабочее пространство'), {
    target: { value: 'two' },
  });
  await screen.findByRole('alert');
  expect(beforeReload).not.toHaveBeenCalled();
  expect(
    (screen.getByLabelText('Рабочее пространство') as HTMLSelectElement).value
  ).toBe('one');
  expect(mockFetch).toHaveBeenCalledWith('/user/change-org', {
    method: 'POST',
    body: JSON.stringify({ id: 'two' }),
  });
});
test('workspace selector is disabled while an editorial mutation is busy', () => {
  render(<OrganizationSelector btty disabled />);
  expect(
    (screen.getByLabelText('Рабочее пространство') as HTMLSelectElement)
      .disabled
  ).toBe(true);
});

test('SOCIAL editor has a project topbar and close action, without either global panel; normal shell returns on exit', () => {
  mockPath = '/btty/content/new';
  const view = render(<BttyShell><input aria-label="Публикация" defaultValue="Черновик" /></BttyShell>);
  expect(screen.queryByRole('navigation', {name:'Выбор проекта'})).toBeNull();
  expect(screen.queryByLabelText('Меню Бэтти')).toBeNull();
  expect(screen.getByRole('link', {name:'Закрыть редактор'}).getAttribute('href')).toBe('/btty/cases');
  expect(screen.getByText('Первое пространство')).toBeTruthy();
  expect((screen.getByLabelText('Публикация') as HTMLInputElement).value).toBe('Черновик');
  mockPath = '/btty/cases/object';
  view.rerender(<BttyShell><input aria-label="Публикация" defaultValue="Черновик" /></BttyShell>);
  expect(screen.getByRole('navigation', {name:'Выбор проекта'})).toBeTruthy();
});
