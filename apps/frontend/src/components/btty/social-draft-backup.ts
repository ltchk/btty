import {cleanBlockHtml} from './editorjs-content';
import {validFileDetails} from '@gitroom/helpers/utils/telegram-plan';
import {readPostSchedule,readRubric,type PostSchedule,type Rubric} from './social-post-actions';
import {readAttachments,readLocationPoint,type SocialVersion} from './social-versions';
import {readArticleParts} from './wordpress-article';

export type DraftSnapshot = {
  owner?:string;
  title:string;
  versions:SocialVersion[];
  rubric?:Rubric;
  plan?:PostSchedule;
};

const isRecord = (value:unknown):value is Record<string,unknown> =>
  !!value && typeof value==='object' && !Array.isArray(value);

function readDraftSnapshot(value:DraftSnapshot,assetPath:(id:string,owner?:string,pdf?:boolean)=>string):DraftSnapshot {
  const owner=typeof value?.owner==='string'&&/^[a-f0-9-]{36}$/i.test(value.owner)?value.owner:undefined;
  if(typeof value?.title!=='string' || !Array.isArray(value.versions) || !value.versions.length)
    throw new Error('Invalid draft');
  const keys=new Set<string>();
  const channels=new Set<string>();
  const versions=value.versions.map(v=>{
    if(typeof v?.key!=='string' || !v.key || keys.has(v.key) || !['post','story','short_video','video','carousel'].includes(v.formatKey)
      || typeof v.content?.body!=='string' || typeof v.content.format!=='string' || !Array.isArray(v.targets)
      || !Array.isArray(v.pictures) || (v.content.settings!==undefined && !isRecord(v.content.settings)))
      throw new Error('Invalid version');
    keys.add(v.key);
    for(const target of v.targets){
      if(typeof target?.clientId!=='string' || typeof target.integrationId!=='string' ||
        typeof target.platformKey!=='string' || !isRecord(target.settings) || channels.has(target.integrationId))
        throw new Error('Invalid account');
      channels.add(target.integrationId);
    }
    const pictures=v.pictures.map(media=>{
      if(typeof media?.id!=='string' || !media.id || typeof media.path!=='string') throw new Error('Invalid media');
      const info=media.document || media.fileInfo;
      if (info && (typeof info.name!=='string' || !Number.isSafeInteger(info.byteSize) || info.byteSize<1))
        throw new Error('Invalid file');
      const metadata={...(typeof media.mime==='string'?{mime:media.mime}:{}),
        ...(validFileDetails(media.details)?{details:media.details}:{})};
      const cover=v.targets.find(t=>t.platformKey==='telegram')?.settings.bttyVideoCovers?.[media.id];
      const poster=typeof cover==='string' && /^[a-f0-9-]{36}$/i.test(cover) ? {poster:assetPath(cover,owner)} : {};
      if(media.frozen) return {id:media.id,path:assetPath(media.id,owner),frozen:true,...metadata,...poster,
        ...(media.document?{document:info}:media.fileInfo?{fileInfo:info}:{})};
      const path=new URL(media.path,window.location.origin);
      if(!['http:','https:'].includes(path.protocol) || path.username || path.password)
        throw new Error('Invalid media URL');
      return {id:media.id,path:media.path,...metadata,...poster,...(media.fileInfo?{fileInfo:info}:{})};
    });
    return {...v,content:{...v.content,body:v.content.format==='html' ? cleanBlockHtml(v.content.body) : v.content.body},
      pictures,article:v.article && readArticleParts(v.article,pictures,id=>assetPath(id,owner,true)),attachments:readAttachments(v.attachments),locationPoint:readLocationPoint(v.locationPoint)};
  });
  return {owner,title:value.title,versions,rubric:readRubric(value.rubric),plan:readPostSchedule(value.plan)};
}

// Keep a single unsaved copy per account and material. A tab may only replace
// the copy it opened or wrote, including when a manual save finishes late.
export class SocialDraftBackup {
  private readonly key:string;
  private last:string|null = null;
  constructor(scope:string[],contentId?:string,version?:number) {
    this.key='btty.social.backup.v1.'+JSON.stringify([scope,contentId||null,version??null]);
  }
  read(assetPath:(id:string,owner?:string,pdf?:boolean)=>string) {
    this.last=localStorage.getItem(this.key);
    if(!this.last) return;
    return readDraftSnapshot(JSON.parse(this.last),assetPath);
  }
  write(snapshot:DraftSnapshot) {
    if(localStorage.getItem(this.key)!==this.last) return false;
    const next=JSON.stringify(snapshot);
    if(next!==this.last) localStorage.setItem(this.key,next);
    this.last=next;
    return true;
  }
  clear() {
    if(this.last && localStorage.getItem(this.key)===this.last) localStorage.removeItem(this.key);
    this.last=null;
  }
}
