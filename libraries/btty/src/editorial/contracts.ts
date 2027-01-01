import { z } from 'zod';
import { articleSchema, createCaseSchema, revisionMediaSchema } from '../cases/contracts';

export const key = z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/);
const external = z.string().trim().min(1).max(128);
const url = z.string().url().max(2048).refine(v => {
  const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password;
});
// Native provider DTOs contain bounded arrays/objects (e.g. carousel settings).
// JSON only: no prototype keys, non-finite numbers, excessive nesting or payload.
export const providerSettingsSchema=z.preprocess(v=>v&&typeof v==='object'&&Object.keys(v).some(k=>['__proto__','constructor','prototype'].includes(k))?undefined:v,z.record(z.any()).superRefine((value,ctx)=>{
  let nodes=0;
  // Treat validated keyboard rows as a bounded value in both version and destination settings.
  const keyboards=new Set<unknown>();
  const fields=Array.isArray(value.bttyEditorFields) && value.bttyEditorFields.length<=100 ? value.bttyEditorFields : [];
  for(const entry of [value.bttyTelegram,...fields]){
    const rows=entry?.button?.rows;
    if(Array.isArray(rows) && rows.length<=100 && rows.every(row=>Array.isArray(row) && row.length<=8 &&
      row.every(button=>button && typeof button.label==='string' && typeof button.url==='string' && Object.keys(button).length===2)))
      keyboards.add(rows);
  }
  const valid=(v:any,depth=0):boolean=>{
    if(++nodes>500||depth>5)return false;
    if(v===null||typeof v==='boolean')return true;
    if(typeof v==='number')return Number.isFinite(v);
    if(typeof v==='string')return v.length<=4000;
    if(Array.isArray(v))return v.length<=100&&v.every(x=>valid(x,keyboards.has(v)?3:depth+1));
    if(typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype)return Object.entries(v).length<=50&&Object.entries(v).every(([k,x])=>!['__proto__','constructor','prototype'].includes(k)&&valid(x,depth+1));
    return false;
  };
  if(!valid(value)||JSON.stringify(value).length>32768)ctx.addIssue({code:'custom',message:'Некорректные настройки площадки'});
}));
export const contentSchema = articleSchema.extend({
  summary: z.string().max(10000).default(''),
  hashtags: z.array(z.string().max(100)).max(100).default([]),
  links: z.array(url).max(100).default([]),
  settings: providerSettingsSchema.default({}),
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
