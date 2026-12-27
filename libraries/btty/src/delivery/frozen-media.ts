import { parseFragment } from 'parse5';
// Inline images are allowed only as stable, non-fetchable references to the
// same immutable asset versions already bound into the approval snapshot.
export function hasUnfrozenMedia(body: string, ids: string[], videoIds: string[] = [],pdfIds:string[]=[]): boolean {
  if (/<\s*(video|audio|source|iframe)\b|!\[|url\s*\(/i.test(body)) return true;
  const allowed = new Set(ids);
  const videos = new Set(videoIds);
  const documents = new Set(pdfIds);
  let invalid = false;
  const stack: any[] = [...(parseFragment(body) as any).childNodes];
  while (stack.length) {
    const n = stack.pop();
    const attrs = Object.fromEntries((n.attrs || []).map((a: any) => [a.name, a.value]));
    if (n.tagName === 'img' || (n.tagName === 'a' && (attrs['data-btty-asset-version']||attrs.href?.startsWith('https://btty-assets.invalid/')))) {
      const match = /^https:\/\/btty-assets\.invalid\/([a-f0-9-]{36})$/i.exec(
          (n.tagName==='img'?attrs.src:attrs.href) || ''
        );
      const parentClass=n.parentNode?.attrs?.find((a:any)=>a.name==='class')?.value?.split(/\s+/)[0];
      const permitted=n.tagName==='img'?allowed:parentClass==='btty-article-file'?documents:
        parentClass==='btty-article-gallery'?videos:undefined;
      if (
        !match ||
        !permitted?.has(match[1]) ||
        attrs['data-btty-asset-version'] !== match[1]
      )
        invalid = true;
    }
    for (const child of n.childNodes || []) stack.push(child);
  }
  return invalid;
}
