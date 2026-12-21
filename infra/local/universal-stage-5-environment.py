#!/usr/bin/env python3
"""Retained, isolated stage-5 restore; never connects to the working database."""
import argparse,hashlib,json,secrets,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];REPORT=ROOT/'.local/reports/universal-stage-5';STATE=REPORT/'state.json'
def run(args,data=None):
 p=subprocess.run(args,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=300)
 if p.returncode:
  (REPORT/'environment-error.log').write_bytes(p.stderr+p.stdout);raise RuntimeError('See private stage-5 environment-error.log')
 return p.stdout

def pg(s,sql,db=None):
 assert s['container'].startswith('btty-universal-stage5-') and (db or s['database']).startswith('stage5_')
 return run(['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d',db or s['database']],sql.encode()).decode().strip()
def snapshot(s,db):return json.loads(pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text(),db))
def prepare():
 assert not STATE.exists() or not json.loads(STATE.read_text()).get('restoreVerified'),'Retain previous acceptance environment'
 REPORT.mkdir(parents=True,exist_ok=True)
 old=json.loads((ROOT/'.local/reports/universal-stage-4/state.json').read_text());proof=json.loads((ROOT/'.local/reports/universal-stage-4/preservation.json').read_text());dump=(ROOT/'.local/reports/universal-stage-4/final-forward.dump').read_bytes()
 assert hashlib.sha256(dump).hexdigest()==proof['copyDumpSha256']
 suffix=secrets.token_hex(4);prefix='btty-universal-stage5-'+suffix
 s={'container':prefix+'-pg','database':'stage5_'+suffix,'network':prefix,'mediaVolume':prefix+'-uploads','assetVolume':prefix+'-assets','pgVolume':prefix+'-db','preview':prefix+'-preview','baselineGiB':33.46}
 if STATE.exists():
  s=json.loads(STATE.read_text());suffix=s['database'].split('_')[1]
 else:
  run(['docker','network','create','--internal','--label','btty.stage=universal-5',s['network']])
  for key in ['pgVolume','mediaVolume','assetVolume']:run(['docker','volume','create','--label','btty.stage=universal-5',s[key]])
  run(['docker','run','-d','--pull=never','--name',s['container'],'--label','btty.stage=universal-5','--network',s['network'],'--network-alias','stage5-pg','--cpus','0.5','--memory','384m','-e','POSTGRES_USER=stage2','-e','POSTGRES_DB='+s['database'],'-e','POSTGRES_HOST_AUTH_METHOD=trust','-v',s['pgVolume']+':/var/lib/postgresql/data','postgres:17'])
  STATE.write_text(json.dumps(s,indent=2))
 for _ in range(60):
  if subprocess.run(['docker','exec',s['container'],'psql','-U','stage2','-d',s['database'],'-qAt','-c','select 1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:break
  time.sleep(1)
 for db in [s['database'],'stage5_restore_'+suffix]:
  if db!=s['database']:run(['docker','exec',s['container'],'createdb','-U','stage2',db])
  run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d',db,'--no-owner','--no-acl','--exit-on-error'],dump)
 baseline=snapshot(s,s['database']);assert baseline==snapshot(s,'stage5_restore_'+suffix)
 for key in ['mediaVolume','assetVolume']:
  run(['docker','run','--rm','--pull=never','--network','none','--cpus','0.5','--memory','128m','-v',old[key]+':/source:ro','-v',s[key]+':/target','--entrypoint','sh','postgres:17','-c','cd /source && tar cf - . | tar xf - -C /target'])
 s.update(restoreVerified=True,restoreTables=len(baseline),dumpSha256=proof['copyDumpSha256']);STATE.write_text(json.dumps(s,indent=2))
 print('Isolated restore verified: '+str(len(baseline))+' tables; copied media volumes; internal network without external egress')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('action',choices=['prepare']);a=p.parse_args();globals()[a.action]()
