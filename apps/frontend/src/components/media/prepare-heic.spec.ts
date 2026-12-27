import type Uppy from '@uppy/core';
import { heicTo, isHeic } from 'heic-to/csp';
import { prepareHeicUploads } from './prepare-heic';

jest.mock('heic-to/csp', () => ({ heicTo: jest.fn(), isHeic: jest.fn() }));

function makeQueue(...files: File[]) {
  const entries = new Map(files.map((data, addedOrder) => [data.name, {
    name: data.name, type: data.type, data, meta: { addedOrder },
  }]));
  return {
    getFile: (id: string) => entries.get(id),
    setFileState: (id: string, patch: object) => entries.set(id, { ...entries.get(id)!, ...patch }),
  } as unknown as Uppy;
}

test('HEIC conversion keeps queue IDs, ordering and other uploads intact', async () => {
  const photo = new File(['heic'], 'IMG_3456.HEIC', { type: 'image/heic' });
  const other = new File(['other'], 'other.png', { type: 'image/png' });
  const queue = makeQueue(other, photo);
  jest.mocked(isHeic).mockResolvedValue(true);
  jest.mocked(heicTo).mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }) as never);
  await prepareHeicUploads(queue, [other.name, photo.name]);
  expect(queue.getFile(photo.name)).toMatchObject({
    name: 'IMG_3456.jpg', type: 'image/jpeg', extension: 'jpg', size: 4,
    meta: { addedOrder: 1, name: 'IMG_3456.jpg', type: 'image/jpeg' },
  });
  expect(queue.getFile(other.name).data).toBe(other);
  expect(heicTo).toHaveBeenCalledTimes(1);
});

test('a damaged HEIC is rejected instead of being sent as a JPEG', async () => {
  const file = new File(['bad'], 'broken.heic', { type: 'image/heic' });
  const queue = makeQueue(file);
  jest.mocked(isHeic).mockResolvedValue(false);
  await expect(prepareHeicUploads(queue, [file.name])).rejects.toThrow('Не удалось открыть фотографию HEIC');
  expect(queue.getFile(file.name).data).toBe(file);
});
