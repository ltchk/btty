// Editorial rules are versioned input snapshots, not claims about provider/API support.
// A new platform needs a catalog entry, never a new relational table.
const defaults = ['telegram', 'vk', 'ok', 'dzen', 'max', 'instagram', 'tiktok'];
const prompts: Record<string, string> = {
  telegram: 'Use a concise lead, readable paragraphs and restrained hashtags.',
  vk: 'Use a clear lead and a self-contained community post.',
  ok: 'Use accessible language and a self-contained story.',
  dzen: 'Use a descriptive title and a coherent article structure.',
  max: 'Use a compact message with clear paragraphs.',
  instagram: 'Use a concise caption and deliberate hashtags; preserve media choices.',
  tiktok: 'Use a short video caption; do not invent facts about the video.',
};
export function rulesFor(platform: string, format: string) {
  return { version: 'editorial-1', platform, format, prompt: 'Use only confirmed master facts. Preserve manual corrections and existing style. Do not invent facts. ' + (prompts[platform] || 'Preserve the intended platform style.'),
    constraints: { maxTitle: 500, maxBody: 100000, maxMedia: 100 },
    deliverySupported: false, customized: false };
}
export function platforms() { return defaults.map(key => ({ key, formats: ['post', 'short_video', 'article'], rules: rulesFor(key, 'post') })); }
