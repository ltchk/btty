#!/usr/bin/env python3
"""Reproducible Stage 3 checks: isolated restored PostgreSQL only, no live apply."""
import argparse,hashlib,json,re,runpy,secrets,subprocess,time
from pathlib import Path
BASE=runpy.run_path(str(Path(__file__).with_name('universal-stage-2.py')))
ROOT=BASE['ROOT'];REPORT=ROOT/'.local/reports/universal-stage-3';REPORT.mkdir(parents=True,exist_ok=True)
STATE=REPORT/'state.json';SCHEMA=BASE['SCHEMA'];APP=BASE['APP']
def run(cmd,data=None):
 p=subprocess.run(cmd,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=600)
 if p.returncode:
  (REPORT/'last-error.log').write_bytes(p.stderr+p.stdout)
  raise RuntimeError('Stage 3 check failed; inspect private .local/reports/universal-stage-3/last-error.log')
 return p.stdout
def load():
 s=json.loads(STATE.read_text());BASE['assert_isolated'](s)
 assert re.fullmatch(r'stage3(?:_[a-z0-9_]+)?',s['database'])
 return s
def save(s):STATE.write_text(json.dumps(s,indent=2)+'\n')
def pg(s,sql,database=None):
 database=database or s['database'];assert re.fullmatch(r'(stage3(?:_[a-z0-9_]+)?|final_restore)',database)
 BASE['assert_isolated'](s)
 return run(['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d',database],sql.encode()).decode().strip()
def snapshot(s,database=None):return json.loads(pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text(),database))
def tool(s,command,extra=(),media=False):
 BASE['assert_isolated'](s)
 cmd=['docker','run','--rm','--pull=never','--network','container:'+s['container'],'--cpus','1.5','--memory','1536m','-e','NODE_OPTIONS=--max-old-space-size=1000','-e','DATABASE_URL=postgresql://stage2@127.0.0.1:5432/'+s['database'],'-v',str(ROOT)+':/btty-source:ro','-v',str(REPORT)+':/stage3-report']
 if media:
  cmd+=['-e','UPLOAD_DIRECTORY=/uploads','-e','BTTY_ASSET_DIRECTORY=/btty-assets','--mount','type=volume,source='+s['mediaVolume']+',target=/uploads','--mount','type=volume,source='+s['assetVolume']+',target=/btty-assets']
 return run(cmd+list(extra)+['--entrypoint','sh',APP,'-c',command])
def prepare():
 assert not STATE.exists(),'Existing copy retained; use it, do not overwrite state'
 old=json.loads((ROOT/'.local/reports/universal-stage-2/state.json').read_text());run(['docker','start',old['container']]);BASE['assert_isolated'](old)
 s={'container':old['container'],'database':'stage3_'+secrets.token_hex(5),'mediaVolume':old['uploads.tar'],'assetVolume':old['private-media.tar']}
 for _ in range(60):
  p=subprocess.run(['docker','exec',s['container'],'pg_isready','-U','stage2'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  if p.returncode==0:break
  time.sleep(1)
 run(['docker','exec',s['container'],'createdb','-U','stage2',s['database']])
 source=ROOT/'.local/reports/universal-stage-2/final-forward.dump'
 run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d',s['database'],'--no-owner','--no-acl','--exit-on-error'],source.read_bytes())
 assert snapshot(s)==snapshot(s,'final_restore')
 s['baselineSnapshot']=snapshot(s);s['sourceDumpSha256']=hashlib.sha256(source.read_bytes()).hexdigest();save(s)
 (REPORT/'schema-before.prisma').write_bytes(run(['git','show','86796bd:'+SCHEMA]))
 print('Restored copy verified; no working DB connection',flush=True)
def migrate():
 s=load()
 # Compare old column projections, including immutable snapshots and status.
 columns=json.loads(pg(s,"SELECT json_object_agg(t,cols) FROM (SELECT table_name t,json_agg(column_name ORDER BY ordinal_position) cols FROM information_schema.columns WHERE table_schema='public' AND table_name<>'_prisma_migrations' GROUP BY table_name) q;"))
 def original():
  result={}
  for table,names in columns.items():
   quote=lambda v:'"'+v.replace('"','""')+'"'
   sql="SELECT json_build_object('rows',count(*),'hash',md5(coalesce(string_agg(h,'' ORDER BY h),''))) FROM (SELECT md5(row_to_json(r)::text) h FROM (SELECT "+','.join(map(quote,names))+' FROM '+quote(table)+') r) q;'
   result[table]=json.loads(pg(s,sql))
  return result
 before=original()
 log=tool(s,'cd /app && node_modules/.bin/prisma migrate deploy --schema /btty-source/'+SCHEMA+' && node_modules/.bin/prisma migrate diff --from-schema-datasource /btty-source/'+SCHEMA+' --to-schema-datamodel /btty-source/'+SCHEMA+' --exit-code')
 (REPORT/'migration-verified.log').write_bytes(log);assert original()==before
 s['migrationVerified']=True;save(s);print('Migration verified on isolated copy: unchanged old columns, drift=0',flush=True)
def contracts(type_only=False):
 s=load();extra=['-e','STAGE3_TYPE_ONLY=1'] if type_only else []
 log=tool(s,'sh /btty-source/infra/local/universal-stage-3-types.sh',extra)
 (REPORT/('types-last.log' if type_only else 'contracts-last.log')).write_bytes(log)
 print('Targeted types passed' if type_only else 'Targeted types and affected contract tests passed',flush=True)
def http(groups):
 s=load();assert s.get('migrationVerified')
 if s.get('stopped'):
  run(['docker','start',s['container']]);s['stopped']=False;save(s)
  for _ in range(60):
   ready=subprocess.run(['docker','exec',s['container'],'pg_isready','-U','stage2'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
   if ready.returncode==0:break
   time.sleep(1)
 extra=['-e','JWT_SECRET=stage3-session-fixture-only','-e','FRONTEND_URL=http://stage3.btty.invalid']
 if groups:extra+=['-e','STAGE3_GROUP='+groups]
 log=tool(s,'sh /btty-source/infra/local/universal-stage-3-api.sh',extra,media=True)
 (REPORT/'http-last.log').write_bytes(log);print('Isolated HTTP checks passed',flush=True)
def finish():
 s=load();assert s.get('migrationVerified')
 # Check exact migration history and schema using the unchanged startup gate.
 metadata=ROOT/Path(SCHEMA).parent
 log=tool(s,'node /app/infra/local/migrate.cjs',['-v',str(metadata)+':/app/'+str(Path(SCHEMA).parent)+':ro'])
 (REPORT/'startup-gate.log').write_bytes(log)
 before=snapshot(s);dump=run(['docker','exec',s['container'],'pg_dump','-U','stage2','-d',s['database'],'--no-owner','--no-acl','-Fc']);previous=REPORT/'final-forward.dump'
 if previous.exists():
  preserved=REPORT/('forward-checkpoint-'+hashlib.sha256(previous.read_bytes()).hexdigest()[:12]+'.dump')
  if not preserved.exists():preserved.write_bytes(previous.read_bytes())
 previous.write_bytes(dump)
 target='stage3_restore_'+secrets.token_hex(4);run(['docker','exec',s['container'],'createdb','-U','stage2',target]);run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d',target,'--no-owner','--no-acl','--exit-on-error'],dump)
 assert snapshot(s,target)==before
 db=BASE['db'];stage2=json.loads((ROOT/'.local/reports/universal-stage-2/state.json').read_text());db.backup_dir=Path(stage2['backup']);db.REPORT=REPORT;db.APP_IMAGE=APP;original=db.load()
 working=db.snapshot('btty');assert working==original['snapshot'],'Working DB differs: do not overwrite user changes'
 assert db.media_inventory('btty-dev_uploads')==original['media'];assert db.media_inventory('btty-dev_btty-assets')==original['privateMedia']
 # Compare working DB to the schema actually shipped in the unchanged image.
 runtime_schema='/app/'+SCHEMA
 db.run(db.COMPOSE+['exec','-T','app','/app/node_modules/.bin/prisma','migrate','diff','--from-schema-datasource',runtime_schema,'--to-schema-datamodel',runtime_schema,'--exit-code'])
 result={'workingTablesUnchanged':len(working),'workingRowsUnchanged':sum(x['rows'] for x in working.values()),'workingMediaUnchanged':len(original['media'])+len(original['privateMedia']),'workingSchemaUnchanged':True,'copyRestoreTables':len(before),'copyDumpSha256':hashlib.sha256(dump).hexdigest(),'restoredDatabase':target,'startupGatePassed':True}
 (REPORT/'preservation.json').write_text(json.dumps(result,indent=2)+'\n');run(['docker','stop',s['container']]);s['stopped']=True;save(s);print('Forward restore and working data/media/schema preservation passed; isolated PG stopped, all volumes retained',flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['prepare','migrate','contracts','types','http','finish']);p.add_argument('--groups',default='');a=p.parse_args()
 if a.action=='http':http(a.groups)
 elif a.action in ['contracts','types']:contracts(a.action=='types')
 else:globals()[a.action]()
