import {
  BadRequestException, ConflictException, Controller, Get, NotFoundException, Param, Post, Req,
  Res, ServiceUnavailableException, StreamableFile, UseGuards,
} from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { EncryptionService } from '@gitroom/nestjs-libraries/services/encryption.service';
import { assertContentMember } from '@btty/content/access';
import { BttySessionGuard } from './session.guard';

const chatId = z.string().regex(/^-[1-9]\d{0,15}$/);
const input = z.object({
  botToken: z.string().trim().regex(/^[1-9]\d{0,15}:[a-zA-Z0-9_-]{20,128}$/),
  chat: z.string().trim().min(1).max(256),
}).strict();
const identity = z.object({ id: chatId, name: z.string().trim().min(1).max(256) });
const result = z.union([
  identity.extend({
    botId: z.string().regex(/^[1-9]\d{0,15}$/),
    username: z.string().regex(/^[a-zA-Z0-9_]{0,32}$/),
    type: z.enum(['channel', 'group', 'supergroup']),
  }),
  z.object({ code: z.enum([
    'BTTY_TELEGRAM_TOKEN', 'BTTY_TELEGRAM_ACCESS', 'BTTY_TELEGRAM_CHAT',
    'BTTY_TELEGRAM_RIGHTS',
    'BTTY_TELEGRAM_BUSY', 'BTTY_TELEGRAM_UNAVAILABLE',
  ]) }),
]);

function normalizeChat(value: string) {
  const link = value.split(/[?#]/, 1)[0];
  const privateLink = /^(?:https?:\/\/)?t\.me\/c\/([1-9]\d{0,12})(?:\/\d+){1,2}\/?$/i.exec(link);
  if (privateLink) return '-100' + privateLink[1];
  if (/^(?:https?:\/\/)?t\.me\/(?:\+|joinchat\/)/i.test(link)) {
    throw new BadRequestException({ code: 'BTTY_TELEGRAM_INVITE' });
  }
  const match = /^(?:(?:https?:\/\/)?t\.me\/|@)([a-zA-Z0-9_]{1,32})(?:\/\d+){0,2}\/?$/i.exec(link);
  if (!match) throw new BadRequestException({ code: 'BTTY_TELEGRAM_CHAT' });
  return '@' + match[1].toLowerCase();
}

async function relay(method: 'verify' | 'avatar', botToken: string, chat: string) {
  const key = readFileSync('/run/secrets/telegram-relay', 'utf8').trim();
  return fetch('http://telegram:3100/' + method, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(19000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ botToken, chat }),
  });
}

async function verify(botToken: string, chat: string) {
  try {
    const response = await relay('verify', botToken, chat);
    if (response.ok) return result.parse(await response.json());
  } catch {
    // Transport errors can include credentials. Return a fixed error instead.
  }
  throw new ServiceUnavailableException({ code: 'BTTY_TELEGRAM_UNAVAILABLE' });
}

@Controller('/btty/v1/channels')
@UseGuards(BttySessionGuard)
export class BttyTelegramController {
  constructor(private readonly db: PrismaService, private readonly encryption: EncryptionService) {}

  @Get('/telegram/:id/avatar')
  async avatar(@Req() req: any, @Param('id') id: string, @Res({ passthrough: true }) res: any) {
    res.set({
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    const organizationId = req.org.id;
    const account = await this.db.integration.findFirst({
      where: { id, organizationId, providerIdentifier: 'telegram', disabled: false, deletedAt: null },
      select: { internalId: true, customInstanceDetails: true },
    });
    const prefix = 'btty:telegram:';
    const stored = account?.customInstanceDetails;
    if (!account?.internalId.startsWith(prefix) || !stored || !this.encryption.isEncrypted(stored)) {
      throw new NotFoundException();
    }
    try {
      const credential = JSON.parse(await this.encryption.decrypt(stored));
      const chat = chatId.parse(account.internalId.slice(prefix.length));
      if (credential.organizationId === organizationId && credential.internalId === account.internalId) {
        const response = await relay('avatar', credential.botToken, chat);
        if (response.ok && response.headers.get('content-type') === 'image/webp') {
          const bytes = Buffer.from(await response.arrayBuffer());
          if (bytes.length > 0 && bytes.length <= 512 * 1024) {
            res.set('Cache-Control', 'private, max-age=300');
            return new StreamableFile(bytes, { type: 'image/webp' });
          }
        }
      }
    } catch {
      // An unavailable or revoked bot must not expose its credential in an error.
    }
    throw new NotFoundException();
  }

  @Post('/telegram')
  async connect(@Req() req: any) {
    const body = input.safeParse(req.body);
    delete req.body?.botToken;
    if (!body.success) {
      const invalidToken = body.error.issues.some(issue => issue.path[0] === 'botToken');
      throw new BadRequestException({ code: invalidToken ? 'BTTY_TELEGRAM_TOKEN' : 'BTTY_TELEGRAM_CHAT' });
    }
    const { botToken } = body.data;
    const chat = normalizeChat(body.data.chat);
    const organizationId = req.org.id;
    const actor = req.user.id;
    if (!this.encryption.canEncrypt()) {
      throw new ServiceUnavailableException({ code: 'BTTY_TELEGRAM_UNAVAILABLE' });
    }
    const verified = await verify(botToken, chat);
    if ('code' in verified) throw new BadRequestException({ code: verified.code });
    if (!('id' in verified)) throw new ServiceUnavailableException({ code: 'BTTY_TELEGRAM_UNAVAILABLE' });

    const internalId = 'btty:telegram:' + verified.id;
    // Postiz uses token for the chat ID. Keep the bot credential separately
    // encrypted and bound to the project and chat, outside native token flows.
    const token = await this.encryption.encrypt(verified.id);
    const customInstanceDetails = await this.encryption.encrypt(JSON.stringify({
      organizationId, internalId, botId: verified.botId, botToken,
    }));
    if (!this.encryption.isEncrypted(token) || !this.encryption.isEncrypted(customInstanceDetails)) {
      throw new ServiceUnavailableException({ code: 'BTTY_TELEGRAM_UNAVAILABLE' });
    }
    const data = {
      providerIdentifier: 'telegram', type: 'social' as const, name: verified.name,
      profile: verified.username, token, customInstanceDetails,
      disabled: false, refreshNeeded: false, deletedAt: null,
    };
    return this.db.$transaction(async tx => {
      await assertContentMember(tx, organizationId, actor, true);
      await tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`;
      const where = { organizationId_internalId: { organizationId, internalId } };
      const existing = await tx.integration.findUnique({ where, select: { providerIdentifier: true } });
      if (existing && existing.providerIdentifier !== 'telegram') {
        throw new ConflictException({ code: 'BTTY_TELEGRAM_CONFLICT' });
      }
      const account = await tx.integration.upsert({
        where, create: { organizationId, internalId, ...data }, update: data, select: { id: true },
      });
      return { integrationId: account.id };
    });
  }
}
