import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { CaseAssetsProvider, MediaSelection } from './media';
import { bodyToText } from './content';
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
    error: '',
    reload: jest.fn(),
  }),
  useBtty: () => ({ role: 'SUPERADMIN' }),
}));
afterEach(cleanup);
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
