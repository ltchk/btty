// Only verified Telegram accounts and explicit commands can reach the Bot API.
const http = require('node:http');
const fs = require('node:fs');
const { timingSafeEqual, createHash } = require('node:crypto');
const { fileTypeFromBuffer } = require('file-type');
const sharp = require('sharp');
const { z } = require('zod');
const { parse: parseHtml } = require('parse5');
const { telegramLimits, telegramDocuments, telegramMediaIssue, telegramAudio, telegramFileName, telegramPlan } =
  require('../../apps/backend/dist/libraries/helpers/src/utils/telegram-plan');

const request = z.object({
  botToken: z.string().regex(/^[1-9]\d{0,15}:[a-zA-Z0-9_-]{20,128}$/),
  chat: z.string().regex(/^(?:@[a-zA-Z0-9_]{1,32}|-[1-9]\d{0,15})$/),
}).strict();
const attachmentSchema = z.object({
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  mime: z.enum(['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/quicktime', ...telegramDocuments, ...telegramAudio]),
  filename: z.string().max(255).regex(telegramFileName).optional(),
  byteSize: z.number().int().positive().max(telegramLimits.fileBytes),
  width: z.number().int().positive().optional(), height: z.number().int().positive().optional(),
  duration: z.number().positive().finite().optional(), codec:z.string().max(24).optional(),
  audioCodec:z.string().max(24).nullable().optional(),
  title:z.string().max(128).optional(), performer:z.string().max(128).optional(),
  poster:z.object({sha256:z.string().regex(/^[a-f0-9]{64}$/),mime:z.enum(['image/jpeg','image/png']),
    byteSize:z.number().int().positive().max(telegramLimits.photoBytes)}).strict().optional(),
}).strict();
const delivery = request.extend({
  organizationId: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/).optional(),
  method:z.enum(['sendPhoto','sendVideo','sendDocument','sendMediaGroup','sendAnimation','sendVideoNote','sendAudio','sendVoice']).optional(),
  media: z.array(attachmentSchema).min(1).max(telegramLimits.album).optional(),
  payload: z.object({
    chatId: z.string().regex(/^-[1-9]\d{0,15}$/), botId: z.string().regex(/^[1-9]\d{0,15}$/),
    title: z.string().min(1).max(256), username: z.string().regex(/^[a-zA-Z0-9_]{0,32}$/),
    text: z.string().max(64000), parseMode: z.enum(['html', 'text']), silent: z.boolean(),
  }).strict(),
}).strict().refine(value => value.media ? !!value.organizationId : !value.organizationId && !!value.payload.text.trim());
const messageId = z.number().int().positive().safe();
const deletion = request.extend({
  botId: z.string().regex(/^[1-9]\d{0,15}$/),
  messageIds: z.array(messageId).min(1).max(101).refine(ids=>new Set(ids).size===ids.length),
}).strict();
const metrics = z.object({
  username:z.string().regex(/^[a-zA-Z0-9_]{1,32}$/), messageId,
}).strict();

async function publicMetrics({username,messageId}, send) {
  const post = username+'/'+messageId;
  const response = await send('https://t.me/'+post+'?embed=1', {
    redirect:'error', signal:AbortSignal.timeout(10000),
  });
  if (!response.ok) throw failure('UNAVAILABLE');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size>1024*1024) throw failure('UNAVAILABLE');
    chunks.push(chunk);
  }
  const root = parseHtml(Buffer.concat(chunks).toString());
  function find(node, predicate) {
    if (predicate(node)) return node;
    for (const child of node.childNodes || []) {
      const found = find(child,predicate);
      if (found) return found;
    }
  }
  const card = find(root,node=>node.attrs?.some(a=>a.name==='data-post' && a.value.toLowerCase()===post.toLowerCase()));
  if (!card) throw failure('UNAVAILABLE');
  const views = find(card,node=>node.attrs?.some(a=>a.name==='class' && a.value.split(' ').includes('tgme_widget_message_views')));
  const count = views?.childNodes?.[0]?.value?.trim();
  return {views:/^\d+(?:\.\d+)?[KMB]?$/.test(count) ? count : null};
}

function failure(code) {
  return { code: 'BTTY_TELEGRAM_' + code };
}

async function attachment(org, file, signal) {
  const path = '/btty-assets/' + org + '/' + file.sha256;
  const stat = await fs.promises.lstat(path);
  const asFile=!!file.filename;
  if (!stat.isFile() || stat.size !== file.byteSize || telegramMediaIssue(file,asFile)) throw failure('MEDIA');
  const blob = await fs.openAsBlob(path, { type: file.mime });
  const header = Buffer.from(await blob.slice(0, 8192).arrayBuffer());
  if (!telegramDocuments.includes(file.mime)) {
    const actual=(await fileTypeFromBuffer(header))?.mime;
    const mime=actual==='audio/x-m4a' ? 'audio/mp4' : actual==='audio/ogg; codecs=opus' ? 'audio/ogg' : actual;
    if (mime !== file.mime) throw failure('MEDIA');
  }
  if (!asFile && ['image/jpeg','image/png'].includes(file.mime)) {
    const { width, height } = await sharp(path, { limitInputPixels: telegramLimits.pixels }).metadata();
    if (!width || !height || telegramMediaIssue({...file,width,height})) throw failure('MEDIA');
  }
  const digest = createHash('sha256');
  for await (const chunk of blob.stream()) {
    signal.throwIfAborted();
    digest.update(chunk);
  }
  if (digest.digest('hex') !== file.sha256) throw failure('MEDIA');
  return blob;
}

async function mediaRequest(org, media, params, signal, method) {
  const form = new FormData();
  form.set('chat_id', String(params.chat_id));
  form.set('disable_notification', String(params.disable_notification));
  const caption = params.text ? {caption:params.text,...(params.parse_mode && {parse_mode:params.parse_mode})} : {};
  const settings = {sendAudio:{telegramMode:'audio'},sendVoice:{telegramMode:'voice'},
    sendVideoNote:{send_in_circle:true},sendAnimation:media[0].mime==='image/gif' ? {} : {telegramMode:'animation'}};
  const musicAlbum = method==='sendMediaGroup' && media.every(file=>['audio/mp4','audio/mpeg'].includes(file.mime));
  const choice=media.every(file=>file.filename) ? {telegramMode:'file'}
    : musicAlbum ? {telegramMode:'audio'} : settings[method] || {};
  const plan=telegramPlan(media,params.text,choice);
  const step=plan.steps[0];
  if (plan.issue || plan.steps.length!==1 || method && method!==step.method ||
      media.some(file=>!!file.filename!==plan.documents)) throw failure('MEDIA');
  const album=[];
  for (const [index,file] of media.entries()) {
    const blob=await attachment(org,file,signal);
    const type=plan.documents ? 'document' : choice.telegramMode==='audio' ? 'audio'
      : step.method==='sendVideoNote' ? 'video_note' : step.method==='sendAnimation' ? 'animation'
      : step.method==='sendVoice' ? 'voice' : file.mime.startsWith('video/') ? 'video' : 'photo';
    const name=media.length===1 ? type : 'file'+index;
    const extension=extensionFor(file.mime);
    form.set(name,blob,file.filename || name+'.'+extension);
    const item={type,media:'attach://'+name,...(index===0 && caption)};
    if (file.poster) {
      if (type!=='video') throw failure('MEDIA');
      const coverName='cover'+index;
      form.set(coverName,await attachment(org,file.poster,signal),coverName+'.'+extensionFor(file.poster.mime));
      item.cover='attach://'+coverName;
    }
    if (['video','audio','voice','video_note','animation'].includes(type) && file.duration)
      item.duration=Math.ceil(file.duration);
    if (type==='video_note') {
      if (!file.width || file.width!==file.height || !file.duration || file.codec!=='avc')throw failure('MEDIA');
      item.length=file.width;
    }
    if (type==='audio') {
      if (file.title) item.title=file.title;
      if (file.performer) item.performer=file.performer;
    }
    album.push(item);
  }
  if (album.length===1) {
    const {type,media:reference,...fields}=album[0];
    for (const [key,value] of Object.entries(fields)) form.set(key,String(value));
  } else form.set('media',JSON.stringify(album));
  return {method:step.method,body:form};
}

function extensionFor(mime) {
  return ({'image/jpeg':'jpg','video/quicktime':'mov','audio/mpeg':'mp3','audio/mp4':'m4a'})[mime] || mime.split('/')[1];
}

async function telegram({ botToken, chat, payload, media, organizationId, method, botId, messageIds }, send, avatar) {
  const signal = AbortSignal.timeout(media ? 120000 : 16000);
  async function call(method, params = {}) {
    const response = await send('https://api.telegram.org/bot' + botToken + '/' + method, {
      method: 'POST', redirect: 'error', signal,
      ...(params instanceof FormData ? { body: params } : {
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params),
      }),
    });
    const data = await response.json();
    if (!response.ok || data.ok !== true) {
      if (method.startsWith('send') && response.status === 400) throw failure('REJECTED');
      if (response.status === 429) {
        const retryAfter = data.parameters?.retry_after;
        throw {...failure('BUSY'), ...(Number.isSafeInteger(retryAfter) && retryAfter > 0 && retryAfter <= 2147483647 ? {retryAfter} : {})};
      }
      if (method === 'getMe' && [400, 401, 404].includes(response.status)) throw failure('TOKEN');
      if ([400, 403].includes(response.status)) throw failure('ACCESS');
      throw failure('UNAVAILABLE');
    }
    return data.result;
  }

  const bot = await call('getMe');
  if (!bot.is_bot || !Number.isSafeInteger(bot.id)) throw failure('TOKEN');
  const target = await call('getChat', { chat_id: chat });
  if (!['channel', 'supergroup', 'group'].includes(target.type) ||
      !Number.isSafeInteger(target.id) || target.id >= 0 || !target.title) throw failure('CHAT');
  if (chat.startsWith('@') ? '@' + target.username?.toLowerCase() !== chat.toLowerCase()
      : String(target.id) !== chat) throw failure('CHAT');
  const member = await call('getChatMember', { chat_id: target.id, user_id: bot.id });
  if (member.user?.id !== bot.id || ['left', 'kicked'].includes(member.status)) throw failure('ACCESS');
  if (avatar) {
    const fileId = target.photo?.small_file_id;
    if (!fileId) return null;
    const file = await call('getFile', { file_id: fileId });
    if (!/^(?:profile_photos|photos)\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(file.file_path)) throw failure('UNAVAILABLE');
    const photo = await send('https://api.telegram.org/file/bot' + botToken + '/' + file.file_path, {
      redirect: 'error', signal,
    });
    const limit = 512 * 1024;
    if (!photo.ok || Number(photo.headers.get('content-length')) > limit) throw failure('UNAVAILABLE');
    const chunks = [];
    let size = 0;
    for await (const chunk of photo.body) {
      size += chunk.length;
      if (size > limit) throw failure('UNAVAILABLE');
      chunks.push(chunk);
    }
    const image = sharp(Buffer.concat(chunks), { limitInputPixels: 1024 * 1024 });
    const { format } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format)) throw failure('UNAVAILABLE');
    return image.resize(160, 160).webp({ quality: 85 }).toBuffer();
  }
  const admin = ['administrator', 'creator'].includes(member.status);
  if (messageIds) {
    if (String(bot.id)!==botId || String(target.id)!==chat) throw failure('CHAT');
    if (target.type==='channel' && (!admin || !(member.can_post_messages || member.can_delete_messages))) {
      throw failure('RIGHTS');
    }
    try {
      const deleted = messageIds.length===1
        ? await call('deleteMessage',{chat_id:target.id,message_id:messageIds[0]})
        : await call('deleteMessages',{chat_id:target.id,message_ids:messageIds});
      if (deleted!==true) throw failure('UNKNOWN');
      return {deleted:true};
    } catch (error) {
      if (['BTTY_TELEGRAM_ACCESS','BTTY_TELEGRAM_BUSY'].includes(error?.code)) throw error;
      throw failure('UNKNOWN');
    }
  }
  const canPost = target.type === 'channel'
    ? admin && member.can_post_messages === true
    : admin || (member.status === 'member' && target.permissions?.can_send_messages === true) ||
      (member.status === 'restricted' && member.is_member && member.can_send_messages === true);
  if (!canPost) throw failure('RIGHTS');
  if (payload) {
    if (payload.chatId !== chat || String(bot.id) !== payload.botId ||
        target.title !== payload.title || (target.username || '') !== payload.username) throw failure('CHAT');
    const params = {
      chat_id: target.id, text: payload.text, disable_notification: payload.silent,
      ...(payload.parseMode === 'html' ? { parse_mode: 'HTML' } : {}),
    };
    let outgoing = { method: 'sendMessage', body: params };
    if (media) {
      try {
        outgoing = await mediaRequest(organizationId, media, params, signal, method);
      } catch {
        throw failure('MEDIA');
      }
    }
    let result;
    try {
      result = await call(outgoing.method, outgoing.body);
    } catch (error) {
      if (['BTTY_TELEGRAM_REJECTED','BTTY_TELEGRAM_ACCESS','BTTY_TELEGRAM_BUSY'].includes(error?.code)) throw error;
      throw failure('UNKNOWN');
    }
    const messages = outgoing.method === 'sendMediaGroup' ? result : [result];
    if (!Array.isArray(messages) || messages.length !== (media?.length || 1) ||
        messages.some(message => message?.chat?.id !== target.id || !Number.isSafeInteger(message.message_id) || message.message_id <= 0)) {
      const known = Array.isArray(messages) ? messages.filter(m=>m?.chat?.id===target.id &&
        Number.isSafeInteger(m.message_id) && m.message_id > 0).map(m=>m.message_id) : [];
      throw {...failure('UNKNOWN'), messageIds:[...new Set(known)].slice(0,media?.length||1)};
    }
    return { messageId: messages[0].message_id, messageIds:messages.map(m=>m.message_id) };
  }
  return {
    id: String(target.id), name: target.title, username: target.username || '',
    botId: String(bot.id), type: target.type,
  };
}

function createRelay(key, send = fetch) {
  const expected = Buffer.from('Bearer ' + key);
  return http.createServer(async (req, res) => {
    const auth = Buffer.from(req.headers.authorization || '');
    if (req.method !== 'POST' || !['/verify', '/avatar', '/send','/delete','/metrics'].includes(req.url) ||
        auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
      return res.writeHead(403).end();
    }
    const size = Number(req.headers['content-length']);
    if (!Number.isInteger(size) || size < 1 || size > (req.url === '/send' ? 256000 : 1024)) return res.writeHead(413).end();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const schema = req.url === '/send' ? delivery : req.url === '/delete' ? deletion : req.url === '/metrics' ? metrics : request;
      const input = schema.safeParse(JSON.parse(Buffer.concat(chunks).toString()));
      if (!input.success) return res.writeHead(400).end();
      if (req.url==='/metrics') return res.end(JSON.stringify(await publicMetrics(input.data,send)));
      if (req.url==='/delete' && !input.data.chat.startsWith('-')) return res.writeHead(400).end();
      const avatar = req.url === '/avatar';
      if (avatar && !input.data.chat.startsWith('-')) return res.writeHead(400).end();
      const result = await telegram(input.data, send, avatar);
      if (!avatar) return res.end(JSON.stringify(result));
      if (!result) return res.writeHead(404).end();
      res.setHeader('Content-Type', 'image/webp');
      res.end(result);
    } catch (error) {
      // Never forward Telegram errors, request URLs, tokens or update bodies.
      if (req.url === '/avatar') return res.writeHead(502).end();
      const safe = /^BTTY_TELEGRAM_[A-Z_]+$/.test(error?.code) ? error : failure('UNAVAILABLE');
      res.end(JSON.stringify(safe));
    }
  });
}

if (require.main === module) {
  const key = fs.readFileSync('/run/secrets/telegram-relay', 'utf8').trim();
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Invalid relay configuration');
  createRelay(key).listen(3100, '0.0.0.0');
}
module.exports = { createRelay };
