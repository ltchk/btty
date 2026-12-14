import { ForbiddenException } from '@nestjs/common';
import { ApplicationFailure } from '@temporalio/common';

export const BTTY_PUBLISHING_DISABLED = 'BTTY_PUBLISHING_DISABLED';
const message = 'External publishing is disabled until BTTY approval and dispatch controls are available.';

export function externalPublishingDisabled(): boolean {
  return true;
}

// Stage A deliberately has no allow branch, environment switch, API-key bypass,
// or "unmanaged organization" exception. Stage D must replace this with a
// revision/approval/dispatch policy and prove it with fake-provider tests first.
export function assertExternalPublishingAllowed(operation: string): void {
  throw new ForbiddenException({ code: BTTY_PUBLISHING_DISABLED, message, operation });
}

export function assertActivityPublishingAllowed(operation: string): void {
  throw ApplicationFailure.nonRetryable(message, BTTY_PUBLISHING_DISABLED, { operation });
}

export function assertDraftWrite(type: string, interval?: number): void {
  if (!['draft', 'update'].includes(type) || interval) {
    assertExternalPublishingAllowed('posts.write');
  }
}
