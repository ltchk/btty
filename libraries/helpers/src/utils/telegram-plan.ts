export const telegramLimits = {
  message: 4096,
  caption: 1024,
  album: 10,
  photoBytes: 10 * 1024 ** 2,
  fileBytes: 50 * 1024 ** 2,
  dimensions: 10000,
  ratio: 20,
  pixels: 25_000_000,
} as const;

export const telegramDocuments = [
  'application/pdf', 'application/msword', 'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

export type TelegramMedia = {
  mime: string;
  byteSize?: number;
  width?: number;
  height?: number;
  duration?: number;
  codec?: string;
  audioCodec?: string | null;
  animated?: boolean;
};

export const telegramIssues = {
  TEXT: 'Для Telegram добавьте текст или вложения. Максимальная длина текста — 4096 символов.',
  ANIMATION: 'Для Telegram выберите статичное изображение. Анимированный WebP пока недоступен.',
  MEDIA: 'Выберите фото JPEG, PNG или WebP, видео MP4 либо документ PDF, Word или Excel.',
  PHOTO_SIZE: 'Для Telegram размер каждого фото должен быть до 10 МБ.',
  PHOTO_DIMENSIONS: 'Для Telegram сумма ширины и высоты фото должна быть не больше 10 000 пикселей.',
  PHOTO_RATIO: 'Для Telegram длинная сторона фото может превышать короткую максимум в 20 раз.',
  PHOTO_PIXELS: 'Для обработки фото в Бэтти допустимо до 25 мегапикселей.',
  FILE_SIZE: 'Для Telegram размер каждого видео или документа должен быть до 50 МБ.',
  VIDEO_CODEC: 'Для Telegram выберите MP4 с видео H.264 и звуком AAC или без звука.',
  VIDEO_DURATION: 'Не удалось определить длительность видео. Выберите исправный MP4.',
  MEDIA_COUNT: 'Вы можете добавить до 10 медиа для одного поста в Telegram.',
  DOCUMENT_COUNT: 'Для Telegram выберите до 10 вложений, если в публикации есть документы.',
  DOCUMENT_GROUP: 'Проверьте имена вложений и сохраните пост ещё раз.',
  EXTRA: 'Для отправки через бота уберите дополнительные действия в этой версии.',
  PIN: 'Закрепление пока недоступно для бота. Снимите отметку «Закрепить».',
  CIRCLE: 'Видеокружки пока недоступны для бота. Снимите отметку «Отправить в круге».',
  BUTTON: 'Для отправки через бота уберите кнопку публикации.',
  POLL: 'Для отправки через бота уберите опрос.',
  LOCATION: 'Для отправки через бота уберите геопозицию.',
  COMMENT: 'Для отправки через бота уберите первый комментарий.',
  LINK: 'Для отправки через бота вставьте ссылку в текст и уберите отдельное вложение.',
  REPOST: 'Для отправки через бота уберите репост.',
} as const;
export type TelegramIssue = keyof typeof telegramIssues;

export function telegramMediaIssue(file: TelegramMedia): TelegramIssue | undefined {
  const {mime, byteSize, width, height, duration, codec, audioCodec} = file;
  const photo = ['image/jpeg', 'image/png', 'image/webp'].includes(mime);
  if (!photo && mime !== 'video/mp4' && !telegramDocuments.includes(mime)) return 'MEDIA';
  if (byteSize !== undefined && (!Number.isSafeInteger(byteSize) || byteSize < 1)) return 'MEDIA';
  if (photo) {
    if (file.animated) return 'ANIMATION';
    if (byteSize && byteSize > telegramLimits.photoBytes) return 'PHOTO_SIZE';
    if (width !== undefined && height !== undefined) {
      if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 ||
          width + height > telegramLimits.dimensions) return 'PHOTO_DIMENSIONS';
      if (Math.max(width,height) > telegramLimits.ratio * Math.min(width,height)) return 'PHOTO_RATIO';
      if (width * height > telegramLimits.pixels) return 'PHOTO_PIXELS';
    }
  } else if (byteSize && byteSize > telegramLimits.fileBytes) return 'FILE_SIZE';
  if (mime === 'video/mp4') {
    if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) return 'VIDEO_DURATION';
    if (codec !== undefined && codec !== 'avc' || audioCodec && audioCodec !== 'aac') return 'VIDEO_CODEC';
  }
}

export function telegramSettingsIssue(settings: Record<string, unknown>, extras?: any): TelegramIssue | undefined {
  if (settings.pin) return 'PIN';
  if (settings.send_in_circle) return 'CIRCLE';
  if (Object.entries(settings).some(([key,value]) => key === 'disable_sound' ? typeof value !== 'boolean' : value !== false)) return 'EXTRA';
  if (!extras) return;
  const fields = extras.attachments || extras;
  if (fields.button) return 'BUTTON';
  if (fields.poll) return 'POLL';
  if (fields.link) return 'LINK';
  if (fields.repost) return 'REPOST';
  if (extras.location || extras.locationPoint) return 'LOCATION';
  if (extras.firstComment) return 'COMMENT';
  if (Object.values(extras).some(Boolean)) return 'EXTRA';
}

// Telegram measures decoded Unicode code points. Entity offsets use UTF-16.
export const telegramLength = (text: string) => Array.from(text).length;
export type TelegramStep = {
  method: 'sendPhoto' | 'sendVideo' | 'sendDocument' | 'sendMediaGroup' | 'sendMessage';
  start: number;
  count: number;
  text: boolean;
};

export function telegramPlan(files: readonly TelegramMedia[], text: string) {
  const length = telegramLength(text);
  const documents = files.some(file => telegramDocuments.includes(file.mime));
  const steps: TelegramStep[] = [];
  if (files.length > telegramLimits.album) {
    return {steps, issue: 'MEDIA_COUNT' as const, documents, messages: 0, albums: 0};
  }
  const separate = length > telegramLimits.caption;
  if (files.length) {
    const method = files.length > 1 ? 'sendMediaGroup' : documents ? 'sendDocument'
      : files[0].mime === 'video/mp4' ? 'sendVideo' : 'sendPhoto';
    steps.push({method, start: 0, count: files.length, text: !separate && !!text.trim()});
  }
  if (!files.length || separate && text.trim()) {
    steps.push({method: 'sendMessage', start: files.length, count: 0, text: true});
  }
  const issue: TelegramIssue | undefined = length > telegramLimits.message || !files.length && !text.trim()
    ? 'TEXT' : files.map(telegramMediaIssue).find(Boolean);
  return {steps, issue, documents, messages: files.length + Number(steps.some(step => !step.count)),
    albums: Number(files.length > 1)};
}
