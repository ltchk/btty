import { sanitizePostContent } from '@gitroom/helpers/utils/sanitize.post.content';
export function canonicalArticle(article: { title?: string; body?: string; format?: 'text' | 'markdown' | 'html' }) {
  const format = article.format || 'html';
  return { title: article.title || '', body: format === 'html' ? sanitizePostContent(article.body || '') : article.body || '', format };
}
