import { z } from 'zod';
import { articleSchema, createCaseSchema, revisionMediaSchema } from '../cases/contracts';

export const key = z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/);
const external = z.string().trim().min(1).max(128);
const url = z.string().url().max(2048).refine(v => {
  const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password;
});
// Provider settings are inert JSON, never forwarded to an external provider in C.
const settings = z.record(z.union([z.string().max(2000), z.number().finite(), z.boolean(), z.null()])).refine(x => Object.keys(x).length <= 50);
export const contentSchema = articleSchema.extend({
  summary: z.string().max(10000).default(''),
  hashtags: z.array(z.string().max(100)).max(100).default([]),
  links: z.array(url).max(100).default([]),
  settings: settings.default({}),
  media: revisionMediaSchema.default([]),
}).strict().refine(c => new Set(c.media.map(m => m.assetVersionId)).size === c.media.length && c.media.filter(m => m.cover).length <= 1);
export const derivedSchema = z.object({
  variantKey: external, platformKey: key, formatKey: key,
  sourceMasterRevisionId: z.string().uuid(), content: contentSchema,
  plannedAt: z.string().datetime({ offset: true }).nullable().optional(),
}).strict();
export const editSchema = z.object({ expectedVersion: z.number().int().positive(), content: contentSchema,
  // Manual changes cannot self-certify freshness against a different master.
  plannedAt: z.string().datetime({ offset: true }).nullable().optional(),
}).strict();
export const proposalSchema = z.discriminatedUnion('outcome', [
  z.object({ outcome: z.literal('changed'), content: contentSchema, explanation: z.string().min(1).max(10000) }).strict(),
  z.object({ outcome: z.literal('no_change'), explanation: z.string().min(1).max(10000) }).strict(),
  z.object({ outcome: z.literal('conflict'), explanation: z.string().min(1).max(10000) }).strict(),
  z.object({ outcome: z.literal('error'), explanation: z.string().min(1).max(10000) }).strict(),
]);
export const assetSchema = z.object({ mediaId: z.string().uuid(), sourceSystem: key.default('manual'), externalId: external,
  expectedVersion: z.number().int().nonnegative(), sourceVersion: external.optional() }).strict();
export const importSchema = z.object({ sourceSystem: key.refine(v => v !== 'manual'), externalCaseId: external, sourceVersion: external,
  case: createCaseSchema, publications: z.array(derivedSchema.omit({ sourceMasterRevisionId: true }).extend({ externalId: external })).max(100),
}).strict().refine(x => new Set(x.publications.map(p => p.externalId)).size === x.publications.length
  && new Set(x.publications.map(p => p.variantKey)).size === x.publications.length);
export const expectedSchema = z.object({ expectedVersion: z.number().int().positive() }).strict();
export const syncStartSchema=expectedSchema.extend({expectedMasterRevisionId:z.string().uuid().optional()}).strict();
