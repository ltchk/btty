#!/usr/bin/env python3
"""J1.2 controlled CRUD tests: only new demo objects, after verified backup."""
import json,subprocess,urllib.request,urllib.error,urllib.parse,uuid
from pathlib import Path
root=Path(__file__).resolve().parents[2]
backup=json.loads((root/'.local/reports/j1-2/backup.json').read_text())
manifest=json.loads((root/backup['directory']/'manifest.json').read_text())
assert backup['verified'] and manifest['restore']['schemaMatches']
env=dict(s.split('=',1) for s in (root/'.secrets/dev.env').read_text().splitlines() if s and not s.startswith('#'))
origin=env['BTTY_ORIGIN'].rstrip('/');assert origin.startswith('http://127.0.0.1:')
proof=json.loads((root/'.local/reports/stage-d/persistence-proof.json').read_text())
compose=['docker','compose','-p','btty-dev','--env-file','.secrets/dev.env','-f','compose.yaml','-f','compose.local.yaml']
script=r"""
const {PrismaClient}=require('@prisma/client'),{sign}=require('jsonwebtoken');const p=new PrismaClient();
(async()=>{const orgId=%s;const rows=await p.userOrganization.findMany({where:{organizationId:orgId}});
const owner=rows.find(x=>x.role==='SUPERADMIN'),reader=rows.find(x=>x.role==='USER');
if(!owner||!reader)throw Error('Missing accepted fixtures');const other=await p.userOrganization.findFirst({where:{userId:reader.userId,organizationId:{not:orgId}}});
process.stdout.write(JSON.stringify({owner:{orgId,token:sign({id:owner.userId},process.env.JWT_SECRET,{expiresIn:'15m'})},reader:{orgId,token:sign({id:reader.userId},process.env.JWT_SECRET,{expiresIn:'15m'})},otherOrgId:other.organizationId}));
})().finally(()=>p.$disconnect()).catch(()=>process.exitCode=1);
"""%json.dumps(proof['organizationId'])
r=subprocess.run(compose+['exec','-T','app','node','-'],input=script,capture_output=True,text=True,timeout=30)
if r.returncode:raise SystemExit('Existing private fixture lookup failed')
actors=json.loads(r.stdout)
def req(path,method='GET',body=None,actor='owner',org=None,csrf=None,key=None):
 a=actors[actor];headers={'Content-Type':'application/json','Origin':origin,'Cookie':'auth='+a['token']+'; showorg='+(org or a['orgId'])}
 if csrf:headers['X-BTTY-CSRF']=csrf
 if key:headers['Idempotency-Key']=key
 data=None if body is None else json.dumps(body).encode()
 try:res=urllib.request.urlopen(urllib.request.Request(origin+'/api/btty/v1'+path,data=data,method=method,headers=headers),timeout=30)
 except urllib.error.HTTPError as error:res=error
 try:value=json.loads(res.read())
 except ValueError:value=None
 return res.code,value
results=[]
def check(name,passed):
 results.append({'check':name,'passed':bool(passed)})
 if not passed:raise RuntimeError(name)
try:
 tokens={a:req('/session',actor=a)[1]['csrfToken'] for a in ['owner','reader']}
 key=str(uuid.uuid4());payload={'title':'Демо API J1.2 · Липа','address':'Вымышленный участок API','workDate':'2026-12-18'}
 (root/'.local/reports/j1-2/api-demo-request.json').write_text(json.dumps({'key':key,'payload':payload},indent=2))
 code,c=req('/cases','POST',payload,csrf=tokens['owner'],key=key);check('create_case',code==201 and c['id'])
 cid=c['id'];path='/cases/'+cid
 (root/'.local/reports/j1-2/api-demo.json').write_text(json.dumps({'caseId':cid,'key':key},indent=2))
 check('deduplicated_create',req('/cases','POST',payload,csrf=tokens['owner'],key=key)[1]['id']==cid)
 master=req(path+'/master')[1];check('canonical_article_without_channel',master['kind']=='MASTER' and master['revision']['number']==1)
 check('initial_card_history',len(req(path+'/history')[1])==1)
 update={'expectedVersion':c['version'],'title':'Демо API J1.2 · Липа, уточнение','address':'Вымышленный адрес, версия 2','sourceDescription':'Демонстрационное обследование и уход.','sourceMaterials':[{'kind':'drive','url':'https://drive.google.com/file/d/btty-demo-source','label':'Демонстрационный источник','sourceId':'btty-demo-source'}]}
 code,changed=req(path,'PATCH',update,csrf=tokens['owner']);check('edit_card',code==200 and changed['version']==2)
 check('source_provenance',changed['sourceMaterials'][0]['sourceId']=='btty-demo-source')
 check('parallel_card_conflict',req(path,'PATCH',update,csrf=tokens['owner'])[0]==409)
 check('conflict_preserves_server_head',req(path)[1]['title']==update['title'])
 check('reader_write_denied',req(path,'PATCH',{'expectedVersion':2,'title':'forged'},actor='reader',csrf=tokens['reader'])[0]==403)
 check('foreign_card_hidden',req(path,actor='reader',org=actors['otherOrgId'])[0]==404)
 check('csrf_required',req(path,'PATCH',{'expectedVersion':2,'title':'forged'})[0]==403)
 code,restored=req(path+'/restore','POST',{'expectedVersion':2,'revisionNumber':1},csrf=tokens['owner']);check('restore_appends',code==201 and restored['version']==3 and restored['title']==payload['title'])
 check('history_retained',len(req(path+'/history')[1])==3)
 check('card_edit_does_not_change_master',req(path+'/master')[1]['revision']['id']==master['revision']['id'])
 check('catalog_search',any(x['id']==cid for x in req('/catalog/cases?q='+urllib.parse.quote(payload['title']))[1]['rows']))
 check('catalog_pagination',len(req('/catalog/cases?limit=1&offset=0')[1]['rows'])==1)
 check('catalog_org_override_rejected',req('/catalog/cases?organizationId='+actors['otherOrgId'])[0]==422)
 check('server_sort',req('/catalog/cases?sort=title&direction=asc')[0]==200)
 check('no_derived_or_dispatch_created',len(req(path+'/workbench')[1]['publications'])==1)
 (root/'.local/reports/j1-2/api-demo.json').write_text(json.dumps({'caseId':cid,'masterId':master['id'],'key':key},indent=2))
finally:
 (root/'.local/reports/j1-2/http-checks.json').write_text(json.dumps(results,indent=2))
 print(json.dumps({'passed':sum(x['passed'] for x in results),'total':len(results)}))
