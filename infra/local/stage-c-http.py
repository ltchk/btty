#!/usr/bin/env python3
"""Synthetic C API acceptance; reuses the established B auth/CSRF harness."""
import json
from pathlib import Path
import runpy
import subprocess
import uuid
h=runpy.run_path(str(Path(__file__).with_name('stage-b-http.py')))
req,check,actors,tokens=h['req'],h['check'],h['actors'],h['tokens']
results=h['results'];root=h['root'];report=root/'.local/reports/stage-c'
owner=tokens['owner']; cid=h['cid']; master=req('owner',f'/cases/{cid}/master')[1]['revision']

def call(path,method='GET',body=None,actor='owner',status=None):
    code,value=req(actor,path,method,body,tokens[actor])
    if status is not None: check(path+' '+method,code==status)
    return code,value

try:
    check('editorial_session_required',req('owner','/platforms',cookie=False)[0] in [401,403])
    check('import_session_required',req('owner','/imports','POST',{},cookie=False)[0] in [401,403])
    code,catalog=call('/platforms');check('seven_editorial_platforms',code==200 and len(catalog)==7)
    base=f'/cases/{cid}/publications'
    data={'variantKey':'http-telegram','platformKey':'telegram','formatKey':'post','sourceMasterRevisionId':master['id'],'content':{'body':'Synthetic derived','format':'text'}}
    code,pub=call(base,'POST',data,status=201);pid=pub['id'];p=f'{base}/{pid}'
    check('no_channel_dependency',pub['revision']['sourceMasterRevisionId']==master['id'] and pub['fresh'])
    check('duplicate_create',call(base,'POST',data)[1]['id']==pid)
    code,other=call(base,'POST',{**data,'variantKey':'http-video','formatKey':'short_video'},status=201);check('second_format_independent',other['id']!=pid)
    for field in ['state','approve','send','integrationId','organizationId','editorialStatus','syncStatus','publishDate','postId']:
        check('reject_derived_authority_'+field,call(base,'POST',{**data,field:'forged'})[0]==422)
    check('foreign_derived',call(p,actor='foreign')[0]==404)
    check('reader_derived_write',call(p,'PATCH',{'expectedVersion':1,'content':{'body':'forged'}},actor='reader')[0]==403)
    check('non_ascii_csrf_refused',req('owner',p,'PATCH',{'expectedVersion':1,'content':{'body':'forged'}},csrf='é'*64)[0]==403)
    code,edited=call(p,'PATCH',{'expectedVersion':1,'content':{'body':'Manual correction','format':'text'}},status=200)
    check('manual_origin_tracked',edited['revision']['manualChanges']['protected'] and edited['version']==2)
    code,restored=call(p+'/restore','POST',{'expectedVersion':2,'revisionNumber':1},status=201)
    check('derived_restore_appends',restored['version']==3 and restored['revision']['origin']=='RESTORE')
    call(f'/cases/{cid}/master','PATCH',{'expectedVersion':3,'body':'New master fact'},status=200)
    check('master_marks_derived_stale',not call(p)[1]['fresh'])
    code,job=call(p+'/sync-jobs','POST',{'expectedVersion':3},status=201)
    check('sync_context_full',job['context']['previousMaster'] and job['context']['targetMaster'] and job['context']['manualChanges']['protected'] and job['context']['rules']['prompt'])
    check('durable_context_read',call(p+'/sync-jobs/'+job['id'])[1]['context']['targetMaster']['id']==job['context']['targetMaster']['id'])
    check('foreign_context_read',call(p+'/sync-jobs/'+job['id'],actor='foreign')[0]==404)
    check('sync_start_dedup',call(p+'/sync-jobs','POST',{'expectedVersion':3})[1]['id']==job['id'])
    code,result=call(p+'/sync-jobs/'+job['id']+'/result','POST',{'outcome':'changed','content':{'body':'AI test proposal','format':'text'},'explanation':'Fake data; no AI request'},status=201)
    check('proposal_does_not_overwrite_manual',result['status']=='CONFLICT' and call(p)[1]['version']==3)
    history=call(p+'/history')[1];check('incoming_revision_history',history[0]['disposition']=='INCOMING' and history[0]['origin']=='SYNC')
    # Explicit human restore of a proposal appends a working revision, preserving proposal/history.
    accepted=call(p+'/restore','POST',{'expectedVersion':3,'revisionNumber':history[0]['number']},status=201)[1]
    check('restore_incoming_uses_allocator',accepted['version']==5 and accepted['editorialStatus']=='DRAFT')
    job=call(p+'/sync-jobs','POST',{'expectedVersion':5},status=201)[1]
    before=len(call(p+'/history')[1])
    call(p+'/sync-jobs/'+job['id']+'/result','POST',{'outcome':'no_change','explanation':'Verified against current master'},status=201)
    check('no_change_attestation',call(p)[1]['fresh'] and len(call(p+'/history')[1])==before)
    call(f'/cases/{cid}/master','PATCH',{'expectedVersion':4,'body':'Intermediate master fact'},status=200)
    job=call(p+'/sync-jobs','POST',{'expectedVersion':5},status=201)[1]
    call(f'/cases/{cid}/master','PATCH',{'expectedVersion':5,'body':'Newest master fact'},status=200)
    result=call(p+'/sync-jobs/'+job['id']+'/result','POST',{'outcome':'no_change','explanation':'Late result'},status=201)[1]
    check('late_result_never_certifies_freshness',result['status']=='STALE' and not call(p)[1]['fresh'])
    check('foreign_sync_result',call(p+'/sync-jobs/'+job['id']+'/result','POST',{'outcome':'no_change','explanation':'forged'},actor='foreign')[0]==404)
    # Bytes originate from a synthetic local file, not any external URL/service.
    script=r"""
const {PrismaClient}=require('@prisma/client'),fs=require('fs'),crypto=require('crypto');const db=new PrismaClient();
(async()=>{const name=crypto.randomUUID()+'.png';fs.writeFileSync('/uploads/'+name,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=','base64'));const m=await db.media.create({data:{organizationId:ORG,name,path:'/uploads/'+name}});process.stdout.write(JSON.stringify({id:m.id}));})().catch(()=>process.exitCode=1).finally(()=>db.$disconnect());
""".replace('ORG',json.dumps(actors['owner']['orgId']))
    r=subprocess.run(h['compose']+['exec','-T','app','node','-'],input=script,text=True,capture_output=True,timeout=60)
    assert r.returncode==0,'Private media fixture failed'
    media=json.loads(r.stdout)
    a=call(f'/cases/{cid}/assets','POST',{'mediaId':media['id'],'externalId':'http-photo','expectedVersion':0},status=201)[1]
    version=a['revision']['id']
    code,bytes_=call(f'/cases/{cid}/asset-versions/{version}/download');check('authorized_media_download',code==200 and isinstance(bytes_,bytes) and bytes_[:4]==b'\x89PNG')
    check('foreign_media_download',call(f'/cases/{cid}/asset-versions/{version}/download',actor='foreign')[0]==404)
    call(p,'PATCH',{'expectedVersion':5,'content':{'body':'Media draft','media':[{'assetVersionId':version,'cover':True}]}},status=200)
    check('media_link_history',call(p)[1]['revision']['fullContent']['media'][0]['assetVersionId']==version)
    call(f'/cases/{cid}/assets/{a["id"]}/archive','POST',{'expectedVersion':1},status=201)
    check('archive_preserves_download',call(f'/cases/{cid}/asset-versions/{version}/download')[0]==200)
    payload={'sourceSystem':'make','externalCaseId':str(uuid.uuid4()),'sourceVersion':'1','case':{'title':'HTTP import','master':{'body':'Master imported'}},'publications':[{'externalId':'tg-1','variantKey':'tg','platformKey':'telegram','formatKey':'post','content':{'body':'Imported derived'}}]}
    receipt=call('/imports','POST',payload,status=201)[1]
    check('import_replay',call('/imports','POST',payload)[1]['id']==receipt['id'])
    check('import_payload_conflict',call('/imports','POST',{**payload,'case':{'title':'Different'}})[0]==409)
    check('no_send_endpoint',call(p+'/send','POST',{})[0]==404)
    code,missing_link=call(p+'/postiz-link')
    check('postiz_link_absent_without_connection',code==200 and missing_link in [None,b''])
    check('publication_list',any(x['id']==pid for x in call(base)[1]))
    check('asset_list_and_history',any(x['id']==a['id'] and len(x['versions'])==1 for x in call(f'/cases/{cid}/assets')[1]))
    audit=call(p+'/sync-jobs')[1]
    check('compact_sync_audit',len(audit)==3 and all('context' not in x for x in audit))
    check('missing_native_post_link_rejected',call(p+'/postiz-link','POST',{'expectedVersion':6,'postId':'absent-synthetic'})[0]==422)
    check('foreign_post_link_rejected',call(p+'/postiz-link','POST',{'expectedVersion':6,'postId':'absent-synthetic'},actor='foreign')[0]==404)
    # Persist only noncredential identity/hash for restart checks.
    current=call(p)[1]
    (report/'persistence-proof.json').write_text(json.dumps({'caseId':cid,'publicationId':pid,'version':current['version'],'hash':current['revision']['contentHash'],'assetVersionId':version,'sha256':a['revision']['sha256']}))
finally:
    (report/'http-tests.json').write_text(json.dumps(results,indent=2)+'\n')
