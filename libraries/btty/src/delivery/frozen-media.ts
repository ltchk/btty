import { parseFragment } from 'parse5';
// Inline images are allowed only as stable, non-fetchable references to the
// same immutable asset versions already bound into the approval snapshot.
export function hasUnfrozenMedia(body: string, ids: string[]): boolean {
  if (/<\s*(video|audio|source|iframe)\b|!\[|url\s*\(/i.test(body)) return true;
  const allowed = new Set(ids);
  let invalid = false;
  const stack: any[] = [...(parseFragment(body) as any).childNodes];
  while (stack.length) {
    const n = stack.pop();
    if (n.tagName === 'img') {
      const attrs = Object.fromEntries(
          (n.attrs || []).map((a: any) => [a.name, a.value])
        ),
        match = /^https:\/\/btty-assets\.invalid\/([a-f0-9-]{36})$/i.exec(
          attrs.src || ''
        );
      if (
        !match ||
        !allowed.has(match[1]) ||
        attrs['data-btty-asset-version'] !== match[1]
      )
        invalid = true;
    }
    for (const child of n.childNodes || []) stack.push(child);
  }
  return invalid;
}
