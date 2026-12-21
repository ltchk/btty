#!/usr/bin/env python3
"""Stage 4: isolated verified Stage 3 restore, source tests, no working apply."""
import argparse,hashlib,json,re,runpy,secrets,subprocess,time
from pathlib import Path
BASE=runpy.run_path(str(Path(__file__).with_name('universal-stage-2.py')))
ROOT=BASE['ROOT'];REPORT=ROOT/'.local/reports/universal-stage-4';REPORT.mkdir(parents=True,exist_ok=True)
STATE=REPORT/'state.json';SCHEMA=BASE['SCHEMA'];APP=BASE['APP']
def run(cmd,data=None,include_stderr=False):
 p=subprocess.run(cmd,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=600)
 if p.returncode:
  (REPORT/'last-error.log').write_bytes(p.stderr+p.stdout)
  raise RuntimeError('Stage 4 check failed; inspect private .local/reports/universal-stage-4/last-error.log')
 return p.stdout+(p.stderr if include_stderr else b'')
def save(s):STATE.write_text(json.dumps(s,indent=2)+'\n')
def load():
 s=json.loads(STATE.read_text());BASE['assert_isolated'](s)
 assert re.fullmatch(r'stage4_[a-z0-9_]+',s['database'])
 return s
def pg(s,sql,database=None):
 database=database or s['database'];assert re.fullmatch(r'(stage4_[a-z0-9_]+|stage3_restore_[a-f0-9]+)',database)
 BASE['assert_isolated'](s)
 return run(['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d',database],sql.encode()).decode().strip()
def snapshot(s,database=None):return json.loads(pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text(),database))
def start(s):
 run(['docker','start',s['container']]);BASE['assert_isolated'](s)
 for _ in range(60):
  p=subprocess.run(['docker','exec',s['container'],'pg_isready','-U','stage2'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  if p.returncode==0:return
  time.sleep(1)
 raise RuntimeError('Isolated database did not start')
def tool(s,command,extra=(),media=False):
 BASE['assert_isolated'](s)
 cmd=['docker','run','--rm','--pull=never','--network','container:'+s['container'],'--cpus','1.5','--memory','1536m','-e','NODE_OPTIONS=--max-old-space-size=1000','-e','DATABASE_URL=postgresql://stage2@127.0.0.1:5432/'+s['database'],'-v',str(ROOT)+':/btty-source:ro','-v',str(REPORT)+':/stage4-report']
 if media:
  cmd+=['-e','UPLOAD_DIRECTORY=/uploads','-e','BTTY_ASSET_DIRECTORY=/btty-assets','--mount','type=volume,source='+s['mediaVolume']+',target=/uploads','--mount','type=volume,source='+s['assetVolume']+',target=/btty-assets']
 return run(cmd+list(extra)+['--entrypoint','sh',APP,'-c',command],include_stderr=True)
def prepare():
 assert not STATE.exists(),'Retain the existing copy/state'
 old=json.loads((ROOT/'.local/reports/universal-stage-3/state.json').read_text());start(old)
 proof=json.loads((ROOT/'.local/reports/universal-stage-3/preservation.json').read_text());source=ROOT/'.local/reports/universal-stage-3/final-forward.dump'
 assert hashlib.sha256(source.read_bytes()).hexdigest()==proof['copyDumpSha256']
 s={'container':old['container'],'database':'stage4_'+secrets.token_hex(5),'mediaVolume':old['mediaVolume'],'assetVolume':old['assetVolume']}
 run(['docker','exec',s['container'],'createdb','-U','stage2',s['database']])
 run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d',s['database'],'--no-owner','--no-acl','--exit-on-error'],source.read_bytes())
 baseline=snapshot(s);assert baseline==snapshot(s,proof['restoredDatabase'])
 s['baselineSnapshot']=baseline;s['restoreVerified']=True;s['sourceDumpSha256']=proof['copyDumpSha256'];save(s)
 print('Stage 3 backup restored and verified on isolated Stage 4 copy',flush=True)
def checks(kind,groups=''):
 s=load();assert s.get('restoreVerified')
 if s.get('stopped'):start(s);s['stopped']=False;save(s)
 extra=['-e','JWT_SECRET=stage4-session-fixture-only','-e','FRONTEND_URL=http://stage4.btty.invalid']
 if groups:extra+=['-e','STAGE4_GROUP='+groups]
 if kind=='types':extra+=['-e','STAGE4_TYPE_ONLY=1']
 script='universal-stage-4-api.sh' if kind=='http' else 'universal-stage-4-types.sh'
 log=tool(s,'sh /btty-source/infra/local/'+script,extra,media=kind=='http')
 (REPORT/(kind+'-last.log')).write_bytes(log);print('Stage 4 '+kind+' passed',flush=True)
def finish():
 s=load();assert s.get('restoreVerified')
 (REPORT/'final-article-regression.log').write_bytes(tool(s,'sh /btty-source/infra/local/universal-stage-4-api.sh',['-e','JWT_SECRET=stage4-session-fixture-only','-e','FRONTEND_URL=http://stage4.btty.invalid','-e','STAGE4_GROUP=^ARTICLE master'],media=True))
 (REPORT/'http-article-final.json').write_bytes((REPORT/'http.json').read_bytes())
 metadata=ROOT/Path(SCHEMA).parent
 (REPORT/'startup-gate.log').write_bytes(tool(s,'node /app/infra/local/migrate.cjs',['-v',str(metadata)+':/app/'+str(Path(SCHEMA).parent)+':ro']))
 before=snapshot(s);dump=run(['docker','exec',s['container'],'pg_dump','-U','stage2','-d',s['database'],'--no-owner','--no-acl','-Fc']);previous=REPORT/'final-forward.dump'
 if previous.exists():
  checkpoint=REPORT/('forward-checkpoint-'+hashlib.sha256(previous.read_bytes()).hexdigest()[:12]+'.dump')
  if not checkpoint.exists():checkpoint.write_bytes(previous.read_bytes())
 previous.write_bytes(dump);target='stage4_restore_'+secrets.token_hex(4)
 run(['docker','exec',s['container'],'createdb','-U','stage2',target]);run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d',target,'--no-owner','--no-acl','--exit-on-error'],dump)
 assert snapshot(s,target)==before
 db=BASE['db'];old=json.loads((ROOT/'.local/reports/universal-stage-2/state.json').read_text());db.backup_dir=Path(old['backup']);db.REPORT=REPORT;db.APP_IMAGE=APP;original=db.load()
 working=db.snapshot('btty');assert working==original['snapshot'],'Working DB differs; never overwrite user changes'
 assert db.media_inventory('btty-dev_uploads')==original['media'];assert db.media_inventory('btty-dev_btty-assets')==original['privateMedia']
 db.run(db.COMPOSE+['exec','-T','app','/app/node_modules/.bin/prisma','migrate','diff','--from-schema-datasource','/app/'+SCHEMA,'--to-schema-datamodel','/app/'+SCHEMA,'--exit-code'])
 result={'workingTablesUnchanged':len(working),'workingRowsUnchanged':sum(x['rows'] for x in working.values()),'workingMediaUnchanged':len(original['media'])+len(original['privateMedia']),'workingSchemaUnchanged':True,'copyRestoreTables':len(before),'copyDumpSha256':hashlib.sha256(dump).hexdigest(),'restoredDatabase':target,'startupGatePassed':True}
 (REPORT/'preservation.json').write_text(json.dumps(result,indent=2)+'\n');run(['docker','stop',s['container']]);s['stopped']=True;save(s)
 print('Final restore/startup and working data/media/schema preservation passed; isolated PG stopped',flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['prepare','contracts','types','http','finish']);p.add_argument('--groups',default='');a=p.parse_args()
 if a.action in ['contracts','types','http']:checks(a.action,a.groups)
 else:globals()[a.action]()
