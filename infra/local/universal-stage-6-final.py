#!/usr/bin/env python3
"""Read-only final data/source/runtime checks against working14007."""
import hashlib, http.cookiejar, json, runpy, subprocess, urllib.error, urllib.request
from pathlib import Path
BASE=runpy.run_path(str(Path(__file__).with_name('universal-stage-6-runtime.py')))
ROOT=BASE['ROOT'];REPORT=BASE['REPORT'];db=BASE['db'];run=BASE['run'];s=BASE['load']()
assert s.get('workingDeployed')
db.REPORT=REPORT;db.APP_IMAGE=BASE['BASE']['OLD'];db.backup_dir=Path(s['backup']);manifest=db.load()
expected=s.get('readFixSnapshot') or manifest['snapshot']
projection=db.snapshot('btty') if s.get('readFixSnapshot') else json.loads(db.pg('btty',BASE['projection_sql'](s['columns'])))
changed=[t for t,v in expected.items() if projection.get(t)!=v]
preservation='working-postreadfix-preservation.json' if s.get('readFixSnapshot') else 'working-poststart-preservation.json'
(REPORT/preservation).write_text(json.dumps({'reference':'pre-readfix' if s.get('readFixSnapshot') else 'pre-migration','tables':len(expected),'rows':sum(x['rows'] for x in expected.values()),'allReferenceTableFingerprintsMatch':not changed,'changedTables':changed},indent=2)+'\n')
assert not changed,'Post-start old data changed; investigate private table list without overwriting'
assert db.media_inventory('btty-dev_uploads')==manifest['media'] and db.media_inventory('btty-dev_btty-assets')==manifest['privateMedia']
paths=run(['git','ls-files','-z']).decode().split('\0')
prefixes=('libraries/','apps/backend/','apps/orchestrator/','apps/frontend/src/','apps/frontend/public/')
suffixes=('.ts','.tsx','.js','.cjs','.mjs','.json','.prisma','.sql','.toml','.css','.scss','.svg','.woff','.woff2')
files={p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths if p and p.startswith(prefixes) and p.endswith(suffixes) and '/dist/' not in p and (ROOT/p).is_file()}
for p in ['package.json','pnpm-lock.yaml','tsconfig.base.json','apps/frontend/next.config.js','infra/local/migrate.cjs','infra/local/entrypoint.sh','infra/local/ecosystem.config.cjs','infra/local/healthcheck.cjs']:
    files[p]=hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
script="""const fs=require('fs'),crypto=require('crypto');const expected=JSON.parse(fs.readFileSync(0,'utf8'));const changed=[];for(const [p,h]of Object.entries(expected)){try{if(crypto.createHash('sha256').update(fs.readFileSync('/app/'+p)).digest('hex')!==h)changed.push(p);}catch{changed.push(p);}}console.log(JSON.stringify({files:Object.keys(expected).length,changed}));"""
source=json.loads(run(['docker','exec','-i','btty-dev-app-1','node','-e',script],json.dumps(files).encode()))
(REPORT/'runtime-sources.json').write_text(json.dumps(source,indent=2)+'\n');assert not source['changed'],'Runtime source mismatch'
containers=json.loads(run(['docker','inspect',*[f'btty-dev-{x}-1' for x in ['app','gateway','postgres','redis','temporal-db','elasticsearch','temporal']]]))
assert len(containers)==7 and all(x['State']['Health']['Status']=='healthy' for x in containers)
app=next(x for x in containers if x['Name']=='/btty-dev-app-1')
assert app['Image']==s['imageId']
assert set(app['NetworkSettings']['Networks'])=={'btty-dev_btty'}
assert json.loads(run(['docker','network','inspect','btty-dev_btty']))[0]['Internal']
assert not any('BTTY_STAGE6_ISOLATED=' in e for e in app['Config']['Env'])
assert not any('preview.cjs' in str(app['Config']) or 'overlay.cjs' in str(app['Config']) for _ in [0])
gateway=next(x for x in containers if x['Name']=='/btty-dev-gateway-1')
assert gateway['NetworkSettings']['Ports']['5000/tcp']==[{'HostIp':'127.0.0.1','HostPort':'14007'}]
credentials=json.loads((ROOT/'.secrets/local-admin.json').read_text())
jar=http.cookiejar.CookieJar();http=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar));origin='http://127.0.0.1:14007'
def request(path,body=None,headers=None):
    h={'Content-Type':'application/json','Origin':origin};h.update(headers or {})
    with http.open(urllib.request.Request(origin+'/api'+path,data=json.dumps(body).encode() if body is not None else None,headers=h),timeout=60) as response:return json.loads(response.read())
request('/auth/login',{'email':credentials['email'],'password':credentials['password'],'provider':'LOCAL'})
assert any(c.name=='auth' for c in jar)
assert request('/btty/v1/session')['csrfToken']
profile=request('/user/self');orgs=request('/user/organizations')
summary=[]
for org in orgs:
    headers={'showorg':org['id']};home=request('/btty/v1/home',headers=headers);catalog=request('/btty/v1/catalog/materials?limit=100',headers=headers)
    for rows in [home['materials'],catalog['rows']]:
        assert len({r['id'] for r in rows})==len(rows)
        assert all(isinstance(r['platforms'],list) and isinstance(r['photos'],list) for r in rows)
    request('/btty/v1/calendar',headers=headers)
    for card in catalog['rows']:
        content=request('/btty/v1/content/'+card['id'],headers=headers)
        if content['type']=='ARTICLE':
            request('/btty/v1/cases/'+content['caseId']+'/master',headers=headers)
    summary.append({'materials':catalog['total'],'homeCards':len(home['materials'])})
proof={'sourceFilesMatch':source['files'],'servicesHealthy':7,'imageId':s['imageId'],'normalOwnerLogin':True,'projectReads':summary,'oldRowsPreservedBeforeLogin':sum(x['rows'] for x in manifest['snapshot'].values()),'mediaFilesPreserved':len(manifest['media'])+len(manifest['privateMedia']),'workingNetworkInternal':True,'loopbackOnly':True,'testIssuerAbsent':True}
(REPORT/'working-final.json').write_text(json.dumps(proof,indent=2)+'\n')
print('Working final checks: '+str(source['files'])+' source hashes,7 healthy, normal owner login, '+str(len(summary))+' projects, original957 rows and17 media files preserved; no fixture issuer or external egress')
