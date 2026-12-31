export const telegramLimits = {
  message: 4096,
  caption: 1024,
  album: 10,
  videoNoteBytes: 10 * 1024 ** 2,
  videoNoteSeconds: 60,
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
  'text/plain', 'application/zip',
];

export const telegramAudio = ['audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/flac'];
export const telegramPrivateFiles = /\.(pdf|docx?|xlsx?|txt|zip|mp3|m4a|ogg|oga|opus|wav|flac|mov)$/i;
export const telegramPrivateAccept = '.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,.mp3,.m4a,.ogg,.oga,.opus,.wav,.flac,.mov';
export const telegramFileName = /^[^\x00-\x1f\x7f/\\\u202a-\u202e\u2066-\u2069]+\.(?:pdf|docx?|xlsx?|txt|zip|jpe?g|png|gif|webp|mp4|mov|mp3|m4a|ogg|oga|opus|wav|flac)$/i;

export function telegramAsFiles(files:readonly TelegramMedia[],settings:Record<string,unknown>) {
  return settings.telegramMode==='file' || !settings.telegramMode &&
    files.some(file=>telegramDocuments.includes(file.mime) || telegramAudio.includes(file.mime));
}

export type FileDetails = {title:string;description:string};

export function validFileDetails(value:unknown):value is FileDetails {
  if (!value || typeof value!=='object' || Array.isArray(value)) return false;
  const {title,description}=value as FileDetails;
  return Object.keys(value).length===2 && typeof title==='string' && title.length<=120 &&
    (!title || telegramFileName.test(title+'.jpg')) &&
    typeof description==='string' && description.length<=2000;
}

export function telegramAttachmentName(name:string,title:string) {
  const extension=name.slice(name.lastIndexOf('.'));
  return title.toLowerCase().endsWith(extension.toLowerCase()) ? title : title+extension;
}

export type TelegramMedia = {
  mime: string;
  byteSize?: number;
  width?: number;
  height?: number;
  duration?: number;
  codec?: string;
  audioCodec?: string | null;
  animated?: boolean;
  title?: string;
  performer?: string;
  artwork?: string;
};

export const telegramIssues = {
  TEXT: 'Для Telegram добавьте текст или вложения. Максимальная длина текста — 4096 символов.',
  ANIMATION: 'Для Telegram выберите статичное изображение. Анимированный WebP пока недоступен.',
  MEDIA: 'Выберите фото JPEG, PNG, WebP или GIF, видео MP4 или MOV, аудио или документ поддерживаемого формата.',
  AUDIO_CODEC: 'Проверьте аудиодорожку. Для голосового сообщения нужен OGG с Opus, MP3 или M4A.',
  PHOTO_SIZE: 'Для Telegram размер каждого фото должен быть до 10 МБ.',
  PHOTO_DIMENSIONS: 'Для Telegram сумма ширины и высоты фото должна быть не больше 10 000 пикселей.',
  PHOTO_RATIO: 'Для Telegram длинная сторона фото может превышать короткую максимум в 20 раз.',
  PHOTO_PIXELS: 'Для обработки фото в Бэтти допустимо до 25 мегапикселей.',
  FILE_SIZE: 'Для Telegram размер каждого видео или документа должен быть до 50 МБ.',
  VIDEO_CODEC: 'Для Telegram выберите видео H.264 со звуком AAC или без звука либо отправьте ролик файлом.',
  VIDEO_DURATION: 'Не удалось определить длительность видео. Выберите исправный MP4.',
  MEDIA_COUNT: 'Вы можете добавить до 10 медиа для одного поста в Telegram.',
  DOCUMENT_COUNT: 'Для Telegram выберите до 10 вложений, если в публикации есть документы.',
  DOCUMENT_GROUP: 'Проверьте имена вложений и сохраните пост ещё раз.',
  EXTRA: 'Для отправки через бота уберите дополнительные действия в этой версии.',
  PIN: 'Закрепление пока недоступно для бота. Снимите отметку «Закрепить».',
  CIRCLE: 'Для видеокружка оставьте одно видео MP4 или снимите отметку «Отправить в круге».',
  NOTE_SHAPE: 'Для кружка нужно квадратное видео. Ролик будет опубликован как обычное видео.',
  NOTE_DURATION: 'Для кружка нужна длительность до 60 секунд. Ролик будет опубликован как обычное видео.',
  NOTE_SIZE: 'Для кружка размер видео должен быть до 10 МБ. Ролик будет опубликован как обычное видео.',
  ANIMATION_VIDEO: 'Для анимации выберите одно видео MP4 без звуковой дорожки.',
  MUSIC: 'Для музыкальной записи выберите MP3 или M4A.',
  VOICE: 'Для голосового сообщения выберите один файл OGG/Opus, MP3 или M4A.',
  GIF_GROUP: 'Telegram не поддерживает GIF в таком альбоме. Оставьте один GIF или выберите «Отправить файлом».',
  COVER: 'Проверьте обложку ролика. Она доступна только для обычного видео.',
  BUTTON: 'Для отправки через бота уберите кнопку публикации.',
  POLL: 'Для отправки через бота уберите опрос.',
  LOCATION: 'Для отправки через бота уберите геопозицию.',
  COMMENT: 'Для отправки через бота уберите первый комментарий.',
  LINK: 'Для отправки через бота вставьте ссылку в текст и уберите отдельное вложение.',
  REPOST: 'Для отправки через бота уберите репост.',
} as const;
export type TelegramIssue = keyof typeof telegramIssues;

export function telegramMediaIssue(file: TelegramMedia, asFile=false): TelegramIssue | undefined {
  const {mime, byteSize, width, height, duration, codec, audioCodec} = file;
  const photo = ['image/jpeg', 'image/png', 'image/webp'].includes(mime);
  const video = mime==='video/mp4' || mime==='video/quicktime';
  if (!photo && !video && mime!=='image/gif' && !telegramAudio.includes(mime) && !telegramDocuments.includes(mime)) return 'MEDIA';
  if (byteSize !== undefined && (!Number.isSafeInteger(byteSize) || byteSize < 1)) return 'MEDIA';
  if (asFile) return byteSize && byteSize>telegramLimits.fileBytes ? 'FILE_SIZE' : undefined;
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
  if (telegramAudio.includes(mime) && (duration!==undefined && (!Number.isFinite(duration) || duration<=0) ||
      mime==='audio/ogg' && codec!==undefined && codec!=='opus' ||
      mime==='audio/mp4' && codec!==undefined && codec!=='aac')) return 'AUDIO_CODEC';
  if (video) {
    if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) return 'VIDEO_DURATION';
    if (codec !== undefined && codec !== 'avc' || audioCodec && audioCodec !== 'aac') return 'VIDEO_CODEC';
  }
}

export function telegramSettingsIssue(settings: Record<string, unknown>, extras?: any): TelegramIssue | undefined {
  if (settings.pin) return 'PIN';
  if (settings.telegramMode!==undefined && !['audio','voice','file','animation'].includes(String(settings.telegramMode))) return 'EXTRA';
  if (Object.entries(settings).some(([key,value]) => {
    if (key==='disable_sound' || key==='send_in_circle') return typeof value!=='boolean';
    if (key==='telegramMode') return typeof value!=='string';
    if (key==='bttyFileDetails') return !Array.isArray(value) || value.length>telegramLimits.album ||
      value.some(item=>item!==null && !validFileDetails(item));
    if (key==='bttyVideoCovers') return !value || typeof value!=='object' || Array.isArray(value) ||
      Object.entries(value).some(([id,cover])=>!id || typeof cover!=='string' || !cover);
    return value!==false;
  })) return 'EXTRA';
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
  method: 'sendPhoto' | 'sendVideo' | 'sendDocument' | 'sendMediaGroup' | 'sendMessage'
    | 'sendAnimation' | 'sendAudio' | 'sendVoice' | 'sendVideoNote';
  start: number;
  count: number;
  text: boolean;
};

export function videoNoteIssue(file:TelegramMedia): TelegramIssue | undefined {
  if (file.mime!=='video/mp4' || file.width!==file.height) return 'NOTE_SHAPE';
  if (file.duration!==undefined && file.duration>telegramLimits.videoNoteSeconds) return 'NOTE_DURATION';
  if (file.byteSize && file.byteSize>telegramLimits.videoNoteBytes) return 'NOTE_SIZE';
}

// The same settings and ordered attachments are used for preview and approval.
export function telegramPlan(files: readonly TelegramMedia[], text: string, settings:Record<string,unknown>={}) {
  const length = telegramLength(text);
  const first = files[0];
  const mode = settings.telegramMode;
  const documents = telegramAsFiles(files,settings);
  const steps: TelegramStep[] = [];
  if (files.length > telegramLimits.album) {
    return {steps, issue: 'MEDIA_COUNT' as const, documents, messages: 0, albums: 0};
  }
  const note = settings.send_in_circle===true && files.length===1 && first.mime==='video/mp4';
  const fallback = note && videoNoteIssue(first);
  const separate = length > telegramLimits.caption || !!note && !fallback;
  const textPresent = !!text.trim();
  let issue:TelegramIssue|undefined = length>telegramLimits.message || !files.length && !textPresent
    ? 'TEXT' : files.map(file=>telegramMediaIssue(file,documents)).find(Boolean);
  if (!issue && settings.send_in_circle && (!note || mode)) issue='CIRCLE';
  if (!issue && (documents || mode || settings.send_in_circle) &&
    settings.bttyVideoCovers && Object.keys(settings.bttyVideoCovers).length) issue='COVER';
  if (!issue && mode==='animation' && (files.length!==1 || first.mime!=='video/mp4' || first.audioCodec)) issue='ANIMATION_VIDEO';
  if (!issue && mode==='audio' && (!files.length || files.some(file=>!['audio/mpeg','audio/mp4'].includes(file.mime)))) issue='MUSIC';
  if (!issue && mode==='voice' && (files.length!==1 || !['audio/ogg','audio/mpeg','audio/mp4'].includes(first.mime))) issue='VOICE';
  if (!issue && !documents && files.length>1 && files.some(file=>file.mime==='image/gif')) issue='GIF_GROUP';
  if (files.length) {
    const method = files.length > 1 ? 'sendMediaGroup' : documents ? 'sendDocument'
      : mode==='audio' ? 'sendAudio' : mode==='voice' ? 'sendVoice'
      : mode==='animation' || first.mime==='image/gif' ? 'sendAnimation'
      : note && !fallback ? 'sendVideoNote'
      : first.mime==='video/mp4' || first.mime==='video/quicktime' ? 'sendVideo' : 'sendPhoto';
    steps.push({method, start:0, count:files.length, text:!separate && textPresent});
  }
  if (!files.length || separate && textPresent) {
    steps.push({method:'sendMessage', start:files.length, count:0, text:true});
  }
  return {steps, issue, documents, fallback:fallback || undefined, messages:files.length+Number(steps.some(step=>!step.count)),
    albums:Number(files.length>1)};
}
