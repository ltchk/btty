import { sanitizeCanonicalHtml } from './canonical-html';
export function canonicalArticle(article: { title?: string; body?: string; format?: 'text' | 'markdown' | 'html' }) {
  const format = article.format || 'html';
  return { title: article.title || '', body: format === 'html' ? sanitizeCanonicalHtml(article.body || '') : article.body || '', format };
}
