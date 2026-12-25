import { sanitizeCanonicalHtml } from '../cases/canonical-html';
// SOCIAL uses the same canonical safety boundary, with its spoiler semantics
// included in the immutable revision/hash. ARTICLE keeps the default allowlist.
export function canonicalSocial(content: { title?: string; body?: string; format?: 'text' | 'markdown' | 'html' }) {
  const format = content.format || 'text';
  return { title: content.title || '', body: format === 'html' ? sanitizeCanonicalHtml(content.body || '', { social: true }) : content.body || '', format };
}
