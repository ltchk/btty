import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import {
  assertExternalPublishingAllowed, assertActivityPublishingAllowed,
  assertDraftWrite, externalPublishingDisabled, BTTY_PUBLISHING_DISABLED,
} from '../src/policy/publishing.policy';
import { protectSocialProvider } from '../src/policy/protect-social-provider';

describe('Stage A publishing safety', () => {
  test.each(['now', 'schedule', '', 'QUEUE', undefined])('rejects publishing/unknown mode %s', mode => {
    expect(() => assertDraftWrite(mode as string)).toThrow(ForbiddenException);
  });
  test.each(['draft', 'update'])('rejects native %s writes that bypass BTTY', mode => {
    expect(() => assertDraftWrite(mode, 0)).toThrow(ForbiddenException);
    expect(() => assertDraftWrite(mode, 7)).toThrow(ForbiddenException);
  });
  test('has no environment or caller-controlled escape hatch', () => {
    const previous = process.env.BTTY_PUBLISHING_ENABLED;
    process.env.BTTY_PUBLISHING_ENABLED = 'true';
    try {
      expect(externalPublishingDisabled()).toBe(true);
      expect(() => assertExternalPublishingAllowed('approved; superadmin; fake')).toThrow(ForbiddenException);
    } finally {
      if (previous === undefined) delete process.env.BTTY_PUBLISHING_ENABLED;
      else process.env.BTTY_PUBLISHING_ENABLED = previous;
    }
  });
  test('workers receive a non-retryable, sanitized failure', () => {
    try { assertActivityPublishingAllowed('post.finalize'); fail('must deny'); }
    catch (error: any) {
      expect(error.type).toBe(BTTY_PUBLISHING_DISABLED);
      expect(error.nonRetryable).toBe(true);
      expect(error.details).toEqual([{ operation: 'post.finalize' }]);
    }
  });
  test('protects the provider instance and decorated dynamic actions before any external call', async () => {
    let calls = 0;
    class RecordingProvider {
      identifier = 'recording-only';
      name = 'Test';
      async post() { calls++; }
      async postPending() { calls++; }
      async comment() { calls++; }
      async finalizePost() { calls++; }
      async customReply() { calls++; }
      async newTool() { calls++; }
      async newDashboardFunction() { calls++; }
      maxLength() { return 100; }
    }
    Reflect.defineMetadata('custom:automation', [{ methodName: 'customReply' }], RecordingProvider.prototype);
    Reflect.defineMetadata('custom:tool', [{ methodName: 'newTool' }], RecordingProvider.prototype);
    Reflect.defineMetadata('custom:dashboard_function', true, RecordingProvider.prototype, 'newDashboardFunction');
    const raw = new RecordingProvider();
    const provider = protectSocialProvider(raw);
    expect(provider).toBe(raw);
    expect(protectSocialProvider(provider)).toBe(provider);
    for (const method of ['post', 'postPending', 'comment', 'finalizePost', 'customReply', 'newTool', 'newDashboardFunction']) {
      await expect((provider as any)[method]()).rejects.toBeInstanceOf(ForbiddenException);
      expect(Object.getOwnPropertyDescriptor(provider, method)?.writable).toBe(false);
    }
    expect(calls).toBe(0);
    expect(provider.constructor).toBe(RecordingProvider);
    expect(provider.maxLength()).toBe(100);
    expect(provider.name).toBe('Test');
  });
  test('also protects inherited metadata and leaves absent optional methods absent', async () => {
    class Base { async plug() { throw new Error('must never enter'); } }
    class Child extends Base { identifier = 'child'; }
    Reflect.defineMetadata('custom:plug', [{ methodName: 'plug' }], Base.prototype);
    const provider = protectSocialProvider(new Child());
    await expect(provider.plug()).rejects.toBeInstanceOf(ForbiddenException);
    expect((provider as any).postPending).toBeUndefined();
  });
});
