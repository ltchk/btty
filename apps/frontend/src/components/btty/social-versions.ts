import {readArticleFields,sharedArticleText,type ArticlePart} from './wordpress-article';

import {validFileDetails,telegramUrl,type FileDetails,type TelegramMedia,type TelegramPoll,type TelegramExtras,type TelegramCommentStyle} from '@gitroom/helpers/utils/telegram-plan';
import type {PostDocument} from './post-document';

export type Media = { id: string; path: string; frozen?: boolean; document?:PostDocument; fileInfo?:PostDocument; mime?:string; inspection?:TelegramMedia; poster?:string; details?:FileDetails };

// Keep properties with the file while editing. Only the saved revision uses
// positions, so reordering or duplicating a post cannot leave stale asset IDs.
export function withFileDetails(settings:Record<string,any>,pictures:Media[]) {
  const next={...settings};
  if (pictures.some(p=>p.details)) next.bttyFileDetails=pictures.map(p=>p.details || null);
  else delete next.bttyFileDetails;
  return next;
}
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
export type SocialPoll = TelegramPoll;
export type PostAttachments = Pick<TelegramExtras,'poll'|'link'|'button'|'repost'>;
export const postUrl=telegramUrl;

export function telegramPostSettings(version:SocialVersion,settings:Record<string,any>) {
  const extras:TelegramExtras={...version.attachments};
  if (version.location?.trim()) {
    extras.location=version.location;
    if (version.locationPoint) extras.locationPoint=version.locationPoint;
  }
  if (version.firstComment?.trim()) {
    extras.firstComment=version.firstComment;
    if (version.commentStyle) extras.commentStyle=version.commentStyle;
  }
  const result={...settings};
  if (Object.keys(extras).length || settings.pin) result.bttyTelegram=extras;
  else delete result.bttyTelegram;
  return result;
}

export function readAttachments(value: any): PostAttachments {
  const result: PostAttachments = {};
  if (typeof value?.link==='string') result.link=value.link;
  if (typeof value?.repost==='string') result.repost=value.repost;
  if (typeof value?.button?.url==='string' && typeof value.button.label==='string') {
    const rows=value.button.rows;
    result.button={label:value.button.label,url:value.button.url,
      ...(Array.isArray(rows) && rows.length<=100 && rows.every(row=>Array.isArray(row) && row.length<=8 &&
        row.every(btn=>typeof btn?.label==='string' && typeof btn.url==='string')) ? {rows} : {})};
  }
  const poll=value?.poll;
  if (typeof poll?.question==='string' && Array.isArray(poll.options) &&
      poll.options.length<=12 && poll.options.every((option: unknown)=>typeof option==='string')) {
    const correct = Array.isArray(poll.correct) ? poll.correct.filter((index: unknown)=>
      typeof index==='number' && Number.isInteger(index) && index>=0 && index<poll.options.length) : [];
    result.poll={question:poll.question,options:poll.options,anonymous:poll.anonymous===true,
      multiple:poll.multiple===true,quiz:poll.quiz===true,hideResults:poll.hideResults===true,
      ...(typeof poll.explanation==='string' ? {explanation:poll.explanation} : {}),
      correct:poll.quiz===true ? correct.slice(0,poll.multiple===true?12:1) : []};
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
  article?: ArticlePart[];
  key: string;
  draftId?: string;
  firstComment?: string;
  commentStyle?: TelegramCommentStyle;
  location?: string;
  locationPoint?: LocationPoint;
  attachments?: PostAttachments;
  formatKey: string;
  content: Content;
  pictures: Media[];
  targets: Destination[];
};

export const hasPublicationTitle = (target: Pick<Destination,'platformKey'>) =>
  target.platformKey==='wordpress' || target.platformKey==='youtube';

export function publicationTitle(version: SocialVersion): string | undefined {
  if (typeof version.content.title==='string') return version.content.title;
  // Existing drafts stored the title on each provider, including local recovery copies.
  for (const target of version.targets.filter(hasPublicationTitle)) {
    if (typeof target.settings.title==='string') return target.settings.title;
    if (typeof target.title==='string') return target.title;
  }
}

export function newSocialVersion(key: string, formatKey: string, source?: SocialVersion): SocialVersion {
  return {
    key,
    formatKey,
    firstComment: source?.firstComment,
    commentStyle: source?.commentStyle,
    location: source?.location,
    locationPoint: source?.locationPoint,
    attachments: source?.attachments,
    article: source?.article,
    content: {body: source?.content.body || '', format: source?.content.format || 'html',
      title: source && publicationTitle(source)},
    pictures: source?.pictures.map(media => ({...media})) || [],
    targets: [],
  };
}

// COMMON holds the first unassigned editor and the layout. Further unassigned
// editors have their own revisions, without a platform or a recipient.
export function readSocialVersions(item: any, path: (id: string,pdf?:boolean) => string, filesById?:ReadonlyMap<string,Pick<Media,'document'|'fileInfo'|'mime'|'inspection'>>): SocialVersion[] {
  const common = item.common?.content || {body: '', format: 'html'};
  const {bttyPostVersions, bttyEditorFields, bttyRubric, bttySchedule, bttyCardSchedules, bttyArticleFiles, ...settings} = common.settings || {};
  const files=Number.isInteger(bttyArticleFiles)&&bttyArticleFiles>0&&bttyArticleFiles<=common.media?.length
    ? common.media.slice(-bttyArticleFiles).map((m:any)=>m.assetVersionId) : [];
  const pictures = (content: Content) => (content.media || []).filter(m=>!files.includes(m.assetVersionId)).map(({assetVersionId},index) => {
    const cover=content.settings?.bttyVideoCovers?.[assetVersionId];
    const details=content.settings?.bttyFileDetails?.[index];
    return {id: assetVersionId, path: path(assetVersionId), frozen: true, ...filesById?.get(assetVersionId),
      ...(validFileDetails(details) ? {details} : {}),
      ...(typeof cover==='string' && /^[a-f0-9-]{36}$/i.test(cover) ? {poster:path(cover)} : {})};
  });
  const unassigned: SocialVersion = {
    key: 'common', formatKey: item.formatKey || 'post', content: {...common, settings,media:common.media?.filter((m:any)=>!files.includes(m.assetVersionId))},
    pictures: pictures(common), targets: [],
  };
  const publications = item.publications.filter((p: any) => p.kind === 'STANDALONE' && !p.archived);
  const remaining = new Map<string, any>(publications.map((p: any) => [p.clientId, p]));
  // Older drafts used an account/format pair instead of the destination ID.
  const legacyKeys = new Map<string, string>(publications.filter((p: any) => p.integrationId)
    .map((p: any) => [JSON.stringify([p.integrationId,p.formatKey]), p.clientId]));
  const versions: SocialVersion[] = [];
  const append = (p: any, group?: SocialVersion) => {
    const {format, title} = p.content;
    const body = p.platformKey==='wordpress'||p.content.body.includes('btty-article-table-text')
      ? sharedArticleText(p.content.body) : p.content.body;
    const media = pictures(p.content);
    if (p.platformKey === null && !p.integrationId) {
      versions.push({key:p.clientId, draftId:p.clientId, formatKey:p.formatKey,
        content:{body,format,title,settings:p.content.settings},pictures:media,targets:[]});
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
        if (typeof fields.firstComment==='string') {
          versions[start].firstComment=fields.firstComment;
          versions[start].commentStyle=fields.commentStyle;
        }
        if (typeof fields.location==='string' && fields.location.trim()) {
          versions[start].location=fields.location;
          versions[start].locationPoint=readLocationPoint(fields.locationPoint);
        }
        versions[start].attachments=readAttachments(fields);
        if(fields.wordpressArticle) versions[start].article=readArticleFields(fields.wordpressArticle,versions[start].pictures,files,id=>path(id,true));
      }
    }
  }
  // Old drafts have no layout. Preserve each independent account and fall
  // back to separate editors when a saved channel has diverged.
  for (const p of remaining.values()) append(p);
  return versions.length ? versions : [unassigned];
}
