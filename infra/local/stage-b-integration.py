#!/usr/bin/env python3
"""Run compiled code against the restored Stage B DB, never the working DB."""
import json
from pathlib import Path
import subprocess
import database as db

manifest = json.loads((db.ROOT / '.local/backups/stage-b-20261214/manifest.json').read_text())
database = manifest['restore']['database']
assert database.startswith('btty_restore_stage_a_') and database != 'btty'
script = """
const {spawnSync}=require('node:child_process');
const url=new URL(process.env.DATABASE_URL);url.pathname='/'+%s;
const r=spawnSync('node',['--experimental-require-module','--test','/app/libraries/btty/test/compiled-master.test.cjs'],{env:{...process.env,DATABASE_URL:url.toString(),REDIS_URL:''},stdio:'inherit'});
process.exitCode=r.status===null?1:r.status;
""" % json.dumps(database)
report = db.ROOT / '.local/reports/stage-b/master-integration.log'
with report.open('w') as stream:
    r = subprocess.run(db.COMPOSE + ['run','--rm','--no-deps','-T','--entrypoint','node','app','-'],
                       input=script, text=True, stdout=stream, stderr=subprocess.STDOUT, timeout=180)
print('Compiled master integration exit:', r.returncode)
raise SystemExit(r.returncode)
