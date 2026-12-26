export type Media = { id: string; path: string; frozen?: boolean };
export type Content = {
  title?: string;
  body: string;
  format: string;
  media?: {assetVersionId: string; cover: boolean}[];
  settings?: Record<string, any>;
};
export type Destination = {
  clientId: string;
  id?: string;
  integrationId: string;
  platformKey: string;
  title?: string;
  settings: Record<string, any>;
};
export type SocialVersion = {
  key: string;
  formatKey: string;
  content: Content;
  pictures: Media[];
  targets: Destination[];
};

export function newSocialVersion(key: string, formatKey: string, source?: SocialVersion): SocialVersion {
  return {
    key,
    formatKey,
    content: {body: source?.content.body || '', format: source?.content.format || 'html'},
    pictures: source?.pictures.map(media => ({...media})) || [],
    targets: [],
  };
}

// The existing COMMON revision stores the layout only. Each standalone
// revision still carries its own complete content, settings and media.
export function readSocialVersions(item: any, path: (id: string) => string): SocialVersion[] {
  const common = item.common?.content || {body: '', format: 'html'};
  const {bttyPostVersions, ...settings} = common.settings || {};
  const pictures = (content: Content) => (content.media || []).map(({assetVersionId}) =>
    ({id: assetVersionId, path: path(assetVersionId), frozen: true}));
  const unassigned: SocialVersion = {
    key: 'common', formatKey: item.formatKey || 'post', content: {...common, settings},
    pictures: pictures(common), targets: [],
  };
  const publications = item.publications.filter((p: any) => p.kind === 'STANDALONE' && !p.archived);
  const remaining = new Map<string, any>(publications.map((p: any) => [p.clientId, p]));
  // Older drafts used an account/format pair instead of the destination ID.
  const legacyKeys = new Map<string, string>(publications.filter((p: any) => p.integrationId)
    .map((p: any) => [JSON.stringify([p.integrationId,p.formatKey]), p.clientId]));
  const versions: SocialVersion[] = [];
  const append = (p: any, group?: SocialVersion) => {
    const {body, format, title} = p.content;
    const target: Destination = {
      clientId: p.clientId, id: p.id, integrationId: p.integrationId || '', platformKey: p.platformKey,
      title, settings: {...p.content.settings, ...p.deliveryConfig?.providerSettings},
    };
    const media = pictures(p.content);
    if (group && (!p.integrationId || !group.targets.some(t=>t.integrationId===p.integrationId)) &&
        group.formatKey === p.formatKey && group.content.body === body &&
        group.content.format === format && group.pictures.length === media.length &&
        group.pictures.every((m, i) => m.id === media[i].id)) {
      group.targets.push(target);
    } else {
      versions.push({key: p.clientId, formatKey: p.formatKey, content: {body, format}, pictures: media, targets: [target]});
    }
    remaining.delete(p.clientId);
  };
  if (Array.isArray(bttyPostVersions)) {
    for (const ids of bttyPostVersions) {
      if (!Array.isArray(ids)) continue;
      if (!ids.length && !versions.includes(unassigned)) versions.push(unassigned);
      const start = versions.length;
      for (const key of ids) {
        const p = remaining.get(legacyKeys.get(key) ?? key);
        if (p) append(p, versions[start]);
      }
    }
  }
  // Old drafts have no layout. Preserve each independent account and fall
  // back to separate editors when a saved channel has diverged.
  for (const p of remaining.values()) append(p);
  return versions.length ? versions : [unassigned];
}
