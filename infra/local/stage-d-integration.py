#!/usr/bin/env python3
"""Compiled B/C/D tests against the verified restore, separate media volumes."""
import argparse
import json
import subprocess
import database as db
parser=argparse.ArgumentParser()
parser.add_argument('--prebuild',action='store_true')
args=parser.parse_args()
m=json.loads((db.ROOT/'.local/backups/stage-d-before-20261214/manifest.json').read_text())
database=m['restore']['database'];assert database.startswith('btty_restore_')
command = ['sh','/btty-source/infra/local/stage-d-prebuild-tests.sh'] if args.prebuild else ['node','--experimental-require-module','--test','/app/libraries/btty/test/compiled-master.test.cjs','/app/libraries/btty/test/compiled-editorial.test.cjs','/app/libraries/btty/test/compiled-delivery.test.cjs']
script="""
const {spawnSync}=require('node:child_process');const url=new URL(process.env.DATABASE_URL);url.pathname='/'+%s;
const command=%s;const r=spawnSync(command[0],command.slice(1),{env:{...process.env,DATABASE_URL:url.toString(),REDIS_URL:'',NODE_OPTIONS:'--max-old-space-size=3072'},stdio:'inherit'});process.exitCode=r.status===null?1:r.status;
""" % (json.dumps(database),json.dumps(command))
compose=db.COMPOSE+(['-f','infra/local/compose.stage-d-tests.yaml'] if args.prebuild else [])
mounts=['--volume',str(db.ROOT)+':/btty-source:ro'] if args.prebuild else ['--volume',str(db.ROOT)+'/libraries/btty/test:/app/libraries/btty/test:ro']
with (db.ROOT/('.local/reports/stage-d/'+('prebuild-tests.log' if args.prebuild else 'integration.log'))).open('w') as stream:
    r=subprocess.run(compose+['run','--rm','--no-deps','-T']+mounts+['--volume','btty-stage-d-test-uploads:/uploads','--volume','btty-stage-d-test-assets:/btty-assets','--entrypoint','node','app','-'],input=script,text=True,stdout=stream,stderr=subprocess.STDOUT,timeout=600)
print('Compiled B+C+D integration exit:',r.returncode)
raise SystemExit(r.returncode)
