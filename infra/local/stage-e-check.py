#!/usr/bin/env python3
"""Bounded source/type/frontend/PG check against a disposable verified D restore."""
import fcntl,json,subprocess
import database as db
lock=(db.ROOT/'.local/reports/stage-e/source-check.lock').open('w')
try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
except BlockingIOError:raise SystemExit('Another E source check is active; run sequentially')
m=json.loads((db.ROOT/'.local/backups/stage-d-after-tests-20261214/manifest.json').read_text());database=m['restore']['database'];assert database.startswith('btty_restore_')
script="""
const {spawnSync}=require('node:child_process'),u=new URL(process.env.DATABASE_URL);u.pathname='/'+%s;
const r=spawnSync('sh',['/btty-source/infra/local/stage-e-check.sh'],{env:{...process.env,DATABASE_URL:u.toString(),REDIS_URL:''},stdio:'inherit'});process.exitCode=r.status===null?1:r.status;
"""%json.dumps(database)
r=subprocess.run(db.COMPOSE+['-f','infra/local/compose.stage-e-tests.yaml','run','--rm','--no-deps','-T','--volume',str(db.ROOT)+':/btty-source:ro','--volume','btty-stage-e-test-uploads:/uploads','--volume','btty-stage-e-test-assets:/btty-assets','--volume','btty-stage-e-check-cache:/btty-check-cache','--entrypoint','node','app','-'],input=script,text=True,timeout=600)
raise SystemExit(r.returncode)
