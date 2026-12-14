import 'reflect-metadata';
import { assertExternalPublishingAllowed } from './publishing.policy';

const protectedProviders = new WeakSet<object>();

// Protect the exported provider instances themselves, not just the manager's
// lookup: MCP tools also consume socialIntegrationList directly. Reflection is
// kept on the original prototypes for Postiz's provider/settings UI.
export function protectSocialProvider<T extends object>(provider: T): T {
  if (protectedProviders.has(provider)) return provider;
  const methods = new Set<string>([
    'post', 'postPending', 'comment', 'finalizePost', 'checkPostStatus',
    'changeNickname', 'changeProfilePicture', 'subscribeToAutomations',
  ]);
  const prototype = Object.getPrototypeOf(provider);
  for (const key of ['custom:plug', 'custom:internal_plug', 'custom:automation', 'custom:tool']) {
    for (const entry of Reflect.getMetadata(key, prototype) || []) {
      methods.add(entry.methodName);
    }
  }
  // Until helper methods have a reviewed read-only allowlist, remote dashboard
  // functions/tools cannot be an alternative route to a provider mutation.
  for (let p = prototype; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
    for (const name of Object.getOwnPropertyNames(p)) {
      if (Reflect.getMetadata('custom:dashboard_function', p, name)) methods.add(name);
    }
  }
  for (const name of methods) {
    if (typeof (provider as any)[name] !== 'function') continue;
    Object.defineProperty(provider, name, {
      configurable: false,
      writable: false,
      value: async () => assertExternalPublishingAllowed('provider.' + name),
    });
  }
  protectedProviders.add(provider);
  return provider;
}
