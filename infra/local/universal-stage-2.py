#!/usr/bin/env python3
"""Stage 2 tools: restored copies only. No working-database migration action."""
import argparse, datetime as dt, json, os, re, secrets, subprocess, time
from pathlib import Path
import database as db
os.umask(0o077)
ROOT=db.ROOT
REPORT=ROOT/'.local/reports/universal-stage-2'; REPORT.mkdir(parents=True,exist_ok=True)
STATE=REPORT/'state.json'
APP='btty/postiz-local:editorial-home-1'
PG=db.PG_IMAGE
SCHEMA=db.SCHEMA

def run(args, data=None):
    p=subprocess.run(args,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=300)
    if p.returncode:
        (REPORT/'last-error.log').write_bytes(p.stderr+p.stdout)
        raise RuntimeError('Stage 2 operation failed; inspect private last-error.log')
    return p.stdout

def save(s): STATE.write_text(json.dumps(s,indent=2)+'\n')
def load(): return json.loads(STATE.read_text())
def assert_isolated(s):
    info=json.loads(run(['docker','inspect',s['container']]))[0]
    assert info['HostConfig']['NetworkMode']=='none'
    assert info['Config']['Labels'].get('btty.stage')=='universal-2'
    assert not info['HostConfig']['PortBindings']
    assert all(not x.get('Name','').startswith('btty-dev_') for x in info['Mounts'])
def pg(s,sql,database='rehearsal'):
    assert database in ['rehearsal','rollback','final_restore']
    assert_isolated(s)
    return run(['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d',database],sql.encode()).decode().strip()
def snapshot(s,database='rehearsal'):
    return json.loads(pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text(),database))
def tool(command, network='none'):
    assert network=='none' or network.startswith('container:btty-universal-stage2-pg-')
    return run(['docker','run','--rm','--pull=never','--network',network,'--cpus','1.5','--memory','1536m','-e','NODE_OPTIONS=--max-old-space-size=1000','-e','DATABASE_URL=postgresql://stage2@127.0.0.1:5432/rehearsal','-v',str(ROOT)+':/btty-source:ro','--entrypoint','sh',APP,'-c',command])

def legacy_probe(s):
    assert_isolated(s)
    assert pg(s,'SELECT "writerVersion" FROM btty_content_runtime WHERE id=1;')=='1'
    return run(['docker','run','--rm','--pull=never','--network','container:'+s['container'],'--cpus','1.5','--memory','1536m','-e','NODE_OPTIONS=--max-old-space-size=1000','-e','DATABASE_URL=postgresql://stage2@127.0.0.1:5432/rehearsal','-v',str(ROOT)+':/btty-source:ro','-v',str(ROOT/Path(SCHEMA).parent)+':/app/'+str(Path(SCHEMA).parent)+':ro','--entrypoint','sh',APP,'-c','node /app/infra/local/migrate.cjs && node --experimental-require-module /btty-source/libraries/btty/test/legacy-content-rollback.cjs'])

def prepare():
    tool('cd /app && node_modules/.bin/prisma validate --schema /btty-source/'+SCHEMA)
    ddl=tool('cd /app && node_modules/.bin/prisma migrate diff --from-schema-datamodel /btty-source/.local/reports/universal-stage-2/schema-before.prisma --to-schema-datamodel /btty-source/'+SCHEMA+' --script')
    (REPORT/'ownership-generated.sql').write_bytes(ddl)
    print('Prisma schema validated; additive DDL generated without DB access',flush=True)

def restore():
    assert not STATE.exists(), 'Restore already exists; use recorded copy'
    backup=Path((REPORT/'backup-path.txt').read_text())
    db.backup_dir=backup; db.APP_IMAGE=APP; db.REPORT=REPORT
    m=db.load()
    suffix=dt.datetime.now(dt.timezone.utc).strftime('%Y%m%d%H%M%S')+'-'+secrets.token_hex(3)
    s={'container':'btty-universal-stage2-pg-'+suffix,'volume':'btty-universal-stage2-db-'+suffix,'backup':str(backup)}
    run(['docker','volume','create','--label','btty.stage=universal-2',s['volume']])
    run(['docker','run','-d','--pull=never','--name',s['container'],'--label','btty.stage=universal-2','--network','none','--cpus','0.75','--memory','384m','--mount','type=volume,source='+s['volume']+',target=/var/lib/postgresql/data','-e','POSTGRES_USER=stage2','-e','POSTGRES_DB=rehearsal','-e','POSTGRES_HOST_AUTH_METHOD=trust',PG,'postgres','-c','listen_addresses=127.0.0.1'])
    save(s)
    for _ in range(60):
        ready=subprocess.run(['docker','exec',s['container'],'pg_isready','-U','stage2','-d','rehearsal'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        if ready.returncode==0:break
        time.sleep(1)
    else: raise RuntimeError('Isolated database did not start')
    run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d','rehearsal','--no-owner','--no-acl','--exit-on-error'],(backup/'app.dump').read_bytes())
    assert snapshot(s)==m['snapshot'], 'Restored rows differ'
    for artifact,original in [('uploads.tar',m['media']),('private-media.tar',m.get('privateMedia',{}))]:
        if not (backup/artifact).exists():continue
        volume='btty-universal-stage2-'+artifact.split('.')[0]+'-'+suffix
        run(['docker','volume','create','--label','btty.stage=universal-2',volume])
        run(['docker','run','--rm','--pull=never','-i','--network','none','--memory','128m','--mount','type=volume,source='+volume+',target=/media','--entrypoint','tar',PG,'-C','/media','-xf','-'],(backup/artifact).read_bytes())
        assert db.media_inventory(volume)==original, 'Restored media differ'
        s[artifact]=volume
    s['restoreVerified']=True;s['originalSnapshot']=m['snapshot']
    s['columns']=json.loads(pg(s,"SELECT json_object_agg(t,cols) FROM (SELECT table_name t,json_agg(column_name ORDER BY ordinal_position) cols FROM information_schema.columns WHERE table_schema='public' AND table_name<>'_prisma_migrations' GROUP BY table_name) s;"))
    save(s);print('Restore verified: '+str(len(m['snapshot']))+' tables, '+str(sum(x['rows'] for x in m['snapshot'].values()))+' rows; both media inventories match',flush=True)

def original_snapshot(s,database='rehearsal'):
    result={}
    for table,names in s['columns'].items():
        quote=lambda x:'"'+x.replace('"','""')+'"'
        sql="SELECT json_build_object('rows',count(*),'hash',md5(coalesce(string_agg(h,'' ORDER BY h),''))) FROM (SELECT md5(row_to_json(r)::text) h FROM (SELECT "+','.join(map(quote,names))+' FROM '+quote(table)+') r) s;'
        result[table]=json.loads(pg(s,sql,database))
    return result

def migrate():
    s=load();assert s['restoreVerified']
    assert_isolated(s)
    before=snapshot(s) if s.get('migrated') else None
    output=tool('cd /app && node_modules/.bin/prisma migrate deploy --schema /btty-source/'+SCHEMA,'container:'+s['container'])
    (REPORT/'deploy.log').write_bytes(output)
    if before is None:
        assert original_snapshot(s)==s['originalSnapshot'], 'Old columns changed'
    else:
        assert snapshot(s)==before, 'Follow-up migration changed existing data'
    output=tool('cd /app && node_modules/.bin/prisma migrate diff --from-schema-datasource /btty-source/'+SCHEMA+' --to-schema-datamodel /btty-source/'+SCHEMA+' --exit-code','container:'+s['container'])
    (REPORT/'schema-diff.log').write_bytes(output)
    s['migrated']=True;save(s);print('Migration on restored copy passed; original columns unchanged; Prisma drift=0',flush=True)

def finish():
    s=load();assert s.get('fullRollbackVerified');assert_isolated(s)
    before=snapshot(s)
    dump=run(['docker','exec',s['container'],'pg_dump','-U','stage2','-d','rehearsal','--no-owner','--no-acl','-Fc'])
    (REPORT/'final-forward.dump').write_bytes(dump)
    run(['docker','exec',s['container'],'createdb','-U','stage2','final_restore'])
    run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d','final_restore','--no-owner','--no-acl','--exit-on-error'],dump)
    assert snapshot(s,'final_restore')==before
    db.backup_dir=Path(s['backup']);db.APP_IMAGE=APP;db.REPORT=REPORT
    original=db.load()
    assert db.snapshot('btty')==original['snapshot'],'Working DB changed since backup; investigate without overwriting it'
    assert db.media_inventory('btty-dev_uploads')==original['media']
    assert db.media_inventory('btty-dev_btty-assets')==original['privateMedia']
    db.schema_diff('btty','.local/reports/universal-stage-2/schema-before.prisma')
    names=json.loads(db.pg('btty','SELECT json_agg(migration_name ORDER BY migration_name) FROM _prisma_migrations WHERE rolled_back_at IS NULL;'))
    assert not any(name.startswith('2026122021') for name in names)
    final={'workingTablesUnchanged':len(original['snapshot']),'workingRowsUnchanged':sum(x['rows'] for x in original['snapshot'].values()),
      'workingMediaUnchanged':len(original['media'])+len(original['privateMedia']), 'workingSchemaMatchesBaseline':True,
      'workingMigrations':names,'finalForwardRestoreTables':len(before),'copyOnly':True}
    (REPORT/'preservation.json').write_text(json.dumps(final,indent=2)+'\n')
    run(['docker','stop',s['container']]);s['stopped']=True;save(s)
    print('Final restored copy matches every table. Working DB: '+str(final['workingTablesUnchanged'])+' tables/'+str(final['workingRowsUnchanged'])+' rows and '+str(final['workingMediaUnchanged'])+' media unchanged; baseline schema verified. Isolated PG stopped, volumes retained.',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('action',choices=['prepare','restore','migrate','finish'])
    globals()[parser.parse_args().action]()
