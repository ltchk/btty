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
  PIN: 'Для закрепления в канале боту нужно право редактирования сообщений.',
  DISCUSSION: 'Для первого комментария нужна связанная группа обсуждений, где бот может отвечать.',
  POLL_ANONYMOUS: 'В канале Telegram включите анонимное голосование.',
  CIRCLE: 'Для видеокружка оставьте одно видео MP4 или снимите отметку «Отправить в круге».',
  NOTE_SHAPE: 'Для кружка нужно квадратное видео. Ролик будет опубликован как обычное видео.',
  NOTE_DURATION: 'Для кружка нужна длительность до 60 секунд. Ролик будет опубликован как обычное видео.',
  NOTE_SIZE: 'Для кружка размер видео должен быть до 10 МБ. Ролик будет опубликован как обычное видео.',
  ANIMATION_VIDEO: 'Для анимации выберите одно видео MP4 без звуковой дорожки.',
  MUSIC: 'Для музыкальной записи выберите MP3 или M4A.',
  VOICE: 'Для голосового сообщения выберите один файл OGG/Opus, MP3 или M4A.',
  GIF_GROUP: 'Telegram не поддерживает GIF в таком альбоме. Оставьте один GIF или выберите «Отправить файлом».',
  COVER: 'Проверьте обложку ролика. Она доступна только для обычного видео.',
  BUTTON: 'Проверьте название и ссылку каждой кнопки. Для альбома с кнопками добавьте текст.',
  POLL: 'Укажите вопрос до 300 символов и от 2 до 12 вариантов до 100 символов. Для викторины выберите один правильный ответ.',
  LOCATION: 'Выберите место из списка с координатами.',
  COMMENT: 'Введите текст комментария до 4096 символов.',
  LINK: 'Укажите ссылку HTTP или HTTPS без логина и пароля.',
  REPOST: 'Укажите ссылку на собственный опубликованный пост этого канала в Бэтти.',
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

export type TelegramButton = {label:string;url:string};
export type TelegramPoll = {
  question:string;
  options:string[];
  anonymous?:boolean;
  multiple?:boolean;
  quiz?:boolean;
  correct?:number[];
  explanation?:string;
  hideResults?:boolean;
};
export type TelegramCommentStyle={type:'bold'|'italic'|'underline'|'strikethrough';offset:number;length:number};

export type TelegramExtras = {
  button?: TelegramButton & {rows?:TelegramButton[][]};
  link?:string;
  poll?:TelegramPoll;
  location?:string;
  locationPoint?:{lat:number;lon:number;address?:string;zoom?:number};
  firstComment?:string;
  commentStyle?:TelegramCommentStyle;
  repost?:string;
};
export type TelegramLinkPreview = {enabled:boolean;url?:string;above?:boolean;size?:'small'|'large'};

export function telegramUrl(value:unknown) {
  if (typeof value!=='string' || value.length>2048 || /[\x00-\x1f\x7f]/.test(value)) return;
  try {
    const url=new URL(value.trim());
    if (['http:','https:'].includes(url.protocol) && !url.username && !url.password && url.href.length<=2048)
      return url.href;
  } catch {
    return;
  }
}

export function telegramButtons(button:TelegramExtras['button']) {
  return button ? button.rows || [[{label:button.label,url:button.url}]] : [];
}

function record(value:unknown,keys:string[]) {
  return !!value && typeof value==='object' && !Array.isArray(value) && Object.keys(value).every(k=>keys.includes(k));
}

function validText(value:unknown,max:number) {
  return typeof value==='string' && !!value.trim() && telegramLength(value)<=max;
}

function pollIssue(poll:TelegramPoll):TelegramIssue|undefined {
  if (!record(poll,['question','options','anonymous','multiple','quiz','correct','explanation','hideResults']) ||
      !validText(poll.question,300) || !Array.isArray(poll.options) || poll.options.length<2 ||
      poll.options.length>12 || poll.options.some(value=>!validText(value,100)) ||
      ['anonymous','multiple','quiz','hideResults'].some(key=>key in poll && typeof (poll as any)[key]!=='boolean') ||
      poll.hideResults) return 'POLL';
  const correct=poll.correct || [];
  if (!Array.isArray(correct) || correct.some(i=>!Number.isInteger(i) || i<0 || i>=poll.options.length) ||
      new Set(correct).size!==correct.length || (poll.quiz ? correct.length!==1 : !!correct.length)) return 'POLL';
  if (poll.explanation!==undefined && (typeof poll.explanation!=='string' || telegramLength(poll.explanation)>200 ||
      poll.explanation.split('\n').length>3 || !poll.quiz && poll.explanation.trim())) return 'POLL';
}

export function telegramExtraIssue(extra:TelegramExtras):TelegramIssue|undefined {
  if (!record(extra,['button','link','poll','location','locationPoint','firstComment','commentStyle','repost'])) return 'EXTRA';
  if (extra.button!==undefined && !extra.repost) {
    if (!record(extra.button,['label','url','rows'])) return 'BUTTON';
    const rows=telegramButtons(extra.button);
    if (!Array.isArray(rows) || !rows.length || rows.length>100 || rows.some(row=>!Array.isArray(row) ||
        !row.length || row.length>8 || row.some(btn=>!record(btn,['label','url']) ||
          !validText(btn.label,256) || !telegramUrl(btn.url))) || rows.flat().length>100) return 'BUTTON';
  }
  if (extra.button && extra.repost) return 'BUTTON';
  if (extra.link!==undefined && !telegramUrl(extra.link)) return 'LINK';
  if (extra.poll!==undefined && pollIssue(extra.poll)) return 'POLL';
  if (extra.location!==undefined || extra.locationPoint!==undefined) {
    const point=extra.locationPoint;
    if (!validText(extra.location,256) || !point || !record(point,['lat','lon','zoom','address']) ||
        !Number.isFinite(point.lat) || Math.abs(point.lat)>90 || !Number.isFinite(point.lon) ||
        Math.abs(point.lon)>180 || point.address!==undefined && typeof point.address!=='string' ||
        (point.address?.length||0)>256) return 'LOCATION';
  }
  if (extra.firstComment!==undefined && !validText(extra.firstComment,4096)) return 'COMMENT';
  if (extra.firstComment && extra.repost) return 'COMMENT';
  const style=extra.commentStyle;
  if (style!==undefined && (!extra.firstComment || !record(style,['type','offset','length']) ||
      !['bold','italic','underline','strikethrough'].includes(style.type) || !Number.isInteger(style.offset) ||
      !Number.isInteger(style.length) || style.offset<0 || style.length<1 ||
      style.offset+style.length>extra.firstComment.length ||
      [style.offset,style.offset+style.length].some(pos=>/[\udc00-\udfff]/.test(extra.firstComment![pos]||'')))) return 'COMMENT';
  if (extra.repost!==undefined && !/^https:\/\/t\.me\/[a-zA-Z0-9_]{1,32}\/[1-9]\d{0,14}\/?$/.test(extra.repost)) return 'REPOST';
}

export function telegramPreviewOptions(settings:Record<string,unknown>) {
  const preference=settings.bttyLinkPreview as TelegramLinkPreview|undefined;
  const attached=(settings.bttyTelegram as TelegramExtras|undefined)?.link;
  if (!attached && !preference) return;
  if (!attached && !preference?.enabled) return {is_disabled:true};
  const url=telegramUrl(attached || preference?.url);
  return {...(url && {url}),...(preference?.above && {show_above_text:true}),
    ...(url && preference?.size==='small' && {prefer_small_media:true}),
    ...(url && preference?.size==='large' && {prefer_large_media:true})};
}

export function telegramSettingsIssue(settings: Record<string, unknown>, extras?: any): TelegramIssue | undefined {
  if (settings.pin && !settings.bttyTelegram) return 'PIN';
  if (settings.telegramMode!==undefined && !['audio','voice','file','animation'].includes(String(settings.telegramMode))) return 'EXTRA';
  if (Object.entries(settings).some(([key,value]) => {
    if (key==='bttyTelegram') return !record(value,['button','link','poll','location','locationPoint','firstComment','commentStyle','repost']);
    if (key==='bttyLinkPreview') {
      const preview=value as TelegramLinkPreview;
      return !record(value,['enabled','url','above','size']) || typeof preview.enabled!=='boolean' ||
        preview.url!==undefined && !telegramUrl(preview.url) || preview.above!==undefined && typeof preview.above!=='boolean' ||
        preview.size!==undefined && !['small','large'].includes(preview.size);
    }
    if (key==='disable_sound' || key==='send_in_circle' || key==='pin') return typeof value!=='boolean';
    if (key==='telegramMode') return typeof value!=='string';
    if (key==='bttyFileDetails') return !Array.isArray(value) || value.length>telegramLimits.album ||
      value.some(item=>item!==null && !validFileDetails(item));
    if (key==='bttyVideoCovers') return !value || typeof value!=='object' || Array.isArray(value) ||
      Object.entries(value).some(([id,cover])=>!id || typeof cover!=='string' || !cover);
    return value!==false;
  })) return 'EXTRA';
  const approved=settings.bttyTelegram as TelegramExtras|undefined;
  if (approved) {
    const issue=telegramExtraIssue(approved);
    if (issue) return issue;
    if (!extras) return;
    if (Object.entries(extras).some(([k,v])=>v && !(k in approved))) return 'EXTRA';
    return;
  }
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
    | 'sendAnimation' | 'sendAudio' | 'sendVoice' | 'sendVideoNote' | 'sendPoll' | 'sendLocation' | 'sendVenue' | 'forwardMessage';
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
  const extras=settings.bttyTelegram as TelegramExtras|undefined;
  const separate = length > telegramLimits.caption || !!note && !fallback || files.length>1 && !!extras?.button;
  const textPresent = !!text.trim();
  const hasExtras=!!(extras?.poll || extras?.location || extras?.repost);
  let issue:TelegramIssue|undefined = length>telegramLimits.message || !files.length && !textPresent && !hasExtras
    ? 'TEXT' : files.map(file=>telegramMediaIssue(file,documents)).find(Boolean);
  if (!issue && extras) issue=telegramExtraIssue(extras);
  if (!issue && extras?.link && !textPresent) issue='LINK';
  if (!issue && extras?.button && (!textPresent && (files.length>1 || note && !fallback || !files.length))) issue='BUTTON';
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
  if (textPresent && (!files.length || separate)) {
    steps.push({method:'sendMessage', start:files.length, count:0, text:true});
  }
  if (extras?.repost) steps.push({method:'forwardMessage',start:files.length,count:0,text:false});
  if (extras?.poll) steps.push({method:'sendPoll',start:files.length,count:0,text:false});
  if (extras?.locationPoint) steps.push({method:extras.locationPoint.address?'sendVenue':'sendLocation',start:files.length,count:0,text:false});
  return {steps, issue, documents, fallback:fallback || undefined, messages:steps.reduce((n,step)=>n+Math.max(1,step.count),0),
    albums:Number(files.length>1)};
}
