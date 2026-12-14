#!/usr/bin/env python3
"""Verify A startup checksum/drift gate with the actual D image/migration."""
import json
from pathlib import Path
import secrets
import shutil
import database as db
report=db.ROOT/'.local/reports/stage-d'
m=json.loads((db.ROOT/'.local/backups/stage-d-before-20261214/manifest.json').read_text())

def gate(database, expected, override=None):
    assert database.startswith(('btty_restore_','btty_empty_'))
    script="""
const {spawnSync}=require('node:child_process');const u=new URL(process.env.DATABASE_URL);u.pathname='/'+%s;
const r=spawnSync('node',['/app/infra/local/migrate.cjs'],{env:{...process.env,DATABASE_URL:u.toString()},encoding:'utf8'});
if((r.status===0)!==%s)process.exitCode=1;
""" % (json.dumps(database),json.dumps(expected))
    mounts=['--volume',str(override)+':/app/'+str(Path(db.SCHEMA).parent/'migrations')+':ro'] if override else []
    db.run(db.COMPOSE+['run','--rm','--no-deps','-T']+mounts+['--entrypoint','node','app','-'],script.encode())

gate(m['restore']['database'],True)
tampered=report/('tampered-migrations-'+secrets.token_hex(4))
shutil.copytree(db.ROOT/Path(db.SCHEMA).parent/'migrations',tampered)
with (tampered/'20261214150000_btty_approval_dispatch/migration.sql').open('a') as f:f.write('\n-- test-only changed checksum\n')
gate(m['restore']['database'],False,tampered)
empty=m['stageDRehearsal']['emptyDatabase']
db.pg(empty,'CREATE TABLE IF NOT EXISTS btty_d_drift_probe (id text);')
gate(empty,False)
(report/'startup-gate.json').write_text(json.dumps({'validD':True,'tamperedDSQLRejected':True,'schemaDriftRejected':True})+'\n')
print('D startup gate: valid history PASS; edited SQL rejected; schema drift rejected.')
