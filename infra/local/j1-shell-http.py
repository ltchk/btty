#!/usr/bin/env python3
"""Read/denial-only J1 shell checks using existing local fixtures; no DB writes."""
import json, subprocess, urllib.request, urllib.error
from pathlib import Path
root = Path(__file__).resolve().parents[2]
env = dict(line.split('=', 1) for line in (root/'.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'))
origin = env['BTTY_ORIGIN'].rstrip('/')
assert origin.startswith('http://127.0.0.1:')
proof = json.loads((root/'.local/reports/stage-d/persistence-proof.json').read_text())
compose = ['docker','compose','-p','btty-dev','--env-file','.secrets/dev.env','-f','compose.yaml','-f','compose.local.yaml']
# Only query existing memberships and sign short-lived local test cookies.
script = r"""
const {PrismaClient}=require('@prisma/client'),{sign}=require('jsonwebtoken');const p=new PrismaClient();
(async()=>{const orgId=%s;const rows=await p.userOrganization.findMany({where:{organizationId:orgId}});
const owner=rows.find(x=>x.role==='SUPERADMIN'),reader=rows.find(x=>x.role==='USER');
if(!owner||!reader)throw Error('Missing accepted fixtures');
const other=await p.userOrganization.findFirst({where:{userId:reader.userId,organizationId:{not:orgId}}});
if(!other)throw Error('Missing second accepted workspace');
process.stdout.write(JSON.stringify({owner:{orgId,token:sign({id:owner.userId},process.env.JWT_SECRET,{expiresIn:'15m'})},reader:{orgId,token:sign({id:reader.userId},process.env.JWT_SECRET,{expiresIn:'15m'})},otherOrgId:other.organizationId}));
})().finally(()=>p.$disconnect()).catch(()=>process.exitCode=1);
""" % json.dumps(proof['organizationId'])
r = subprocess.run(compose+['exec','-T','app','node','-'],input=script,text=True,capture_output=True,timeout=30)
if r.returncode: raise SystemExit('Existing private fixture lookup failed; details withheld')
actors = json.loads(r.stdout)
def req(path, method='GET', value=None, actor='owner', org=None, csrf=None, auth=True):
    a=actors[actor]; headers={'Content-Type':'application/json','Origin':origin}
    if auth: headers['Cookie']='auth='+a['token']+'; showorg='+(org or a['orgId'])
    if csrf: headers['X-BTTY-CSRF']=csrf
    data=None if value is None else json.dumps(value).encode()
    try: response=urllib.request.urlopen(urllib.request.Request(origin+'/api'+path,data=data,method=method,headers=headers),timeout=30)
    except urllib.error.HTTPError as error: response=error
    raw=response.read()
    try: data=json.loads(raw)
    except ValueError: data=None
    return response.code,data
results=[]
def check(name, passed):
    results.append({'check':name,'passed':bool(passed)})
    if not passed: raise RuntimeError(name)
try:
    check('session_required',req('/btty/v1/workspace',auth=False)[0] in [401,403])
    check('owner_workspace',req('/btty/v1/workspace')[0]==200)
    check('reader_workspace',req('/btty/v1/workspace',actor='reader')[0]==200)
    path='/btty/v1/cases/'+proof['caseId']+'/workbench'
    before=req(path)[1]
    check('existing_case_preserved',before and len(before['publications'])>=7)
    check('foreign_workspace_case_hidden',req(path,actor='reader',org=actors['otherOrgId'])[0]==404)
    check('native_change_org_contract',req('/user/change-org','POST',{'id':actors['otherOrgId']},actor='reader')[0]==200)
    check('second_workspace_authorized',req('/btty/v1/workspace',actor='reader',org=actors['otherOrgId'])[0]==200)
    check('forged_workspace_rejected',req('/btty/v1/workspace',actor='reader',org='00000000-0000-4000-8000-000000000000')[0] in [401,403])
    code,session=req('/btty/v1/session',actor='reader')
    check('reader_role_preserved',code==200 and session['role']=='USER')
    check('reader_review_write_denied',req('/btty/v1/review/preview','POST',{},actor='reader',csrf=session['csrfToken'])[0]==403)
    check('csrf_required',req('/btty/v1/review/preview','POST',{})[0]==403)
    for mode in ['now','schedule']:
        code,data=req('/posts','POST',{'type':mode})
        check('native_'+mode+'_fail_closed',code==403 and data.get('code')=='BTTY_PUBLISHING_DISABLED')
    check('read_checks_did_not_change_case',req(path)[1]==before)
finally:
    report=root/'.local/reports/j1-1';report.mkdir(parents=True,exist_ok=True)
    (report/'http-checks.json').write_text(json.dumps(results,indent=2)+'\n')
    print(json.dumps({'passed':sum(x['passed'] for x in results),'total':len(results)}))
