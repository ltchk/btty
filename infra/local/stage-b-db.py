#!/usr/bin/env python3
"""Non-destructive Stage B rehearsal and application, using verified backup."""
import argparse
import datetime as dt
from pathlib import Path
import database as db

parser = argparse.ArgumentParser()
parser.add_argument('action', choices=['rehearse', 'apply', 'verify'])
args = parser.parse_args()
db.REPORT = db.ROOT / '.local/reports/stage-b'
db.backup_dir = db.ROOT / '.local/backups/stage-b-20261214'
manifest = db.load()
migration = db.ROOT / Path(db.SCHEMA).parent / 'migrations/20261214080000_btty_master_article/migration.sql'

def unchanged(before, after):
    if any(after.get(name) != values for name, values in before.items()):
        raise RuntimeError('Existing table fingerprints changed')

if args.action == 'rehearse':
    assert manifest.get('restore', {}).get('schemaMatches'), 'Verified pre-B restore required'
    restored = manifest['restore']['database']
    before = db.snapshot(restored)
    db.prisma(['migrate', 'deploy', '--schema', '/btty-source/' + db.SCHEMA], restored)
    db.schema_diff(restored)
    unchanged(before, db.snapshot(restored))
    empty = db.new_database('empty')
    db.prisma(['migrate', 'deploy', '--schema', '/btty-source/' + db.SCHEMA], empty)
    db.schema_diff(empty)
    db.prisma(['migrate', 'deploy', '--schema', '/btty-source/' + db.SCHEMA], empty)
    manifest['stageBRehearsal'] = {'sha256': db.sha(migration), 'emptyDatabase': empty, 'originalTables': len(before)}
    db.save(manifest)
    print('Stage B migration passed on restored and empty databases; existing tables unchanged; repeated deploy passed.')
elif args.action == 'apply':
    assert manifest.get('stageBRehearsal', {}).get('sha256') == db.sha(migration), 'Reviewed/rehearsed SQL required'
    # A fresh dump is required even if an earlier verified pre-B rehearsal exists.
    fresh = db.ROOT / '.local/backups/stage-b-before-live-20261214'
    original_backup_dir = db.backup_dir
    db.backup_dir = fresh
    fresh_manifest = db.load()
    assert fresh_manifest.get('restore', {}).get('schemaMatches'), 'Fresh backup restore verification required'
    db.backup_dir = original_backup_dir
    db.freeze()
    before = db.snapshot('btty')
    if before != fresh_manifest['snapshot']:
        raise RuntimeError('Working data changed since fresh backup; make a new backup')
    # Confirm live baseline still matches the pre-B schema, rather than silently
    # applying a migration on an unexpectedly changed database.
    old = '/btty-source/.local/reports/stage-b/schema-before.prisma'
    db.prisma(['migrate', 'diff', '--from-schema-datasource', old, '--to-schema-datamodel', old, '--exit-code'])
    db.prisma(['migrate', 'deploy', '--schema', '/btty-source/' + db.SCHEMA])
    db.schema_diff('btty')
    unchanged(before, db.snapshot('btty'))
    manifest['stageBApplied'] = {'sha256': db.sha(migration), 'originalTablesUnchanged': len(before), 'at': dt.datetime.now(dt.timezone.utc).isoformat()}
    db.save(manifest)
    print('Stage B applied; all pre-existing table fingerprints unchanged.', flush=True)
    db.thaw()
else:
    db.schema_diff('btty')
    assert manifest.get('stageBApplied'), 'Application checkpoint missing'
    print('Stage B backup checksums and live schema verified.')
