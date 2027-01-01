import { z } from 'zod';
import { telegramExtraIssue } from '@gitroom/helpers/utils/telegram-plan';
import { targetSchema } from '../delivery/contracts';

const identity = z.string().min(1);
const fields = {
  organizationId: identity, caseId: identity.nullable(), publicationId: identity,
  revisionId: identity, contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  platform: identity, format: identity, plannedAt: z.string().datetime().nullable(),
  target: targetSchema.nullable(),
  media: z.array(z.object({ assetVersionId: identity, position: z.number().int().nonnegative(),
    cover: z.boolean(), sha256: z.string().regex(/^[a-f0-9]{64}$/), byteSize: z.number().int().nonnegative(), mime: identity,
    sourceSha256:z.string().regex(/^[a-f0-9]{64}$/).optional(),
    filename: z.string().min(1).max(255).optional(),
    width:z.number().int().positive().optional(), height:z.number().int().positive().optional(),
    duration:z.number().positive().finite().optional(), codec:identity.optional(), audioCodec:identity.nullable().optional(),
    title:z.string().max(128).optional(), performer:z.string().max(128).optional(),
    poster:z.object({sha256:z.string().regex(/^[a-f0-9]{64}$/),mime:z.enum(['image/jpeg','image/png']),
      byteSize:z.number().int().positive()}).strict().optional(),
  }).strict()),
};
const v1 = z.object({ ...fields, caseId: identity }).strict();
const telegram = z.object({
  chatId: z.string().regex(/^-[1-9]\d{0,15}$/), botId: z.string().regex(/^[1-9]\d{0,15}$/),
  title: identity, username:z.string(), text: z.string(), parseMode:z.enum(['html','text']),
  silent:z.boolean(),
  extras:z.custom(value=>!!value && !telegramExtraIssue(value as any)).optional(),
  linkPreview:z.object({is_disabled:z.boolean().optional(),url:z.string().max(2048).optional(),show_above_text:z.boolean().optional(),
    prefer_small_media:z.boolean().optional(),prefer_large_media:z.boolean().optional()}).strict().optional(),
  pin:z.literal(true).optional(),
  discussionId:z.string().regex(/^-[1-9]\d{0,15}$/).optional(),
  forwardId:z.number().int().positive().safe().optional(),
  plan: z.array(z.object({
    method:z.enum(['sendPhoto','sendVideo','sendDocument','sendMediaGroup','sendMessage','sendAnimation','sendAudio','sendVoice','sendVideoNote','sendPoll','sendLocation','sendVenue','forwardMessage']),
    start:z.number().int().min(0).max(100), count:z.number().int().min(0).max(10), text:z.boolean(),
  }).strict()).min(1).max(14).optional(),
}).strict();
const v2 = z.object({ ...fields, snapshotVersion: z.literal(2), contentItemId: identity,
  telegram:telegram.optional(),
  integrationId: identity.optional(), contentItemType: z.enum(['ARTICLE', 'SOCIAL']) }).strict().refine(value =>
    (value.contentItemType === 'SOCIAL' ? value.caseId === null : value.caseId !== null) &&
    (value.target?.mode === 'TELEGRAM'
      ? value.platform === 'telegram' && !!value.telegram && (!!value.telegram.text.trim() || value.media.length > 0 || !!value.telegram.plan?.some(step=>['sendPoll','sendVenue','sendLocation','forwardMessage'].includes(step.method)))
      : !value.telegram));

// V1 is deliberately untagged. Never normalize/rewrite a stored approval:
// parsing validates it, while callers retain the original serialized object.
export function snapshotVersion(value: unknown): 1 | 2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('BTTY_SNAPSHOT_INVALID');
  if (!Object.prototype.hasOwnProperty.call(value, 'snapshotVersion')) { v1.parse(value); return 1; }
  v2.parse(value); return 2;
}
export function snapshotEnvelope(
  base: z.input<typeof v1> | z.input<typeof v2>,
  owner: { id: string; type: 'ARTICLE' | 'SOCIAL' }, version: 1 | 2
) {
  if (version === 1) {
    if (owner.type !== 'ARTICLE') throw new Error('BTTY_SNAPSHOT_VERSION_MISMATCH');
    v1.parse(base);
    return base; // preserve the exact legacy fields and values
  }
  const result = { ...base, snapshotVersion: 2 as const, contentItemId: owner.id, contentItemType: owner.type };
  v2.parse(result);
  return result;
}
