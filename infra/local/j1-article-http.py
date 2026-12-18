#!/usr/bin/env python3
"""J1.3 article roundtrip/CAS checks: only new demos after verified backup."""
import json,subprocess,urllib.request,urllib.error,urllib.parse,uuid
from pathlib import Path
root=Path(__file__).resolve().parents[2]
backup=json.loads((root/'.local/reports/j1-3/backup.json').read_text())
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
 key=str(uuid.uuid4());payload={'title':'Демо API J1.3 · Статья и фокус','address':'Вымышленный участок J1.3'}
 (root/'.local/reports/j1-3/api-request.json').write_text(json.dumps({'key':key,'payload':payload},indent=2))
 code,c=req('/cases','POST',payload,csrf=tokens['owner'],key=key);check('create_new_demo',code==201)
 cid=c['id'];path='/cases/'+cid
 (root/'.local/reports/j1-3/api-demo.json').write_text(json.dumps({'caseId':cid,'key':key},indent=2))
 master=req(path+'/master')[1];check('master_without_channel',master['version']==1)
 long='Длинная статья на русском языке. '*2000
 body='<h2>Работы</h2><p><strong>Факт</strong> <em>уход</em> <a href="https://example.invalid">Источник</a></p><ol start="3"><li>Осмотр</li><li>Уборка</li></ol><p>'+long+'</p>'
 code,m2=req(path+'/master','PATCH',{'expectedVersion':1,'title':'Санитарный уход за липой','body':body,'format':'html','media':[]},csrf=tokens['owner']);check('rich_long_save',code==200 and m2['version']==2 and long in m2['revision']['body'])
 check('rich_structure_preserved',all(x in m2['revision']['body'] for x in ['<h2>','<strong>','<em>','<ol start="3">','href="https://example.invalid"']))
 derived={'variantKey':'j1-3-telegram','platformKey':'telegram','formatKey':'post','sourceMasterRevisionId':m2['revision']['id'],'content':{'title':'Учебный пост','body':'Осмотр и уход за липой.','format':'text'}}
 code,d=req(path+'/publications','POST',derived,csrf=tokens['owner']);check('derived_from_exact_master',code==201 and d['fresh'])
 dpath=path+'/publications/'+d['id']
 edited=body+'<p>Добавлена информация о вывозе ветвей.</p>'
 code,m3=req(path+'/master','PATCH',{'expectedVersion':2,'body':edited},csrf=tokens['owner']);check('master_new_revision',code==200 and m3['version']==3)
 check('derived_marked_stale',not req(dpath)[1]['fresh'])
 check('derived_content_not_overwritten',req(dpath)[1]['revision']['body']==derived['content']['body'])
 check('parallel_save_rejected',req(path+'/master','PATCH',{'expectedVersion':2,'body':'forged'},csrf=tokens['owner'])[0]==409)
 check('head_survives_conflict',req(path+'/master')[1]['revision']['id']==m3['revision']['id'])
 check('reader_write_denied',req(path+'/master','PATCH',{'expectedVersion':3,'body':'forged'},actor='reader',csrf=tokens['reader'])[0]==403)
 check('foreign_master_hidden',req(path+'/master',actor='reader',org=actors['otherOrgId'])[0]==404)
 check('csrf_required',req(path+'/master','PATCH',{'expectedVersion':3,'body':'forged'})[0]==403)
 check('stale_restore_denied',req(path+'/master/restore','POST',{'expectedVersion':2,'revisionNumber':2},csrf=tokens['owner'])[0]==409)
 code,m4=req(path+'/master/restore','POST',{'expectedVersion':3,'revisionNumber':2},csrf=tokens['owner']);check('restore_appends',code==201 and m4['version']==4 and m4['revision']['id']!=m2['revision']['id'] and m4['revision']['body']==m2['revision']['body'])
 history=req(path+'/master/history')[1];check('history_retained',len(history)==4 and {x['id'] for x in history}>={m2['revision']['id'],m3['revision']['id'],m4['revision']['id']})
 check('restoration_origin',history[0]['origin']=='RESTORE' and history[0]['restoredFromRevisionId']==m2['revision']['id'])
 check('no_implicit_dispatch',req('/publications/'+master['id']+'/dispatches')[1]==[] and req('/publications/'+d['id']+'/dispatches')[1]==[])
 (root/'.local/reports/j1-3/api-demo.json').write_text(json.dumps({'caseId':cid,'masterId':master['id'],'key':key,'version':m4['version'],'derivedId':d['id']},indent=2))
finally:
 (root/'.local/reports/j1-3/http-checks.json').write_text(json.dumps(results,indent=2))
 print(json.dumps({'passed':sum(x['passed'] for x in results),'total':len(results)}))
