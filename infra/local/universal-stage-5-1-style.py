#!/usr/bin/env python3
"""Reload scoped acceptance CSS without another application build or touching 14007."""
import json, subprocess
from pathlib import Path
root = Path(__file__).resolve().parents[2]
report = root / '.local/reports/universal-stage-5'
state = json.loads((report / 'state.json').read_text())
assert state['preview'].startswith('btty-universal-stage5-') and state['restoreVerified']
styles = ['content-editor.css', 'protected-calendar.css']
(report / 'stage5-1.css').write_text('\n'.join((root / 'apps/frontend/src/components/btty' / file).read_text() for file in styles))
config = report / 'nginx.conf'
source = config.read_text()
before = root / '.local/reports/universal-stage-5-1/nginx-before.conf'
if not before.exists(): before.write_text(source)
if 'location = /btty-stage5-1.css' not in source:
    source = source.replace('        location /api/ {', '''        location = /btty-stage5-1.css {
            alias /stage5-report/stage5-1.css;
            default_type text/css;
            add_header Cache-Control "no-store" always;
            add_header X-Content-Type-Options "nosniff" always;
        }
        location /api/ {''', 1)
    source = source.replace('        location / {', '''        location / {
            proxy_set_header Accept-Encoding "";
            sub_filter_once on;
            sub_filter '</head>' '<link rel="stylesheet" href="/btty-stage5-1.css" /></head>';''', 1)
    config.write_text(source)
subprocess.run(['docker', 'exec', state['preview'], 'nginx', '-t', '-c', '/stage5-nginx.conf'], check=True)
subprocess.run(['docker', 'exec', state['preview'], 'nginx', '-s', 'reload', '-c', '/stage5-nginx.conf'], check=True)
print('Scoped editor/calendar CSS refreshed only in localhost:14037 acceptance preview')
