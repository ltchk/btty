import { assertContentMember } from '../content/access';
import { assertContentEditable, lockContent } from '../delivery/write-lock';
import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { BttyEditorialService, versionConflict } from './editorial.service';
import { assetSchema } from './contracts';
import { parse } from '../cases/contracts';
import { createHash, randomUUID } from 'crypto';
import { createReadStream, createWriteStream } from 'fs';
import { promises as fs } from 'fs';
import * as path from 'path';
import { Readable, Transform } from 'stream';
import { pipeline } from 'stream/promises';
import sharp from 'sharp';
import { inspectMedia } from '@gitroom/nestjs-libraries/upload/media-inspection';
import { telegramMediaIssue, telegramLimits, TelegramMedia, telegramPrivateFiles, telegramDocuments } from '@gitroom/helpers/utils/telegram-plan';
import { getMaxSize, UPLOAD_ALLOWED_MIME } from '@gitroom/nestjs-libraries/upload/custom.upload.validation';
const { fileTypeFromBuffer } = require('file-type');

export async function validateArticlePdf(bytes:Buffer) {
  const invalid=()=>new UnprocessableEntityException({code:'BTTY_INVALID_ARTICLE_PDF'});
  if(!Buffer.isBuffer(bytes)||bytes.length>10*1024*1024||
    !/^%PDF-(1\.[0-7]|2\.0)[\r\n]/.test(bytes.toString('latin1',0,12)) ||
    !/%%EOF\s*$/.test(bytes.subarray(-1024).toString('latin1')))throw invalid();
  const detected=await fileTypeFromBuffer(bytes.subarray(0,8192)).catch(():undefined=>undefined);
  if(detected?.mime!=='application/pdf')throw invalid();
}

const documents:Record<string,string>={
  pdf:'application/pdf',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  doc:'application/msword',
  xls:'application/vnd.ms-excel',
  zip:'application/zip',txt:'text/plain',mp3:'audio/mpeg',m4a:'audio/mp4',
  ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',wav:'audio/wav',flac:'audio/flac',mov:'video/quicktime',
};

async function postDocumentType(bytes:Buffer,name:string) {
  const invalid=()=>new UnprocessableEntityException({code:'BTTY_INVALID_POST_DOCUMENT'});
  const extension=name.match(telegramPrivateFiles)?.[1].toLowerCase();
  if (!extension || !Buffer.isBuffer(bytes) || !bytes.length || bytes.length>50*1024*1024 ||
      Buffer.byteLength(name)>255 || /[\x00-\x1f\x7f/\\\u202a-\u202e\u2066-\u2069]/.test(name)) throw invalid();
  const mime=documents[extension];
  if (extension==='txt') {
    if (!require('node:buffer').isUtf8(bytes) || bytes.includes(0) ||
        await fileTypeFromBuffer(bytes.subarray(0,8192)).catch(()=>true)) throw invalid();
  } else if (extension==='pdf') {
    if (!/^%PDF-(1\.[0-7]|2\.0)[\r\n]/.test(bytes.toString('latin1',0,12)) ||
        !/%%EOF\s*$/.test(bytes.subarray(-1024).toString('latin1'))) throw new UnprocessableEntityException({code:'BTTY_INVALID_PDF'});
  } else if (extension==='doc' || extension==='xls') {
    // Older Word and Excel files share the compound-file header. Check the
    // stream name as well as the signature before accepting the extension.
    const stream=extension==='doc' ? 'WordDocument' : 'Workbook';
    if (bytes.length<512 || bytes.subarray(0,8).toString('hex')!=='d0cf11e0a1b11ae1' ||
        !bytes.includes(Buffer.from(stream+'\0','utf16le')) &&
        !(extension==='xls' && bytes.includes(Buffer.from('Book\0','utf16le')))) throw invalid();
  } else if (extension==='docx' || extension==='xlsx') {
    const detected=await fileTypeFromBuffer(bytes).catch(():undefined=>undefined);
    if (detected?.mime!==mime) throw invalid();
  }
  return mime;
}

@Injectable()
export class BttyAssetsService {
  constructor(private readonly db: PrismaService, private readonly editorial: BttyEditorialService) {}
  // Inspection is bound to the immutable file. Every live gate still reads
  // and verifies all bytes via verifyScope, even on a cache hit.
  private readonly inspections = new Map<string, TelegramMedia>();
  private rememberInspection(key: string, info: TelegramMedia) {
    if (this.inspections.size >= 256) this.inspections.delete(this.inspections.keys().next().value);
    this.inspections.set(key,info);
  }
  private root() { return process.env.BTTY_ASSET_DIRECTORY || '/btty-assets'; }
  private async digest(file: string) {
    const h = createHash('sha256'); for await (const chunk of createReadStream(file)) h.update(chunk);
    return h.digest('hex');
  }
  private async snapshot(org: string, media: any) {
    // C deliberately accepts local Postiz storage only: no URL fetch, SSRF, or Drive access.
    const uploads = await fs.realpath(process.env.UPLOAD_DIRECTORY || '/uploads');
    let relative = media.path;
    if (/^https?:\/\//i.test(relative)) {
      const u = new URL(relative), origin = new URL(process.env.FRONTEND_URL!);
      if (u.origin !== origin.origin || u.username || u.password || u.search || u.hash) throw new UnprocessableEntityException({ code: 'BTTY_LOCAL_MEDIA_REQUIRED' });
      relative = decodeURIComponent(u.pathname);
    }
    if (relative.startsWith('/uploads/')) relative = relative.slice('/uploads/'.length);
    if (path.isAbsolute(relative) || relative.includes('\0')) throw new UnprocessableEntityException({ code: 'BTTY_LOCAL_MEDIA_REQUIRED' });
    let source: string;
    try { source = await fs.realpath(path.join(uploads, relative)); } catch { throw new UnprocessableEntityException({ code: 'BTTY_MEDIA_BYTES_UNAVAILABLE' }); }
    if (!source.startsWith(uploads + path.sep)) throw new UnprocessableEntityException({ code: 'BTTY_LOCAL_MEDIA_REQUIRED' });
    const stat = await fs.stat(source);
    if (!stat.isFile() || !stat.size) throw new UnprocessableEntityException({ code: 'BTTY_MEDIA_BYTES_UNAVAILABLE' });
    const fd = await fs.open(source, 'r');
    let detected: any;
    try { const prefix = Buffer.alloc(8192); const { bytesRead } = await fd.read(prefix, 0, prefix.length, 0); detected = await fileTypeFromBuffer(prefix.subarray(0, bytesRead)); } finally { await fd.close(); }
    if (!detected || !UPLOAD_ALLOWED_MIME.has(detected.mime) || stat.size > getMaxSize(detected.mime)) throw new UnprocessableEntityException({ code: 'BTTY_MEDIA_TYPE_OR_SIZE' });
    return this.storeBytes(org,createReadStream(source),detected.mime,getMaxSize(detected.mime),async size=>{
      // A file changing during snapshot is rejected, never versioned ambiguously.
      const after = await fs.stat(source);
      if (after.size !== stat.size || after.mtimeMs !== stat.mtimeMs || size !== stat.size) throw new ConflictException({ code: 'BTTY_MEDIA_CHANGED' });
    });
  }
  private async storeBytes(org:string,source:Readable,mime:string,limit:number,verify?:(size:number)=>Promise<void>) {
    const dir = path.join(this.root(), org); await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const temp = path.join(dir, '.pending-' + randomUUID()), h = createHash('sha256'); let size = 0;
    try {
      await pipeline(source, new Transform({ transform(chunk, _encoding, done) {
        size += chunk.length; if (size > limit) return done(new Error('Media size limit'));
        h.update(chunk); done(null, chunk);
      } }), createWriteStream(temp, { flags: 'wx', mode: 0o600 }));
      await verify?.(size);
      const inspection = mime.startsWith('image/') || mime.startsWith('audio/') || mime.startsWith('video/') ||
        mime==='application/pdf' || mime==='application/zip'
        ? await inspectMedia(temp,mime) : undefined;
      const sha256 = h.digest('hex'), storageKey = org + '/' + sha256, target = path.join(this.root(), storageKey);
      const file = await fs.open(temp, 'r'); try { await file.sync(); } finally { await file.close(); }
      await fs.chmod(temp, 0o400);
      try { await fs.link(temp, target); } catch (e: any) { if (e.code !== 'EEXIST') throw e; if (await this.digest(target) !== sha256) throw new ConflictException({ code: 'BTTY_MEDIA_INTEGRITY' }); }
      if (inspection) this.rememberInspection(storageKey,inspection);
      return { sha256, storageKey, byteSize: size, mime };
    } finally { await fs.unlink(temp).catch(() => undefined); }
  }
  // The original asset always remains available to other platforms. Bind
  // Telegram's converted bytes to the same immutable version and its hash.
  async telegramMedia(org:string, version:any, verify:boolean, asFile=false) {
    const {sha256,byteSize,mime,storageKey} = version;
    const source = {sha256,byteSize,mime};
    const reject = (code:string)=>new UnprocessableEntityException({code:'BTTY_TELEGRAM_'+code});
    const issue = telegramMediaIssue(source,asFile);
    if(issue) throw reject(issue);
    if(!verify && mime!=='image/webp' && !mime.startsWith('video/') && !mime.startsWith('audio/')) return source;
    const file = path.join(this.root(),storageKey);
    if(storageKey!==org+'/'+sha256) throw new ConflictException({code:'BTTY_MEDIA_INTEGRITY'});
    if (telegramDocuments.includes(mime) && mime!=='application/pdf' && mime!=='application/zip') {
      if ((await fs.stat(file)).size!==byteSize) throw new ConflictException({code:'BTTY_MEDIA_INTEGRITY'});
      const bytes=await fs.readFile(file);
      if (bytes.length!==byteSize || await postDocumentType(bytes,version.media.originalName)!==mime) throw reject('MEDIA');
      return source;
    }
    const cached = this.inspections.get(storageKey);
    const info = cached || await inspectMedia(file,mime);
    if (info.mime!==mime || info.byteSize!==byteSize) throw new ConflictException({code:'BTTY_MEDIA_INTEGRITY'});
    if (verify && !cached) this.rememberInspection(storageKey,info);
    const problem=telegramMediaIssue(info,asFile);
    if (problem) throw reject(problem);
    if (asFile) return source;
    if (mime.startsWith('video/') || mime.startsWith('audio/')) {
      const {width,height,duration,codec,audioCodec,title,performer}=info;
      return {...source,width,height,duration,codec,audioCodec,title,performer};
    }
    if (mime!=='image/webp') return source;
    const image=sharp(file,{limitInputPixels:telegramLimits.pixels,failOn:'warning'}).rotate().timeout({seconds:8});
    const output=await image.png().toBuffer();
    if(output.length>telegramLimits.photoBytes) throw reject('PHOTO_SIZE');
    const converted=await this.storeBytes(org,Readable.from(output),'image/png',telegramLimits.photoBytes);
    return {sha256:converted.sha256,byteSize:converted.byteSize,mime:converted.mime,sourceSha256:sha256};
  }
  async registerArticlePdf(org:string,actor:string,contentItemId:string,bytes:Buffer) {
    await validateArticlePdf(bytes);
    return this.registerPrivateFile(org,actor,contentItemId,bytes,'application/pdf');
  }
  async registerPostDocument(org:string,actor:string,contentItemId:string,bytes:Buffer,encodedName:string) {
    let name:string;
    try { name=decodeURIComponent(encodedName); }
    catch { throw new UnprocessableEntityException({code:'BTTY_INVALID_POST_DOCUMENT'}); }
    const mime=await postDocumentType(bytes,name);
    return this.registerPrivateFile(org,actor,contentItemId,bytes,mime,name);
  }
  async registerVideoCover(org:string,actor:string,contentItemId:string,bytes:Buffer) {
    const detected=Buffer.isBuffer(bytes) && bytes.length<=telegramLimits.photoBytes
      ? await fileTypeFromBuffer(bytes.subarray(0,8192)).catch(():undefined=>undefined) : undefined;
    if(!detected || !['image/jpeg','image/png'].includes(detected.mime))
      throw new UnprocessableEntityException({code:'BTTY_TELEGRAM_COVER'});
    return this.registerPrivateFile(org,actor,contentItemId,bytes,detected.mime,'cover.'+detected.ext);
  }
  private async registerPrivateFile(org:string,actor:string,contentItemId:string,bytes:Buffer,mime:string,originalName?:string) {
    await assertContentMember(this.db,org,actor,true);
    const item=await this.db.bttyContentItem.findFirst({where:{id:contentItemId,organizationId:org,type:'SOCIAL'}});
    if(!item)throw new NotFoundException();
    const sourceSystem=mime.startsWith('image/')?'video-cover':originalName?'post-document':'article-pdf';
    const hash=createHash('sha256').update(bytes);
    if (originalName) hash.update('\0'+originalName);
    const identity={organizationId:org,contentItemId,sourceSystem,externalId:hash.digest('hex')};
    return this.db.$transaction(async tx=>{
      await assertContentMember(tx,org,actor,true);
      await lockContent(tx,org,contentItemId);
      await assertContentEditable(tx,org,contentItemId);
      const existing=await tx.bttyAssetVersion.findFirst({where:{organizationId:org,contentItemId,asset:identity},select:{id:true,storageKey:true}});
      if(existing)return {id:existing.id,mime,inspection:this.inspections.get(existing.storageKey)};
      if(await tx.bttyAsset.count({where:{organizationId:org,contentItemId,sourceSystem}})>=100)
        throw new UnprocessableEntityException({code:'BTTY_ARTICLE_FILE_LIMIT'});
      const stored=await this.storeBytes(org,Readable.from([bytes]),mime,(originalName?50:10)*1024*1024);
      // The version requires a Media FK. Keep a private reference out of the
      // public media library and keep the bytes solely in the asset store.
      const media=await tx.media.create({data:{organizationId:org,name:stored.sha256+(originalName?.slice(originalName.lastIndexOf('.'))||'.pdf'),originalName,
        type:telegramDocuments.includes(mime)?'document':mime.split('/')[0],
        status:'private',deletedAt:new Date(),path:'btty-private://'+stored.sha256,fileSize:stored.byteSize}});
      const asset=await tx.bttyAsset.create({data:identity});
      const revision=await tx.bttyAssetVersion.create({data:{...stored,organizationId:org,contentItemId,
        assetId:asset.id,number:1,mediaId:media.id,actorId:actor},select:{id:true}});
      await tx.bttyActionEvent.create({data:{organizationId:org,contentItemId,actorId:actor,
        action:'CONTENT_ASSET_REGISTERED',details:{assetId:asset.id,assetVersionId:revision.id}}});
      return {...revision,mime,inspection:this.inspections.get(stored.storageKey)};
    },{timeout:15000});
  }
  async register(org:string,actor:string,caseId:string,input:unknown) {
    return this.registerOwned(org,actor,{caseId},input,false);
  }
  async registerContent(org:string,actor:string,contentItemId:string,input:unknown) {
    await assertContentMember(this.db,org,actor,true);
    const item=await this.db.bttyContentItem.findFirst({where:{id:contentItemId,organizationId:org}});
    if(!item)throw new NotFoundException();
    const c=await this.db.bttyCase.findFirst({where:{organizationId:org,contentItemId},select:{id:true}});
    return this.registerOwned(org,actor,{contentItemId,caseId:c?.id||null},input,true);
  }
  private async registerOwned(org:string,actor:string,scope:{caseId?:string;contentItemId?:string},input:unknown,contentScope:boolean) {
    const data=parse(assetSchema,input);
    if(!contentScope&&!await this.db.bttyCase.count({where:{id:scope.caseId,organizationId:org}}))throw new NotFoundException();
    const media=await this.db.media.findFirst({where:{id:data.mediaId,organizationId:org,deletedAt:null,status:'ready'}});
    if(!media)throw new UnprocessableEntityException({code:'BTTY_SOURCE_MEDIA_UNAVAILABLE'});
    const bytes=await this.snapshot(org,media);
    return this.db.$transaction(async tx=>{
      if(contentScope){await assertContentMember(tx,org,actor,true);await lockContent(tx,org,scope.contentItemId);await assertContentEditable(tx,org,scope.contentItemId);}
      else await this.editorial.lock(tx,org,scope.caseId);
      await tx.$queryRaw`SELECT id FROM "Media" WHERE id=${media.id} AND "organizationId"=${org} FOR UPDATE`;
      if(!await tx.media.count({where:{id:media.id,organizationId:org,deletedAt:null,status:'ready',path:media.path}}))throw new ConflictException({code:'BTTY_MEDIA_CHANGED'});
      const identity={organizationId:org,...scope,sourceSystem:data.sourceSystem,externalId:data.externalId};
      let asset=await tx.bttyAsset.findFirst({where:identity});
      if(asset){
        const last=await tx.bttyAssetVersion.findUniqueOrThrow({where:{organizationId_assetId_number:{organizationId:org,assetId:asset.id,number:asset.version}}});
        if(last.sha256===bytes.sha256&&(last.sourceVersion||null)===(data.sourceVersion||null))return {...asset,revision:last};
        if(asset.version!==data.expectedVersion||asset.archived)throw versionConflict();
        asset=await tx.bttyAsset.update({where:{id:asset.id},data:{version:{increment:1}}});
      }else{if(data.expectedVersion!==0)throw versionConflict();asset=await tx.bttyAsset.create({data:identity});}
      const revision=await tx.bttyAssetVersion.create({data:{...bytes,organizationId:org,...scope,assetId:asset.id,number:asset.version,mediaId:media.id,actorId:actor,sourceVersion:data.sourceVersion}});
      if(contentScope)await tx.bttyActionEvent.create({data:{organizationId:org,...scope,actorId:actor,action:'CONTENT_ASSET_REGISTERED',details:{assetId:asset.id,assetVersionId:revision.id}}});
      return {...asset,revision};
    });
  }
  async cloneContentVersions(tx:any,org:string,actor:string,source:string,target:string,ids:string[]) {
    await this.verifyContent(org,source,ids);
    const rows=await tx.bttyAssetVersion.findMany({where:{organizationId:org,contentItemId:source,id:{in:ids}}});
    if(rows.length!==new Set(ids).size)throw new UnprocessableEntityException({code:'BTTY_ASSET_UNAVAILABLE'});
    const c=await tx.bttyCase.findFirst({where:{organizationId:org,contentItemId:target},select:{id:true}}),result:Record<string,string>={};
    for(const row of rows){
      const a=await tx.bttyAsset.create({data:{organizationId:org,contentItemId:target,caseId:c?.id||null,sourceSystem:'duplicate',externalId:row.id}});
      const {mediaId,sha256,storageKey,byteSize,mime,sourceVersion}=row;
      const v=await tx.bttyAssetVersion.create({data:{organizationId:org,contentItemId:target,caseId:c?.id||null,assetId:a.id,number:1,mediaId,sha256,storageKey,byteSize,mime,sourceVersion,actorId:actor}});result[row.id]=v.id;
    }
    return result;
  }
  async listContent(org:string,actor:string,id:string) {
    await assertContentMember(this.db,org,actor);
    if(!await this.db.bttyContentItem.count({where:{organizationId:org,id}}))throw new NotFoundException();
    const assets=await this.db.bttyAsset.findMany({where:{organizationId:org,contentItemId:id},include:{versions:{orderBy:{number:'desc'},include:{media:{select:{type:true,originalName:true,alt:true}}}}},take:100});
    // The upload cache is process-local. Recover metadata for existing audio
    // after a restart without allowing a large library to start dozens of workers.
    const missing=assets.flatMap(asset=>asset.versions).filter(version=>
      version.mime.startsWith('audio/') && !this.inspections.has(version.storageKey));
    for (const version of missing.slice(0, telegramLimits.album)) {
      const {storageKey,mime,sha256,byteSize}=version;
      if (storageKey!==org+'/'+sha256) continue;
      const info=await inspectMedia(path.join(this.root(),storageKey),mime).catch(():undefined=>undefined);
      if (info?.byteSize===byteSize) this.rememberInspection(storageKey,info);
    }
    return assets.map(asset=>({...asset,versions:asset.versions.map(version=>({
      ...version,inspection:this.inspections.get(version.storageKey),
    }))}));
  }
  async downloadContent(org:string,actor:string,itemId:string,id:string) {
    await assertContentMember(this.db,org,actor);
    const v=await this.db.bttyAssetVersion.findFirst({where:{organizationId:org,contentItemId:itemId,id},
      include:{media:{select:{type:true,originalName:true}}}});
    if(!v)throw new NotFoundException();
    const file=await this.downloadVersion(v);
    return {...file,originalName:v.media.type==='document' || v.mime.startsWith('audio/') || v.mime==='video/quicktime' ? v.media.originalName : null};
  }
  async list(org: string, caseId: string) {
    if (!await this.db.bttyCase.count({ where: { id: caseId, organizationId: org } })) throw new NotFoundException();
    return this.db.bttyAsset.findMany({ where: { organizationId: org, caseId }, include: { versions: { orderBy: { number: 'desc' }, include:{media:{select:{originalName:true,alt:true}}} } }, take: 100 });
  }
  async archive(org: string, caseId: string, id: string, expectedVersion: number) {
    return this.db.$transaction(async tx => {
      await this.editorial.lock(tx, org, caseId);
      const a = await tx.bttyAsset.findFirst({ where: { id, organizationId: org, caseId } });
      if (!a) throw new NotFoundException(); if (a.version !== expectedVersion) throw versionConflict();
      // No physical delete API: historical revisions always retain their snapshots.
      return tx.bttyAsset.update({ where: { id }, data: { archived: true } });
    });
  }
  async verify(org: string, caseId: string, ids: string[]) {
    return this.verifyScope(org,{caseId},ids);
  }
  async verifyContent(org: string, contentItemId: string, ids: string[]) {
    return this.verifyScope(org,{contentItemId},ids);
  }
  private async verifyScope(org: string, scope: {caseId?:string;contentItemId?:string}, ids: string[]) {
    const versions = await this.db.bttyAssetVersion.findMany({where:{organizationId:org,...scope,id:{in:ids}}});
    if (versions.length!==new Set(ids).size) throw new UnprocessableEntityException({code:'BTTY_ASSET_UNAVAILABLE'});
    for (const v of versions) {
      let hash: string;
      try { hash=await this.digest(path.join(this.root(),v.storageKey)); }
      catch { throw new ConflictException({code:'BTTY_MEDIA_INTEGRITY'}); }
      if (hash!==v.sha256) throw new ConflictException({code:'BTTY_MEDIA_INTEGRITY'});
    }
  }
  async download(org: string, caseId: string, id: string) {
    const v = await this.db.bttyAssetVersion.findFirst({ where: { id, organizationId: org, caseId } });
    if (!v) throw new NotFoundException();
    return this.downloadVersion(v);
  }
  async downloadVersion(v:any) {
    const file = path.join(this.root(), v.storageKey);
    if (await this.digest(file) !== v.sha256) throw new ConflictException({ code: 'BTTY_MEDIA_INTEGRITY' });
    const ext:Record<string,string>={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov',
      ...Object.fromEntries(Object.entries(documents).map(([suffix,type])=>[type,suffix]))};
    return { stream: createReadStream(file), mime: v.mime, size: v.byteSize, sha256: v.sha256,filename:v.id+'.'+(ext[v.mime]||'bin') };
  }
}
