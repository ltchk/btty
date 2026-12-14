import { z } from 'zod';
import { createHash } from 'crypto';
import { UnprocessableEntityException } from '@nestjs/common';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
});
export const materialsSchema = z.array(z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('drive'), url: z.string().url().max(2048), label: z.string().max(300).optional(), sourceId: z.string().max(200).optional() }).strict(),
  z.object({ kind: z.literal('media'), mediaId: z.string().uuid(), label: z.string().max(300).optional() }).strict(),
])).max(100);
export const revisionMediaSchema = z.array(z.object({assetVersionId:z.string().uuid(),cover:z.boolean().default(false)}).strict()).max(100)
  .refine(media=>new Set(media.map(m=>m.assetVersionId)).size===media.length && media.filter(m=>m.cover).length<=1);
export const articleSchema = z.object({
  title: z.string().trim().max(500).default(''),
  body: z.string().max(100000).default(''),
  format: z.enum(['text', 'markdown', 'html']).default('html'),
}).strict();
const fields = {
  title: z.string().trim().min(1).max(300),
  workDate: date.nullable().optional(),
  address: z.string().max(2000).nullable().optional(),
  sourceDescription: z.string().max(100000).nullable().optional(),
  sourceMaterials: materialsSchema.optional(),
};
export const createCaseSchema = z.object({ ...fields, master: articleSchema.optional() }).strict();
export const patchCaseSchema = z.object({ ...z.object(fields).partial().shape, expectedVersion: z.number().int().positive() }).strict();
export const patchMasterSchema = articleSchema.partial().extend({ expectedVersion: z.number().int().positive(), media: revisionMediaSchema.optional() }).strict();
export const restoreSchema = z.object({ expectedVersion: z.number().int().positive(), revisionNumber: z.number().int().positive() }).strict();
export const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
}).strict();
export function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new UnprocessableEntityException({ code: 'BTTY_INVALID_INPUT', fields: result.error.issues.map(x => x.path.join('.')) });
  return result.data;
}
export function fingerprint(value: unknown): string {
  const stable = (v: any): any => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])])) : v;
  return createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
}
export function normalizeMaterials(input: z.infer<typeof materialsSchema>) {
  return input.map(material => {
    if (material.kind === 'media') return { kind: 'media', mediaId: material.mediaId, label: material.label || '' };
    const u = new URL(material.url);
    const hosts = ['drive.google.com', 'docs.google.com'];
    const match = u.pathname.match(/^\/(?:file\/d|drive\/folders|document\/d|spreadsheets\/d|presentation\/d)\/([a-zA-Z0-9_-]{1,200})(?:\/.*)?$/);
    if (u.protocol !== 'https:' || !hosts.includes(u.hostname) || u.username || u.password || u.port || !match) {
      throw new UnprocessableEntityException({ code: 'BTTY_INVALID_DRIVE_LINK' });
    }
    if (material.sourceId && material.sourceId !== match[1]) throw new UnprocessableEntityException({ code: 'BTTY_INVALID_DRIVE_LINK' });
    const prefix = u.pathname.split('/').slice(0, 4).join('/');
    return { kind: 'drive', url: u.origin + prefix, sourceId: match[1], label: material.label || '' };
  });
}
