import { z } from 'zod';
import { UnprocessableEntityException } from '@nestjs/common';
export const requestKey = z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/);
const zone = z.string().min(1).max(100).refine(v => { try { new Intl.DateTimeFormat('en',{timeZone:v}); return true; } catch { return false; } });
export const timeSchema = z.object({ at: z.string().datetime({offset:true}), timeZone: zone }).strict();
export function instant(input: z.infer<typeof timeSchema>): Date {
  const date = new Date(input.at);
  const part = new Intl.DateTimeFormat('en',{timeZone:input.timeZone,timeZoneName:'longOffset'}).formatToParts(date).find(p=>p.type==='timeZoneName')!.value;
  const declared = input.at.endsWith('Z') ? '+00:00' : input.at.slice(-6);
  const actual = part==='GMT' ? '+00:00' : part.replace('GMT','');
  if (!Number.isFinite(date.getTime()) || actual!==declared) throw new UnprocessableEntityException({code:'BTTY_TIMEZONE_OFFSET_MISMATCH'});
  return date;
}
const providerSettings=z.record(z.union([z.string().max(2000),z.number().finite(),z.boolean(),z.null()])).refine(x=>Object.keys(x).length<=50);
export const targetSchema = z.discriminatedUnion('mode', [
  z.object({mode:z.literal('FAKE'),recipientKey:z.string().regex(/^fake:[a-zA-Z0-9._:-]{1,120}$/),label:z.string().max(300).default(''),providerSettings:providerSettings.optional(),simulation:z.enum(['success','safe_error','reject_once','timeout_before','timeout_after','slow_success']).default('success')}).strict(),
  z.object({mode:z.literal('MANUAL'),recipientKey:z.string().trim().min(1).max(128),label:z.string().max(300).default(''),providerSettings:providerSettings.optional()}).strict(),
]);
export const configureSchema = z.object({expectedVersion:z.number().int().positive(),expectedDeliveryVersion:z.number().int().nonnegative(),integrationId:z.string().min(1).max(128).optional(),target:targetSchema}).strict();
const selection = z.discriminatedUnion('kind',[
  z.object({kind:z.literal('SELECTED'),publicationIds:z.array(z.string().uuid()).min(1).max(100)}).strict(),
  z.object({kind:z.literal('ALL_CURRENT_CASE'),caseId:z.string().uuid()}).strict(),
  z.object({kind:z.literal('ALL_CURRENT_CONTENT'),contentItemId:z.string().uuid()}).strict(),
]);
export const planSchema=z.object({when:z.enum(['NOW','SCHEDULE']),at:z.string().datetime({offset:true}).optional(),timeZone:zone.default('UTC')}).strict();
export const previewSchema = z.object({
  purpose:z.enum(['SUBMIT','APPROVE','RETURN','REVOKE','DISPATCH','MANUAL_RECORD']),selection,
  schedule:planSchema.optional(),
  plans:z.array(planSchema.extend({publicationId:z.string().uuid()}).strict()).max(100).optional(),
  manual:timeSchema.extend({url:z.string().url().max(2048).refine(v=>{const u=new URL(v);return u.protocol==='https:' && !u.username && !u.password;})}).strict().optional(),
}).strict();
export const confirmSchema = z.object({token:z.string().min(1).max(500000),key:requestKey,note:z.string().max(2000).default('')}).strict();
export const commandActionSchema = z.object({expectedVersion:z.number().int().positive(),key:requestKey}).strict();
export const rescheduleSchema = commandActionSchema.merge(timeSchema).strict();
