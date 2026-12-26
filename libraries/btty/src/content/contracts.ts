import { z } from 'zod';
import { articleSchema } from '../cases/contracts';
import { contentSchema, key } from '../editorial/contracts';

// Shared value contracts remain independent of persistence and HTTP handlers.
export const socialFormatSchema = z.enum(['post', 'story', 'short_video', 'video', 'carousel']);
export const socialOverridesSchema = contentSchema.innerType().partial().strict();
export const destinationSchema = z.object({
  clientId: z.string().uuid(),
  platformKey: key.nullable(),
  formatKey: socialFormatSchema,
  integrationId: z.string().min(1).max(128).nullable().default(null),
  overrides: socialOverridesSchema.default({}),
}).strict();

export const createArticleMaterialSchema = z.object({
  type: z.literal('ARTICLE'),
  title: z.string().trim().min(1).max(300),
  master: articleSchema.default({}),
}).strict();

export const createSocialMaterialSchema = z.object({
  type: z.literal('SOCIAL'),
  title: z.string().trim().max(300).default(''),
  format: socialFormatSchema,
  common: contentSchema.optional(),
  destinations: z.array(destinationSchema).max(100).default([]),
}).strict().superRefine((material, ctx) => {
  const clients = new Set<string>();
  const targets = new Set<string>();
  const grouped = Array.isArray(material.common?.settings.bttyPostVersions);
  material.destinations.forEach((destination, index) => {
    if (clients.has(destination.clientId)) {
      ctx.addIssue({ code: 'custom', path: ['destinations', index, 'clientId'], message: 'Повтор назначения' });
    }
    clients.add(destination.clientId);
    if (destination.integrationId) {
      if (destination.platformKey === null) {
        ctx.addIssue({ code: 'custom', path: ['destinations', index, 'platformKey'], message: 'Укажите площадку выбранного аккаунта' });
      }
      const target = grouped ? destination.integrationId
        : JSON.stringify([destination.platformKey, destination.integrationId, destination.formatKey]);
      if (targets.has(target)) {
        ctx.addIssue({ code: 'custom', path: ['destinations', index, 'integrationId'], message: grouped ? 'Канал уже выбран в другой версии' : 'Повтор канала и формата' });
      }
      targets.add(target);
    }
    const effective = contentSchema.safeParse({ ...material.common, ...destination.overrides });
    if (!effective.success) {
      ctx.addIssue({ code: 'custom', path: ['destinations', index, 'overrides'], message: 'Некорректное содержимое назначения' });
    }
  });
});

export type SocialMaterialDraft = z.infer<typeof createSocialMaterialSchema>;

// Explicit empty values override shared fields. Arrays/settings replace the
// whole field. Approval later refers to this materialized revision, never to
// a mutable common object resolved by the worker at delivery time.
export function resolveSocialContent(
  common: z.input<typeof contentSchema> | undefined,
  overrides: z.input<typeof socialOverridesSchema>
) {
  return contentSchema.parse({ ...contentSchema.parse(common || {}), ...socialOverridesSchema.parse(overrides) });
}

export function parseMaterialDraft(value: unknown) {
  if (typeof value === 'object' && value !== null && 'type' in value && value.type === 'ARTICLE') {
    return createArticleMaterialSchema.parse(value);
  }
  return createSocialMaterialSchema.parse(value);
}

// Account capabilities are supplied by the authenticated server
// adapter. An absent/unknown provider record never grants compatibility.
export const accountCapabilitiesSchema = z.object({
  platformKey: key,
  integrationId: z.string().min(1).max(128),
  providerVersion: z.string().min(1).max(128),
  status: z.enum(['VERIFIED', 'UNKNOWN', 'UNAVAILABLE']),
  formats: z.array(socialFormatSchema).max(5),
  unverifiedFormats: z.array(socialFormatSchema).max(5).optional(),
  reason: z.string().max(1000).default(''),
}).strict();
export type AccountCapabilities = z.infer<typeof accountCapabilitiesSchema>;

export function formatAvailability(
  format: z.infer<typeof socialFormatSchema>,
  destinations: { platformKey: string; integrationId: string | null }[],
  capabilities: AccountCapabilities[]
): { available: boolean; reason: string } {
  if (!destinations.length) return { available: false, reason: 'Выберите площадку для проверки формата.' };
  for (const destination of destinations) {
    const capability = capabilities.find(item =>
      item.platformKey === destination.platformKey && item.integrationId === destination.integrationId
    );
    if (!capability || capability.status !== 'VERIFIED') {
      return { available: false, reason: capability?.reason || 'Возможности аккаунта ещё не подтверждены.' };
    }
    if (!capability.formats.includes(format)) {
      return { available: false, reason: capability.unverifiedFormats?.includes(format) ? 'Возможности аккаунта для этого формата ещё не подтверждены.' : 'Выбранный формат недоступен для этого аккаунта.' };
    }
  }
  return { available: true, reason: '' };
}
