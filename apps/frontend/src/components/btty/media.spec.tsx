import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  within,
  waitFor,
} from '@testing-library/react';
import { CaseAssetsProvider, CaseMedia, MediaSelection } from './media';
import { bodyToText } from './content';
let mockAssetError = '';
const mockRegister = jest.fn();
const mockRun = async (fn: () => Promise<void>) => {
  try {
    await fn();
  } catch {}
};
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
  useBttyData: () => ({
    data: [
      {
        id: 'a',
        versions: [
          {
            id: 'v1',
            number: 1,
            mime: 'image/png',
            media: { originalName: 'Фото 1' },
          },
        ],
      },
      {
        id: 'b',
        versions: [
          {
            id: 'v2',
            number: 1,
            mime: 'video/webm',
            media: { originalName: 'Видео 2' },
          },
        ],
      },
    ],
    loading: false,
    error: mockAssetError,
    reload: jest.fn(),
  }),
  useBtty: () => ({
    role: 'SUPERADMIN',
    busy: false,
    request: mockRegister,
    run: mockRun,
  }),
}));
beforeEach(() => {
  mockAssetError = '';
  mockRegister.mockReset();
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});
test('media selection changes order and cover without copying or mutating references', () => {
  const onChange = jest.fn(),
    value = [
      { assetVersionId: 'v1', cover: false },
      { assetVersionId: 'v2', cover: false },
    ];
  render(
    <CaseAssetsProvider caseId="case">
      <MediaSelection value={value} onChange={onChange} />
    </CaseAssetsProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Выше · Видео 2' }));
  expect(onChange.mock.calls[0][0].map((x: any) => x.assetVersionId)).toEqual([
    'v2',
    'v1',
  ]);
  expect(value[0].assetVersionId).toBe('v1');
  fireEvent.click(screen.getAllByRole('radio')[1]);
  expect(onChange.mock.calls[1][0][1].cover).toBe(true);
  expect(onChange.mock.calls[1][0][0].cover).toBe(false);
  expect(screen.getAllByRole('link', { name: 'Скачать файл' }).length).toBe(2);
});
test('manual copy keeps paragraphs and links without HTML markup', () => {
  expect(
    bodyToText(
      '<p>Первый</p><p><a href="https://example.invalid">Источник</a></p>',
      'html'
    )
  ).toBe('Первый\nИсточник (https://example.invalid)');
});
test('one protected viewer opens image/video, follows selected ordering and restores focus', () => {
  render(
    <CaseAssetsProvider caseId="case">
      <MediaSelection
        readonly
        value={[
          { assetVersionId: 'v1', cover: true },
          { assetVersionId: 'v2', cover: false },
        ]}
        onChange={() => {}}
      />
    </CaseAssetsProvider>
  );
  const trigger = screen.getByRole('button', { name: 'Просмотреть · Фото 1' });
  trigger.focus();
  fireEvent.click(trigger);
  let dialog = screen.getByRole('dialog', { name: 'Просмотр медиа' });
  expect(
    within(dialog).getByRole('img', { name: 'Фото 1' }).getAttribute('src')
  ).toBe('/api/btty/v1/cases/case/asset-versions/v1/download');
  fireEvent.keyDown(dialog, { key: 'ArrowRight' });
  dialog = screen.getByRole('dialog', { name: 'Просмотр медиа' });
  const video = within(dialog).getByLabelText('Видео 2') as HTMLVideoElement;
  expect(video.controls).toBe(true);
  expect(video.getAttribute('src')).toBe(
    '/api/btty/v1/cases/case/asset-versions/v2/download'
  );
  expect(
    within(dialog)
      .getByRole('link', { name: 'Скачать эту версию' })
      .getAttribute('href')
  ).toContain('/v2/download');
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});
test('viewer reports protected download failure without falling back to an external URL', () => {
  render(
    <CaseAssetsProvider caseId="case">
      <MediaSelection
        readonly
        value={[{ assetVersionId: 'v1', cover: false }]}
        onChange={() => {}}
      />
    </CaseAssetsProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Просмотреть · Фото 1' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.error(within(dialog).getByRole('img'));
  expect(within(dialog).getByRole('alert').textContent).toContain(
    'защищённый файл'
  );
  expect(
    within(dialog)
      .getByRole('link', { name: 'Скачать эту версию' })
      .getAttribute('href')
  ).toBe('/api/btty/v1/cases/case/asset-versions/v1/download');
});
test('case provider remount clears viewer and all download links move to the new case', () => {
  const tree = (id: string) => (
    <CaseAssetsProvider key={id} caseId={id}>
      <MediaSelection
        readonly
        value={[{ assetVersionId: 'v1', cover: false }]}
        onChange={() => {}}
      />
    </CaseAssetsProvider>
  );
  const view = render(tree('first'));
  fireEvent.click(screen.getByRole('button', { name: 'Просмотреть · Фото 1' }));
  view.rerender(tree('second'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(
    screen.getByRole('link', { name: 'Скачать файл' }).getAttribute('href')
  ).toContain('/cases/second/');
});
test('failed registration retries only attachment, not a second upload, and then closes cleanly', async () => {
  const originalFetch = window.fetch;
  const fetch = jest.fn(async (_url: string, options: any) => ({
    ok: true,
    json: async () =>
      options?.method === 'POST' ? { id: 'm1' } : { results: [], pages: 1 },
  }));
  window.fetch = fetch as any;
  const dirty = jest.fn();
  mockRegister
    .mockRejectedValueOnce(new Error('Регистрация не подтверждена'))
    .mockResolvedValue(undefined);
  try {
    const view = render(
      <CaseAssetsProvider caseId="case">
        <CaseMedia onDirty={dirty} />
      </CaseAssetsProvider>
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Добавить медиа из Postiz' })
    );
    fireEvent.change(view.container.querySelector('input[type="file"]')!, {
      target: {
        files: [new File(['test'], 'photo.png', { type: 'image/png' })],
      },
    });
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Повторить привязку файла' })
      ).toBeTruthy()
    );
    expect(dirty).toHaveBeenLastCalledWith(true);
    expect(
      (
        screen.getByRole('button', {
          name: 'Загрузить фотографию или видео',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    fireEvent.click(
      screen.getByRole('button', { name: 'Повторить привязку файла' })
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Повторить привязку файла' })
      ).toBeNull()
    );
    expect(
      fetch.mock.calls.filter((c) => c[1]?.method === 'POST')
    ).toHaveLength(1);
    expect(mockRegister).toHaveBeenCalledTimes(2);
    expect(mockRegister.mock.calls[1]).toEqual(mockRegister.mock.calls[0]);
    expect(dirty).toHaveBeenLastCalledWith(false);
  } finally {
    window.fetch = originalFetch;
  }
});
test('case access/load failure blocks upload even if cached metadata exists', () => {
  mockAssetError = 'Материал недоступен в этом рабочем пространстве';
  render(
    <CaseAssetsProvider caseId="case">
      <CaseMedia />
    </CaseAssetsProvider>
  );
  expect(
    (
      screen.getByRole('button', {
        name: 'Добавить медиа из Postiz',
      }) as HTMLButtonElement
    ).disabled
  ).toBe(true);
  expect(
    screen.queryByRole('button', { name: 'Загрузить фотографию или видео' })
  ).toBeNull();
});
