#!/usr/bin/env python3
"""Manage only retained stage-5 acceptance containers. Never recreate 14007."""
import argparse,fcntl,json,os,secrets,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];REPORT=ROOT/'.local/reports/universal-stage-5';STATE=REPORT/'state.json'
def run(args):return subprocess.run(args,check=True,timeout=2400)
def load():
 s=json.loads(STATE.read_text());assert s['restoreVerified'] and s['preview'].startswith('btty-universal-stage5-')
 return s

def gateway(s):
 if s.get('gateway'):return
 name=s['preview']+'-gateway';network=s['network']+'-ui'
 config=REPORT/'gateway.conf';config.write_text('events {}\nhttp { server { listen 5000; client_max_body_size 100m; location / { proxy_pass http://'+s['preview']+':5000; proxy_set_header Host $http_host; proxy_set_header X-Forwarded-Proto $scheme; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; } } }')
 for cmd in [['docker','network','create','--label','btty.stage=universal-5',network],['docker','create','--name',name,'--label','btty.stage=universal-5','--network',network,'--memory','128m','--cpus','0.25','-p','127.0.0.1:14037:5000','-v',str(config)+':/stage5-gateway.conf:ro','--entrypoint','nginx','btty/postiz-local:editorial-home-1','-c','/stage5-gateway.conf','-g','daemon off;'],['docker','network','connect',s['network'],name],['docker','start',name]]:run(cmd)
 s.update(gateway=name,uiNetwork=network);STATE.write_text(json.dumps(s,indent=2))

def create():
 s=load();assert not s.get('runtimeCreated'),'Keep retained runtime/cache'
 config=(ROOT/'infra/local/nginx.conf').read_text();a=config.index('            # The same stylesheet');b=config.index('            proxy_http_version',a);config=config[:a]+config[b:]
 config=config.replace('        location /api/ {','        location = /preview { proxy_pass http://localhost:3000/preview$is_args$args; proxy_set_header Host $http_host; }\n        location /api/ {');(REPORT/'nginx.conf').write_text(config)
 env=REPORT/'preview.env';assert not env.exists(),'Keep existing private environment'
 env.write_text('\n'.join(['DATABASE_URL=postgresql://stage2@stage5-pg:5432/'+s['database'],'JWT_SECRET='+secrets.token_hex(32),'FRONTEND_URL=http://localhost:14037','NEXT_PUBLIC_BACKEND_URL=http://localhost:14037/api','BACKEND_INTERNAL_URL=http://127.0.0.1:3000','UPLOAD_DIRECTORY=/uploads','BTTY_ASSET_DIRECTORY=/btty-assets','STORAGE_PROVIDER=local','NOT_SECURED=1','NODE_OPTIONS=--max-old-space-size=900'])+'\n');os.chmod(env,0o600)
 cmd=['docker','run','-d','--pull=never','--name',s['preview'],'--label','btty.stage=universal-5','--network',s['network'],'--cpus','3','--memory','4g','--env-file',str(env)]
 for source,target in [(REPORT,'/stage5-report'),(REPORT/'nginx.conf','/stage5-nginx.conf'),(ROOT/'infra/local/universal-stage-5-start.sh','/stage5-start.sh'),(ROOT/'infra/local/universal-stage-5-preview.cjs','/app/infra/local/universal-stage-5-preview.cjs'),(ROOT/'infra/local/universal-stage-5-overlay.cjs','/app/infra/local/universal-stage-5-overlay.cjs'),(ROOT/'libraries/btty/src','/app/libraries/btty/src'),(ROOT/'apps/backend/src/btty','/app/apps/backend/src/btty'),(ROOT/'libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.ts','/app/libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.ts')]:
  cmd+=['-v',str(source)+':'+target+('' if target=='/stage5-report' else ':ro')]
 cmd+=['-v',s['mediaVolume']+':/uploads','-v',s['assetVolume']+':/btty-assets','--entrypoint','tail','btty/postiz-local:universal-stage-5-base','-f','/dev/null'];run(cmd)
 s['runtimeCreated']=True;STATE.write_text(json.dumps(s,indent=2));gateway(s)
def types():
 s=load();run(['docker','exec','-w','/app','-e','NODE_OPTIONS=--max-old-space-size=2300',s['preview'],'node_modules/.bin/tsc','--project','apps/frontend/tsconfig.json','--noEmit'])
 run(['docker','exec','-w','/app','-e','NODE_OPTIONS=--max-old-space-size=1000',s['preview'],'node_modules/.bin/tsc','--project','libraries/btty/tsconfig.stage3.json'])
def build():
 s=load();run(['docker','update','--memory','4g','--cpus','3',s['preview']]);assert not any(n.startswith('btty-dev-') for n in subprocess.check_output(['docker','ps','--format','{{.Names}}']).decode().splitlines()),'Working stack must be stopped during source build'
 run(['docker','exec','-w','/app/apps/frontend','-e','NODE_OPTIONS=--max-old-space-size=3072','-e','BTTY_LOCAL_BUILD_NO_SOURCEMAPS=1',s['preview'],'/app/node_modules/.bin/next','build'])
 s['frontendBuilt']=True;STATE.write_text(json.dumps(s,indent=2))
def ready():
 import urllib.request,urllib.error,http.client
 class NoRedirect(urllib.request.HTTPRedirectHandler):
  def redirect_request(self,*args):return None
 client=urllib.request.build_opener(NoRedirect())
 for attempt in range(90):
  try:
   response=client.open('http://localhost:14037/preview',timeout=2);status=response.status;response.close()
  except urllib.error.HTTPError as error:status=error.code;error.close()
  except (urllib.error.URLError,TimeoutError,http.client.RemoteDisconnected,ConnectionError):status=0
  if status==302:return
  time.sleep(1)
 raise RuntimeError('Acceptance preview did not become ready on localhost:14037')
def start():
 s=load();assert s.get('frontendBuilt')
 # Owner-authorized public-site metadata reads, only in retained acceptance.
 # No new published ports and no change to the internal PostgreSQL network.
 network=s['network']+'-ui'
 info=json.loads(subprocess.check_output(['docker','inspect',s['preview']]))[0]
 if network not in info['NetworkSettings']['Networks'] or not info['NetworkSettings']['Networks'][network].get('IPAddress'):
  ui=json.loads(subprocess.check_output(['docker','network','inspect',network]))[0]
  assert not ui['Internal'] and s.get('gateway')==s['preview']+'-gateway'
  # The retained preview already owns a dormant 127.0.0.1:14037 binding;
  # an external network activates it. Retire only its acceptance gateway so
  # the same port can be served directly, without recreating either container.
  assert info['HostConfig']['PortBindings']['5000/tcp']==[{'HostIp':'127.0.0.1','HostPort':'14037'}]
  gateway_info=json.loads(subprocess.check_output(['docker','inspect',s['gateway']]))[0]
  if gateway_info['State']['Running']:run(['docker','stop',s['gateway']])
  if network in info['NetworkSettings']['Networks']:run(['docker','network','disconnect',network,s['preview']])
  run(['docker','network','connect',network,s['preview']])
  s['directPreviewPort']=True;STATE.write_text(json.dumps(s,indent=2))
 build_id=subprocess.check_output(['docker','exec',s['preview'],'cat','/app/apps/frontend/.next/BUILD_ID'],text=True,timeout=10).strip()
 probe=['docker','exec',s['preview'],'node','-e',"fetch('http://127.0.0.1:4200/no-picture.jpg',{signal:AbortSignal.timeout(2000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
 # A readiness retry must not spawn a second frontend/nginx or kill the first
 # API through the old supervisor's trap. Reuse only the identical live build.
 if s.get('runtimeBuildId')==build_id:
  # Docker exec/node startup can exceed six seconds while the working stack
  # warms up. Retry readiness without launching duplicate runtime supervisors.
  for _ in range(6):
   try:
    if subprocess.run(probe,capture_output=True,timeout=20).returncode==0:
     ready();print('Acceptance preview already runs this build; no duplicate processes');return
   except subprocess.TimeoutExpired:pass
   time.sleep(2)
  raise RuntimeError('Same-build runtime is already started; readiness is delayed. Refusing duplicate processes.')
 run(['docker','update','--memory','2g','--cpus','1.5',s['preview']])
 run(['docker','exec','-d',s['preview'],'sh','-c','sh /stage5-start.sh > /stage5-report/runtime.log 2>&1'])
 # Stamp the launched build before probing: a transient disconnect must not
 # cause another supervisor/frontend to be started on a subsequent attempt.
 s['runtimeBuildId']=build_id;STATE.write_text(json.dumps(s,indent=2))
 if not s.get('directPreviewPort'):run(['docker','exec',s['gateway'],'nginx','-s','reload','-c','/stage5-gateway.conf'])
 ready()
 for _ in range(45):
  try:
   if subprocess.run(probe,capture_output=True,timeout=20).returncode==0:break
  except subprocess.TimeoutExpired:pass
  time.sleep(1)
 else:raise RuntimeError('Preview frontend did not become ready')
 s['runtimeBuildId']=build_id;STATE.write_text(json.dumps(s,indent=2))
 print('Acceptance entry: http://localhost:14037/preview')
def restore_working():
 rows=json.loads((REPORT/'working-containers.json').read_text());info={c['Name'].lstrip('/'):c for c in rows}
 for name in ['btty-dev-postgres-1','btty-dev-temporal-db-1','btty-dev-redis-1','btty-dev-elasticsearch-1','btty-dev-temporal-1','btty-dev-app-1','btty-dev-gateway-1']:
  old=info[name];current=json.loads(subprocess.check_output(['docker','inspect',old['Id']]))[0];assert current['Image']==old['Image'] and current['Id']==old['Id'];run(['docker','start',old['Id']])
  for attempt in range(600):
   health=json.loads(subprocess.check_output(['docker','inspect',old['Id']]))[0]['State'].get('Health',{}).get('Status')
   if health in [None,'healthy']:break
   if health=='unhealthy':raise RuntimeError('Previous service is unhealthy: '+name)
   time.sleep(1)
  else:raise RuntimeError('Previous service startup timed out: '+name)
 print('Previous seven working containers/images started unchanged; no migration/recreation')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('action',choices=['create','types','build','start','ready','restore_working']);a=p.parse_args()
 if a.action=='start':
  with (REPORT/'runtime-start.lock').open('a') as lock:
   fcntl.flock(lock,fcntl.LOCK_EX);start()
 else:globals()[a.action]()
