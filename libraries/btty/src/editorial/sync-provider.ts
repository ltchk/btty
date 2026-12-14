// A future provider receives the immutable persisted context and returns a
// proposal. It has no Prisma, approval, scheduler or social-provider authority.
import { z } from 'zod';
import { proposalSchema } from './contracts';
export interface ContentSyncProvider {
  propose(context: Readonly<Record<string, unknown>>): Promise<z.infer<typeof proposalSchema>>;
}
