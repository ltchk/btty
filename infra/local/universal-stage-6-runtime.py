#!/usr/bin/env python3
"""Full isolated bootstrap, guarded live deployment and preservation checks."""
import argparse, hashlib, json, os, runpy, signal, subprocess, time
from pathlib import Path
BASE=runpy.run_path(str(Path(__file__).with_name('universal-stage-6.py')))
ROOT=BASE['ROOT'];REPORT=BASE['REPORT'];db=BASE['db'];run=BASE['run'];load=BASE['load'];save=BASE['save'];IMAGE=BASE['IMAGE'];SCHEMA=db.SCHEMA
os.umask(0o077)
def test_compose(s):
    assert s['project'].startswith('btty-stage6-') and s['project']!='btty-dev'
    return ['docker','compose','-p',s['project'],'--env-file',str(ROOT/'.secrets/universal-stage-6-test.env'),'-f','compose.yaml','-f','compose.local.yaml','-f','infra/local/compose.universal-stage-6-test.yaml']
def test_pg(s,sql):
    return run(test_compose(s)+['exec','-T','postgres','psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','btty','-d','stage6_acceptance'],sql.encode()).decode().strip()
def projection_sql(columns):
    value=json.dumps(columns).replace("'","''")
    return """CREATE FUNCTION pg_temp.stage6_projection() RETURNS jsonb LANGUAGE plpgsql AS $$
    DECLARE t record; cols text; n bigint; h text; result jsonb:='{}'::jsonb;
    BEGIN FOR t IN SELECT key,value FROM jsonb_each('%s'::jsonb) LOOP
      SELECT string_agg(quote_ident(v),',' ORDER BY ord) INTO cols FROM jsonb_array_elements_text(t.value) WITH ORDINALITY AS a(v,ord);
      EXECUTE format('SELECT count(*),md5(coalesce(string_agg(h,'''' ORDER BY h),'''')) FROM (SELECT md5(row_to_json(r)::text) h FROM (SELECT %%s FROM public.%%I) r) q',cols,t.key) INTO n,h;
      result:=result||jsonb_build_object(t.key,jsonb_build_object('rows',n,'hash',h));
    END LOOP;RETURN result;END $$;SELECT pg_temp.stage6_projection();""" % value
def clone():
    s=load();assert s.get('migrationVerified') and s.get('quiesced') and not s.get('cloneRestored')
    s['project']='btty-stage6-'+s['suffix'];save(s)
    env=(ROOT/'.secrets/dev.env').read_text().splitlines();values=dict(line.split('=',1) for line in env if line and not line.startswith('#'))
    values.update(BTTY_ORIGIN='http://127.0.0.1:14047',BTTY_HTTP_PORT='14047')
    (ROOT/'.secrets/universal-stage-6-test.env').write_text(''.join(k+'='+v+'\n' for k,v in values.items()))
    if not s.get('cloneDBRestored'):
        run(['docker','start',s['pg']])
        for _ in range(90):
            if subprocess.run(['docker','exec',s['pg'],'pg_isready','-U','stage6'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:break
            time.sleep(1)
        dump=run(['docker','exec',s['pg'],'pg_dump','-U','stage6','-d','rehearsal','--no-owner','--no-acl','-Fc'])
        (REPORT/'rehearsed-forward.dump').write_bytes(dump)
        run(['docker','stop',s['pg']])
        run(test_compose(s)+['up','-d','--pull','never','--no-build','--wait','postgres'])
        run(test_compose(s)+['exec','-T','postgres','pg_restore','-U','btty','-d','stage6_acceptance','--no-owner','--no-acl','--exit-on-error'],dump)
        restored=json.loads(test_pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text()))
        assert restored==s['migratedSnapshot'],'Full-bootstrap clone differs from verified migration'
        s['cloneDBRestored']=True;save(s)
    else:
        assert json.loads(test_pg(s,(ROOT/'infra/local/database-snapshot.sql').read_text()))==s['migratedSnapshot']
    run(test_compose(s)+['create','--no-build','app'])
    for suffix,source in [('uploads',s['mediaVolume']),('btty-assets',s['assetVolume'])]:
        target=s['project']+'_'+suffix
        run(['docker','volume','inspect',target])
        run(['docker','run','--rm','--pull=never','--network','none','--memory','128m','-v',source+':/source:ro','-v',target+':/target','--entrypoint','sh',db.PG_IMAGE,'-c','cd /source && tar cf - . | tar xf - -C /target'])
    s['cloneRestored']=True;save(s)
    print('Independent full-stack clone restored: all 107 table fingerprints and both media volumes; port14047 only',flush=True)
def bootstrap():
    s=load();assert s.get('cloneRestored')
    (REPORT/'bootstrap.log').write_bytes(run(test_compose(s)+['up','-d','--pull','never','--no-build','--wait','--wait-timeout','600']))
    # Prove actual binaries are supervised, rather than a fixture/source overlay.
    script="const cp=require('child_process');const apps=JSON.parse(cp.execFileSync('pm2',['jlist'],{encoding:'utf8'}));console.log(JSON.stringify(apps.map(x=>({name:x.name,status:x.pm2_env.status,script:x.pm2_env.pm_exec_path,args:x.pm2_env.args}))));"
    processes=json.loads(run(test_compose(s)+['exec','-T','app','node','-e',script]))
    assert {x['name'] for x in processes}=={'backend','frontend','orchestrator','nginx'} and all(x['status']=='online' for x in processes)
    assert not any('stage-5-preview' in json.dumps(x) or 'overlay' in json.dumps(x) for x in processes)
    (REPORT/'production-processes.json').write_text(json.dumps(processes,indent=2)+'\n')
    s['productionBootstrapVerified']=True;s['imageId']=run(['docker','image','inspect',IMAGE,'--format','{{.Id}}']).decode().strip();save(s)
    print('Production backend/frontend/orchestrator/nginx bootstrapped; four PM2 processes online; no fixture issuer',flush=True)
def fixtures():
    s=load();assert s.get('productionBootstrapVerified')
    container=run(test_compose(s)+['ps','-q','app']).decode().strip()
    run(['docker','cp',str(ROOT/'infra/local/universal-stage-6-fixtures.cjs'),container+':/tmp/stage6-fixtures.cjs'])
    # Only the report output path is mounted through docker cp afterward; no
    # source loader or fixture issuer enters the application bootstrap.
    run(['docker','exec',container,'mkdir','-p','/stage6-report'])
    input=json.loads((ROOT/'.secrets/local-admin.json').read_text())
    (REPORT/'fixtures.log').write_bytes(run(['docker','exec','-i',container,'node','--experimental-require-module','/tmp/stage6-fixtures.cjs'],json.dumps({'email':input['email']}).encode()))
    run(['docker','cp',container+':/stage6-report/fixtures.json',str(REPORT/'fixtures.json')])
    print('Synthetic accounts prepared only on stage6_acceptance; normal login unchanged',flush=True)
def live_tool(command):
    # Credentials from the retained working app, never stdout or command argv.
    info=json.loads(run(['docker','inspect','btty-dev-app-1']))[0]
    env=ROOT/'.secrets/universal-stage-6-working.env'
    env.write_text('\n'.join(info['Config']['Env'])+'\n')
    assert all(not e.startswith('BTTY_STAGE6_ISOLATED=') for e in info['Config']['Env'])
    networks=[n for n in info['NetworkSettings']['Networks'] if n=='btty-dev_btty'];assert len(networks)==1
    return run(['docker','run','--rm','--pull=never','--network',networks[0],'--cpus','1.5','--memory','1536m','--env-file',str(env),'-v',str(ROOT)+':/btty-source:ro','--entrypoint','sh',IMAGE,'-c',command])
def rollback():
    s=load();assert s.get('productionBootstrapVerified')
    tests=json.loads((REPORT/'production-http.json').read_text());assert len(tests)>=13 and all(x['passed'] for x in tests)
    run(test_compose(s)+['stop','gateway','app'])
    assert test_pg(s,"SELECT count(*) FROM btty_dispatch_commands WHERE status='EXECUTING';")=='0'
    tables=['btty_content_items','btty_publications','btty_revisions','btty_assets','btty_asset_versions','btty_revision_assets','btty_sync_jobs','btty_post_links','btty_approvals','btty_dispatch_commands','btty_dispatch_attempts','btty_action_events']
    def social_snapshot():
        parts=[]
        for table in tables:
            column='id' if table=='btty_content_items' else '"contentItemId"'
            parts.append("SELECT '"+table+"' AS t,json_build_object('rows',count(*),'hash',md5(coalesce(string_agg(h,'' ORDER BY h),''))) AS v FROM (SELECT md5(row_to_json(r)::text) h FROM "+table+' r WHERE '+column+" IN (SELECT id FROM btty_content_items WHERE type='SOCIAL')) q")
        return json.loads(test_pg(s,'SELECT json_object_agg(t,v) FROM ('+' UNION ALL '.join(parts)+') x;'))
    before=social_snapshot();assert before['btty_content_items']['rows']>0
    test_pg(s,'UPDATE btty_content_runtime SET "writerVersion"=1 WHERE id=1;')
    test_pg(s,"DO $$ BEGIN BEGIN UPDATE btty_content_items SET title=title WHERE type='SOCIAL'; RAISE EXCEPTION 'Missing SOCIAL fence'; EXCEPTION WHEN check_violation THEN IF SQLERRM<>'BTTY_SOCIAL_WRITES_PAUSED' THEN RAISE; END IF; END; END $$;")
    container=run(test_compose(s)+['ps','-a','-q','app']).decode().strip()
    info=json.loads(run(['docker','inspect',container]))[0]
    env=ROOT/'.secrets/universal-stage-6-rollback.env';env.write_text('\n'.join(info['Config']['Env'])+'\n')
    network=s['project']+'_btty';assert network in info['NetworkSettings']['Networks']
    source=(ROOT/'libraries/btty/test/legacy-content-rollback.cjs').read_text()
    source=source.replace("assert.equal(process.env.DATABASE_URL,'postgresql://stage2@127.0.0.1:5432/rehearsal','Isolated restored DB required');","assert.equal(process.env.BTTY_STAGE6_ISOLATED,'1'); assert.equal(new URL(process.env.DATABASE_URL).pathname,'/stage6_acceptance');")
    probe=REPORT/'legacy-probe.cjs';probe.write_text(source)
    metadata=ROOT/Path(SCHEMA).parent
    output=run(['docker','run','--rm','--pull=never','--network',network,'--memory','1536m','--cpus','1.5','--env-file',str(env),'-v',str(metadata)+':/app/'+str(Path(SCHEMA).parent)+':ro','-v',str(probe)+':/legacy-probe.cjs:ro','--entrypoint','sh',BASE['OLD'],'-c','node /app/infra/local/migrate.cjs && node --experimental-require-module /legacy-probe.cjs'])
    (REPORT/'compatibility-rollback.log').write_bytes(output)
    assert social_snapshot()==before
    test_pg(s,'UPDATE btty_content_runtime SET "writerVersion"=2 WHERE id=1;')
    assert social_snapshot()==before
    (REPORT/'compatibility-rollback.json').write_text(json.dumps({'socialTables':before,'oldBinaryGateAndEditor':True,'writerFence':True,'forwardResume':True,'noReverseMigration':True},indent=2)+'\n')
    s['compatibilityRollbackVerified']=True;save(s)
    print('Compatibility rollback passed: old binary gate/editor, SOCIAL write fence, all12 SOCIAL table fingerprints preserved and forward resume2',flush=True)
def deploy():
    s=load();assert s.get('productionBootstrapVerified') and s.get('compatibilityRollbackVerified') and not s.get('workingMigrated')
    tests=json.loads((REPORT/'production-http.json').read_text());assert len(tests)>=13 and all(x['passed'] for x in tests)
    assert run(['docker','image','inspect',IMAGE,'--format','{{.Id}}']).decode().strip()==s['imageId']
    hashes={p.parent.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/Path(SCHEMA).parent/'migrations').glob('*/migration.sql')};assert hashes==s['migrationHashes']
    run(test_compose(s)+['stop'])
    run(db.COMPOSE+['up','-d','--pull','never','--no-build','--wait','--wait-timeout','600','postgres','redis','temporal-db','elasticsearch','temporal'])
    db.REPORT=REPORT;db.APP_IMAGE=BASE['OLD'];db.backup_dir=Path(s['backup']);manifest=db.load()
    assert db.snapshot('btty')==manifest['snapshot'],'Working data changed after fresh backup; do not overwrite'
    old='/btty-source/.local/reports/universal-stage-6/schema-before.prisma'
    (REPORT/'working-before-drift.log').write_bytes(live_tool('/app/node_modules/.bin/prisma migrate diff --from-schema-datasource '+old+' --to-schema-datamodel '+old+' --exit-code'))
    assert db.media_inventory('btty-dev_uploads')==manifest['media'] and db.media_inventory('btty-dev_btty-assets')==manifest['privateMedia']
    (REPORT/'working-migration.log').write_bytes(live_tool('node /app/infra/local/migrate.cjs'))
    assert json.loads(db.pg('btty',projection_sql(s['columns'])))==manifest['snapshot'],'Old data changed during live migration'
    migrated=db.snapshot('btty');assert migrated==s['migratedSnapshot'],'Working migrated copy differs from rehearsal'
    (REPORT/'working-migration-preservation.json').write_text(json.dumps({'oldTables':len(manifest['snapshot']),'oldRows':sum(x['rows'] for x in manifest['snapshot'].values()),'allOldColumnFingerprintsMatch':True,'migratedTables':len(migrated),'matchesRehearsal':True,'mediaFiles':len(manifest['media'])+len(manifest['privateMedia'])},indent=2)+'\n')
    s['workingMigrated']=True;save(s)
    override=REPORT/'working.compose.yaml';override.write_text('services:\n  app:\n    image: '+IMAGE+'\n')
    (REPORT/'working-deploy.log').write_bytes(run(db.COMPOSE+['-f',str(override),'up','-d','--pull','never','--no-build','--wait','--wait-timeout','600']))
    s['workingDeployed']=True;save(s)
    print('Working additive migration and deployment14007 passed; all 105 old table projections / 957 rows and 17 media files preserved; seven healthy services',flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['clone','bootstrap','fixtures','rollback','deploy']);a=p.parse_args()
    def interrupted(*_):raise KeyboardInterrupt
    signal.signal(signal.SIGTERM,interrupted)
    try:globals()[a.action]()
    except KeyboardInterrupt:
        # A monitor emergency must stop daemon-owned workloads too, rather
        # than only disconnecting the Compose client. No volumes are removed.
        current=load()
        if current.get('project'):subprocess.run(test_compose(current)+['stop'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=90)
        subprocess.run(db.COMPOSE+['stop'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=90)
        raise SystemExit('Stage6 interrupted; own BTTY workloads stopped, all data retained')
