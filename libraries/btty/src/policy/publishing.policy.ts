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

// Native content storage cannot acquire BTTY revisions, approvals or commands.
// This fence has no environment/organization exception.
export function assertNativeContentWrite(operation: string): void {
  throw new ForbiddenException({code:'BTTY_NATIVE_WRITER_DISABLED',message:'Сохранение публикаций доступно через защищённый редактор Бэтти.',operation});
}
export function assertDraftWrite(_type: string, _interval?: number): void {
  assertNativeContentWrite('posts.write');
}
