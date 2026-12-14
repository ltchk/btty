#!/usr/bin/env python3
"""Additive D migration: rehearse, compare old columns, then apply while frozen."""
import argparse
import datetime as dt
import json
from pathlib import Path
import database as db
parser=argparse.ArgumentParser()
parser.add_argument('action',choices=['rehearse','apply','verify'])
parser.add_argument('--prebuild',action='store_true',help='Use accepted C image/Prisma CLI for restored/empty rehearsals only')
args=parser.parse_args()
if args.prebuild:
    assert args.action=='rehearse'
    db.COMPOSE += ['-f','infra/local/compose.stage-d-tests.yaml']
db.REPORT=db.ROOT/'.local/reports/stage-d'
db.backup_dir=db.ROOT/'.local/backups/stage-d-before-20261214'
m=db.load()
migration=db.ROOT/Path(db.SCHEMA).parent/'migrations/20261214150000_btty_approval_dispatch/migration.sql'

def columns(database):
    return json.loads(db.pg(database,"SELECT json_object_agg(t,cols) FROM (SELECT table_name t,json_agg(column_name ORDER BY ordinal_position) cols FROM information_schema.columns WHERE table_schema='public' AND table_name<>'_prisma_migrations' GROUP BY table_name) s;"))

def original_snapshot(database, projection):
    def quote(v): return '"'+v.replace('"','""')+'"'
    result={}
    for table, names in projection.items():
        sql='SELECT json_build_object(\'rows\',count(*),\'hash\',md5(coalesce(string_agg(h,\'\' ORDER BY h),\'\'))) FROM (SELECT md5(row_to_json(r)::text) h FROM (SELECT '+','.join(map(quote,names))+' FROM '+quote(table)+') r) s;'
        result[table]=json.loads(db.pg(database,sql))
    return result

def unchanged(database, before, projection):
    assert original_snapshot(database,projection)==before, 'Existing rows changed'

if args.action=='rehearse':
    assert m.get('restore',{}).get('schemaMatches'), 'Verified pre-D backup required'
    database=m['restore']['database']; projection=columns(database); before=db.snapshot(database)
    db.prisma(['migrate','deploy','--schema','/btty-source/'+db.SCHEMA],database)
    db.schema_diff(database); unchanged(database,before,projection)
    empty=db.new_database('empty')
    db.prisma(['migrate','deploy','--schema','/btty-source/'+db.SCHEMA],empty)
    db.schema_diff(empty)
    db.prisma(['migrate','deploy','--schema','/btty-source/'+db.SCHEMA],empty)
    m['stageDRehearsal']={'sha256':db.sha(migration),'emptyDatabase':empty,'projection':projection,'originalTables':len(before)}
    db.save(m); print('D SQL verified on restored and empty databases; repeat deploy passed; original columns/data unchanged.')
elif args.action=='apply':
    assert m.get('stageDRehearsal',{}).get('sha256')==db.sha(migration)
    assert m.get('restore',{}).get('schemaMatches')
    original_backup_dir=db.backup_dir
    db.backup_dir=db.ROOT/'.local/backups/stage-d-before-live-20261214'
    fresh=db.load()
    assert fresh.get('restore',{}).get('schemaMatches'), 'Fresh verified backup required'
    db.backup_dir=original_backup_dir
    db.freeze()
    before=db.snapshot('btty')
    assert before==fresh['snapshot'], 'Data changed since verified backup; create a fresh backup'
    old='/btty-source/.local/reports/stage-d/schema-before.prisma'
    db.prisma(['migrate','diff','--from-schema-datasource',old,'--to-schema-datamodel',old,'--exit-code'])
    db.prisma(['migrate','deploy','--schema','/btty-source/'+db.SCHEMA])
    db.schema_diff('btty'); unchanged('btty',before,m['stageDRehearsal']['projection'])
    m['stageDApplied']={'sha256':db.sha(migration),'oldTablesUnchanged':len(before),'at':dt.datetime.now(dt.timezone.utc).isoformat()}
    db.save(m); print('D applied; all original data preserved.',flush=True)
    db.thaw()
else:
    assert m.get('stageDApplied'); db.schema_diff('btty'); print('D migration and live schema verified.')
