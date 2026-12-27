import type Uppy from '@uppy/core';

export const maxImageBytes = 30 * 1024 * 1024;
const heicType = /^image\/hei[cf](?:-sequence)?$/i;
const heicName = /\.hei[cf]$/i;

// Keep the original queue entry and its ordering, but use a JPEG for preview,
// storage and publishing. Decode one photo at a time to limit peak memory.
export async function prepareHeicUploads(uppy: Uppy, fileIDs: string[]) {
  for (const id of fileIDs) {
    const file = uppy.getFile(id);
    if (!file || file.isRemote || !(
      heicType.test(file.type) ||
      ((!file.type || file.type === 'application/octet-stream') && heicName.test(file.name ?? ''))
    )) continue;
    if (file.data.size > maxImageBytes) {
      throw new Error('Размер фотографии превышает 30 МБ.');
    }
    let jpeg: Blob;
    try {
      const { heicTo, isHeic } = await import('heic-to/csp');
      if (!(await isHeic(file.data as File))) throw new Error('Invalid HEIC');
      jpeg = await heicTo({ blob: file.data as Blob, type: 'image/jpeg', quality: 0.95 });
    } catch {
      throw new Error('Не удалось открыть фотографию HEIC. Проверьте файл или выберите другой снимок.');
    }
    if (!uppy.getFile(id)) continue;
    const name = (file.name || file.meta.name).replace(heicName, '') + '.jpg';
    const data = new File([jpeg], name, { type: 'image/jpeg' });
    uppy.setFileState(id, {
      name, type: data.type, extension: 'jpg', size: data.size, data,
      meta: { ...file.meta, name, type: data.type, convertedFromHeic: true },
    });
  }
}
