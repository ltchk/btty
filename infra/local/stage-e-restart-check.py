#!/usr/bin/env python3
"""Final non-destructive persistence and native safety verification after restart."""
import json,shutil,subprocess
import database as db
r=db.ROOT/'.local/reports/stage-e'
for name,args in [('stage-e-persistence.py',[]),('stage-e-owner-persistence.py',['verify']),('stage-d-canary.py',[]),('smoke.py',['verify']),('stage-e-runtime-check.py',[])]:subprocess.run(['python3',str(db.ROOT/'infra/local'/name),*args],check=True,cwd=db.ROOT)
shutil.copyfile(db.ROOT/'.local/reports/first-local-run/smoke-verify-results.json',r/'native-after-restart.json')
shutil.copyfile(db.ROOT/'.local/reports/stage-d/restart-canary.json',r/'restart-canary.json')
script="const p=require('node:child_process').spawnSync('pm2',['jlist'],{encoding:'utf8'});const values=JSON.parse(p.stdout).map(p=>({name:p.name,status:p.pm2_env.status}));if(values.length!==4||values.some(p=>p.status!=='online'))process.exit(1);process.stdout.write(JSON.stringify(values));"
x=subprocess.run(db.COMPOSE+['exec','-T','app','node','-e',script],capture_output=True,text=True,timeout=60)
if x.returncode:raise SystemExit('PM2 verification failed; private output withheld')
(r/'process-status.json').write_text(x.stdout+'\n')
print('Final restart/persistence/deny-all/native regression/runtime source checks: PASS; four PM2 processes online')
