import { z } from 'zod';
import { articleSchema } from '../cases/contracts';
import { contentSchema } from '../editorial/contracts';
import { destinationSchema, socialFormatSchema, socialOverridesSchema } from './contracts';
export const contentPageSchema=z.object({limit:z.coerce.number().int().min(1).max(100).default(30),offset:z.coerce.number().int().min(0).max(10000).default(0),type:z.enum(['ARTICLE','SOCIAL']).optional(),format:z.union([socialFormatSchema,z.literal('article')]).optional(),integrationId:z.string().min(1).max(128).optional()}).strict();
export const patchMaterialSchema=z.object({
  expectedVersion:z.number().int().positive(),
  title:z.string().trim().max(300).optional(),
  format:socialFormatSchema.optional(),
  master:articleSchema.partial().extend({media:contentSchema.innerType().shape.media.optional()}).strict().optional(),
  common:socialOverridesSchema.optional(),
  destinations:z.array(destinationSchema.extend({integrationId:z.string().min(1).max(128).nullable().optional(),overrides:socialOverridesSchema.optional()})).max(100).optional(),
  returnToDraft:z.object({commandId:z.string().uuid(),expectedVersion:z.number().int().positive()}).strict().optional(),
}).strict();
export const duplicateMaterialSchema=z.object({expectedVersion:z.number().int().positive(),title:z.string().trim().max(300).optional()}).strict();
export const restoreMaterialSchema=z.object({expectedVersion:z.number().int().positive(),publicationId:z.string().uuid(),revisionNumber:z.number().int().positive()}).strict();
