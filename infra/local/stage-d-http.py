#!/usr/bin/env python3
"""Full B/C regression + actual D session API with the automatic fake worker."""
import json,runpy,time,uuid,urllib.request,urllib.error
from pathlib import Path
root=Path(__file__).resolve().parents[2]
h=runpy.run_path(str(Path(__file__).with_name('stage-c-http.py')))
req,check,call=h['req'],h['check'],h['call'];actors,tokens=h['actors'],h['tokens'];results=h['results'];cid=h['cid'];pid=h['pid'];owner=tokens['owner'];report=root/'.local/reports/stage-d'

def selected(ids):return {'kind':'SELECTED','publicationIds':ids}
def preview(purpose,ids=None,**extra):return call('/review/preview','POST',{'purpose':purpose,'selection':selected(ids) if ids else extra.pop('selection'),**extra})
def confirm(view,delivery=False,key=None):return call('/dispatch/confirm' if delivery else '/review/confirm','POST',{'token':view['token'],'key':key or str(uuid.uuid4())})
def approve(ids):
 code,v=preview('APPROVE',ids);check('approval_preview',code==201);code,r=confirm(v);check('approval_confirm',code==201);return r

def target(case,pub,version=1,delivery_version=0,mode='FAKE',recipient=None,simulation='success'):
 data={'mode':mode,'recipientKey':recipient or ('fake:'+pub),'label':'Synthetic D target'}
 if mode=='FAKE':data['simulation']=simulation
 return call(f'/cases/{case}/publications/{pub}/target','PATCH',{'expectedVersion':version,'expectedDeliveryVersion':delivery_version,'target':data})

def variant(case,key,platform='telegram',simulation='success',mode='FAKE'):
 master=call(f'/cases/{case}/master')[1]['revision']
 code,p=call(f'/cases/{case}/publications','POST',{'variantKey':key,'platformKey':platform,'formatKey':'post','sourceMasterRevisionId':master['id'],'content':{'body':'D confirmed '+key,'format':'text'}})
 check('create_'+key,code==201)
 code,_=target(case,p['id'],mode=mode,recipient=('manual:'+key) if mode=='MANUAL' else None,simulation=simulation);check('target_'+key,code==200)
 return p

def wait_command(command):
 deadline=time.monotonic()+15
 while time.monotonic()<deadline:
  code,c=call('/dispatch/'+command['id']);assert code==200
  if c['status'] not in ['READY','EXECUTING']:return c
  time.sleep(.15)
 raise RuntimeError('Fake worker did not finish in time')

def dispatch(ids,plans=None):
 code,v=preview('DISPATCH',ids,**({'plans':plans} if plans else {}));check('dispatch_preview',code==201)
 code,r=confirm(v,True);check('dispatch_confirm',code==201);return r
future=lambda year=2030:f'{year}-01-01T10:00:00Z'
try:
 master=call(f'/cases/{cid}/master')[1]
 mid=master['id']
 # C fixture is stale; a deterministic no-change attestation resolves it.
 job=call(f'/cases/{cid}/publications/{pid}/sync-jobs','POST',{'expectedVersion':6},status=201)[1]
 call(f'/cases/{cid}/publications/{pid}/sync-jobs/{job["id"]}/result','POST',{'outcome':'no_change','explanation':'Synthetic D confirmed no text change'},status=201)
 check('configure_derived',target(cid,pid,version=6)[0]==200)
 check('configure_master_without_wordpress',target(cid,mid,version=6,mode='MANUAL',recipient='wordpress:synthetic')[0]==200)
 check('send_without_approval',preview('DISPATCH',[pid])[0]==409)
 check('reader_cannot_preview_approval',call('/review/preview','POST',{'purpose':'APPROVE','selection':selected([pid])},actor='reader')[0]==403)
 check('csrf_required_for_approval',req('owner','/review/preview','POST',{'purpose':'APPROVE','selection':selected([pid])})[0]==403)
 check('real_provider_target_rejected',call(f'/cases/{cid}/publications/{pid}/target','PATCH',{'expectedVersion':6,'expectedDeliveryVersion':1,'target':{'mode':'telegram','recipientKey':'real'}})[0]==422)
 check('import_cannot_approve',call('/imports','POST',{'sourceSystem':'make','externalCaseId':'forged','sourceVersion':'1','case':{'title':'Forged'},'publications':[],'approve':True})[0]==422)
 selection={'kind':'ALL_CURRENT_CASE','caseId':cid}
 code,v=preview('SUBMIT',selection=selection);check('submit_all_current_preview',code==201);check('submit_all_current',confirm(v)[0]==201)
 code,v=preview('APPROVE',selection=selection);check('approve_all_current_exact_members',code==201 and len(v['members'])==2)
 check('approval_media_checksum_bound',any(m['snapshot']['media'] for m in v['members']))
 check('foreign_signed_view_refused',call('/review/confirm','POST',{'token':v['token'],'key':str(uuid.uuid4())},actor='foreign')[0]==409)
 key=str(uuid.uuid4());code,approved=confirm(v,key=key);check('approve_master_and_derived',code==201 and len(approved['publications'])==2)
 check('approval_replay',confirm(v,key=key)[1]==approved)
 check('approval_does_not_dispatch',call(f'/publications/{pid}/dispatches')[1]==[])
 extra=variant(cid,'d-conflict')
 code,v=preview('APPROVE',[pid,extra['id']]);assert code==201
 call(f'/cases/{cid}/publications/{extra["id"]}','PATCH',{'expectedVersion':1,'content':{'body':'Edited after view','format':'text'}},status=200)
 check('bulk_revision_conflict',confirm(v)[0]==409);approve([pid,extra['id']])
 # Schedule is separate from editorial plannedAt. Target changes invalidate it.
 command=dispatch([pid],[{'publicationId':pid,'when':'SCHEDULE','at':future(),'timeZone':'UTC'}])['commands'][0]
 check('schedule_no_immediate_effect',call('/dispatch/'+command['id'])[1]['status']=='READY')
 check('recipient_change',target(cid,pid,version=6,delivery_version=1,recipient='fake:replacement')[0]==200)
 check('queued_command_invalidated',call('/dispatch/'+command['id'])[1]['status']=='BLOCKED')
 check('approval_invalidated',call(f'/cases/{cid}/publications/{pid}')[1]['activeApprovalId'] is None)
 approve([pid]);sent=wait_command(dispatch([pid])['commands'][0])
 check('fake_success',sent['status']=='SENT' and sent['attempts'][0]['externalId'].startswith('fake:') and sent['attempts'][0]['resultSource']=='FAKE_API')
 check('duplicate_publication_refused',preview('DISPATCH',[pid])[0]==409)
 check('cancel_after_boundary_refused',call('/dispatch/'+sent['id']+'/cancel','POST',{'expectedVersion':sent['version'],'key':str(uuid.uuid4())})[0]==409)
 cmd=dispatch([extra['id']],[{'publicationId':extra['id'],'when':'SCHEDULE','at':future(),'timeZone':'UTC'}])['commands'][0]
 code,rescheduled=call('/dispatch/'+cmd['id']+'/reschedule','POST',{'expectedVersion':1,'key':str(uuid.uuid4()),'at':'2030-01-02T13:00:00+03:00','timeZone':'Europe/Moscow'})
 check('reschedule_timezone',code==201 and rescheduled['scheduledAt']=='2030-01-02T10:00:00.000Z')
 check('stale_cancel_version',call('/dispatch/'+cmd['id']+'/cancel','POST',{'expectedVersion':1,'key':str(uuid.uuid4())})[0]==409)
 check('scheduled_cancel',call('/dispatch/'+cmd['id']+'/cancel','POST',{'expectedVersion':2,'key':str(uuid.uuid4())})[1]['status']=='CANCELLED')
 cmd2=dispatch([extra['id']],[{'publicationId':extra['id'],'when':'SCHEDULE','at':future(),'timeZone':'UTC'}])['commands'][0]
 code,v=preview('REVOKE',[extra['id']]);assert code==201;check('revoke_approval',confirm(v)[0]==201)
 check('withdrawn_command_blocked',call('/dispatch/'+cmd2['id'])[1]['status']=='BLOCKED')
 code,v=preview('RETURN',[extra['id']]);assert code==201;check('return_for_changes',confirm(v)[0]==201);approve([extra['id']])
 # Canonical media participate in the immutable approval without a WordPress account.
 media_id=h['version']
 call(f'/cases/{cid}/master','PATCH',{'expectedVersion':6,'media':[{'assetVersionId':media_id,'cover':True}]},status=200)
 check('master_change_marks_stale',not call(f'/cases/{cid}/publications/{extra["id"]}')[1]['fresh'])
 check('stale_send_refused',preview('DISPATCH',[extra['id']])[0]==409)
 approve([mid]);published_at='2026-12-01T10:00:00Z'
 code,v=preview('MANUAL_RECORD',[mid],manual={'at':published_at,'timeZone':'UTC','url':'https://wordpress.btty-test.invalid/article/1'});assert code==201
 manual=confirm(v,True)[1]['commands'][0];manual=call('/dispatch/'+manual['id'])[1]
 check('manual_master_user_confirmation',manual['status']=='MANUAL_RECORDED' and manual['attempts'][0]['resultSource']=='USER_CONFIRMATION' and manual['attempts'][0]['externalId'] is None)
 partial=[variant(cid,'d-'+sim,platform,sim) for sim,platform in [('success','telegram'),('reject_once','vk'),('timeout_after','ok')]]
 approve([p['id'] for p in partial]);batch=dispatch([p['id'] for p in partial]);outcomes={c['publicationId']:wait_command(c) for c in batch['commands']}
 check('partial_bulk_independent', [outcomes[p['id']]['status'] for p in partial]==['SENT','FAILED_SAFE','UNKNOWN'])
 failed=outcomes[partial[1]['id']]
 code,retried=call('/dispatch/'+failed['id']+'/retry','POST',{'expectedVersion':failed['version'],'key':str(uuid.uuid4()),'at':future(),'timeZone':'UTC'})
 check('explicit_safe_retry',code==201 and retried['status']=='READY')
 # Bring only this explicit retry due; the worker executes it once.
 soon=time.time()+4
 at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(soon))
 retried=call('/dispatch/'+failed['id']+'/reschedule','POST',{'expectedVersion':retried['version'],'key':str(uuid.uuid4()),'at':at,'timeZone':'UTC'},status=201)[1]
 retry_sent=wait_command(retried);check('safe_retry_two_attempts_one_success',retry_sent['status']=='SENT' and len(retry_sent['attempts'])==2)
 unknown=outcomes[partial[2]['id']]
 check('unknown_result_and_no_blind_retry',unknown['requiresReconciliation'] and unknown['attempts'][0]['retryStatus']=='RECONCILE_REQUIRED' and call('/dispatch/'+unknown['id']+'/retry','POST',{'expectedVersion':unknown['version'],'key':str(uuid.uuid4()),'at':future(),'timeZone':'UTC'})[0]==409)
 check('unknown_duplicate_refused',preview('DISPATCH',[partial[2]['id']])[0]==409)
 dzen=variant(cid,'manual-dzen','dzen',mode='MANUAL');approve([dzen['id']]);code,v=preview('MANUAL_RECORD',[dzen['id']],manual={'at':published_at,'timeZone':'UTC','url':'https://dzen.btty-test.invalid/article/1'});assert code==201
 check('manual_platform_without_api',confirm(v,True)[1]['commands'][0]['status']=='MANUAL_RECORDED')
 # A future-dated case kit remains READY across the final restart.
 code,kit=req('owner','/cases','POST',{'title':'D future kit','master':{'body':'Kit master','format':'text'}},owner,str(uuid.uuid4()));check('kit_case_created',code==201)
 km=call(f'/cases/{kit["id"]}/master')[1]
 check('kit_master_manual_target',target(kit['id'],km['id'],mode='MANUAL',recipient='wordpress:kit')[0]==200)
 members=[variant(kit['id'],'kit-'+platform,platform) for platform in ['telegram','instagram','tiktok']]
 scope={'kind':'ALL_CURRENT_CASE','caseId':kit['id']};code,v=preview('APPROVE',selection=scope);assert code==201
 members.append(variant(kit['id'],'kit-max','max'));check('bulk_membership_conflict',confirm(v)[0]==409)
 code,v=preview('APPROVE',selection=scope);assert code==201;check('kit_approve_all_current',confirm(v)[0]==201)
 plans=[{'publicationId':p['id'],'when':'SCHEDULE','at':f'2030-02-0{i+1}T10:00:00Z','timeZone':'UTC'} for i,p in enumerate(members)]
 code,v=preview('DISPATCH',selection=scope,plans=plans);check('kit_excludes_manual_explicitly',code==201 and len(v['members'])==4 and any(x['publicationId']==km['id'] for x in v['excluded']))
 code,kit_commands=confirm(v,True);check('kit_independent_commands',code==201 and len(kit_commands['commands'])==4 and len({c['scheduledAt'] for c in kit_commands['commands']})==4)
 check('foreign_command_hidden',call('/dispatch/'+sent['id'],actor='foreign')[0]==404)
 check('foreign_review_history_hidden',call('/publications/'+pid+'/review-history',actor='foreign')[0]==404)
 code,hist=call('/publications/'+pid+'/review-history');check('approval_history_retained',code==200 and len(hist['approvals'])>=3)
 # Signed requests from native API keys cannot become human approvals.
 state=json.loads((root/'.local/reports/first-local-run/smoke-state.json').read_text())
 raw=urllib.request.Request(h['h']['origin']+'/api/btty/v1/review/preview',data=json.dumps({'purpose':'APPROVE','selection':selected([pid])}).encode(),headers={'Content-Type':'application/json','Authorization':state['apiKey']})
 try:r=urllib.request.urlopen(raw,timeout=30)
 except urllib.error.HTTPError as error:r=error
 check('api_key_cannot_approve',r.code in [401,403])
 # Native Postiz now/schedule remain blocked even though BTTY approvals exist.
 for mode in ['now','schedule']:
  headers={'Cookie':'auth='+actors['owner']['token']+'; showorg='+actors['owner']['orgId'],'Content-Type':'application/json'}
  raw=urllib.request.Request(h['h']['origin']+'/api/posts',data=json.dumps({'type':mode}).encode(),headers=headers)
  try:r=urllib.request.urlopen(raw,timeout=30)
  except urllib.error.HTTPError as error:r=error
  check('native_guard_with_btty_approval_'+mode,r.code==403 and json.load(r).get('code')=='BTTY_PUBLISHING_DISABLED')
 (report/'persistence-proof.json').write_text(json.dumps({'organizationId':actors['owner']['orgId'],'caseId':cid,'publicationId':pid,'sentCommandId':sent['id'],'sentRevisionId':sent['revisionId'],'manualCommandId':manual['id'],'unknownCommandId':unknown['id'],'retryCommandId':retry_sent['id'],'scheduledCommands':[c['id'] for c in kit_commands['commands']],'kitCaseId':kit['id']}))
finally:
 (report/'http-tests.json').write_text(json.dumps(results,indent=2)+'\n')
