import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { CommandTime, DeliveryJournal, TargetForm } from './delivery';
import { ApiError } from './api';
jest.mock('@gitroom/frontend/components/layout/set.timezone', () => ({
  getTimezone: () => 'Europe/Moscow',
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} disabled={p.disabled || loading} />
  ),
}));
const mockRequest = jest.fn(),
  mockData = jest.fn();
let mockRole = 'SUPERADMIN';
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
  mockRequest.mockReset();
  mockData.mockReset();
  mockRole = 'SUPERADMIN';
});
afterEach(cleanup);
const command = {
  id: 'command-1',
  version: 9,
  status: 'READY',
  mode: 'FAKE',
  timeZone: 'Europe/Moscow',
  scheduledAt: '2030-01-02T10:00:00Z',
  recipientKey: 'fake:demo',
  revision: { number: 3, title: 'Материал' },
  attempts: [],
};
test('cancel freezes its key and expected version across an ambiguous reply', async () => {
  mockRequest
    .mockRejectedValueOnce(new Error('Связь прервана'))
    .mockResolvedValue({});
  const done = jest.fn().mockResolvedValue(undefined);
  render(
    <CommandTime
      command={command}
      kind="cancel"
      close={jest.fn()}
      done={done}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить отмену' }));
  await screen.findByText('Связь прервана');
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить отмену' }));
  await waitFor(() => expect(done).toHaveBeenCalled());
  expect(mockRequest.mock.calls).toHaveLength(2);
  expect(mockRequest.mock.calls[0][2]).toEqual(mockRequest.mock.calls[1][2]);
  expect(mockRequest.mock.calls[0]).toEqual([
    '/dispatch/command-1/cancel',
    'POST',
    { expectedVersion: 9, key: expect.any(String) },
  ]);
});
test('parallel clicks issue one command and a boundary conflict never rebases it', async () => {
  let reject: any;
  mockRequest.mockImplementation(() => new Promise((_, j) => (reject = j)));
  const v = render(
    <CommandTime
      command={command}
      kind="cancel"
      close={jest.fn()}
      done={jest.fn()}
    />
  );
  const button = screen.getByRole('button', { name: 'Подтвердить отмену' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(mockRequest).toHaveBeenCalledTimes(1);
  reject(new ApiError(409, 'BTTY_EXTERNAL_MAY_HAVE_STARTED'));
  await screen.findByText(/Попытка отправки уже началась/);
  v.rerender(
    <CommandTime
      command={{ ...command, version: 10 }}
      kind="cancel"
      close={jest.fn()}
      done={jest.fn()}
    />
  );
  expect(
    (
      screen.getByRole('button', {
        name: 'Подтвердить отмену',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  expect(mockRequest).toHaveBeenCalledTimes(1);
});
test.each(['USER', 'unknown'])(
  'reader or unknown result has no retry permission (%s)',
  async (mode) => {
    mockRole = mode === 'USER' ? 'USER' : 'SUPERADMIN';
    render(
      <CommandTime
        command={{ ...command, status: 'UNKNOWN' }}
        kind="retry"
        close={jest.fn()}
        done={jest.fn()}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Подтвердить явный повтор' })
    );
    expect(mockRequest).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/Состояние команды/);
  }
);
test('invalid zone can be corrected before any request; later reschedule retry keeps its payload', async () => {
  mockRequest
    .mockRejectedValueOnce(new Error('Нет ответа'))
    .mockResolvedValue({});
  render(
    <CommandTime
      command={command}
      kind="reschedule"
      close={jest.fn()}
      done={jest.fn().mockResolvedValue(undefined)}
    />
  );
  fireEvent.change(screen.getByLabelText('Часовой пояс команды'), {
    target: { value: 'Invalid/Zone' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Сохранить новое время' })
  );
  await screen.findByText(/Укажите действительный часовой пояс/);
  expect(mockRequest).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Часовой пояс команды'), {
    target: { value: 'Europe/Moscow' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Сохранить новое время' })
  );
  await screen.findByText('Нет ответа');
  expect(screen.getByLabelText('Новая дата и время').matches(':disabled')).toBe(
    true
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Сохранить новое время' })
  );
  await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(2));
  expect(mockRequest.mock.calls[0][2]).toEqual(mockRequest.mock.calls[1][2]);
  expect(mockRequest.mock.calls[0][2].at).toBe('2030-01-02T13:00:00+03:00');
});
test('target retry freezes CAS and recipient; failed access hides stale journal actions', async () => {
  mockRequest
    .mockRejectedValueOnce(new Error('Нет ответа'))
    .mockResolvedValue({});
  const v = render(
    <TargetForm
      publication={{
        id: 'p1',
        caseId: 'c1',
        version: 4,
        deliveryVersion: 2,
        deliveryConfig: {
          mode: 'MANUAL',
          recipientKey: 'manual:demo',
          label: 'Демо',
        },
      }}
      reload={jest.fn().mockResolvedValue(undefined)}
      close={jest.fn()}
    />
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Сохранить способ публикации' })
  );
  await screen.findByText('Нет ответа');
  expect(
    screen
      .getByLabelText('Получатель · сайт, канал или сообщество')
      .matches(':disabled')
  ).toBe(true);
  fireEvent.click(
    screen.getByRole('button', { name: 'Сохранить способ публикации' })
  );
  await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(2));
  expect(mockRequest.mock.calls[0][2]).toEqual({
    expectedVersion: 4,
    expectedDeliveryVersion: 2,
    target: { mode: 'MANUAL', recipientKey: 'manual:demo', label: 'Демо' },
  });
  expect(mockRequest.mock.calls[0][2]).toEqual(mockRequest.mock.calls[1][2]);
  v.unmount();
  mockData.mockReturnValue({
    data: [command],
    error: 'Нет доступа',
    loading: false,
    reload: jest.fn(),
  });
  render(<DeliveryJournal publicationId="p1" />);
  expect(screen.queryByRole('button', { name: 'Отменить команду' })).toBeNull();
});
test('target editor mounted directly still denies a reader write', () => {
  mockRole = 'USER';
  render(
    <TargetForm
      publication={{ id: 'p1', caseId: 'c1', version: 4, deliveryVersion: 2 }}
      reload={jest.fn()}
      close={jest.fn()}
    />
  );
  fireEvent.submit(
    screen
      .getByRole('button', { name: 'Сохранить способ публикации' })
      .closest('form')!
  );
  expect(mockRequest).not.toHaveBeenCalled();
});
