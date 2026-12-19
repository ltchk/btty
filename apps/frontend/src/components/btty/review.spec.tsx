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
let mockRole = 'SUPERADMIN';
const mockRequest = jest.fn(),
  mockData = jest.fn();
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  useBtty: () => ({ request: mockRequest, role: mockRole }),
  useBttyData: (...args: any[]) => mockData(...args),
}));
beforeAll(() =>
  Object.defineProperty(globalThis.crypto, 'randomUUID', {
    value: () => require('node:crypto').randomUUID(),
    configurable: true,
  })
);
beforeEach(() => {
  mockRole = 'SUPERADMIN';
  mockRequest.mockReset();
  mockData.mockReset();
});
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

test('conflicting exact view requires a fresh preview and acknowledgement; no automatic rebase', async () => {
  let previews = 0,
    confirms = 0;
  mockRequest.mockImplementation((p: string) =>
    p === '/review/preview'
      ? Promise.resolve({ ...view, token: ++previews === 1 ? 'old' : 'new' })
      : p === '/review/confirm'
      ? ++confirms === 1
        ? Promise.reject(new ApiError(409, 'BTTY_VIEW_CONFLICT'))
        : Promise.resolve({})
      : Promise.resolve(revision)
  );
  render(
    <ReviewWorkflow
      flow={flow}
      close={jest.fn()}
      done={jest.fn().mockResolvedValue(undefined)}
    />
  );
  await screen.findByText('Telegram · редакция 7');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Одобрить · подтвердить' })
  );
  await screen.findByText(/Перечень больше нельзя/);
  expect(
    (
      screen.getByRole('button', {
        name: 'Одобрить · подтвердить',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  fireEvent.click(
    screen.getByRole('button', { name: 'Получить новый просмотр' })
  );
  await waitFor(() => expect(previews).toBe(2));
  await screen.findByText('Telegram · редакция 7');
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(
    false
  );
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Одобрить · подтвердить' })
  );
  await waitFor(() => expect(confirms).toBe(2));
  const calls = mockRequest.mock.calls.filter(
    (x) => x[0] === '/review/confirm'
  );
  expect(calls.map((x) => x[2].token)).toEqual(['old', 'new']);
  expect(calls[0][2].key).not.toBe(calls[1][2].key);
});
test('expired preview cannot be confirmed and reader cannot obtain a write preview', async () => {
  mockRequest.mockImplementation((p: string) =>
    Promise.resolve(
      p === '/review/preview'
        ? { ...view, expiresAt: '2020-01-01T00:00:00Z' }
        : revision
    )
  );
  const v = render(
    <ReviewWorkflow flow={flow} close={jest.fn()} done={jest.fn()} />
  );
  await screen.findByText('Telegram · редакция 7');
  fireEvent.click(screen.getByRole('checkbox'));
  expect(
    (
      screen.getByRole('button', {
        name: 'Одобрить · подтвердить',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  expect(mockRequest.mock.calls.some((x) => x[0] === '/review/confirm')).toBe(
    false
  );
  v.unmount();
  mockRequest.mockClear();
  mockRole = 'USER';
  render(<ReviewWorkflow flow={flow} close={jest.fn()} done={jest.fn()} />);
  expect(screen.getByRole('alert').textContent).toMatch(/Недостаточно прав/);
  expect(mockRequest).not.toHaveBeenCalled();
});
test('successful approval followed by refresh failure is not sent again', async () => {
  mockRequest.mockImplementation((p: string) =>
    Promise.resolve(
      p === '/review/preview' ? view : p.includes('/revisions/') ? revision : {}
    )
  );
  const done = jest
    .fn()
    .mockRejectedValueOnce(new Error('Не обновился экран'))
    .mockResolvedValue(undefined);
  render(<ReviewWorkflow flow={flow} close={jest.fn()} done={done} />);
  await screen.findByText('Telegram · редакция 7');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Одобрить · подтвердить' })
  );
  await screen.findByText('Не обновился экран');
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Обновить результат выполненного действия',
    })
  );
  await waitFor(() => expect(done).toHaveBeenCalledTimes(2));
  expect(
    mockRequest.mock.calls.filter((x) => x[0] === '/review/confirm')
  ).toHaveLength(1);
});
test('schedule prepares independent material times and zones, then dispatches only the signed view', async () => {
  const second = {
    ...view.members[0],
    publicationId: 'p2',
    snapshot: { ...view.members[0].snapshot, platform: 'vk' },
  };
  mockRequest.mockImplementation((p: string) =>
    Promise.resolve(
      p === '/review/preview'
        ? { ...view, members: [view.members[0], second] }
        : p.includes('/revisions/')
        ? revision
        : {}
    )
  );
  const rows = [
    { id: 'p1', platformKey: 'telegram', deliveryConfig: { mode: 'FAKE' } },
    { id: 'p2', platformKey: 'vk', deliveryConfig: { mode: 'FAKE' } },
  ];
  const v = render(
    <ReviewWorkflow
      flow={{
        ...flow,
        action: 'SCHEDULE',
        rows,
        selection: { kind: 'SELECTED', publicationIds: ['p1', 'p2'] },
      }}
      close={jest.fn()}
      done={jest.fn().mockResolvedValue(undefined)}
    />
  );
  const zones = screen.getAllByLabelText('Часовой пояс материала');
  fireEvent.change(zones[0], { target: { value: 'Europe/London' } });
  fireEvent.change(zones[1], { target: { value: 'Asia/Vladivostok' } });
  const inputs = v.container.ownerDocument.querySelectorAll(
    'input[type="datetime-local"]'
  );
  fireEvent.change(inputs[0], { target: { value: '2030-01-02T13:00' } });
  fireEvent.change(inputs[1], { target: { value: '2030-01-03T18:30' } });
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Проверить перечень перед подтверждением',
    })
  );
  await screen.findByText('Telegram · редакция 7');
  const plans = mockRequest.mock.calls.find(
    (x) => x[0] === '/review/preview'
  )![2].plans;
  expect(plans).toEqual([
    {
      publicationId: 'p1',
      when: 'SCHEDULE',
      at: '2030-01-02T13:00:00+00:00',
      timeZone: 'Europe/London',
    },
    {
      publicationId: 'p2',
      when: 'SCHEDULE',
      at: '2030-01-03T18:30:00+10:00',
      timeZone: 'Asia/Vladivostok',
    },
  ]);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Запланировать тестовую отправку · подтвердить',
    })
  );
  await waitFor(() =>
    expect(
      mockRequest.mock.calls.some((x) => x[0] === '/dispatch/confirm')
    ).toBe(true)
  );
  expect(mockRequest.mock.calls.some((x) => x[0] === '/review/confirm')).toBe(
    false
  );
});
test('manual record previews the user date and HTTPS URL separately from test dispatch', async () => {
  mockRequest.mockImplementation((p: string) =>
    Promise.resolve(
      p === '/review/preview'
        ? {
            ...view,
            members: [
              {
                ...view.members[0],
                snapshot: {
                  ...view.members[0].snapshot,
                  target: { mode: 'MANUAL', label: 'Ручной канал' },
                },
              },
            ],
          }
        : p.includes('/revisions/')
        ? revision
        : {}
    )
  );
  render(
    <ReviewWorkflow
      flow={{ ...flow, action: 'MANUAL_RECORD', rows: [{ id: 'p1' }] }}
      close={jest.fn()}
      done={jest.fn().mockResolvedValue(undefined)}
    />
  );
  fireEvent.change(screen.getByLabelText('Дата ручной публикации'), {
    target: { value: '2020-01-02T13:00' },
  });
  fireEvent.change(screen.getByLabelText('URL опубликованного материала'), {
    target: { value: 'https://example.test/manual' },
  });
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Проверить перечень перед подтверждением',
    })
  );
  await screen.findByText(/Ручной канал/);
  expect(
    mockRequest.mock.calls.find((x) => x[0] === '/review/preview')![2].manual
  ).toEqual({
    at: '2020-01-02T13:00:00+03:00',
    timeZone: 'Europe/Moscow',
    url: 'https://example.test/manual',
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Отметить ручную публикацию · подтвердить',
    })
  );
  await waitFor(() =>
    expect(
      mockRequest.mock.calls.some((x) => x[0] === '/dispatch/confirm')
    ).toBe(true)
  );
});
test('failed queue access hides stale materials and changing case clears the selection', async () => {
  const reload = jest.fn().mockResolvedValue(undefined),
    row = {
      id: 'p1',
      caseId: 'c1',
      version: 42,
      kind: 'DERIVED',
      platformKey: 'telegram',
      fresh: true,
      deliveryConfig: { mode: 'FAKE' },
      revisionTitle: 'Старый материал',
    };
  let error = '';
  mockData.mockImplementation(() => ({
    data: { card: { title: 'Объект' }, publications: [row] },
    loading: false,
    error,
    reload,
  }));
  const v = render(<ReviewQueue caseId="c1" />);
  expect(screen.getByText('Версия материала 42')).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByText('Выбрано: 1 /100')).toBeTruthy();
  v.rerender(<ReviewQueue caseId="c2" />);
  await waitFor(() => expect(screen.queryByText('Выбрано: 1 /100')).toBeNull());
  error = 'Нет доступа';
  v.rerender(<ReviewQueue caseId="c2" />);
  expect(screen.queryByText('Старый материал')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Одобрить' })).toBeNull();
});
