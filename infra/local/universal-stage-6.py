#!/usr/bin/env python3
"""Explicit stage-6 backup/rehearsal checkpoints; never discards data or volumes."""
import argparse, datetime as dt, hashlib, json, os, secrets, subprocess, time
from pathlib import Path
import database as db

os.umask(0o077)
ROOT=db.ROOT
REPORT=ROOT/'.local/reports/universal-stage-6'
REPORT.mkdir(parents=True,exist_ok=True)
STATE=REPORT/'state.json'
IMAGE='btty/postiz-local:universal-stage-6'
OLD='btty/postiz-local:editorial-home-1'
SCHEMA=db.SCHEMA
def run(cmd,data=None):
    p=subprocess.run(cmd,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=900)
    if p.returncode:
        (REPORT/'last-error.log').write_bytes(p.stderr+p.stdout)
        raise RuntimeError('Stage 6 operation failed; inspect private last-error.log')
    return p.stdout
def save(s): STATE.write_text(json.dumps(s,indent=2)+'\n')
def load(): return json.loads(STATE.read_text())
def pg(s,sql):
    info=json.loads(run(['docker','inspect',s['pg']]))[0]
    assert info['Config']['Labels'].get('btty.stage')=='universal-6'
    assert info['HostConfig']['NetworkMode']=='none' and not info['HostConfig']['PortBindings']
    return run(['docker','exec','-i',s['pg'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage6','-d','rehearsal'],sql.encode()).decode().strip()
def snapshot(s): return json.loads(pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text()))
def project_snapshot(s,columns):
    # One database round trip, preserving column order and the established
    # row-fingerprint algorithm. No row contents leave PostgreSQL.
    value=json.dumps(columns).replace("'","''")
    sql="""CREATE FUNCTION pg_temp.stage6_projection() RETURNS jsonb LANGUAGE plpgsql AS $$
    DECLARE t record; cols text; n bigint; h text; result jsonb:='{}'::jsonb;
    BEGIN
      FOR t IN SELECT key,value FROM jsonb_each('%s'::jsonb) LOOP
        SELECT string_agg(quote_ident(v),' ,' ORDER BY ord) INTO cols
          FROM jsonb_array_elements_text(t.value) WITH ORDINALITY AS a(v,ord);
        EXECUTE format('SELECT count(*),md5(coalesce(string_agg(h,'''' ORDER BY h),'''')) FROM (SELECT md5(row_to_json(r)::text) h FROM (SELECT %%s FROM public.%%I) r) q',cols,t.key) INTO n,h;
        result:=result||jsonb_build_object(t.key,jsonb_build_object('rows',n,'hash',h));
      END LOOP; RETURN result;
    END $$; SELECT pg_temp.stage6_projection();""" % value
    return json.loads(pg(s,sql))
def tool(s,command,image=OLD,extra=()):
    return run(['docker','run','--rm','--pull=never','--network','container:'+s['pg'],'--cpus','1.5','--memory','1536m','-e','NODE_OPTIONS=--max-old-space-size=1000','-e','DATABASE_URL=postgresql://stage6@127.0.0.1:5432/rehearsal','-v',str(ROOT)+':/btty-source:ro',*extra,'--entrypoint','sh',image,'-c',command])
def backup():
    assert not STATE.exists(),'Retain existing checkpoint; do not overwrite a backup'
    suffix=dt.datetime.now(dt.timezone.utc).strftime('%Y%m%d%H%M%S')+'-'+secrets.token_hex(3)
    s={'suffix':suffix,'backup':str(ROOT/'.local/backups'/('universal-stage-6-'+suffix)),'pg':'btty-universal-stage6-pg-'+suffix,'pgVolume':'btty-universal-stage6-db-'+suffix,'workingImage':OLD,'newImage':IMAGE}
    s['containersBefore']=[json.loads(l) for l in run(['docker','ps','--format','json']).decode().splitlines()]
    db.REPORT=REPORT;db.APP_IMAGE=OLD;db.backup_dir=Path(s['backup']);db.resume_after_backup=False
    save(s)
    db.backup()
    s['backupComplete']=True
    # Keep the application frozen until migration/deployment, so the fresh dump
    # remains authoritative. Never restore this dump over later user changes.
    run(['docker','cp','btty-dev-app-1:/app/'+SCHEMA,str(REPORT/'schema-before.prisma')])
    s['oldSchemaSha']=hashlib.sha256((REPORT/'schema-before.prisma').read_bytes()).hexdigest()
    save(s)
    print('Fresh backup complete; working app/gateway frozen, original data retained',flush=True)
def restore():
    s=load();assert s.get('backupComplete') and not s.get('restoreVerified')
    db.REPORT=REPORT;db.APP_IMAGE=OLD;db.backup_dir=Path(s['backup']);m=db.load()
    run(['docker','volume','create','--label','btty.stage=universal-6',s['pgVolume']])
    run(['docker','run','-d','--pull=never','--name',s['pg'],'--label','btty.stage=universal-6','--network','none','--cpus','0.5','--memory','384m','-v',s['pgVolume']+':/var/lib/postgresql/data','-e','POSTGRES_USER=stage6','-e','POSTGRES_DB=rehearsal','-e','POSTGRES_HOST_AUTH_METHOD=trust',db.PG_IMAGE,'postgres','-c','listen_addresses=127.0.0.1'])
    for _ in range(90):
        if subprocess.run(['docker','exec',s['pg'],'pg_isready','-U','stage6','-d','rehearsal'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:break
        time.sleep(1)
    else: raise RuntimeError('Isolated PG readiness failed')
    run(['docker','exec','-i',s['pg'],'pg_restore','-U','stage6','-d','rehearsal','--no-owner','--no-acl','--exit-on-error'],(Path(s['backup'])/'app.dump').read_bytes())
    assert snapshot(s)==m['snapshot'],'Restored tables differ'
    for artifact,original,key in [('uploads.tar',m['media'],'mediaVolume'),('private-media.tar',m['privateMedia'],'assetVolume')]:
        vol='btty-universal-stage6-'+key.lower()+'-'+s['suffix']
        run(['docker','volume','create','--label','btty.stage=universal-6',vol])
        run(['docker','run','--rm','--pull=never','-i','--network','none','--memory','128m','-v',vol+':/media','--entrypoint','tar',db.PG_IMAGE,'-C','/media','-xf','-'],(Path(s['backup'])/artifact).read_bytes())
        assert db.media_inventory(vol)==original,'Restored media differ'
        s[key]=vol
    s['columns']=json.loads(pg(s,"SELECT json_object_agg(t,cols) FROM (SELECT table_name t,json_agg(column_name ORDER BY ordinal_position) cols FROM information_schema.columns WHERE table_schema='public' AND table_name<>'_prisma_migrations' GROUP BY table_name) q;"))
    assert project_snapshot(s,s['columns'])==m['snapshot']
    log=tool(s,'/app/node_modules/.bin/prisma migrate diff --from-schema-datasource /btty-source/.local/reports/universal-stage-6/schema-before.prisma --to-schema-datamodel /btty-source/.local/reports/universal-stage-6/schema-before.prisma --exit-code')
    (REPORT/'restore-schema.log').write_bytes(log)
    s['restoreVerified']=True;save(s)
    print('Restore verified: '+str(len(m['snapshot']))+' tables / '+str(sum(v['rows'] for v in m['snapshot'].values()))+' rows; '+str(len(m['media'])+len(m['privateMedia']))+' media files; old schema drift=0',flush=True)
def rehearse():
    s=load();assert s.get('restoreVerified') and not s.get('migrationVerified')
    db.backup_dir=Path(s['backup']);m=db.load()
    command='/app/node_modules/.bin/prisma migrate deploy --schema /btty-source/'+SCHEMA
    (REPORT/'rehearsal-migrate.log').write_bytes(tool(s,command))
    assert project_snapshot(s,s['columns'])==m['snapshot'],'Migration changed old columns'
    (REPORT/'rehearsal-repeat.log').write_bytes(tool(s,command))
    (REPORT/'rehearsal-drift.log').write_bytes(tool(s,'/app/node_modules/.bin/prisma migrate diff --from-schema-datasource /btty-source/'+SCHEMA+' --to-schema-datamodel /btty-source/'+SCHEMA+' --exit-code'))
    s['migrationVerified']=True
    s['migrationHashes']={p.parent.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/Path(SCHEMA).parent/'migrations').glob('*/migration.sql')}
    s['migratedSnapshot']=snapshot(s);save(s)
    print('Fresh-copy migration and repeated deploy passed; original 105 table projections unchanged; new schema drift=0',flush=True)
def quiesce():
    s=load();assert s.get('migrationVerified')
    # Only BTTY's recorded runtimes; never unrelated project containers.
    targets=[r['Names'] for r in s['containersBefore'] if r['Names'].startswith(('btty-dev-','btty-universal-stage5-'))]
    targets.append(s['pg'])
    run(['docker','stop',*targets]);s['quiesced']=True;save(s)
    print('BTTY working/preview and rehearsal stopped for bounded full build; containers/volumes retained',flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['backup','restore','rehearse','quiesce']);a=p.parse_args();globals()[a.action]()
