import { Injectable, NotFoundException } from '@nestjs/common';
import type { BttyPublication } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { z } from 'zod';
import { fingerprint, parse } from '../cases/contracts';
import { BttySnapshotsService, conflict, Tx } from '../delivery/snapshots.service';
import { lockContent, assertContentEditable } from '../delivery/write-lock';
import { instant, requestKey, timeSchema } from '../delivery/contracts';
import { BttyTelegramPublisher } from '../delivery/telegram.publisher';
import { assertContentMember } from './access';
import { appendContentRevision, revisionContent } from './revision-writer';
import { contentSchema } from '../editorial/contracts';
import { BttyAssetsService } from '../editorial/assets.service';

const card = z.object({
  publicationId:z.string().uuid(), revisionId:z.string().uuid(),
  commandId:z.string().uuid().optional(), key:requestKey,
});
const moveSchema=card.merge(timeSchema).extend({
  action:z.literal('MOVE'), expectedVersion:z.number().int().positive(),
  status:z.enum(['DRAFT','CHANGES_REQUESTED','IN_REVIEW','APPROVED']),
}).strict();
const actionSchema = z.discriminatedUnion('action',[
  moveSchema,
  card.extend({action:z.literal('RUBRIC'),rubric:z.object({
    name:z.string().trim().min(1).max(60), color:z.string().regex(/^#[0-9a-f]{6}$/i),
  }).strict().nullable()}).strict(),
  card.extend({action:z.literal('SHARE'),enabled:z.boolean()}).strict(),
  card.extend({action:z.literal('REMOVE'),scope:z.enum(['PLATFORM','SOCIAL','BOTH'])}).strict(),
  card.extend({action:z.literal('RESTORE'),removalId:z.string().uuid()}).strict(),
]);
type Card = z.infer<typeof card>;

@Injectable()
export class BttyPostActions {
  constructor(private readonly db:PrismaService,private readonly snapshots:BttySnapshotsService,
    private readonly telegram:BttyTelegramPublisher,private readonly assets:BttyAssetsService) {}

  private async move(tx:Tx,org:string,actor:string,p:BttyPublication,data:z.infer<typeof moveSchema>) {
    const owner=await tx.bttyContentItem.findFirstOrThrow({where:{organizationId:org,id:p.contentItemId}});
    if (owner.type!=='SOCIAL' || owner.version!==data.expectedVersion || p.editorialStatus!==data.status ||
        p.plannedAt || !['COMMON','STANDALONE'].includes(p.kind)) throw conflict('BTTY_VERSION_CONFLICT');
    const active=await tx.bttyPublication.findMany({
      where:{organizationId:org,contentItemId:owner.id,archived:false},
    });
    const targets=active.filter(row=>row.kind==='STANDALONE');
    if (p.kind==='COMMON' && targets.length) throw conflict('BTTY_VERSION_CONFLICT');
    const shared=active.find(row=>row.kind==='COMMON') ?? await tx.bttyPublication.create({
      data:{organizationId:org,contentItemId:owner.id,kind:'COMMON',variantKey:'common'},
    });
    const head=await tx.bttyRevision.findFirst({where:{
      organizationId:org,publicationId:shared.id,number:shared.version,
    }});
    // Scheduling belongs to the editor's shared metadata. Keep the approved
    // destination revision and its frozen media intact when moving a card.
    const content=head ? revisionContent(head) : parse(contentSchema,{});
    const settings={...content.settings};
    const individual=settings.bttyCardSchedules || {};
    const previous=individual[p.variantKey] ?? settings.bttySchedule;
    if (previous?.repeat || previous?.deleteAt) throw conflict('BTTY_SCHEDULE_RECONFIRM_REQUIRED');
    const plan={when:'SCHEDULE',at:data.at,timeZone:data.timeZone};
    instant(plan);
    if (targets.length>1) {
      settings.bttyCardSchedules={...individual,[p.variantKey]:plan};
    } else {
      settings.bttySchedule=plan;
      delete settings.bttyCardSchedules;
    }
    const next=await appendContentRevision(tx,org,actor,shared,parse(contentSchema,{...content,settings}));
    await tx.bttyPublication.update({where:{id:shared.id},data:{version:next.number}});
    await tx.bttyContentItem.update({where:{id:owner.id},data:{version:{increment:1}}});
    return {scheduledAt:data.at,timeZone:data.timeZone,previousAt:previous?.at ?? owner.updatedAt};
  }

  private async resolve(tx:Tx,org:string,data:Card) {
    const owner = await this.snapshots.publication(tx,org,data.publicationId);
    await lockContent(tx,org,owner.contentItemId);
    const p = await this.snapshots.publication(tx,org,data.publicationId);
    await assertContentEditable(tx,org,p.contentItemId);
    const revision = await tx.bttyRevision.findFirstOrThrow({where:{
      organizationId:org,publicationId:p.id,id:data.revisionId,
    }});
    const command = await tx.bttyDispatchCommand.findFirst({
      where:{organizationId:org,publicationId:p.id,revisionId:revision.id,mode:'TELEGRAM',status:{not:'CANCELLED'}},
      orderBy:{createdAt:'desc'},include:{approval:true,attempts:{orderBy:{number:'desc'}}},
    });
    if (command?.id!==data.commandId || !command && (p.archived || p.version!==revision.number)) {
      throw conflict('BTTY_VERSION_CONFLICT');
    }
    const cardId = command?.id || p.id;
    const events = await tx.bttyActionEvent.findMany({
      where:{organizationId:org,publicationId:p.id,action:{in:['CARD_REMOVED','CARD_RESTORED','TELEGRAM_DELETE_REQUEST','TELEGRAM_DELETE_FAILED','TELEGRAM_DELETED','DISPATCH_SENT']}},
      orderBy:[{createdAt:'desc'},{id:'desc'}],
    });
    const relevant = events.filter(e=>(e.details as any).cardId===cardId && (e.details as any).revisionId===revision.id);
    const visibility = relevant.find(e=>e.action==='CARD_REMOVED'||e.action==='CARD_RESTORED');
    const deletion = relevant.find(e=>e.action.startsWith('TELEGRAM_DELETE'));
    return {p,revision,command,cardId,deletion,events,visibility};
  }

  async change(org:string,actor:string,input:unknown) {
    const data=parse(actionSchema,input);
    const hash=fingerprint({actor,data});
    const result = await this.db.$transaction(async tx=>{
      await assertContentMember(tx,org,actor,true);
      const replay=await this.snapshots.receipt(tx,org,data.key,hash);
      if (replay) return {done:replay.action!=='TELEGRAM_DELETE_REQUEST'};
      const {p,revision,command,cardId,deletion,events,visibility}=await this.resolve(tx,org,data);
      const details={cardId,revisionId:revision.id};
      const save=(name:string,fields:object={})=>this.snapshots.event(tx,org,actor,name,
        {...details,...fields},p,{key:data.key,hash});
      if (data.action==='RESTORE') {
        if (visibility?.action!=='CARD_REMOVED' || visibility.id!==data.removalId) {
          throw conflict('BTTY_VERSION_CONFLICT');
        }
        // Restore the original card only. The delivery and its Telegram outcome stay authoritative.
        await save('CARD_RESTORED',{removalId:visibility.id});
        return {done:true};
      }
      if (visibility?.action==='CARD_REMOVED') throw new NotFoundException();
      if (data.action==='MOVE') {
        if (command || data.commandId) throw conflict('BTTY_VERSION_CONFLICT');
        const change=await this.move(tx,org,actor,p,data);
        await save('CARD_MOVED',change);
        return {done:true};
      }
      if (data.action==='RUBRIC') {
        await save('CARD_RUBRIC',{rubric:data.rubric});
        return {done:true};
      }
      if (data.action==='SHARE') {
        await save('CARD_SHARE',{enabled:data.enabled});
        return {done:true};
      }
      if (deletion?.action==='TELEGRAM_DELETE_REQUEST') throw conflict('BTTY_TELEGRAM_DELETE_UNKNOWN');
      if (command && ['EXECUTING','UNKNOWN'].includes(command.status)) throw conflict('BTTY_EXTERNAL_MAY_HAVE_STARTED');
      if (data.scope==='PLATFORM') {
        if (command?.status==='READY') {
          await tx.bttyDispatchCommand.update({where:{id:command.id},data:{
            status:'CANCELLED',errorCode:'USER_CANCELLED',version:{increment:1},
          }});
          await this.snapshots.event(tx,org,actor,'CANCEL',{commandId:command.id},p);
          await this.snapshots.event(tx,org,actor,'CARD_REMOVED',{...details,cardId:p.id},p);
        }
        await save('CARD_REMOVED');
        return {done:true};
      }
      if (!command || command.status!=='SENT' || deletion?.action==='TELEGRAM_DELETED') throw conflict('BTTY_COMMAND_STATE_CONFLICT');
      const attempt=command.attempts.find(a=>a.status==='SENT' && a.resultSource==='TELEGRAM_API');
      const frozen=command.approval.snapshot as any;
      if (!attempt?.publishedAt || !attempt.externalId || !frozen?.telegram ||
          command.snapshotHash!==fingerprint(frozen) || command.recipientKey!=='telegram:'+frozen.integrationId) {
        throw conflict('BTTY_APPROVAL_INVALIDATED');
      }
      if (Date.now()-attempt.publishedAt.getTime()>=48*3600000) throw conflict('BTTY_TELEGRAM_DELETE_EXPIRED');
      const sent=events.find(e=>e.action==='DISPATCH_SENT' && (e.details as any).commandId===command.id);
      const ids=(sent?.details as any)?.messageIds || [Number(attempt.externalId)];
      if (!Array.isArray(ids) || ids.length!==(frozen.telegram.plan?.reduce((total:number,step:{count:number})=>total+Math.max(1,step.count),0) ?? Math.max(1,frozen.media.length)) || ids[0]!==Number(attempt.externalId) ||
          ids.some(id=>!Number.isSafeInteger(id)||id<=0) || new Set(ids).size!==ids.length) {
        throw conflict('BTTY_TELEGRAM_ALBUM_IDS_MISSING');
      }
      const auth=await this.telegram.credentials(tx,org,frozen.integrationId);
      if (auth.chatId!==frozen.telegram.chatId || auth.botId!==frozen.telegram.botId) throw conflict('BTTY_ACCOUNT_MISMATCH');
      await save('TELEGRAM_DELETE_REQUEST',{scope:data.scope,commandId:command.id,messageIds:ids});
      return {done:false,auth,ids,p,details,scope:data.scope};
    },{timeout:30000});
    if (result.done) return {ok:true};
    if (!result.auth) {
      const previous=await this.db.bttyActionEvent.findFirst({where:{organizationId:org,publicationId:data.publicationId,
        action:{in:['TELEGRAM_DELETED','TELEGRAM_DELETE_FAILED']},details:{path:['requestKey'],equals:data.key}}});
      if (previous?.action==='TELEGRAM_DELETED') return {ok:true};
      throw conflict((previous?.details as any)?.code || 'BTTY_TELEGRAM_DELETE_UNKNOWN');
    }
    const {auth,ids,p,details,scope}=result;
    const outcome=await this.telegram.remove(auth.botToken,auth.botId,auth.chatId,ids);
    if (outcome.code==='BTTY_TELEGRAM_DELETE_UNKNOWN') throw conflict(outcome.code);
    await this.db.$transaction(async tx=>{
      await lockContent(tx,org,p.contentItemId);
      const event=outcome.deleted?'TELEGRAM_DELETED':'TELEGRAM_DELETE_FAILED';
      await this.snapshots.event(tx,org,actor,event,{...details,scope,code:outcome.code,requestKey:data.key},p);
      if (outcome.deleted && scope==='BOTH') await this.snapshots.event(tx,org,actor,'CARD_REMOVED',details,p);
    });
    if (!outcome.deleted) throw conflict(outcome.code || 'BTTY_TELEGRAM_DELETE_UNKNOWN');
    return {ok:true};
  }

  async metrics(org:string,actor:string,id:string) {
    const command=await this.db.$transaction(async tx=>{
      await assertContentMember(tx,org,actor);
      return tx.bttyDispatchCommand.findFirst({where:{organizationId:org,id,mode:'TELEGRAM',status:'SENT'},
        include:{approval:{select:{snapshot:true}},attempts:{where:{status:'SENT',resultSource:'TELEGRAM_API'},take:1}}});
    });
    const username=(command?.approval.snapshot as any)?.telegram?.username;
    const messageId=Number(command?.attempts[0]?.externalId);
    if (!username || !Number.isSafeInteger(messageId) || messageId<=0) return {views:null};
    return this.telegram.metrics(username,messageId);
  }

  // The random event ID is the revocable capability for exactly one frozen revision.
  async shared(id:string,assetId?:string):Promise<any> {
    const event=await this.db.bttyActionEvent.findFirst({where:{id,action:'CARD_SHARE',contentItem:{organization:{deletedAt:null}}}});
    if (!event?.publicationId || !event.contentItemId || !(event.details as any).enabled) throw new NotFoundException();
    const {cardId,revisionId}=event.details as any;
    const where={organizationId:event.organizationId,publicationId:event.publicationId,contentItemId:event.contentItemId};
    const latest=await this.db.bttyActionEvent.findFirst({
      where:{...where,action:{in:['CARD_SHARE','CARD_REMOVED']},details:{path:['cardId'],equals:cardId}},
      orderBy:[{createdAt:'desc'},{id:'desc'}],
    });
    if (latest?.id!==id) throw new NotFoundException();
    const revision=await this.db.bttyRevision.findFirst({where:{...where,id:revisionId},
      include:{assets:{where:{organizationId:event.organizationId},orderBy:{position:'asc'},include:{assetVersion:true}}}});
    if (!revision) throw new NotFoundException();
    const attachments=revision.assets.filter(a=>['image/jpeg','image/png','video/mp4'].includes(a.assetVersion.mime));
    if (assetId) {
      const file=attachments.find(a=>a.assetVersionId===assetId);
      if (!file) throw new NotFoundException();
      return this.assets.downloadVersion(file.assetVersion);
    }
    const content=revisionContent(revision);
    return {title:content.title,format:content.format,body:content.body,media:attachments.map(a=>({id:a.assetVersionId,mime:a.assetVersion.mime}))};
  }
}
