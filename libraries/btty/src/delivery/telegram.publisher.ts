import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { telegramPlan, telegramSettingsIssue, TelegramStep, TelegramMedia } from '@gitroom/helpers/utils/telegram-plan';
import { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';
import { EncryptionService } from '@gitroom/nestjs-libraries/services/encryption.service';
import { revisionContent } from '../content/revision-writer';

const reject = (code: string) => new UnprocessableEntityException({ code: 'BTTY_TELEGRAM_' + code });
type Attachment = TelegramMedia & { sha256: string; byteSize: number; filename?:string;
  poster?:{sha256:string;mime:string;byteSize:number} };
const unknown = {
  outcome: 'UNKNOWN' as const, errorCode: 'BTTY_UNKNOWN_EXTERNAL_RESULT', retryStatus: 'RECONCILE_REQUIRED',
};

@Injectable()
export class BttyTelegramPublisher {
  constructor(private readonly encryption: EncryptionService) {}

  async credentials(tx: Prisma.TransactionClient, org: string, integrationId: string) {
    const account = await tx.integration.findFirst({
      where: { id: integrationId, organizationId: org, providerIdentifier: 'telegram', disabled: false,
        deletedAt: null, refreshNeeded: false, inBetweenSteps: false },
      select: { internalId: true, customInstanceDetails: true, name: true, profile: true },
    });
    const stored = account?.customInstanceDetails;
    if (!stored || !this.encryption.isEncrypted(stored)) throw reject('ACCESS');
    const id = /^btty:telegram:(-[1-9]\d{0,15})$/.exec(account.internalId);
    if (!id) throw reject('ACCESS');
    let credential;
    try {
      credential = JSON.parse(await this.encryption.decrypt(stored));
    } catch {
      throw reject('ACCESS');
    }
    if (credential.organizationId !== org || credential.internalId !== account.internalId ||
        !/^[1-9]\d{0,15}$/.test(credential.botId) || typeof credential.botToken !== 'string' ||
        !credential.botToken.startsWith(credential.botId + ':')) throw reject('ACCESS');

    return {account, chatId:id[1], botId:credential.botId, botToken:credential.botToken};
  }

  async prepare(tx: Prisma.TransactionClient, org: string, publication: any, revision: any, media: Attachment[] = []) {
    const { integrationId, contentItemId } = publication;
    if (publication.platformKey !== 'telegram' || publication.kind !== 'STANDALONE' ||
        publication.formatKey !== 'post' || publication.deliveryConfig.recipientKey !== 'telegram:' + integrationId) {
      throw reject('UNSUPPORTED');
    }
    const {account,chatId,botId,botToken} = await this.credentials(tx,org,integrationId);
    const content = revisionContent(revision);
    const common = await tx.bttyPublication.findFirstOrThrow({
      where: { organizationId: org, contentItemId, kind: 'COMMON', archived: false },
      select: { id: true, version: true },
    });
    const head = await tx.bttyRevision.findUniqueOrThrow({
      where: { organizationId_publicationId_number: { organizationId: org, publicationId: common.id, number: common.version } },
    });
    const shared = revisionContent(head).settings;
    const index = shared.bttyPostVersions?.findIndex((group: string[]) => group.includes(publication.variantKey));
    const extras = shared.bttyEditorFields?.[index];
    const unsupported = telegramSettingsIssue(content.settings, extras);
    if (unsupported) throw reject(unsupported);
    if (media.length !== content.media.length) throw reject('MEDIA');
    const post = formatSocialPost(content.body, content.format, 'telegram');
    const plan = telegramPlan(media, post.text, content.settings);
    if (plan.issue) throw reject(plan.issue);
    const asFiles = plan.documents;
    if (media.some(file=>!!file.filename!==asFiles)) {
      throw reject('DOCUMENT_GROUP');
    }
    if (media.some(file=>file.poster) && (asFiles || content.settings.send_in_circle || content.settings.telegramMode))
      throw reject('COVER');
    // Step positions reference the immutable, ordered attachments in the same snapshot.
    return {
      botToken, media,
      payload: {
        plan: plan.steps,
        chatId, botId, title: account.name, username: account.profile || '',
        text: post.text.trim() ? post.message : '', parseMode: post.format, silent: content.settings.disable_sound === true,
      },
    };
  }

  private async relay(method: 'send'|'delete'|'metrics', data: object, timeout: number) {
    const key = readFileSync('/run/secrets/telegram-relay', 'utf8').trim();
    const response = await fetch('http://telegram:3100/'+method, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw reject('UNAVAILABLE');
    return response.json();
  }

  async metrics(username:string, messageId:number) {
    try {
      const result = await this.relay('metrics',{username,messageId},12500);
      return {views: typeof result.views==='string' ? result.views : null};
    } catch {
      return {views:null};
    }
  }

  async remove(botToken:string, botId:string, chat:string, messageIds:number[]) {
    try {
      const result = await this.relay('delete',{botToken,botId,chat,messageIds},19000);
      if (result.deleted===true) return {deleted:true};
      if (['BTTY_TELEGRAM_ACCESS','BTTY_TELEGRAM_RIGHTS','BTTY_TELEGRAM_BUSY',
        'BTTY_TELEGRAM_TOKEN','BTTY_TELEGRAM_CHAT'].includes(result.code)) return {deleted:false,code:result.code};
    } catch {
      // The request may already have reached Telegram.
    }
    return {deleted:false,code:'BTTY_TELEGRAM_DELETE_UNKNOWN'};
  }

  async send(botToken: string, payload: any, organizationId: string, media: Attachment[], step?: TelegramStep) {
    if (step) {
      media = media.slice(step.start, step.start + step.count);
      if (media.length !== step.count) throw reject('MEDIA');
      const {plan, ...common} = payload;
      payload = {...common, text:step.text ? payload.text : ''};
    }
    try {
      const result = await this.relay('send',{botToken,chat:payload.chatId,payload,
        ...(media.length ? { organizationId, method:step?.method,
          media: media.map(({sha256,mime,byteSize,filename,poster,width,height,duration,codec,audioCodec,title,performer}) =>
            ({sha256,mime,byteSize,filename,poster,width,height,duration,codec,audioCodec,title,performer})) } : {}),
      },media.length ? 130000 : 19000);
      if (['BTTY_TELEGRAM_TOKEN','BTTY_TELEGRAM_ACCESS','BTTY_TELEGRAM_RIGHTS','BTTY_TELEGRAM_BUSY',
        'BTTY_TELEGRAM_REJECTED','BTTY_TELEGRAM_UNAVAILABLE','BTTY_TELEGRAM_CHAT','BTTY_TELEGRAM_MEDIA'].includes(result.code)) {
        return { outcome: 'FAILED_SAFE' as const, errorCode: result.code, retryStatus: 'SAFE_TO_RETRY',
          ...(Number.isSafeInteger(result.retryAfter) && result.retryAfter > 0 ? {retryAfter:result.retryAfter} : {}) };
      }
      if (result.code === 'BTTY_TELEGRAM_UNKNOWN' && Array.isArray(result.messageIds) &&
          result.messageIds.length > 0 && result.messageIds.length <= Math.max(1,media.length) &&
          result.messageIds.every((id:number)=>Number.isSafeInteger(id) && id > 0)) {
        const id=result.messageIds[0];
        const path = payload.username || (payload.chatId.startsWith('-100') ? 'c/' + payload.chatId.slice(4) : '');
        return {...unknown, messageIds:result.messageIds,remoteUrl:path ? 'https://t.me/'+path+'/'+id : null};
      }
      if (!Number.isSafeInteger(result.messageId) || result.messageId <= 0) return unknown;
      const messageIds = result.messageIds || [result.messageId];
      if (!Array.isArray(messageIds) || messageIds.length!==(media.length||1) || messageIds[0]!==result.messageId ||
          messageIds.some(id=>!Number.isSafeInteger(id)||id<=0) || new Set(messageIds).size!==messageIds.length) return unknown;
      const path = payload.username || (payload.chatId.startsWith('-100') ? 'c/' + payload.chatId.slice(4) : '');
      return { outcome: 'SENT' as const, messageIds, externalId: String(result.messageId),
        remoteUrl: path ? 'https://t.me/' + path + '/' + result.messageId : null };
    } catch {
      return unknown;
    }
  }
}
