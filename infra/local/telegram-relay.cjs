// Only verified Telegram accounts and explicit commands can reach the Bot API.
const http = require('node:http');
const fs = require('node:fs');
const { timingSafeEqual, createHash } = require('node:crypto');
const { fileTypeFromBuffer } = require('file-type');
const sharp = require('sharp');
const { z } = require('zod');
const { parse: parseHtml } = require('parse5');
const { telegramLimits, telegramDocuments, telegramMediaIssue, telegramAudio, telegramFileName, telegramPlan, telegramUrl, telegramExtraIssue } =
  require('../../apps/backend/dist/libraries/helpers/src/utils/telegram-plan');

const request = z.object({
  botToken: z.string().regex(/^[1-9]\d{0,15}:[a-zA-Z0-9_-]{20,128}$/),
  chat: z.string().regex(/^(?:@[a-zA-Z0-9_]{1,32}|-[1-9]\d{0,15})$/),
}).strict();
const verification=request.extend({checkDiscussion:z.literal(true).optional()}).strict();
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
  method:z.enum(['sendPhoto','sendVideo','sendDocument','sendMediaGroup','sendAnimation','sendVideoNote','sendAudio','sendVoice','sendPoll','sendLocation','sendVenue','forwardMessage']).optional(),
  media: z.array(attachmentSchema).min(1).max(telegramLimits.album).optional(),
  payload: z.object({
    chatId: z.string().regex(/^-[1-9]\d{0,15}$/), botId: z.string().regex(/^[1-9]\d{0,15}$/),
    title: z.string().min(1).max(256), username: z.string().regex(/^[a-zA-Z0-9_]{0,32}$/),
    text: z.string().max(64000), parseMode: z.enum(['html', 'text']), silent: z.boolean(),
    pin:z.literal(true).optional(),discussionId:z.string().regex(/^-[1-9]\d{0,15}$/).optional(),
    keyboard:z.array(z.array(z.object({text:z.string().min(1).max(512),
      url:z.string().refine(telegramUrl)}).strict()).min(1).max(8)).min(1).max(100)
      .refine(rows=>rows.flat().length<=100).optional(),
    linkPreview:z.object({is_disabled:z.boolean().optional(),url:z.string().refine(telegramUrl).optional(),
      show_above_text:z.boolean().optional(),prefer_small_media:z.boolean().optional(),
      prefer_large_media:z.boolean().optional()}).strict().refine(v=>!(v.prefer_small_media && v.prefer_large_media)).optional(),
    poll:z.object({question:z.string(),options:z.array(z.string()),anonymous:z.boolean().optional(),multiple:z.boolean().optional(),
      quiz:z.boolean().optional(),correct:z.array(z.number()).optional(),explanation:z.string().optional(),hideResults:z.boolean().optional()})
      .strict().refine(poll=>!telegramExtraIssue({poll})).optional(),
    location:z.object({name:z.string(),lat:z.number(),lon:z.number(),zoom:z.number().optional(),address:z.string().optional()})
      .strict().refine(({name,...locationPoint})=>!telegramExtraIssue({location:name,locationPoint})).optional(),
    forwardId:z.number().int().positive().safe().optional(),
  }).strict(),
}).strict().refine(({media,organizationId,method,payload})=>{
  const {poll,location,forwardId,keyboard,linkPreview,text}=payload;
  const extra=!!poll || !!location || !!forwardId;
  if (media) return !!organizationId && !extra && !linkPreview && (!keyboard || media.length===1 && method!=='sendVideoNote');
  if (organizationId) return false;
  if (!extra) return !method && !!text.trim();
  if (text || keyboard || linkPreview) return false;
  return Number(!!poll)+Number(!!location)+Number(!!forwardId)===1 &&
    method===(poll?'sendPoll':forwardId?'forwardMessage':location?.address?'sendVenue':'sendLocation');
});
const messageId = z.number().int().positive().safe();
const effect = request.extend({
  botId:z.string().regex(/^[1-9]\d{0,15}$/),messageId,
  action:z.enum(['pin','comment']),discussionId:z.string().regex(/^-[1-9]\d{0,15}$/).optional(),
  comment:z.string().max(4096).optional(),
  style:z.object({type:z.enum(['bold','italic','underline','strikethrough']),offset:z.number(),length:z.number()}).strict().optional(),
}).strict().refine(v=>v.action==='comment' ? !telegramExtraIssue({firstComment:v.comment,commentStyle:v.style}) && !!v.comment && !!v.discussionId && v.discussionId!==v.chat :
  !v.comment && !v.discussionId && !v.style);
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
  if (params.reply_markup) form.set('reply_markup',JSON.stringify(params.reply_markup));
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

async function discussion(call,bot,target,id) {
  if (target.type!=='channel' || String(target.linked_chat_id)!==id || String(target.id)===id)
    throw failure('DISCUSSION');
  try {
    const group=await call('getChat',{chat_id:id});
    if (group?.type!=='supergroup' || String(group.id)!==id || group.linked_chat_id!==target.id) throw failure('DISCUSSION');
    const member=await call('getChatMember',{chat_id:group.id,user_id:bot.id});
    if (member.user?.id!==bot.id || !['administrator','creator'].includes(member.status)) throw failure('DISCUSSION');
    return group;
  } catch (error) {
    if (error?.code==='BTTY_TELEGRAM_ACCESS') throw failure('DISCUSSION');
    throw error;
  }
}

async function telegram({ botToken, chat, payload, media, organizationId, method, botId, messageIds, action, messageId, discussionId, comment, style, checkDiscussion }, send, avatar) {
  const signal = AbortSignal.timeout(media ? 120000 : action ? 31000 : 16000);
  async function call(method, params = {}) {
    const response = await send('https://api.telegram.org/bot' + botToken + '/' + method, {
      method: 'POST', redirect: 'error', signal,
      ...(params instanceof FormData ? { body: params } : {
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params),
      }),
    });
    const data = await response.json();
    if (!response.ok || data.ok !== true) {
      if ((method.startsWith('send') || method==='pinChatMessage' || method==='forwardMessage') && response.status === 400) throw failure('REJECTED');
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
  const canPin=admin && (member.status==='creator' ||
    (target.type==='channel' ? member.can_edit_messages : member.can_pin_messages)===true);
  const canPoll=admin || (member.status==='member' ? target.permissions?.can_send_polls : member.can_send_polls)===true;
  const linked=target.type==='channel' && Number.isSafeInteger(target.linked_chat_id) && target.linked_chat_id<0
    ? String(target.linked_chat_id) : undefined;
  if (checkDiscussion) {
    if (!linked) throw failure('DISCUSSION');
    await discussion(call,bot,target,linked);
  }
  if (action) {
    if (String(bot.id)!==botId || chat!==String(target.id)) throw failure('CHAT');
    if (action==='pin') {
      if (!canPin) throw failure('RIGHTS');
      if (await call('pinChatMessage',{chat_id:target.id,message_id:messageId,disable_notification:true})!==true)
        throw failure('UNKNOWN');
      return {done:true};
    }
    const group=await discussion(call,bot,target,discussionId);
    // Inspect only the pending automatic forwards, without acknowledging
    // unrelated updates or changing webhook configuration.
    const updates=await call('getUpdates',{limit:100,timeout:0});
    const origin=Array.isArray(updates) && updates.map(u=>u.message).find(m=>m?.chat?.id===group.id &&
      m.is_automatic_forward===true && m.forward_origin?.type==='channel' &&
      m.forward_origin.chat?.id===target.id && m.forward_origin.message_id===messageId);
    if (!origin || !Number.isSafeInteger(origin.message_id) || origin.message_id<=0) throw failure('DISCUSSION');
    const sent=await call('sendMessage',{chat_id:group.id,text:comment,disable_notification:true,
      ...(style ? {entities:[style]} : {}),
      reply_parameters:{message_id:origin.message_id,allow_sending_without_reply:false}});
    if (sent?.chat?.id!==group.id || !Number.isSafeInteger(sent.message_id) || sent.message_id<=0 ||
        sent.reply_to_message?.message_id!==origin.message_id) throw failure('UNKNOWN');
    return {done:true,messageId:sent.message_id};
  }
  if (payload) {
    if (payload.chatId !== chat || String(bot.id) !== payload.botId ||
        target.title !== payload.title || (target.username || '') !== payload.username) throw failure('CHAT');
    if (payload.pin && !canPin) throw failure('RIGHTS');
    if (payload.discussionId) await discussion(call,bot,target,payload.discussionId);
    if (payload.poll && !canPoll) throw failure('RIGHTS');
    if (payload.poll && target.type==='channel' && !payload.poll.anonymous) throw failure('POLL_ANONYMOUS');
    const params = {
      chat_id: target.id, text: payload.text, disable_notification: payload.silent,
      ...(payload.parseMode === 'html' ? { parse_mode: 'HTML' } : {}),
      ...(payload.keyboard ? {reply_markup:{inline_keyboard:payload.keyboard}} : {}),
      ...(payload.linkPreview ? {link_preview_options:payload.linkPreview} : {}),
    };
    let outgoing = { method: 'sendMessage', body: params };
    const common={chat_id:target.id,disable_notification:payload.silent};
    if (payload.poll) {
      const poll=payload.poll;
      outgoing={method:'sendPoll',body:{...common,question:poll.question,options:poll.options.map(text=>({text})),
        is_anonymous:!!poll.anonymous,allows_multiple_answers:!!poll.multiple && !poll.quiz,
        type:poll.quiz?'quiz':'regular',
        ...(poll.quiz ? {correct_option_ids:poll.correct,...(poll.explanation ? {explanation:poll.explanation} : {})} : {})}};
    }
    if (payload.location) {
      const {lat,lon,name,address}=payload.location;
      outgoing={method,body:{...common,latitude:lat,longitude:lon,...(address ? {title:name,address} : {})}};
    }
    if (payload.forwardId) outgoing={method:'forwardMessage',body:{...common,from_chat_id:target.id,message_id:payload.forwardId}};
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
    botId: String(bot.id), type: target.type, canPin, canPoll, ...(linked ? {discussionId:linked} : {}),
  };
}

function createRelay(key, send = fetch) {
  const expected = Buffer.from('Bearer ' + key);
  return http.createServer(async (req, res) => {
    const auth = Buffer.from(req.headers.authorization || '');
    if (req.method !== 'POST' || !['/verify', '/avatar', '/send','/delete','/metrics','/effect'].includes(req.url) ||
        auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
      return res.writeHead(403).end();
    }
    const size = Number(req.headers['content-length']);
    if (!Number.isInteger(size) || size < 1 || size > (req.url === '/send' ? 256000 : req.url==='/effect' ? 20000 : 1024)) return res.writeHead(413).end();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const schema = req.url === '/send' ? delivery : req.url==='/effect' ? effect : req.url === '/delete' ? deletion : req.url === '/metrics' ? metrics : req.url==='/verify' ? verification : request;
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
