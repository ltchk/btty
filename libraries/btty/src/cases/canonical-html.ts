import { parseFragment, serialize } from 'parse5';
import DOMPurify from 'isomorphic-dompurify';
// Canonical articles need ordered lists/emphasis/headings that the social editor
// deliberately omits. Keep the upstream sanitizer and its consumers unchanged.
export function sanitizeCanonicalHtml(value: string, options: { social?: boolean } = {}): string {
  const paragraphs = value.replace(
    /<(\/?)(div|section|article)\b[^<>]*>/gi,
    '<$1p>'
  );
  const sanitized = DOMPurify.sanitize(paragraphs, {
    ALLOWED_TAGS: [
      ...(options.social ? ['tg-spoiler'] : []),
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'code',
      'pre',
      'blockquote',
      'a',
      'ul',
      'ol',
      'li',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'span',
      'img',
      'hr',
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'caption',
      'colgroup',
      'col',
    ],
    ALLOWED_ATTR: [
      ...(options.social ? ['data-btty-spoiler'] : []),
      'dir',
      'href',
      'target',
      'rel',
      'src',
      'alt',
      'class',
      'start',
      'colspan',
      'rowspan',
      'data-mention-id',
      'data-mention-label',
      'data-btty-asset-version',
    ],
    ALLOW_DATA_ATTR: false,
    ADD_URI_SAFE_ATTR: [
      ...(options.social ? ['data-btty-spoiler'] : []),
      'data-mention-id',
      'data-mention-label',
      'data-btty-asset-version',
      'start',
      'colspan',
      'rowspan',
    ],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/|#)/i,
  });
  // DOMPurify specially permits data: for img independently of its URI regexp.
  // Do not rely on the social sanitizer's global hook being imported first.
  const fragment: any = parseFragment(sanitized),
    stack: any[] = [fragment];
  while (stack.length) {
    const node = stack.pop();
    node.childNodes = (node.childNodes || []).filter(
      (child: any) =>
        child.tagName !== 'img' ||
        /^https?:\/\//i.test(
          child.attrs?.find((a: any) => a.name === 'src')?.value || ''
        )
    );
    for (const child of node.childNodes) stack.push(child);
  }
  return serialize(fragment);
}
