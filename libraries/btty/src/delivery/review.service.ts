import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { fingerprint, parse } from '../cases/contracts';
import { configureSchema, confirmSchema, instant, previewSchema, validatePlan } from './contracts';
import { assertContentEditable, lockContent, rethrowWriteConflict } from './write-lock';
import { BttySnapshotsService, conflict, Tx } from './snapshots.service';
import { BttyDeliveryClock } from './clock';
@Injectable()
export class BttyReviewService {
  constructor(private readonly db:PrismaService,readonly snapshots:BttySnapshotsService,readonly clock:BttyDeliveryClock) {}
  private signature(payload:string) {
    if (!process.env.JWT_SECRET) throw conflict('BTTY_SIGNING_UNAVAILABLE');
    return createHmac('sha256',process.env.JWT_SECRET).update('btty-human-view-v1:'+payload).digest('hex');
  }
  decode(token:string,org:string,actor:string):any {
    const [payload,signature,...extra]=token.split('.');
    if (extra.length || !payload || !/^[a-f0-9]{64}$/.test(signature||'') || !timingSafeEqual(Buffer.from(signature),Buffer.from(this.signature(payload)))) throw conflict('BTTY_VIEW_INVALID');
    let value:any;try {value=JSON.parse(Buffer.from(payload,'base64url').toString());} catch {throw conflict('BTTY_VIEW_INVALID');}
    if (value.org!==org || value.actor!==actor) throw conflict('BTTY_VIEW_INVALID');return value;
  }
  async build(tx:Tx,org:string,actor:string,data:any,verifyBytes:boolean) {
    const pubs=await this.snapshots.selected(tx,org,data.selection),observed:any[]=[],members:any[]=[],excluded:any[]=[];
    for (const p of pubs) {
      const eligibility=await this.snapshots.eligibility.check(tx,org,p);
      // Revocation/return remain possible when an account loses its rights.
      const draftOnly=p.kind==='STANDALONE' && p.platformKey===null;
      let reason:string|null=p.kind==='COMMON'?'COMMON_NOT_DELIVERABLE':p.archived?'PUBLICATION_ARCHIVED':draftOnly?'ACCOUNT_REQUIRED':!['RETURN','REVOKE'].includes(data.purpose)?eligibility.reason:null;
      if(reason){
        if(data.selection.kind==='SELECTED')throw conflict('BTTY_'+reason);
        observed.push({publicationId:p.id,contentItemId:p.contentItemId,version:p.version,reviewVersion:p.reviewVersion,deliveryVersion:p.deliveryVersion,eligibility});excluded.push({publicationId:p.id,reason});continue;
      }
      let s=await this.snapshots.snapshot(tx,org,p,false);
      const delivery=data.purpose==='DISPATCH'?await tx.bttyDispatchCommand.findMany({where:{organizationId:org,publicationId:p.id,status:{in:['READY','EXECUTING','SENT','UNKNOWN','MANUAL_RECORDED']}},select:{id:true,status:true,version:true},orderBy:{id:'asc'}}):[];
      if(data.purpose==='DISPATCH')reason=!s.fresh?'STALE':!['FAKE','TELEGRAM'].includes(s.snapshot.target?.mode)?'MANUAL_OR_UNCONFIGURED':p.editorialStatus!=='APPROVED' || !p.activeApprovalId?'UNAPPROVED':delivery.length?'DELIVERY_ALREADY_COMMITTED':null;
      else if(['APPROVE','MANUAL_RECORD'].includes(data.purpose)&&!s.snapshot.target){if(data.selection.kind==='SELECTED')throw conflict('BTTY_RECIPIENT_REQUIRED');reason='RECIPIENT_REQUIRED';}
      if (s.snapshot.target?.mode==='TELEGRAM' && delivery.length) throw conflict('BTTY_DELIVERY_DUPLICATE');
      else if(data.selection.kind!=='SELECTED' && !s.fresh)reason='STALE';
      if(verifyBytes && !reason && s.fresh)s=await this.snapshots.snapshot(tx,org,p,true);
      const row={publicationId:p.id,contentItemId:p.contentItemId,caseId:p.caseId,version:p.version,reviewVersion:p.reviewVersion,deliveryVersion:p.deliveryVersion,
        editorialStatus:p.editorialStatus,activeApprovalId:p.activeApprovalId,hash:s.hash,snapshot:s.snapshot,fresh:s.fresh,delivery,eligibility,
        syncGeneration:p.syncGeneration,checkedMaster:p.lastCheckedMasterRevisionId,currentMaster:s.masterRevisionId};
      observed.push(row);if(reason)excluded.push({publicationId:p.id,reason});else members.push(row);
    }
    if (!members.length) {
      if(data.purpose==='DISPATCH')throw conflict(excluded.some(r=>r.reason==='DELIVERY_ALREADY_COMMITTED')?'BTTY_DELIVERY_DUPLICATE':excluded.some(r=>r.reason==='STALE')?'BTTY_PUBLICATION_STALE':excluded.some(r=>r.reason==='UNAPPROVED')?'BTTY_APPROVAL_REQUIRED':'BTTY_DELIVERY_MODE_MISMATCH');
      throw new UnprocessableEntityException({code:'BTTY_EMPTY_SELECTION'});
    }
    return {observed,members,excluded};
  }

  async preview(org:string,actor:string,input:unknown) {
    const data=parse(previewSchema,input);
    if (data.purpose!=='DISPATCH' && (data.plans!==undefined || data.schedule!==undefined) || data.purpose!=='MANUAL_RECORD' && data.manual!==undefined) throw new UnprocessableEntityException({code:'BTTY_INVALID_ACTION_PARAMETERS'});
    return this.db.$transaction(async tx=>{
      await this.snapshots.human(tx,org,actor);
      const view=await this.build(tx,org,actor,data,['APPROVE','DISPATCH','MANUAL_RECORD'].includes(data.purpose));
      await this.snapshots.human(tx,org,actor,true);
      if (data.purpose==='MANUAL_RECORD' && (view.members.length!==1 || !data.manual)) throw new UnprocessableEntityException({code:'BTTY_SINGLE_MANUAL_RECORD_REQUIRED'});
      if (data.manual && instant(data.manual)>this.clock.now()) throw conflict('BTTY_MANUAL_DATE_IN_FUTURE');
      if (data.purpose==='DISPATCH') {
        if(data.plans && (new Set(data.plans.map(p=>p.publicationId)).size!==data.plans.length || data.plans.some(p=>!view.observed.some(m=>m.publicationId===p.publicationId))))throw new UnprocessableEntityException({code:'BTTY_PLAN_SELECTION_MISMATCH'});
        const plans=data.schedule?view.members.map(m=>({...(data.plans?.find(p=>p.publicationId===m.publicationId)||data.schedule),publicationId:m.publicationId})):data.plans?data.plans.filter(p=>view.members.some(m=>m.publicationId===p.publicationId)):view.members.map(m=>({publicationId:m.publicationId,when:'NOW' as const,at:undefined,timeZone:'UTC'}));
        if(plans.length!==view.members.length)throw new UnprocessableEntityException({code:'BTTY_PLAN_SELECTION_MISMATCH'});
        for (const plan of plans) {
          const at=validatePlan(plan);
          if(at && at<=this.clock.now()) throw conflict('BTTY_SCHEDULE_IN_PAST');
        }
        data.plans=plans;
      }
      const envelope={org,actor,input:data,viewHash:fingerprint(view),expiresAt:this.clock.now().getTime()+10*60*1000};
      const payload=Buffer.from(JSON.stringify(envelope)).toString('base64url');
      return {token:payload+'.'+this.signature(payload),...view,expiresAt:new Date(envelope.expiresAt).toISOString()};
    },{timeout:30000}).catch(rethrowWriteConflict);
  }
  async validate(tx:Tx,org:string,actor:string,envelope:any,verifyBytes:boolean) {
    if (envelope.expiresAt<this.clock.now().getTime()) throw conflict('BTTY_VIEW_EXPIRED');
    const current=await this.build(tx,org,actor,envelope.input,verifyBytes);
    if (fingerprint(current)!==envelope.viewHash) throw conflict('BTTY_VIEW_CONFLICT');
    return current;
  }
  async configure(org:string,actor:string,caseId:string,id:string,input:unknown) {
    return this.configureOwned(org,actor,{caseId},id,input);
  }
  async configureContent(org:string,actor:string,contentItemId:string,id:string,input:unknown){
    return this.configureOwned(org,actor,{contentItemId},id,input);
  }
  private async configureOwned(org:string,actor:string,scope:{caseId?:string;contentItemId?:string},id:string,input:unknown){
    const data=parse(configureSchema,input);
    return this.db.$transaction(async tx=>{
      await this.snapshots.human(tx,org,actor,true);
      const found=await this.snapshots.publication(tx,org,id);
      if(scope.caseId!==undefined&&found.caseId!==scope.caseId || scope.contentItemId!==undefined&&found.contentItemId!==scope.contentItemId)throw conflict('BTTY_CONTENT_MISMATCH');
      await lockContent(tx,org,found.contentItemId);await assertContentEditable(tx,org,found.contentItemId);
      const p=await this.snapshots.publication(tx,org,id);
      if(p.kind==='COMMON'||p.archived)throw conflict(p.archived?'BTTY_PUBLICATION_ARCHIVED':'BTTY_COMMON_NOT_DELIVERABLE');
      if(p.kind==='STANDALONE' && p.platformKey===null)throw conflict('BTTY_ACCOUNT_REQUIRED');
      if(p.version!==data.expectedVersion||p.deliveryVersion!==data.expectedDeliveryVersion)throw conflict('BTTY_VERSION_CONFLICT');
      const integrationId=data.integrationId??p.integrationId;
      if (data.target.mode==='TELEGRAM' && (p.kind!=='STANDALONE' || p.platformKey!=='telegram' ||
          p.integrationId!==integrationId || data.target.recipientKey!=='telegram:'+integrationId)) throw conflict('BTTY_ACCOUNT_MISMATCH');
      if(integrationId){const c=await tx.integration.findFirst({where:{organizationId:org,id:integrationId,deletedAt:null},select:{providerIdentifier:true}});if(!c||c.providerIdentifier!==(p.kind==='MASTER'?'wordpress':p.platformKey))throw conflict('BTTY_ACCOUNT_MISMATCH');}
      if(fingerprint(p.deliveryConfig)===fingerprint(data.target)&&integrationId===p.integrationId)return p;
      const result=await tx.bttyPublication.update({where:{id},data:{integrationId,deliveryConfig:data.target,deliveryVersion:{increment:1},activeApprovalId:null,editorialStatus:'DRAFT'}});
      await this.snapshots.event(tx,org,actor,'TARGET_CONFIGURED',{previous:p.deliveryConfig,target:data.target,previousIntegrationId:p.integrationId,integrationId,deliveryVersion:result.deliveryVersion},p);return result;
    }).catch(rethrowWriteConflict);
  }
  async confirm(org:string,actor:string,input:unknown) {
    const data=parse(confirmSchema,input),envelope=this.decode(data.token,org,actor);
    if (!['SUBMIT','APPROVE','RETURN','REVOKE'].includes(envelope.input.purpose)) throw conflict('BTTY_WRONG_ACTION_ENDPOINT');
    const requestHash=fingerprint({actor,...data});
    return this.db.$transaction(async tx=>{
      await this.snapshots.human(tx,org,actor);
      const replay=await this.snapshots.receipt(tx,org,data.key,requestHash);if(replay)return replay.details;
      const view=await this.validate(tx,org,actor,envelope,envelope.input.purpose==='APPROVE'),results:any[]=[];
      await this.snapshots.human(tx,org,actor,true);
      for(const row of view.members){
        await assertContentEditable(tx,org,row.contentItemId);
        const p=await this.snapshots.publication(tx,org,row.publicationId),action=envelope.input.purpose;
        let approvalId:string|null=null;
        if (action==='APPROVE') {
          if (!row.fresh) throw conflict('BTTY_PUBLICATION_STALE');
          if (!row.snapshot.target) throw conflict('BTTY_RECIPIENT_REQUIRED');
          const approval=await tx.bttyApproval.create({data:{organizationId:org,caseId:p.caseId,publicationId:p.id,revisionId:row.snapshot.revisionId,
            snapshotHash:row.hash,snapshot:row.snapshot,actorId:actor}});approvalId=approval.id;
        }
        const status=action==='APPROVE'?'APPROVED':action==='SUBMIT'?'IN_REVIEW':action==='RETURN'?'CHANGES_REQUESTED':'DRAFT';
        await tx.bttyPublication.update({where:{id:p.id},data:{editorialStatus:status,activeApprovalId:approvalId}});
        // Review commands never create delivery intent. Losing approval cancels only pre-boundary commands.
        if (action!=='APPROVE') {
          const waiting=await tx.bttyDispatchCommand.findMany({where:{organizationId:org,publicationId:p.id,status:'READY'}});
          for (const c of waiting) {
            await tx.bttyDispatchCommand.update({where:{id:c.id},data:{status:'BLOCKED',errorCode:'APPROVAL_REMOVED',version:{increment:1}}});
            await this.snapshots.event(tx,org,actor,'COMMAND_BLOCKED',{commandId:c.id,reason:'APPROVAL_REMOVED'},p);
          }
        }
        const previousDelivery=await tx.bttyDispatchCommand.count({where:{organizationId:org,publicationId:p.id,status:{in:['SENT','UNKNOWN','MANUAL_RECORDED']}}});
        const result={publicationId:p.id,status,approvalId,previousApprovalId:p.activeApprovalId,priorDeliveryUnchanged:previousDelivery>0};results.push(result);
        await this.snapshots.event(tx,org,actor,action,{...result,note:data.note,snapshotHash:row.hash},p);
      }
      const result={purpose:envelope.input.purpose,publications:results,excluded:view.excluded};
      await this.snapshots.event(tx,org,actor,'REVIEW_BATCH',result,undefined,{key:data.key,hash:requestHash});return result;
    },{timeout:30000}).catch(rethrowWriteConflict);
  }
  async history(org:string,id:string,limit:number,offset:number) {
    await this.snapshots.publication(this.db,org,id);
    const [approvals,events]=await Promise.all([
      this.db.bttyApproval.findMany({where:{organizationId:org,publicationId:id},orderBy:{createdAt:'desc'},take:limit,skip:offset,include:{revision:{select:{number:true,title:true}}}}),
      this.db.bttyActionEvent.findMany({where:{organizationId:org,publicationId:id},orderBy:{createdAt:'desc'},take:limit,skip:offset}),
    ]);return {approvals,events};
  }
}
