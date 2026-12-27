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
export type SocialPoll = {
  question: string;
  options: string[];
  anonymous?: boolean;
  multiple?: boolean;
  quiz?: boolean;
  correct?: number[];
  hideResults?: boolean;
};
export type PostAttachments = {
  poll?: SocialPoll;
  link?: string;
  button?: {label: string; url: string};
  repost?: string;
};

export function postUrl(input: string) {
  try {
    const url = new URL(input.trim());
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && url.href.length<=2048) return url.href;
  } catch {
    return undefined;
  }
}

export function readAttachments(value: any): PostAttachments {
  const result: PostAttachments = {};
  if (typeof value?.link==='string') result.link=value.link;
  if (typeof value?.repost==='string') result.repost=value.repost;
  if (typeof value?.button?.url==='string' && typeof value.button.label==='string') {
    result.button={label:value.button.label,url:value.button.url};
  }
  const poll=value?.poll;
  if (typeof poll?.question==='string' && Array.isArray(poll.options) &&
      poll.options.length<=10 && poll.options.every((option: unknown)=>typeof option==='string')) {
    const correct = Array.isArray(poll.correct) ? poll.correct.filter((index: unknown)=>
      typeof index==='number' && Number.isInteger(index) && index>=0 && index<poll.options.length) : [];
    result.poll={question:poll.question,options:poll.options,anonymous:poll.anonymous===true,
      multiple:poll.multiple===true,quiz:poll.quiz===true,hideResults:poll.hideResults===true,
      correct:poll.quiz===true ? correct.slice(0,poll.multiple===true?10:1) : []};
  }
  return result;
}

export type LocationPoint = {
  lat: number;
  lon: number;
  zoom: number;
  address?: string;
};

export function readLocationPoint(value: unknown): LocationPoint | undefined {
  if (!value || typeof value!=='object') return;
  const {lat,lon,zoom,address}=value as LocationPoint;
  if (!Number.isFinite(lat) || Math.abs(lat)>90 || !Number.isFinite(lon) || Math.abs(lon)>180 ||
      !Number.isInteger(zoom) || zoom<2 || zoom>18) return;
  return {lat,lon,zoom,address:typeof address==='string' ? address.slice(0,256) : undefined};
}

export type SocialVersion = {
  key: string;
  draftId?: string;
  firstComment?: string;
  location?: string;
  locationPoint?: LocationPoint;
  attachments?: PostAttachments;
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
    locationPoint: source?.locationPoint,
    attachments: source?.attachments,
    content: {body: source?.content.body || '', format: source?.content.format || 'html'},
    pictures: source?.pictures.map(media => ({...media})) || [],
    targets: [],
  };
}

// COMMON holds the first unassigned editor and the layout. Further unassigned
// editors have their own revisions, without a platform or a recipient.
export function readSocialVersions(item: any, path: (id: string) => string): SocialVersion[] {
  const common = item.common?.content || {body: '', format: 'html'};
  const {bttyPostVersions, bttyEditorFields, bttyRubric, bttySchedule, ...settings} = common.settings || {};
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
        if (typeof fields.location==='string' && fields.location.trim()) {
          versions[start].location=fields.location;
          versions[start].locationPoint=readLocationPoint(fields.locationPoint);
        }
        versions[start].attachments=readAttachments(fields);
      }
    }
  }
  // Old drafts have no layout. Preserve each independent account and fall
  // back to separate editors when a saved channel has diverged.
  for (const p of remaining.values()) append(p);
  return versions.length ? versions : [unassigned];
}
