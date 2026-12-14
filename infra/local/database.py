#!/usr/bin/env python3
"""Private local backup/restore and non-destructive Prisma baseline adoption.

No database/volume is dropped. Restore targets are new databases and a new media
volume. Backups and keys stay outside Git and the Docker build context.
"""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)
os.umask(0o077)
COMPOSE = ['docker', 'compose', '-p', 'btty-dev', '--env-file', '.secrets/dev.env',
           '-f', 'compose.yaml', '-f', 'compose.local.yaml']
SCHEMA = 'libraries/nestjs-libraries/src/database/prisma/schema.prisma'
BASELINE = '0_postiz_v2264_baseline'
PG_IMAGE = 'postgres:17-alpine@sha256:69bacad2d537e24ac7f3e54cf875c3f0c2e8a985a40db3f63d27ab777748cd67'
APP_IMAGE = 'btty/postiz-local:v2.26.4'
resume_after_backup = True
REPORT = ROOT / '.local/reports/stage-a'
REPORT.mkdir(parents=True, exist_ok=True)


def run(command, data=None, output=None):
    if command[:2] == ['docker', 'run']:
        command = command[:2] + ['--pull=never'] + command[2:]
    result = subprocess.run(command, input=data, stdout=output or subprocess.PIPE,
                            stderr=subprocess.PIPE, timeout=300)
    if result.returncode:
        # Error output can include connection strings: keep it private and do
        # not put it in chat/CI output. No automatic retry of mutations.
        (REPORT / 'database-last-error.log').write_bytes(result.stderr + (result.stdout or b''))
        raise RuntimeError('Database operation failed; inspect private .local/reports/stage-a/database-last-error.log')
    return result.stdout or b''


def pg(database, sql):
    return run(COMPOSE + ['exec', '-T', 'postgres', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1',
                          '-U', 'btty', '-d', database], sql.encode())


def snapshot(database):
    return json.loads(pg(database, (ROOT / 'infra/local/database-snapshot.sql').read_text()))


def sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def write(path, value):
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + '\n')


def save(manifest):
    write(backup_dir / 'manifest.json', manifest)


def load():
    manifest = json.loads((backup_dir / 'manifest.json').read_text())
    for name in manifest['files']:
        if sha(backup_dir / name) != manifest['files'][name]['sha256']:
            raise RuntimeError('Backup checksum mismatch: ' + name)
    return manifest


def media_inventory(volume):
    script = r"""
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const files={};
function walk(dir){for(const x of fs.readdirSync(dir,{withFileTypes:true})){
 const p=path.join(dir,x.name); if(x.isDirectory())walk(p);
 else if(x.isFile()){const hash=crypto.createHash('sha256'),fd=fs.openSync(p,'r'),buf=Buffer.alloc(1024*1024);try{let n;while((n=fs.readSync(fd,buf,0,buf.length,null))>0)hash.update(buf.subarray(0,n));}finally{fs.closeSync(fd);}files[path.relative('/media',p)]={bytes:fs.statSync(p).size,sha256:hash.digest('hex')};}
 else throw new Error('Unsupported media entry');
}}walk('/media');process.stdout.write(JSON.stringify(files));
"""
    return json.loads(run(['docker', 'run', '--rm', '-i', '--network', 'none', '--memory', '256m',
                          '--mount', f'type=volume,source={volume},target=/media,readonly',
                          '--entrypoint', 'node', APP_IMAGE, '-'], script.encode()))


def prisma(arguments, database='btty'):
    if database != 'btty' and not re.fullmatch(r'btty_(restore|empty)_stage_a_[a-z0-9_]+', database):
        raise RuntimeError('Refused unexpected database target')
    script = """
const {spawnSync}=require('child_process');
const u=new URL(process.env.DATABASE_URL); u.pathname='/'+%s;
const r=spawnSync('/app/node_modules/.bin/prisma',%s,{env:{...process.env,DATABASE_URL:u.toString()},encoding:'utf8'});
process.stdout.write(r.stdout||'');process.stderr.write(r.stderr||'');process.exitCode=r.status===null?1:r.status;
""" % (json.dumps(database), json.dumps(arguments))
    return run(COMPOSE + ['run', '--rm', '--no-deps', '-T', '--volume', f'{ROOT}:/btty-source:ro',
                          '--entrypoint', 'node', 'app', '-'], script.encode())


def schema_diff(database, reference_schema=SCHEMA):
    return prisma(['migrate', 'diff', '--from-schema-datasource', '/btty-source/' + reference_schema,
                   '--to-schema-datamodel', '/btty-source/' + reference_schema, '--exit-code'], database)


def new_database(kind):
    name = f'btty_{kind}_stage_a_' + dt.datetime.now(dt.timezone.utc).strftime('%Y%m%d_%H%M%S_') + secrets.token_hex(3)
    run(COMPOSE + ['exec', '-T', 'postgres', 'createdb', '-U', 'btty', name])
    return name


def freeze():
    run(COMPOSE + ['stop', 'gateway', 'app'])


def thaw():
    run(COMPOSE + ['up', '-d', '--pull', 'never', '--wait', '--wait-timeout', '300', 'app', 'gateway'])


def backup():
    backup_dir.mkdir(parents=True, exist_ok=False)
    freeze()
    try:
        manifest = {'format': 1, 'createdAt': dt.datetime.now(dt.timezone.utc).isoformat(),
                    'upstream': '2174aebd2a17663f7617c6e84d481e81a67130d0',
                    'gitCommit': run(['git', 'rev-parse', 'HEAD']).decode().strip(),
                    'snapshot': snapshot('btty'), 'media': media_inventory('btty-dev_uploads'), 'files': {}}
        with (backup_dir / 'app.dump').open('wb') as stream:
            run(COMPOSE + ['exec', '-T', 'postgres', 'pg_dump', '-U', 'btty', '-d', 'btty',
                           '--no-owner', '--no-acl', '-Fc'], output=stream)
        with (backup_dir / 'uploads.tar').open('wb') as stream:
            run(['docker', 'run', '--rm', '--network', 'none', '--memory', '128m', '--mount',
                 'type=volume,source=btty-dev_uploads,target=/media,readonly', '--entrypoint', 'tar',
                 PG_IMAGE, '-C', '/media', '-cf', '-', '.'], output=stream)
        for name in ['app.dump', 'uploads.tar']:
            path = backup_dir / name
            if not path.stat().st_size:
                raise RuntimeError('Empty backup artifact')
            manifest['files'][name] = {'sha256': sha(path), 'bytes': path.stat().st_size}
        # C adds immutable private media, outside public /uploads. Include it
        # whenever the explicit volume exists; old manifests remain restorable.
        private_volume = 'btty-dev_btty-assets'
        if subprocess.run(['docker','volume','inspect',private_volume], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0:
            manifest['privateMedia'] = media_inventory(private_volume)
            with (backup_dir / 'private-media.tar').open('wb') as stream:
                run(['docker','run','--rm','--network','none','--memory','128m','--mount',
                     f'type=volume,source={private_volume},target=/media,readonly','--entrypoint','tar',PG_IMAGE,'-C','/media','-cf','-','.'], output=stream)
            artifact = backup_dir / 'private-media.tar'
            manifest['files']['private-media.tar'] = {'sha256': sha(artifact), 'bytes': artifact.stat().st_size}
        # Keys are deliberately outside the backup directory, separately protected.
        keys = ROOT / '.secrets/backups' / backup_dir.name
        keys.mkdir(parents=True, exist_ok=False)
        for name in ['dev.env', 'local-admin.json']:
            path = ROOT / '.secrets' / name
            if path.exists():
                (keys / name).write_bytes(path.read_bytes())
        manifest['keysPath'] = str(keys.relative_to(ROOT))
        save(manifest)
        print('Backup complete:', backup_dir.relative_to(ROOT), '; tables:', len(manifest['snapshot']),
              '; media files:', len(manifest['media']))
    finally:
        if resume_after_backup:
            thaw()


def restore_check(reference_schema=SCHEMA):
    manifest = load()
    database = new_database('restore')
    with (backup_dir / 'app.dump').open('rb') as stream:
        # stream input avoids loading real backup contents into logs or argv.
        result = subprocess.run(COMPOSE + ['exec', '-T', 'postgres', 'pg_restore', '-U', 'btty',
                                 '-d', database, '--no-owner', '--no-acl', '--exit-on-error'],
                                stdin=stream, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=300)
    if result.returncode:
        (REPORT / 'restore-error.log').write_bytes(result.stderr)
        raise RuntimeError('Restore failed; inspect private report')
    if snapshot(database) != manifest['snapshot']:
        raise RuntimeError('Restored database fingerprints differ')
    volume = 'btty-stage-a-restore-uploads-' + secrets.token_hex(6)
    run(['docker', 'volume', 'create', volume])
    with (backup_dir / 'uploads.tar').open('rb') as stream:
        result = subprocess.run(['docker', 'run', '--rm', '-i', '--network', 'none', '--memory', '128m',
                                 '--mount', f'type=volume,source={volume},target=/media', '--entrypoint',
                                 'tar', PG_IMAGE, '-C', '/media', '-xf', '-'], stdin=stream,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=300)
    if result.returncode or media_inventory(volume) != manifest['media']:
        raise RuntimeError('Restored media differ')
    private_restored = None
    if 'privateMedia' in manifest:
        private_restored = 'btty-stage-c-restore-private-' + secrets.token_hex(6)
        run(['docker','volume','create',private_restored])
        with (backup_dir / 'private-media.tar').open('rb') as stream:
            result = subprocess.run(['docker','run','--rm','-i','--network','none','--memory','128m','--mount',
                f'type=volume,source={private_restored},target=/media','--entrypoint','tar',PG_IMAGE,'-C','/media','-xf','-'],
                stdin=stream, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=300)
        if result.returncode or media_inventory(private_restored) != manifest['privateMedia']:
            raise RuntimeError('Restored private media differ')
    schema_diff(database, reference_schema)
    manifest['restore'] = {'verifiedAt': dt.datetime.now(dt.timezone.utc).isoformat(),
                           'database': database, 'mediaVolume': volume, 'privateMediaVolume': private_restored, 'schemaMatches': True}
    save(manifest)
    print('Restore verified: every table fingerprint and every media checksum match; schema drift=0.')


def migration_check():
    manifest = load()
    if not manifest.get('restore', {}).get('schemaMatches'):
        raise RuntimeError('Verified restore required')
    baseline = ROOT / Path(SCHEMA).parent / 'migrations' / BASELINE / 'migration.sql'
    before = snapshot(manifest['restore']['database'])
    prisma(['migrate', 'resolve', '--applied', BASELINE, '--schema', '/btty-source/' + SCHEMA],
           manifest['restore']['database'])
    prisma(['migrate', 'deploy', '--schema', '/btty-source/' + SCHEMA], manifest['restore']['database'])
    schema_diff(manifest['restore']['database'])
    if snapshot(manifest['restore']['database']) != before:
        raise RuntimeError('Baseline adoption changed restored data')
    empty = new_database('empty')
    prisma(['migrate', 'deploy', '--schema', '/btty-source/' + SCHEMA], empty)
    schema_diff(empty)
    prisma(['migrate', 'deploy', '--schema', '/btty-source/' + SCHEMA], empty)
    manifest['migrationCheck'] = {'verifiedAt': dt.datetime.now(dt.timezone.utc).isoformat(),
                                  'emptyDatabase': empty, 'baselineSha256': sha(baseline)}
    save(manifest)
    print('Migrations verified on restored and empty databases; repeat deploy passed; original rows unchanged.')


def prepare_baseline():
    manifest = load()
    if not manifest.get('restore', {}).get('schemaMatches'):
        raise RuntimeError('Verified restore required before preparing baseline')
    schema_diff('btty')
    directory = ROOT / Path(SCHEMA).parent / 'migrations'
    target = directory / BASELINE / 'migration.sql'
    if target.exists():
        raise RuntimeError('Baseline already exists; it must not be overwritten')
    sql = prisma(['migrate', 'diff', '--from-empty', '--to-schema-datamodel',
                  '/btty-source/' + SCHEMA, '--script'])
    if not sql.startswith(b'--') or not sql.rstrip().endswith(b';') or b'CREATE TABLE' not in sql or b'DROP TABLE' in sql:
        raise RuntimeError('Unexpected baseline SQL')
    target.parent.mkdir(parents=True, exist_ok=False)
    target.write_bytes(sql)
    (directory / 'migration_lock.toml').write_text('provider = "postgresql"\n')
    print('Baseline SQL generated from pinned Prisma 6.5.0; review before migration-check/adoption.')


def adopt():
    manifest = load()
    baseline = ROOT / Path(SCHEMA).parent / 'migrations' / BASELINE / 'migration.sql'
    if manifest.get('migrationCheck', {}).get('baselineSha256') != sha(baseline):
        raise RuntimeError('Verified migration rehearsal for this SQL required')
    if not manifest.get('gateCheck', {}).get('passed'):
        raise RuntimeError('Verified startup gate required')
    freeze()
    try:
        before = snapshot('btty')
        schema_diff('btty')
        existing = pg('btty', "SELECT to_regclass('public._prisma_migrations') IS NOT NULL;").strip() == b't'
        if not existing:
            prisma(['migrate', 'resolve', '--applied', BASELINE, '--schema', '/btty-source/' + SCHEMA])
        prisma(['migrate', 'deploy', '--schema', '/btty-source/' + SCHEMA])
        schema_diff('btty')
        if snapshot('btty') != before:
            raise RuntimeError('Data changed during migration adoption')
        manifest['adopted'] = {'verifiedAt': dt.datetime.now(dt.timezone.utc).isoformat(),
                                'dataUnchanged': True, 'baselineSha256': sha(baseline)}
        save(manifest)
        print('Existing database now has versioned migration history; all pre-existing table fingerprints unchanged.')
    finally:
        thaw()


def gate_check():
    manifest = load()
    if not manifest.get('migrationCheck'):
        raise RuntimeError('Migration rehearsal required')
    directory = ROOT / Path(SCHEMA).parent / 'migrations'

    def gate(database, expected, override=None):
        script = """
const {spawnSync}=require('node:child_process');
const u=new URL(process.env.DATABASE_URL);u.pathname='/'+%s;
const r=spawnSync('node',['/app/infra/local/migrate.cjs'],{env:{...process.env,DATABASE_URL:u.toString()},encoding:'utf8'});
if((r.status===0)!==%s){process.stderr.write(r.stdout||'');process.stderr.write(r.stderr||'');process.exitCode=1;}
""" % (json.dumps(database), json.dumps(expected == 0))
        mounts = ['--volume', f'{ROOT}/infra/local/migrate.cjs:/app/infra/local/migrate.cjs:ro',
                  '--volume', f'{override or directory}:/app/{Path(SCHEMA).parent}/migrations:ro']
        run(COMPOSE + ['run', '--rm', '--no-deps', '-T'] + mounts + ['--entrypoint', 'node', 'app', '-'], script.encode())

    gate(manifest['restore']['database'], 0)
    tampered = REPORT / ('tampered-migrations-' + secrets.token_hex(4))
    shutil.copytree(directory, tampered)
    file = tampered / BASELINE / 'migration.sql'
    with file.open('a') as stream:
        stream.write('\n-- test-only edited applied migration\n')
    gate(manifest['restore']['database'], 1, tampered)
    empty = manifest['migrationCheck']['emptyDatabase']
    pg(empty, 'CREATE TABLE btty_stage_a_drift_probe (id text);')
    gate(empty, 1)
    manifest['gateCheck'] = {'passed': True, 'verifiedAt': dt.datetime.now(dt.timezone.utc).isoformat(),
                              'checks': ['valid_history', 'edited_history_rejected', 'schema_drift_rejected']}
    save(manifest)
    print('Startup gate verified: valid history accepted; edited migration and unexpected schema rejected.')


def main():
    global backup_dir, resume_after_backup
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['backup', 'restore-check', 'prepare-baseline', 'migration-check', 'gate-check', 'adopt-baseline', 'verify'])
    parser.add_argument('directory', help='New/existing directory under .local/backups/')
    parser.add_argument('--leave-stopped', action='store_true', help='Do not start application after backup')
    parser.add_argument('--schema-reference', default=SCHEMA, help='Repository-relative schema for restored database verification')
    args = parser.parse_args()
    resume_after_backup = not args.leave_stopped
    if not (ROOT / args.schema_reference).resolve().is_relative_to(ROOT):
        raise SystemExit('Schema reference must be inside repository')
    backup_dir = (ROOT / args.directory).resolve()
    if backup_dir.parent != (ROOT / '.local/backups').resolve():
        raise SystemExit('Backup directory must be a direct child of .local/backups/')
    try:
        if args.action == 'backup': backup()
        elif args.action == 'restore-check': restore_check(args.schema_reference)
        elif args.action == 'migration-check': migration_check()
        elif args.action == 'prepare-baseline': prepare_baseline()
        elif args.action == 'gate-check': gate_check()
        elif args.action == 'adopt-baseline': adopt()
        else:
            load()
            schema_diff('btty')
            print('Backup checksums valid; live schema drift=0.')
    except (RuntimeError, subprocess.SubprocessError) as error:
        raise SystemExit(str(error))

if __name__ == '__main__':
    main()
