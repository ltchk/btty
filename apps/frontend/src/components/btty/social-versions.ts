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
  draftId?: string;
  firstComment?: string;
  location?: string;
  formatKey: string;
  content: Content;
  pictures: Media[];
  targets: Destination[];
};

export function newSocialVersion(key: string, formatKey: string, source?: SocialVersion): SocialVersion {
  return {
    key,
    formatKey,
    firstComment: source?.firstComment,
    location: source?.location,
    content: {body: source?.content.body || '', format: source?.content.format || 'html'},
    pictures: source?.pictures.map(media => ({...media})) || [],
    targets: [],
  };
}

// COMMON holds the first unassigned editor and the layout. Further unassigned
// editors have their own revisions, without a platform or a recipient.
export function readSocialVersions(item: any, path: (id: string) => string): SocialVersion[] {
  const common = item.common?.content || {body: '', format: 'html'};
  const {bttyPostVersions, bttyEditorFields, ...settings} = common.settings || {};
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
    const media = pictures(p.content);
    if (p.platformKey === null && !p.integrationId) {
      versions.push({key:p.clientId, draftId:p.clientId, formatKey:p.formatKey,
        content:{body,format,settings:p.content.settings},pictures:media,targets:[]});
      remaining.delete(p.clientId);
      return;
    }
    const target: Destination = {
      clientId: p.clientId, id: p.id, integrationId: p.integrationId || '', platformKey: p.platformKey,
      title, settings: {...p.content.settings, ...p.deliveryConfig?.providerSettings},
    };
    // A Story can keep the original post in a draft-only revision. Its
    // destinations have an empty body and share the same ordered media.
    const storySource = group?.formatKey==='story' && group.draftId && !body;
    if (group && (!p.integrationId || !group.targets.some(t=>t.integrationId===p.integrationId)) &&
        group.formatKey === p.formatKey && (storySource || group.content.body === body) &&
        group.content.format === format && group.pictures.length === media.length &&
        group.pictures.every((m, i) => m.id === media[i].id)) {
      group.targets.push(target);
    } else {
      versions.push({key: p.clientId, formatKey: p.formatKey, content: {body, format}, pictures: media, targets: [target]});
    }
    remaining.delete(p.clientId);
  };
  if (Array.isArray(bttyPostVersions)) {
    for (const [index,ids] of bttyPostVersions.entries()) {
      if (!Array.isArray(ids)) continue;
      const start = versions.length;
      if (!ids.length && !versions.includes(unassigned)) versions.push(unassigned);
      for (const key of ids) {
        const p = remaining.get(legacyKeys.get(key) ?? key);
        if (p) append(p, versions[start]);
      }
      const fields = bttyEditorFields?.[index];
      if (versions[start] && fields) {
        if (typeof fields.firstComment==='string') versions[start].firstComment=fields.firstComment;
        if (typeof fields.location==='string') versions[start].location=fields.location;
      }
    }
  }
  // Old drafts have no layout. Preserve each independent account and fall
  // back to separate editors when a saved channel has diverged.
  for (const p of remaining.values()) append(p);
  return versions.length ? versions : [unassigned];
}
