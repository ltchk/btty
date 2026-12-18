import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
  act,
} from '@testing-library/react';
import { ReviewWorkflow, ReviewQueue } from './review';
import { DeliveryJournal } from './delivery';
import { zonedISO } from './time';
import { ApiError } from './api';
jest.mock('@gitroom/react/helpers/variable.context', () => ({
  useVariables: () => ({ backendUrl: '/api' }),
}));
jest.mock('@gitroom/frontend/components/layout/set.timezone', () => ({
  getTimezone: () => 'Europe/Moscow',
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} disabled={p.disabled || loading} />
  ),
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href, ...p }: any) => (
    <a href={href} {...p}>
      {children}
    </a>
  ),
}));
const mockRequest = jest.fn(),
  mockData = jest.fn();
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  useBtty: () => ({ request: mockRequest, role: 'SUPERADMIN' }),
  useBttyData: (...args: any[]) => mockData(...args),
}));
beforeAll(() =>
  Object.defineProperty(globalThis.crypto, 'randomUUID', {
    value: () => require('node:crypto').randomUUID(),
    configurable: true,
  })
);
afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});
const revision = {
  id: 'revision-seven',
  number: 7,
  title: 'Точный заголовок',
  body: 'Подтверждённый текст',
  format: 'text',
  content: {},
  publication: { case: { title: 'Демо-объект' } },
};
const view = {
  token: 'signed-server-view',
  expiresAt: '2030-01-01T10:00:00Z',
  members: [
    {
      publicationId: 'p1',
      caseId: 'c1',
      version: 7,
      fresh: true,
      editorialStatus: 'DRAFT',
      snapshot: {
        platform: 'telegram',
        revisionId: revision.id,
        target: { mode: 'FAKE', label: 'Тестовый получатель' },
        media: [],
      },
    },
  ],
  excluded: [],
  observed: [],
};
const flow = {
  action: 'APPROVE',
  selection: { kind: 'SELECTED', publicationIds: ['p1'] },
  rows: [],
};
test('active queue refreshes worker results and collapsed journals fetch only when opened', () => {
  jest.useFakeTimers();
  try {
    const reload = jest.fn().mockResolvedValue(undefined);
    let publication: any = {
      id: 'p1',
      caseId: 'c1',
      kind: 'DERIVED',
      platformKey: 'telegram',
      formatKey: 'post',
      version: 1,
      revisionTitle: 'Демо',
      fresh: true,
      editorialStatus: 'APPROVED',
      deliveryStatus: 'READY',
      deliveryTarget: { mode: 'FAKE' },
      activeApprovalId: 'a1',
      commandId: 'd1',
    };
    mockData.mockImplementation((path: string) =>
      path.includes('review-history')
        ? { data: { approvals: [], events: [] }, reload }
        : path.includes('/dispatches')
        ? { data: [], reload }
        : {
            data: { card: { title: 'Демо' }, publications: [publication] },
            loading: false,
            reload,
          }
    );
    const view = render(<ReviewQueue caseId="c1" embedded />);
    expect(
      mockData.mock.calls.some(
        ([path]) =>
          path.includes('review-history') || path.includes('/dispatches')
      )
    ).toBe(false);
    act(() => jest.advanceTimersByTime(5000));
    expect(reload).toHaveBeenCalledTimes(1);
    const details = screen
      .getByText('История согласования и журнал отправки')
      .closest('details')!;
    act(() => {
      details.open = true;
      details.dispatchEvent(new Event('toggle'));
    });
    expect(
      mockData.mock.calls.some(([path]) => path.includes('review-history'))
    ).toBe(true);
    expect(
      mockData.mock.calls.some(([path]) => path.includes('/dispatches'))
    ).toBe(true);
    publication = { ...publication, deliveryStatus: 'SENT' };
    view.rerender(<ReviewQueue caseId="c1" embedded />);
    act(() => jest.advanceTimersByTime(10000));
    expect(reload).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});
test('bulk review displays exact immutable revision and confirms only the signed server token', async () => {
  mockRequest.mockImplementation((p: string) =>
    Promise.resolve(
      p === '/review/preview'
        ? view
        : p.includes('/revisions/')
        ? revision
        : { purpose: 'APPROVE' }
    )
  );
  const done = jest.fn().mockResolvedValue(undefined);
  render(<ReviewWorkflow flow={flow} close={jest.fn()} done={done} />);
  await screen.findByText('Telegram · редакция 7');
  expect(screen.getByText('Демо-объект · Точный заголовок')).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Одобрить · подтвердить' })
  );
  await waitFor(() => expect(done).toHaveBeenCalled());
  const call = mockRequest.mock.calls.find((x) => x[0] === '/review/confirm');
  expect(call[2].token).toBe(view.token);
  expect(call[2].key).toBeTruthy();
  expect(mockRequest.mock.calls.some((x) => x[0] === '/dispatch/confirm')).toBe(
    false
  );
});
test('ambiguous request failure keeps the same idempotency key and does not report success', async () => {
  let attempts = 0;
  mockRequest.mockImplementation((p: string) =>
    p === '/review/confirm'
      ? ++attempts === 1
        ? Promise.reject(new Error('Связь прервана'))
        : Promise.resolve({})
      : Promise.resolve(p === '/review/preview' ? view : revision)
  );
  const done = jest.fn().mockResolvedValue(undefined);
  render(<ReviewWorkflow flow={flow} close={jest.fn()} done={done} />);
  await screen.findByText('Telegram · редакция 7');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Одобрить · подтвердить' })
  );
  await screen.findByText('Связь прервана');
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Одобрить · подтвердить' })
  );
  await waitFor(() => expect(done).toHaveBeenCalled());
  const calls = mockRequest.mock.calls.filter(
    (x) => x[0] === '/review/confirm'
  );
  expect(calls[0][2].key).toBe(calls[1][2].key);
});
test('stale preview cannot be confirmed and excluded materials remain visible', async () => {
  mockRequest.mockImplementation((p: string) =>
    Promise.resolve(
      p === '/review/preview'
        ? {
            ...view,
            members: [{ ...view.members[0], fresh: false }],
            excluded: [{ publicationId: 'p2', reason: 'STALE' }],
          }
        : revision
    )
  );
  render(<ReviewWorkflow flow={flow} close={jest.fn()} done={jest.fn()} />);
  await screen.findByText('Telegram · редакция 7');
  fireEvent.click(screen.getByRole('checkbox'));
  expect(
    (
      screen.getByRole('button', {
        name: 'Одобрить · подтвердить',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  expect(screen.getByText('Не включены в действие')).toBeTruthy();
});
test('unknown journal shows reconciliation and has no retry action', () => {
  mockData.mockReturnValue({
    data: [
      {
        id: 'command',
        status: 'UNKNOWN',
        mode: 'FAKE',
        timeZone: 'UTC',
        scheduledAt: '2030-01-01T10:00:00Z',
        recipientKey: 'fake:demo',
        attempts: [
          {
            id: 'attempt',
            number: 1,
            status: 'UNKNOWN',
            startedAt: '2030-01-01T10:00:00Z',
            retryStatus: 'RECONCILE_REQUIRED',
            resultSource: 'FAKE_API',
          },
        ],
      },
    ],
    loading: false,
    error: '',
    reload: jest.fn(),
  });
  render(<DeliveryJournal publicationId="p1" />);
  expect(screen.getByText(/слепой повтор заблокирован/)).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: /повторить безопасную/i })
  ).toBeNull();
});
test('IANA schedule conversion sends an explicit matching offset and rejects a DST gap', () => {
  expect(zonedISO('2030-01-02T13:00', 'Europe/Moscow')).toBe(
    '2030-01-02T13:00:00+03:00'
  );
  expect(
    new Date(zonedISO('2030-01-02T13:00', 'Europe/Moscow')).toISOString()
  ).toBe('2030-01-02T10:00:00.000Z');
  expect(() => zonedISO('2026-03-08T02:30', 'America/New_York')).toThrow(
    /перевода часов/
  );
  expect(() => zonedISO('2030-01-02T13:00', 'Invalid/Timezone')).toThrow(
    /пояс/
  );
});
