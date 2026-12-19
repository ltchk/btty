import React from 'react';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from '@testing-library/react';
import { MediaLibrary } from './media-library';
let mockBusy = false,
  mockError = '';
const mockData = jest.fn();
jest.mock('./api', () => ({
  useBtty: () => ({ role: 'SUPERADMIN', busy: mockBusy }),
  useBttyData: (path: string) => {
    mockData(path);
    return {
      data: {
        rows: [
          { id: 'case-a', title: 'Липа', address: 'Учебная аллея' },
          { id: 'case-b', title: 'Берёза', address: '' },
        ],
        total: 42,
      },
      loading: false,
      error: mockError,
    };
  },
}));
jest.mock('@gitroom/react/form/button', () => ({
  Button: ({ loading, secondary, innerClassName, ...p }: any) => (
    <button {...p} />
  ),
}));
jest.mock('./media', () => ({
  CaseAssetsProvider: ({ caseId, children }: any) => (
    <section data-testid="case-assets" data-case={caseId}>
      {children}
    </section>
  ),
  CaseMedia: ({ onDirty }: any) => (
    <button onClick={() => onDirty(true)}>Незавершённая привязка</button>
  ),
}));
beforeEach(() => {
  mockBusy = false;
  mockError = '';
  mockData.mockClear();
  window.history.replaceState({}, '', '/btty/media');
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  jest.useRealTimers();
});
test('library requests server pagination/search and keeps native Postiz access', () => {
  jest.useFakeTimers();
  render(<MediaLibrary />);
  expect(
    screen.getByRole('link', { name: 'Медиатека Postiz' }).getAttribute('href')
  ).toBe('/media');
  fireEvent.click(screen.getByRole('button', { name: 'Далее' }));
  expect(mockData.mock.calls.at(-1)![0]).toContain('offset=20');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Сад' } });
  act(() => jest.advanceTimersByTime(300));
  const path = mockData.mock.calls.at(-1)![0];
  expect(path).toContain('q=%D0%A1%D0%B0%D0%B4');
  expect(path).toContain('limit=20');
  expect(path).toContain('offset=0');
});
test('changing case requires explicit discard of an unattached upload', () => {
  render(<MediaLibrary />);
  fireEvent.click(screen.getByRole('button', { name: 'Липа Учебная аллея' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Незавершённая привязка' })
  );
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(
    screen.getByRole('button', { name: 'Берёза Адрес не указан' })
  );
  expect(screen.getByTestId('case-assets').getAttribute('data-case')).toBe(
    'case-a'
  );
  confirm.mockReturnValue(true);
  fireEvent.click(
    screen.getByRole('button', { name: 'Берёза Адрес не указан' })
  );
  expect(screen.getByTestId('case-assets').getAttribute('data-case')).toBe(
    'case-b'
  );
});
test('busy action prevents switching case and 403 hides cached catalog rows', () => {
  mockBusy = true;
  const view = render(<MediaLibrary />);
  fireEvent.click(screen.getByRole('button', { name: 'Липа Учебная аллея' }));
  expect(screen.queryByTestId('case-assets')).toBeNull();
  mockError = 'Недостаточно прав';
  view.rerender(<MediaLibrary />);
  expect(
    screen.queryByRole('button', { name: 'Липа Учебная аллея' })
  ).toBeNull();
  expect(screen.getByRole('alert').textContent).toContain('Недостаточно прав');
});
