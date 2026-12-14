#!/usr/bin/env python3
"""Read-only publishing-denial canary after the full service restart."""
import json
from pathlib import Path
import urllib.request,urllib.error
root=Path(__file__).resolve().parents[2]
env=dict(line.split('=',1) for line in (root/'.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'))
origin=env['BTTY_ORIGIN'].rstrip('/');assert origin.startswith('http://127.0.0.1:')
state=json.loads((root/'.local/reports/first-local-run/smoke-state.json').read_text())
results=[]
for mode in ['now','schedule']:
 request=urllib.request.Request(origin+'/api/public/v1/posts',data=json.dumps({'type':mode}).encode(),method='POST',headers={'Content-Type':'application/json','Authorization':state['apiKey']})
 try:r=urllib.request.urlopen(request,timeout=30)
 except urllib.error.HTTPError as error:r=error
 body=json.loads(r.read())
 assert r.code==403 and body.get('code')=='BTTY_PUBLISHING_DISABLED'
 results.append({'mode':mode,'status':r.code,'publishingDenied':True})
(root/'.local/reports/stage-d/restart-canary.json').write_text(json.dumps(results)+'\n')
print('Post-restart now/schedule canaries: 403 BTTY_PUBLISHING_DISABLED; no publication performed.')
