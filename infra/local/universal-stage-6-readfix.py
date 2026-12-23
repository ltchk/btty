#!/usr/bin/env python3
"""Bounded read-timeout regression on the isolated copy; no schema/data migration."""
import argparse, http.cookiejar, json, os, runpy, signal, subprocess, time, urllib.error, urllib.request
from pathlib import Path
BASE=runpy.run_path(str(Path(__file__).with_name('universal-stage-6-runtime.py')))
ROOT=BASE['ROOT'];REPORT=BASE['REPORT'];db=BASE['db'];run=BASE['run'];load=BASE['load'];save=BASE['save'];compose=BASE['test_compose'];pg=BASE['test_pg']
CANDIDATE='btty/postiz-local:universal-stage-6-readfix'
os.umask(0o077)
def prepare():
 s=load();assert s.get('workingDeployed') and not s.get('readFixSnapshot')
 run(db.COMPOSE+['stop','gateway','app'])
 s['readFixSnapshot']=db.snapshot('btty');save(s)
 run(db.COMPOSE+['stop'])
 print('Current107-table working snapshot captured; working services stopped for backend-only build; all data retained',flush=True)
def test():
 s=load();assert s.get('readFixSnapshot')
 env=ROOT/'.secrets/universal-stage-6-test.env'
 lines=[l for l in env.read_text().splitlines() if not l.startswith('BTTY_STAGE6_IMAGE=')]
 env.write_text('\n'.join(lines)+'\nBTTY_STAGE6_IMAGE='+CANDIDATE+'\n')
 (REPORT/'readfix-bootstrap.log').write_bytes(run(compose(s)+['up','-d','--pull','never','--no-build','--wait','--wait-timeout','600']))
 fixtures=json.loads((REPORT/'fixtures.json').read_text());credentials=json.loads((ROOT/'.secrets/local-admin.json').read_text());origin='http://127.0.0.1:14047'
 def client(email,org):
  opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
  def request(path,body=None):
   req=urllib.request.Request(origin+'/api'+path,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json','Origin':origin,'showorg':org})
   try:r=opener.open(req,timeout=30)
   except urllib.error.HTTPError as e:r=e
   text=r.read()
   try:value=json.loads(text)
   except ValueError:value=None
   return r.code,value
  assert request('/auth/login',{'email':email,'password':credentials['password'],'provider':'LOCAL'})[0] in (200,201)
  return request
 actor=client(fixtures['actor']['email'],fixtures['org']);foreign=client(fixtures['actor']['email'],fixtures['foreign']);reader=client(fixtures['reader']['email'],fixtures['org'])
 status,baseline=actor('/btty/v1/catalog/materials?limit=100');assert status==200 and baseline['rows']
 assert foreign('/btty/v1/catalog/materials')[1]['total']==0
 before=json.loads(pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text()))
 with (REPORT/'readfix-lock.log').open('wb') as log:
  locker=subprocess.Popen(compose(s)+['exec','-T','postgres','psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','btty','-d','stage6_acceptance','-c','BEGIN; LOCK TABLE btty_content_items IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(8); COMMIT;'],stdout=log,stderr=log)
  for _ in range(30):
   held=pg(s,"SELECT EXISTS(SELECT 1 FROM pg_locks WHERE relation='btty_content_items'::regclass AND mode='AccessExclusiveLock' AND granted);")
   if held=='t':break
   if locker.poll() is not None:raise RuntimeError('Lock ended before regression request')
   time.sleep(.05)
  else:raise RuntimeError('Controlled lock not observed')
  start=time.monotonic();status,delayed=actor('/btty/v1/catalog/materials?limit=100');elapsed=time.monotonic()-start
  assert locker.wait(timeout=15)==0
 assert status==200 and 5<elapsed<15,(status,elapsed)
 assert delayed==baseline,'Read snapshot changed under contention'
 assert reader('/btty/v1/catalog/materials')[0]==200
 assert foreign('/btty/v1/catalog/materials')[1]['total']==0
 after=json.loads(pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text()));assert after==before,'Read regression wrote data'
 result={'heldTableSeconds':8,'requestSeconds':round(elapsed,3),'status':status,'exceedsPreviousFiveSecondBudget':True,'sameSnapshot':True,'allTablesUnchanged':len(before),'readerAllowed':True,'foreignProjectEmpty':True,'noWriterChanges':True,'candidateImage':run(['docker','image','inspect',CANDIDATE,'--format','{{.Id}}']).decode().strip()}
 (REPORT/'readfix-regression.json').write_text(json.dumps(result,indent=2)+'\n');s['readFixTested']=True;s['readFixImageId']=result['candidateImage'];save(s)
 print('Bounded read regression passed: controlled8s table lock,HTTP200 after'+str(result['requestSeconds'])+'s; tenant/reader and all107 table fingerprints preserved',flush=True)
def deploy():
 s=load();assert s.get('readFixTested') and s.get('readFixSnapshot')
 assert run(['docker','image','inspect',CANDIDATE,'--format','{{.Id}}']).decode().strip()==s['readFixImageId']
 run(compose(s)+['stop'])
 run(db.COMPOSE+['up','-d','--pull','never','--no-build','--wait','--wait-timeout','600','postgres','redis','temporal-db','elasticsearch','temporal'])
 assert db.snapshot('btty')==s['readFixSnapshot'],'Working data changed while stopped'
 override=REPORT/'working-readfix.compose.yaml';override.write_text('services:\n  app:\n    image: '+CANDIDATE+'\n')
 (REPORT/'readfix-working-deploy.log').write_bytes(run(db.COMPOSE+['-f',str(override),'up','-d','--pull','never','--no-build','--wait','--wait-timeout','600']))
 assert db.snapshot('btty')==s['readFixSnapshot'],'Working data changed across backend-only deployment'
 s['initialStage6ImageId']=s['imageId'];s['imageId']=s['readFixImageId'];s['newImage']=CANDIDATE;s['readFixDeployed']=True;save(s)
 (REPORT/'readfix-working-preservation.json').write_text(json.dumps({'allTables':len(s['readFixSnapshot']),'allRows':sum(x['rows'] for x in s['readFixSnapshot'].values()),'allFingerprintsMatch':True,'noMigration':True},indent=2)+'\n')
 print('Backend read fix deployed on14007; all107 current table fingerprints preserved; no migration or UI changes',flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['prepare','test','deploy']);a=p.parse_args()
 def interrupted(*_):raise KeyboardInterrupt
 signal.signal(signal.SIGTERM,interrupted)
 try:globals()[a.action]()
 except KeyboardInterrupt:
  s=load();subprocess.run(compose(s)+['stop','--timeout','5'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=30);subprocess.run(db.COMPOSE+['stop','--timeout','5'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=30);raise SystemExit('Own workloads stopped; all data retained')
