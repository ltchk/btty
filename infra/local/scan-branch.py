#!/usr/bin/env python3
"""Check outgoing tracked blobs against local secrets without printing values."""
import argparse
import json
from pathlib import Path
import re
import subprocess
parser=argparse.ArgumentParser()
parser.add_argument('--stage', choices=['stage-b','stage-c','stage-d','stage-e'], default='stage-b')
args=parser.parse_args()
root = Path(__file__).resolve().parents[2]
def git(*args):
    return subprocess.check_output(['git', *args], cwd=root)
secrets = set()
env = root / '.secrets/dev.env'
if env.exists():
    for line in env.read_text().splitlines():
        if line and not line.startswith('#'):
            key, value = line.split('=', 1)
            if any(word in key for word in ['PASSWORD', 'SECRET', 'ENCRYPTION_KEY']) and len(value) >= 12:
                secrets.add(value.encode())
for path in [root / '.secrets/local-admin.json', root / '.local/reports/first-local-run/smoke-state.json']:
    if path.exists():
        for key, value in json.loads(path.read_text()).items():
            if key.lower() in ['password', 'apikey', 'token'] and isinstance(value, str) and len(value) >= 12:
                secrets.add(value.encode())
paths = git('ls-files', '-z').decode().split('\0')
for path in filter(None, paths):
    if path.startswith(('.secrets/', '.local/')): raise SystemExit('Private path is tracked')
    file = root / path
    if file.is_file() and any(value in file.read_bytes() for value in secrets): raise SystemExit('Local secret found in tracked file (value withheld)')
objects = git('rev-list', '--objects', 'origin/btty/main..HEAD').decode().splitlines()
count = 0
for line in objects:
    oid = line.split(' ', 1)[0]
    if git('cat-file', '-t', oid).strip() != b'blob': continue
    body = git('cat-file', '-p', oid)
    if any(value in body for value in secrets): raise SystemExit('Local secret found in outgoing history (value withheld)')
    if re.search(rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----', body): raise SystemExit('Private key block found; review required')
    count += 1
result = {'outgoingBlobs': count, 'trackedFiles': len(list(filter(None, paths))), 'knownLocalSecretMatches': 0,
          'privateKeyBlocks': 0, 'scope': 'tracked working files and outgoing branch history; not a proof against all unknown secret formats'}
report = root / ('.local/reports/'+args.stage+'/secret-scan.json')
report.write_text(json.dumps(result, indent=2)+'\n')
print('Secret scan passed:',count,'outgoing blobs; no known local secrets/private key blocks.')
