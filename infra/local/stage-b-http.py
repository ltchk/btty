#!/usr/bin/env python3
"""Synthetic session/CSRF/tenant integration tests against the real local API."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import subprocess
import urllib.request
import urllib.error
import uuid

root = Path(__file__).resolve().parents[2]
report = root / '.local/reports/stage-b'
env = dict(line.split('=', 1) for line in (root / '.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'))
origin = env['BTTY_ORIGIN'].rstrip('/')
assert origin.startswith('http://127.0.0.1:')
compose = ['docker','compose','-p','btty-dev','--env-file','.secrets/dev.env','-f','compose.yaml','-f','compose.local.yaml']
# Test users have no usable password. Tokens are local private fixtures and are
# never printed, committed or sent anywhere except this loopback origin.
script = r"""
const {PrismaClient}=require('@prisma/client'),{sign}=require('jsonwebtoken'),crypto=require('crypto');const p=new PrismaClient();
(async()=>{const result={};for(const [name,role] of [['owner','SUPERADMIN'],['reader','USER'],['foreign','SUPERADMIN']]){
const org=await p.organization.create({data:{name:'BTTY HTTP synthetic '+name}});
const user=await p.user.create({data:{email:crypto.randomUUID()+'@btty-test.invalid',providerName:'LOCAL',timezone:0}});
await p.userOrganization.create({data:{userId:user.id,organizationId:org.id,role}});
result[name]={orgId:org.id,userId:user.id,token:sign({id:user.id},process.env.JWT_SECRET,{expiresIn:'1h'})};
}await p.userOrganization.create({data:{userId:result.reader.userId,organizationId:result.owner.orgId,role:'USER'}});
process.stdout.write(JSON.stringify(result));})().catch(()=>{process.exitCode=1}).finally(()=>p.$disconnect());
"""
r = subprocess.run(compose + ['exec','-T','app','node','-'], input=script, text=True, capture_output=True, timeout=60)
if r.returncode: raise RuntimeError('Private fixture setup failed')
actors = json.loads(r.stdout)
results = []

def req(actor, path, method='GET', value=None, csrf=None, key=None, request_origin=origin, cookie=True):
    headers = {'Content-Type':'application/json'}
    if cookie:
        headers['Cookie'] = 'auth='+actors[actor]['token']+'; showorg='+actors[actor]['orgId']
    if request_origin: headers['Origin'] = request_origin
    if csrf: headers['X-BTTY-CSRF'] = csrf
    if key: headers['Idempotency-Key'] = key
    raw = None if value is None else json.dumps(value).encode()
    try: response=urllib.request.urlopen(urllib.request.Request(origin+'/api/btty/v1'+path,data=raw,method=method,headers=headers),timeout=30)
    except urllib.error.HTTPError as error: response=error
    body=response.read()
    try: body=json.loads(body)
    except ValueError: pass
    return response.code,body

def check(name, passed):
    results.append({'check':name,'passed':bool(passed)})
    print(name+': '+('PASS' if passed else 'FAIL'),flush=True)
    if not passed: raise RuntimeError(name)

try:
    code,_=req('owner','/cases',cookie=False);check('session_required',code in [401,403])
    tokens={}
    for actor in actors:
        code,body=req(actor,'/session');check('session_'+actor,code==200);tokens[actor]=body['csrfToken']
    payload={'title':'HTTP synthetic case','workDate':'2026-12-10','sourceDescription':'Confirmed source',
             'sourceMaterials':[{'kind':'drive','url':'https://docs.google.com/document/d/HTTP-synthetic/edit?usp=sharing'}],
             'master':{'title':'Main article','body':'<p>Confirmed fact.</p>','format':'html'}}
    key=str(uuid.uuid4())
    check('csrf_required',req('owner','/cases','POST',payload,key=key)[0]==403)
    check('foreign_origin_rejected',req('owner','/cases','POST',payload,csrf=tokens['owner'],key=key,request_origin='https://evil.invalid')[0]==403)
    code,case=req('owner','/cases','POST',payload,tokens['owner'],key);check('case_and_master_create',code==201)
    cid=case['id']
    code,replay=req('owner','/cases','POST',payload,tokens['owner'],key);check('idempotent_replay',code==201 and replay['id']==cid)
    check('idempotency_conflict',req('owner','/cases','POST',{'title':'different'},tokens['owner'],key)[0]==409)
    for field in ['organizationId','state','approval','publishAt']:
        check('reject_directive_'+field,req('owner','/cases','POST',{**payload,field:'forged'},tokens['owner'],str(uuid.uuid4()))[0]==422)
    check('unknown_format_rejected',req('owner',f'/cases/{cid}/master','PATCH',{'expectedVersion':1,'format':'executable'},tokens['owner'])[0]==422)
    code,master=req('owner',f'/cases/{cid}/master');check('master_without_channel',code==200 and master['kind']=='MASTER' and master['version']==1)
    code,listing=req('owner','/cases');check('list_cases',code==200 and any(x['id']==cid for x in listing))
    for suffix in ['', '/history','/master','/master/history']:
        check('foreign_read_'+(suffix or 'case'),req('foreign',f'/cases/{cid}'+suffix)[0]==404)
    check('foreign_write',req('foreign',f'/cases/{cid}/master','PATCH',{'expectedVersion':1,'body':'forged'},tokens['foreign'])[0]==404)
    # Reader joins owner's workspace: read is allowed, writes and stale-CSRF reuse are not.
    actors['reader']['orgId']=actors['owner']['orgId']
    code,body=req('reader','/session');check('reader_workspace_session',code==200);tokens['reader']=body['csrfToken']
    check('reader_can_read',req('reader',f'/cases/{cid}')[0]==200)
    check('reader_cannot_edit',req('reader',f'/cases/{cid}/master','PATCH',{'expectedVersion':1,'body':'forged'},tokens['reader'])[0]==403)
    check('csrf_is_session_bound',req('owner',f'/cases/{cid}/master','PATCH',{'expectedVersion':1,'body':'forged'},tokens['reader'])[0]==403)
    check('missing_version_rejected',req('owner',f'/cases/{cid}/master','PATCH',{'body':'forged'},tokens['owner'])[0]==422)
    check('save_sync_not_faked',req('owner',f'/cases/{cid}/master','PATCH',{'expectedVersion':1,'sync':True},tokens['owner'])[0]==422)
    with ThreadPoolExecutor(max_workers=2) as pool:
        saves=list(pool.map(lambda text:req('owner',f'/cases/{cid}/master','PATCH',{'expectedVersion':1,'body':text},tokens['owner']),['Revision A','Revision B']))
    check('concurrent_master_one_winner',sorted(x[0] for x in saves)==[200,409])
    code,restored=req('owner',f'/cases/{cid}/master/restore','POST',{'expectedVersion':2,'revisionNumber':1},tokens['owner'])
    check('restore_new_revision',code==201 and restored['version']==3 and restored['revision']['origin']=='RESTORE')
    check('case_version_independent',req('owner',f'/cases/{cid}')[1]['version']==1)
    code,edited=req('owner',f'/cases/{cid}','PATCH',{'expectedVersion':1,'title':'Edited card'},tokens['owner']);check('edit_card',code==200 and edited['version']==2)
    check('stale_card_rejected',req('owner',f'/cases/{cid}','PATCH',{'expectedVersion':1,'title':'stale'},tokens['owner'])[0]==409)
    code,restored_card=req('owner',f'/cases/{cid}/restore','POST',{'expectedVersion':2,'revisionNumber':1},tokens['owner']);check('restore_card',code==201 and restored_card['version']==3)
    code,history=req('owner',f'/cases/{cid}/history');check('card_history',code==200 and len(history)==3)
    code,history=req('owner',f'/cases/{cid}/master/history');check('master_history',code==200 and len(history)==3)
    # Persist only non-credential IDs/hashes for the post-restart check.
    (report/'persistence-proof.json').write_text(json.dumps({'caseId':cid,'caseVersion':3,'masterVersion':3,'masterHash':restored['revision']['contentHash']}))
finally:
    (report/'http-tests.json').write_text(json.dumps(results,indent=2)+'\n')
