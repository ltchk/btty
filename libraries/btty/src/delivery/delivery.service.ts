import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma, BttyDeliveryState } from '@prisma/client';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { fingerprint, parse } from '../cases/contracts';
import { commandActionSchema, confirmSchema, DeliveryPlan, instant, rescheduleSchema, validatePlan } from './contracts';
import {nextEffect, ScheduledEffect} from './schedule';
import { assertContentEditable, lockContent, isTransactionConflict } from './write-lock';
import { BttyReviewService } from './review.service';
import { BttySnapshotsService, conflict, Tx } from './snapshots.service';
import { BttyDeliveryClock } from './clock';
import { TelegramStep } from '@gitroom/helpers/utils/telegram-plan';
import { BttyFakeProvider } from './fake-provider';
import { assertContentMember } from '../content/access';
import { formatSocialPost, supportsSocialPostLayout } from '@gitroom/helpers/utils/social-post-format';
const occupied:BttyDeliveryState[]=['READY','EXECUTING','SENT','UNKNOWN','MANUAL_RECORDED'];
@Injectable()
export class BttyDeliveryService {
  constructor(private readonly db:PrismaService,private readonly review:BttyReviewService,private readonly snapshots:BttySnapshotsService,readonly clock:BttyDeliveryClock,readonly fake:BttyFakeProvider) {}
  private async unique<T>(fn:()=>Promise<T>) {
    try{return await fn();}catch(e){if(isTransactionConflict(e))throw conflict('BTTY_VERSION_CONFLICT');if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002')throw conflict('BTTY_DELIVERY_DUPLICATE');throw e;}
  }
  async confirm(org:string,actor:string,input:unknown,telegram=false) {
    const data=parse(confirmSchema,input),envelope=this.review.decode(data.token,org,actor),purpose=envelope.input.purpose;
    if (!['DISPATCH','MANUAL_RECORD'].includes(purpose)) throw conflict('BTTY_WRONG_ACTION_ENDPOINT');
    const requestHash=fingerprint({actor,...data,...(telegram?{telegram:true}:{})});
    return this.unique(()=>this.db.$transaction(async tx=>{
      await this.snapshots.human(tx,org,actor);
      const replay=await this.snapshots.receipt(tx,org,data.key,requestHash);if(replay)return replay.details;
      const view=await this.review.validate(tx,org,actor,envelope,true);await this.snapshots.human(tx,org,actor,true);
      const commands:any[]=[];
      for(const row of view.members){
        await assertContentEditable(tx,org,row.contentItemId);
        const p=await this.snapshots.publication(tx,org,row.publicationId);
        const s=await this.snapshots.gate(tx,org,p,p.activeApprovalId||'',row.hash,true),target=s.snapshot.target!;
        const mode = telegram ? 'TELEGRAM' : purpose==='DISPATCH' ? 'FAKE' : 'MANUAL';
        if (target.mode!==mode || telegram && purpose!=='DISPATCH') throw conflict('BTTY_DELIVERY_MODE_MISMATCH');
        if (telegram && (view.members.length!==1 || view.excluded.length)) throw conflict('BTTY_TELEGRAM_UNSUPPORTED');
        const dedupKey=fingerprint([org,p.id,s.snapshot.platform,p.integrationId,target.mode,target.recipientKey]);
        if(await tx.bttyDispatchCommand.count({where:{organizationId:org,dedupKey,status:{in:occupied}}}))throw conflict('BTTY_DELIVERY_DUPLICATE');
        let at=this.clock.now(),timeZone='UTC';
        let plan:DeliveryPlan|undefined;
        if(purpose==='DISPATCH'){
          plan=envelope.input.plans.find((v:any)=>v.publicationId===p.id);
          if(!plan)throw conflict('BTTY_PLAN_SELECTION_MISMATCH');
          if(telegram && (plan.repeat || plan.deleteAt))throw conflict('BTTY_TELEGRAM_UNSUPPORTED');
          timeZone=plan.timeZone;
          const scheduled=validatePlan(plan);
          if(scheduled && scheduled<=this.clock.now())throw conflict('BTTY_SCHEDULE_IN_PAST');
          if(scheduled) at=scheduled;
        }else{at=instant(envelope.input.manual);timeZone=envelope.input.manual.timeZone;if(at>this.clock.now())throw conflict('BTTY_MANUAL_DATE_IN_FUTURE');}
        const c=await tx.bttyDispatchCommand.create({data:{organizationId:org,caseId:p.caseId,publicationId:p.id,revisionId:s.revision.id,approvalId:p.activeApprovalId!,snapshotHash:s.hash,
          dedupKey,mode:target.mode,platformKey:s.snapshot.platform!,recipientKey:target.recipientKey,status:purpose==='MANUAL_RECORD'?'MANUAL_RECORDED':'READY',scheduledAt:at,timeZone,requestedById:actor}});
        if(purpose==='MANUAL_RECORD')await tx.bttyDispatchAttempt.create({data:{organizationId:org,caseId:p.caseId,publicationId:p.id,commandId:c.id,number:1,claimToken:randomUUID(),mode:'MANUAL',platformKey:c.platformKey,recipientKey:c.recipientKey,revisionId:c.revisionId,
          status:'MANUAL_RECORDED',startedAt:this.clock.now(),completedAt:this.clock.now(),publishedAt:at,remoteUrl:envelope.input.manual.url,resultSource:'USER_CONFIRMATION'}});
        await this.snapshots.event(tx,org,actor,purpose==='MANUAL_RECORD'?'MANUAL_PUBLICATION_RECORDED':'DISPATCH_REQUESTED',{commandId:c.id,revisionId:c.revisionId,approvalId:c.approvalId,snapshotHash:s.hash,scheduledAt:at,timeZone,source:telegram?'TELEGRAM_API':purpose==='MANUAL_RECORD'?'USER_CONFIRMATION':'FAKE_API',note:data.note},p);
        if(plan?.repeat || plan?.deleteAt){
          const effect=nextEffect(c.id,plan,1,at);
          if(!effect)throw conflict('BTTY_SCHEDULE_EMPTY');
          await this.queueEffect(tx,p,effect,actor);
        }
        commands.push(c);
      }
      const result={purpose,commands,excluded:view.excluded};await this.snapshots.event(tx,org,actor,'DELIVERY_BATCH',result,undefined,{key:data.key,hash:requestHash});return result;
    },{timeout:30000}));
  }
  async command(org:string,id:string) {
    const c=await this.db.bttyDispatchCommand.findFirst({where:{id,organizationId:org},include:{revision:{select:{number:true,title:true}},attempts:{orderBy:{number:'asc'}}}});
    if(!c)throw new NotFoundException();return {...c,cancellationGuaranteed:['READY','CANCELLED','BLOCKED','FAILED_SAFE'].includes(c.status),externalResultSource:c.mode==='TELEGRAM'?'TELEGRAM_API':c.mode==='MANUAL'?'USER_CONFIRMATION':'FAKE_API',requiresReconciliation:c.status==='UNKNOWN'};
  }
  async list(org:string,publicationId:string,limit:number,offset:number) {
    await this.snapshots.publication(this.db,org,publicationId);
    return this.db.bttyDispatchCommand.findMany({where:{organizationId:org,publicationId},orderBy:{createdAt:'desc'},take:limit,skip:offset,include:{revision:{select:{number:true,title:true}},attempts:{orderBy:{number:'asc'}}}});
  }
  async contentHistory(org:string,actor:string,id:string,limit:number,offset:number){
    return this.db.$transaction(async tx=>{
      await assertContentMember(tx,org,actor);
      if(!await tx.bttyContentItem.count({where:{organizationId:org,id}}))throw new NotFoundException();
      const where={organizationId:org,contentItemId:id};
      const [approvals,commands,events,outcomes]=await Promise.all([
        tx.bttyApproval.findMany({where,orderBy:[{createdAt:'desc'},{id:'asc'}],take:limit,skip:offset,include:{revision:{select:{number:true,title:true}}}}),
        tx.bttyDispatchCommand.findMany({where,orderBy:[{createdAt:'desc'},{id:'asc'}],take:limit,skip:offset,
          include:{attempts:{orderBy:{number:'asc'}},approval:{select:{snapshot:true}}}}),
        tx.bttyActionEvent.findMany({where,orderBy:[{createdAt:'desc'},{id:'asc'}],take:limit,skip:offset}),
        tx.bttyDispatchCommand.groupBy({by:['status'],where,_count:{_all:true}}),
      ]);
      const pending=await this.pendingEffects(tx,org,id);
      return {contentItemId:id,approvals,commands:commands.map(({approval,...c})=>({
        ...c,channelName:c.mode==='TELEGRAM' ? (approval.snapshot as any)?.telegram?.title : undefined,
        effect:pending.find(e=>e.commandId===c.id),
        telegramActions:c.mode==='TELEGRAM' ? (events.find(e=>e.action==='DISPATCH_SENT' &&
          (e.details as any).commandId===c.id)?.details as any)?.telegramActions : undefined,
        ...(c.mode==='TELEGRAM' && c.status==='UNKNOWN' && c.attempts[0]?.externalId ? {
          partialCount: (events.find(e=>e.action==='DISPATCH_UNKNOWN' && (e.details as any).commandId===c.id)?.details as any)?.messageIds?.length || 1,
        } : {}),
        retryAt:(events.find(e=>(e.details as any).commandId===c.id && (e.details as any).retryAt)?.details as any)?.retryAt,
      })),events,outcomes:outcomes.map(x=>({status:x.status,count:x._count._all}))};
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
  }
  async action(org:string,actor:string,id:string,input:unknown,action:'CANCEL'|'RESCHEDULE'|'RETRY'|'PUBLISH_NOW') {
    const data:any=parse(action==='CANCEL'||action==='PUBLISH_NOW'?commandActionSchema:rescheduleSchema,input),requestHash=fingerprint({actor,id,action,...data});
    return this.unique(()=>this.db.$transaction(async tx=>{
      await this.snapshots.human(tx,org,actor);
      const replay=await this.snapshots.receipt(tx,org,data.key,requestHash);if(replay)return (replay.details as any).command;
      const found=await tx.bttyDispatchCommand.findFirst({where:{id,organizationId:org}});if(!found)throw new NotFoundException();
      await lockContent(tx,org,found.contentItemId);await this.snapshots.human(tx,org,actor,true);
      const c=await tx.bttyDispatchCommand.findUniqueOrThrow({where:{id}});
      if(c.version!==data.expectedVersion)throw conflict('BTTY_VERSION_CONFLICT');
      if(c.mode==='TELEGRAM' && action==='RETRY' || action==='PUBLISH_NOW' && c.mode!=='TELEGRAM')throw conflict('BTTY_TELEGRAM_UNSUPPORTED');
      const p=await this.snapshots.publication(tx,org,c.publicationId);
      const pending=(await this.pendingEffects(tx,org,c.contentItemId)).find(e=>e.commandId===c.id);
      if(pending && action==='CANCEL' && c.status!=='EXECUTING'){
        await this.recordEffect(tx,p,pending,'FAKE_SCHEDULE_CANCELLED',actor);
        if(c.status==='SENT'){
          const result=await tx.bttyDispatchCommand.update({where:{id},data:{version:{increment:1}}});
          await this.snapshots.event(tx,org,actor,action,{command:result},p,{key:data.key,hash:requestHash});
          return result;
        }
      }
      if(['EXECUTING','SENT','UNKNOWN','MANUAL_RECORDED'].includes(c.status))throw conflict(c.status==='UNKNOWN'?'BTTY_RECONCILIATION_REQUIRED':'BTTY_EXTERNAL_MAY_HAVE_STARTED');
      if(pending && action!=='CANCEL')throw conflict('BTTY_SCHEDULE_RECONFIRM_REQUIRED');
      let update:any={version:{increment:1}};
      if(action==='CANCEL')update={...update,status:'CANCELLED',errorCode:'USER_CANCELLED'};
      else{
        if(action==='RETRY' ? c.status!=='FAILED_SAFE' : c.status!=='READY')throw conflict('BTTY_COMMAND_STATE_CONFLICT');
        await assertContentEditable(tx,org,p.contentItemId);
        await this.snapshots.gate(tx,org,p,c.approvalId,c.snapshotHash,true);
        if(await tx.bttyDispatchCommand.count({where:{id:{not:c.id},organizationId:org,dedupKey:c.dedupKey,status:{in:occupied}}}))throw conflict('BTTY_DELIVERY_DUPLICATE');
        const at=action==='PUBLISH_NOW'?this.clock.now():instant(data);
        if(action!=='PUBLISH_NOW' && at<=this.clock.now())throw conflict('BTTY_SCHEDULE_IN_PAST');
        update={...update,status:'READY',scheduledAt:at,timeZone:data.timeZone||c.timeZone,errorCode:null,claimToken:null,leaseUntil:null};
      }
      const result=await tx.bttyDispatchCommand.update({where:{id},data:update});
      await this.snapshots.event(tx,org,actor,action,{command:result},p,{key:data.key,hash:requestHash});return result;
    },{timeout:30000}));
  }
  async claim(id:string) {
    const found=await this.db.bttyDispatchCommand.findUnique({where:{id}});if(!found)return null;
    return this.db.$transaction(async tx=>{
      await lockContent(tx,found.organizationId,found.contentItemId);
      const c=await tx.bttyDispatchCommand.findUniqueOrThrow({where:{id}});
      if(!['FAKE','TELEGRAM'].includes(c.mode) || c.status!=='READY' || c.scheduledAt>this.clock.now())return null;
      const p=await this.snapshots.publication(tx,c.organizationId,c.publicationId);
      if(await tx.bttyDispatchCommand.count({where:{contentItemId:c.contentItemId,organizationId:c.organizationId,status:'EXECUTING'}}))return null;
      try{await this.snapshots.human(tx,c.organizationId,c.requestedById,true);await this.snapshots.gate(tx,c.organizationId,p,c.approvalId,c.snapshotHash,false);}
      catch(e){await tx.bttyDispatchCommand.update({where:{id},data:{status:'BLOCKED',errorCode:this.errorCode(e),version:{increment:1}}});await this.snapshots.event(tx,c.organizationId,'system:worker','GATE_BLOCKED',{commandId:id,reason:this.errorCode(e)},p);return null;}
      const token=randomUUID(),number=((await tx.bttyDispatchAttempt.aggregate({where:{commandId:id},_max:{number:true}}))._max.number||0)+1;
      const attempt=await tx.bttyDispatchAttempt.create({data:{organizationId:c.organizationId,caseId:c.caseId,publicationId:c.publicationId,commandId:id,number,claimToken:token,mode:c.mode,
        platformKey:c.platformKey,recipientKey:c.recipientKey,revisionId:c.revisionId,startedAt:this.clock.now(),resultSource:c.mode==='TELEGRAM'?'TELEGRAM_API':'FAKE_API'}});
      const lease = c.mode==='TELEGRAM' ? 180000 : 30000;
      await tx.bttyDispatchCommand.update({where:{id},data:{status:'EXECUTING',claimToken:token,leaseUntil:new Date(this.clock.now().getTime()+lease),version:{increment:1}}});
      await this.snapshots.event(tx,c.organizationId,'system:worker','EXTERNAL_BOUNDARY',{commandId:id,attemptId:attempt.id,cancellationGuaranteed:false},p);
      return {id,token,attemptId:attempt.id};
    });
  }
  private errorCode(error:any) {const response=typeof error?.getResponse==='function'?error.getResponse():null;return typeof response?.code==='string'?response.code:'BTTY_FINAL_GATE_FAILED';}
  // Each confirmed provider call is committed independently. A later crash
  // must leave the published prefix visible even if the outcome is unknown.
  private async telegramProgress(tx:Tx, c:any, attemptId:string) {
    const rows = await tx.bttyActionEvent.findMany({
      where:{organizationId:c.organizationId,contentItemId:c.contentItemId,publicationId:c.publicationId,
        action:'TELEGRAM_PART_SENT',details:{path:['attemptId'],equals:attemptId}},
      select:{details:true},
    });
    const parts = rows.map(row=>row.details as {index:number;messageIds:number[];remoteUrl:string;leaseUntil?:string;actions?:('pin'|'comment')[]})
      .sort((a,b)=>a.index-b.index);
    const messageIds = parts.flatMap(part=>part.messageIds);
    // The database forbids EXECUTING -> EXECUTING. A confirmed part
    // extends the lease through the same append-only record as its IDs.
    const renewal=Date.parse(parts[parts.length-1]?.leaseUntil || '');
    const leaseUntil=Math.max(c.leaseUntil?.getTime() || 0,Number.isFinite(renewal) ? renewal : 0);
    return {parts, messageIds, remoteUrl:parts[0]?.remoteUrl,leaseUntil,actions:parts[parts.length-1]?.actions};
  }

  private async finish(tx:Tx,c:any,attemptId:string,result:any) {
    if(c.mode==='TELEGRAM') {
      const prefix = await this.telegramProgress(tx,c,attemptId);
      // The final send is durable before a pin or comment is attempted.
      // Even if the worker dies, an auxiliary failure must never replay it.
      if (prefix.actions?.length && result.outcome!=='SENT') {
        result={outcome:'SENT',telegramActions:prefix.actions.map(action=>({action,outcome:'UNKNOWN',
          errorCode:result.errorCode || 'BTTY_UNKNOWN_EXTERNAL_RESULT'}))};
      }
      const messageIds = [...prefix.messageIds,...(result.messageIds || [])];
      if(messageIds.length) {
        const recorded = [...new Set(messageIds)];
        const complete = result.outcome==='SENT' && messageIds.length===recorded.length;
        result = {...result, messageIds:recorded, externalId:String(recorded[0]),
          remoteUrl:prefix.remoteUrl || result.remoteUrl,
          ...(complete ? {} : {outcome:'UNKNOWN',retryStatus:'RECONCILE_REQUIRED',
            errorCode:result.errorCode || 'BTTY_UNKNOWN_EXTERNAL_RESULT'})};
      }
    }
    await tx.bttyDispatchAttempt.update({where:{id:attemptId,organizationId:c.organizationId,contentItemId:c.contentItemId,commandId:c.id,claimToken:c.claimToken,status:'STARTED'},data:{status:result.outcome,completedAt:this.clock.now(),publishedAt:result.outcome==='SENT'?this.clock.now():null,
      externalId:result.externalId||null,remoteUrl:result.remoteUrl||null,errorCode:result.errorCode||null,errorMessage:result.outcome==='UNKNOWN'?'Outcome unknown; reconcile before retry.':result.errorCode?'Delivery blocked or rejected; see errorCode.':null,retryStatus:result.retryStatus||'NONE'}});
    await tx.bttyDispatchCommand.update({where:{id:c.id},data:{status:result.outcome,errorCode:result.errorCode||null,leaseUntil:null,version:{increment:1}}});
    await this.snapshots.event(tx,c.organizationId,'system:worker','DISPATCH_'+result.outcome,
      {commandId:c.id,attemptId,errorCode:result.errorCode||null,...(c.mode==='TELEGRAM' && result.messageIds ? {messageIds:result.messageIds} : {}),
        ...(result.telegramActions ? {telegramActions:result.telegramActions} : {}),
        ...(result.retryAfter ? {retryAfter:result.retryAfter, retryAt:new Date(this.clock.now().getTime()+result.retryAfter*1000).toISOString()} : {})},
      {id:c.publicationId,caseId:c.caseId,contentItemId:c.contentItemId});
  }
  async execute(claim:{id:string,token:string,attemptId:string}) {
    let began=false;
    const found=await this.db.bttyDispatchCommand.findUnique({where:{id:claim.id}});if(!found)return;
    try{
      for (let index=0; ; index++) {
        const more = await this.db.$transaction(async tx=>{
          await lockContent(tx,found.organizationId,found.contentItemId);
          const c=await tx.bttyDispatchCommand.findUniqueOrThrow({where:{id:claim.id}});
          if(c.status!=='EXECUTING' || c.claimToken!==claim.token)return;
          const prefix = c.mode==='TELEGRAM' ? await this.telegramProgress(tx,c,claim.attemptId) : undefined;
          if(prefix && prefix.parts.length!==index) return;
          const leaseUntil=prefix?.leaseUntil ?? c.leaseUntil?.getTime();
          if(!leaseUntil || leaseUntil<=this.clock.now().getTime())throw conflict('BTTY_LEASE_EXPIRED');
          // Hold the content, account and authority locks through the bounded provider call.
          await this.snapshots.human(tx,c.organizationId,c.requestedById,true);
          const p=await this.snapshots.publication(tx,c.organizationId,c.publicationId);
          // Re-check the whole material before the first call. The relay checks
          // each current file against the same approved hash on every call.
          const s=await this.snapshots.gate(tx,c.organizationId,p,c.approvalId,c.snapshotHash,index===0);
          if(!['FAKE','TELEGRAM'].includes(c.mode) || s.snapshot.target?.mode!==c.mode || c.recipientKey!==s.snapshot.target.recipientKey || c.platformKey!==s.snapshot.platform)throw conflict('BTTY_DELIVERY_MODE_MISMATCH');
          const a=await tx.bttyDispatchAttempt.findUniqueOrThrow({where:{id:claim.attemptId}});
          if(a.commandId!==c.id || a.claimToken!==claim.token || a.status!=='STARTED')throw conflict('BTTY_ATTEMPT_CONFLICT');
          if(leaseUntil<=this.clock.now().getTime())throw conflict('BTTY_LEASE_EXPIRED');
          if (c.mode==='TELEGRAM') {
            if (!s.telegram || !this.snapshots.telegram || c.platformKey!=='telegram' || a.resultSource!=='TELEGRAM_API') throw conflict('BTTY_DELIVERY_MODE_MISMATCH');
            const plan: TelegramStep[] = s.telegram.payload.plan;
            const step = plan[index];
            if(prefix!.parts.some((part,i)=>part.index!==i || !plan[i] || part.messageIds.length!==Math.max(1,plan[i].count)))
              throw conflict('BTTY_ATTEMPT_CONFLICT');
            if (!step) {
              if (index!==plan.length || !prefix!.actions?.length) throw conflict('BTTY_ATTEMPT_CONFLICT');
              const results=[];
              for (const action of prefix!.actions) {
                const outcome=await this.snapshots.telegram.effect(s.telegram.botToken,s.telegram.payload,action,prefix!.messageIds[0]);
                results.push({action,...outcome});
                await this.snapshots.event(tx,c.organizationId,'system:worker','TELEGRAM_ACTION',{
                  attemptId:a.id,commandId:c.id,action,postMessageId:prefix!.messageIds[0],...outcome,
                },p);
              }
              await this.finish(tx,c,a.id,{outcome:'SENT',telegramActions:results});
              return;
            }
            const cooldown = await tx.$queryRaw<{until:string}[]>`
              SELECT max(e.details->>'retryAt') AS until FROM btty_action_events e
              JOIN btty_dispatch_commands d ON d.id=e.details->>'commandId' AND d."organizationId"=e."organizationId"
              WHERE e."organizationId"=${c.organizationId} AND d."recipientKey"=${c.recipientKey}
              AND e.action IN ('DISPATCH_FAILED_SAFE','DISPATCH_UNKNOWN') AND e.details ? 'retryAt'`;
            const until = Date.parse(cooldown[0]?.until);
            if(until>this.clock.now().getTime()) {
              await this.finish(tx,c,a.id,{outcome:'FAILED_SAFE',errorCode:'BTTY_TELEGRAM_BUSY',
                retryStatus:'SAFE_TO_RETRY',retryAfter:Math.ceil((until-this.clock.now().getTime())/1000)});
              return;
            }
            began=true;
            const result=await this.snapshots.telegram.send(s.telegram.botToken,s.telegram.payload,c.organizationId,s.telegram.media,step);
            const actions=index===plan.length-1 ? [
              ...(s.telegram.payload.pin ? ['pin'] : []),...(s.telegram.payload.discussionId ? ['comment'] : []),
            ] : [];
            if(result.outcome!=='SENT' || index===plan.length-1 && !actions.length || result.messageIds.some(id=>prefix!.messageIds.includes(id))) {
              await this.finish(tx,c,a.id,result);
              return;
            }
            await this.snapshots.event(tx,c.organizationId,'system:worker','TELEGRAM_PART_SENT',{
              attemptId:a.id,commandId:c.id,index,method:step.method,messageIds:result.messageIds,remoteUrl:result.remoteUrl,
              ...(actions.length?{actions}:{}),
              leaseUntil:new Date(this.clock.now().getTime()+180000).toISOString(),
            },p);
            return true;
          }
          const post=p.kind==='STANDALONE' && supportsSocialPostLayout(c.platformKey)
            ? formatSocialPost(s.revision.body,s.revision.format,c.platformKey)
            : undefined;
          began=true;const result=await this.fake.send(c,a,s.snapshot.target,post);
          await this.finish(tx,c,a.id,result);
        },{timeout:found.mode==='TELEGRAM' ? 160000 : 30000});
        if(!more) return;
      }
    }catch(error){
      await this.db.$transaction(async tx=>{
        await lockContent(tx,found.organizationId,found.contentItemId);const c=await tx.bttyDispatchCommand.findUniqueOrThrow({where:{id:claim.id}});
        if(c.status!=='EXECUTING' || c.claimToken!==claim.token)return;
        const attempt=await tx.bttyDispatchAttempt.findFirst({where:{organizationId:c.organizationId,contentItemId:c.contentItemId,commandId:c.id,claimToken:c.claimToken!,status:'STARTED'}});
        if(!attempt)throw conflict('BTTY_ATTEMPT_CONFLICT');
        await this.finish(tx,c,attempt.id,{outcome:began?'UNKNOWN':'BLOCKED',errorCode:began?'BTTY_UNKNOWN_EXTERNAL_RESULT':this.errorCode(error),retryStatus:began?'RECONCILE_REQUIRED':'NONE'});
      });
    }
  }
  async recoverExpired(organizationId?:string) {
    const rows=await this.db.bttyDispatchCommand.findMany({where:{organizationId,status:'EXECUTING',leaseUntil:{lte:this.clock.now()}},take:50});
    for(const found of rows)await this.db.$transaction(async tx=>{
      await lockContent(tx,found.organizationId,found.contentItemId);const c=await tx.bttyDispatchCommand.findUniqueOrThrow({where:{id:found.id}});
      if(c.status!=='EXECUTING' || !c.leaseUntil || c.leaseUntil>this.clock.now())return;
      const a=await tx.bttyDispatchAttempt.findFirst({where:{commandId:c.id,claimToken:c.claimToken!,status:'STARTED'}});
      if(!a)throw conflict('BTTY_ATTEMPT_CONFLICT');
      if(c.mode==='TELEGRAM' && (await this.telegramProgress(tx,c,a.id)).leaseUntil>this.clock.now().getTime())return;
      await this.finish(tx,c,a.id,{outcome:'UNKNOWN',errorCode:'WORKER_LEASE_EXPIRED',retryStatus:'RECONCILE_REQUIRED'});
    });
  }
  // The journal is append-only. A pending effect has exactly one terminal receipt.
  private effectKey(effect:ScheduledEffect) {
    return '!fake:'+effect.commandId+':'+effect.number;
  }
  private async queueEffect(tx:Tx,p:any,effect:ScheduledEffect,actor:string) {
    await this.snapshots.event(tx,p.organizationId,actor,'FAKE_SCHEDULED',effect,p,
      {key:this.effectKey(effect),hash:fingerprint(effect)});
  }
  private async recordEffect(tx:Tx,p:any,effect:ScheduledEffect,action:string,actor:string,extra:object={}) {
    await this.snapshots.event(tx,p.organizationId,actor,action,{...effect,...extra},p,
      {key:this.effectKey(effect)+':done',hash:fingerprint(effect)});
  }
  private pendingEffects(tx:Tx,org?:string,contentItemId?:string) {
    const scope=org ? Prisma.sql`AND e."organizationId"=${org}` : Prisma.empty;
    const filter=contentItemId ? Prisma.sql`AND e."contentItemId"=${contentItemId}`
      : Prisma.sql`AND e.details->>'dueAt'<=${this.clock.now().toISOString()}`;
    return tx.$queryRaw<{effect:ScheduledEffect}[]>`
      SELECT e.details AS effect FROM btty_action_events e
      WHERE e.action='FAKE_SCHEDULED' ${scope} ${filter}
      AND NOT EXISTS (SELECT 1 FROM btty_action_events r
        WHERE r."organizationId"=e."organizationId" AND r."requestKey"=e."requestKey"||':done')
      ORDER BY e.details->>'dueAt' ${contentItemId ? Prisma.empty : Prisma.sql`LIMIT 10`}
    `.then(rows=>rows.map(row=>row.effect));
  }
  private async runEffect(effect:ScheduledEffect,org?:string) {
    const found=await this.db.bttyDispatchCommand.findFirst({where:{id:effect.commandId,organizationId:org,mode:'FAKE'}});
    if(!found)return;
    await this.db.$transaction(async tx=>{
      const {organizationId,contentItemId}=found;
      await lockContent(tx,organizationId,contentItemId);
      const c=await tx.bttyDispatchCommand.findUniqueOrThrow({where:{id:found.id}});
      const pending=await this.pendingEffects(tx,organizationId,contentItemId);
      if(!pending.some(e=>fingerprint(e)===fingerprint(effect)) || new Date(effect.dueAt)>this.clock.now())return;
      const p=await this.snapshots.publication(tx,organizationId,c.publicationId);
      const actor='system:worker';
      const block=(errorCode:string)=>this.recordEffect(tx,p,effect,'FAKE_SCHEDULE_BLOCKED',actor,{errorCode});
      if(c.status!=='SENT' || c.mode!=='FAKE' || !c.recipientKey.startsWith('fake:'))return block('BTTY_FAKE_ONLY');
      const {plan,number}=effect;
      const start=validatePlan(plan);
      if(!start || start.getTime()!==c.scheduledAt.getTime() || plan.timeZone!==c.timeZone)
        return block('BTTY_SCHEDULE_CHANGED');
      let snapshot;
      try{
        await this.snapshots.human(tx,organizationId,c.requestedById,true);
        snapshot=await this.snapshots.gate(tx,organizationId,p,c.approvalId,c.snapshotHash,true);
      }catch(error){return block(this.errorCode(error));}
      const target=snapshot.snapshot.target;
      if(target?.mode!=='FAKE' || target.recipientKey!==c.recipientKey || snapshot.snapshot.platform!==c.platformKey)
        return block('BTTY_FAKE_ONLY');
      if(plan.deleteAt){
        const sent=await tx.bttyDispatchAttempt.findFirst({where:{organizationId,contentItemId,commandId:c.id,status:'SENT',mode:'FAKE'}});
        if(sent?.externalId!=='fake:'+c.id)return block('BTTY_FAKE_TARGET_MISMATCH');
        await this.fake.remove(c,sent.externalId);
        return this.recordEffect(tx,p,effect,'FAKE_PUBLICATION_DELETED',actor,{externalId:sent.externalId});
      }
      if(!plan.repeat)return block('BTTY_INVALID_SCHEDULE');
      const post=p.kind==='STANDALONE' && supportsSocialPostLayout(c.platformKey)
        ? formatSocialPost(snapshot.revision.body,snapshot.revision.format,c.platformKey)
        : undefined;
      const result=await this.fake.send({...c,id:c.id+':'+number},{number:number+1},target,post);
      if(result.outcome!=='SENT')return block(result.errorCode);
      await this.recordEffect(tx,p,effect,'FAKE_PUBLICATION_REPEATED',actor,{externalId:result.externalId});
      const next=nextEffect(c.id,plan,number+1,this.clock.now());
      if(next)await this.queueEffect(tx,p,next,actor);
    },{timeout:30000});
  }
  async pump(org?:string) {
    await this.recoverExpired(org);
    const due=await this.db.bttyDispatchCommand.findMany({where:{organizationId:org,mode:{in:['FAKE','TELEGRAM']},status:'READY',scheduledAt:{lte:this.clock.now()}},orderBy:[{scheduledAt:'asc'},{id:'asc'}],take:10});
    for(const c of due){const claim=await this.claim(c.id);if(claim)await this.execute(claim);}
    for(const effect of await this.pendingEffects(this.db,org))await this.runEffect(effect,org);
  }
}
