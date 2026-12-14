#!/usr/bin/env python3
"""Local synthetic HTTP checks. Publishing requests must be refused server-side."""
import datetime as dt
import http.cookiejar
import json
from pathlib import Path
import urllib.request
import urllib.error

root = Path(__file__).resolve().parents[2]
env = dict(line.split('=', 1) for line in (root / '.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'))
origin = env['BTTY_ORIGIN'].rstrip('/')
assert origin.startswith('http://127.0.0.1:')
credentials = json.loads((root / '.secrets/local-admin.json').read_text())
state = json.loads((root / '.local/reports/first-local-run/smoke-state.json').read_text())
http = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
results = []

def request(path, method='GET', value=None, key=False):
    headers = {'Content-Type': 'application/json'}
    if key: headers['Authorization'] = state['apiKey']
    data = None if value is None else json.dumps(value).encode()
    try:
        response = http.open(urllib.request.Request(origin + path, data=data, method=method, headers=headers), timeout=30)
    except urllib.error.HTTPError as error:
        response = error
    body = response.read()
    try: body = json.loads(body)
    except ValueError: pass
    return response.code, body

def check(name, passed):
    results.append({'check': name, 'passed': bool(passed)})
    print(name + ': ' + ('PASS' if passed else 'FAIL'), flush=True)
    if not passed: raise RuntimeError(name)

def denied(name, path, method, value, key=False):
    code, body = request(path, method, value, key)
    check(name, code == 403 and body.get('code') == 'BTTY_PUBLISHING_DISABLED')

try:
    code, _ = request('/api/auth/login', 'POST', {'email': credentials['email'], 'password': credentials['password'], 'provider': 'LOCAL'})
    check('session_login', code in [200, 201])
    for mode in ['now', 'schedule']:
        denied('public_' + mode, '/api/public/v1/posts', 'POST', {'type': mode}, True)
        denied('session_' + mode, '/api/posts', 'POST', {'type': mode})
    denied('public_status_schedule', '/api/public/v1/posts/' + state['postId'] + '/status', 'PUT', {'status': 'schedule'}, True)
    denied('session_date_schedule', '/api/posts/' + state['postId'] + '/date', 'PUT', {'date': '2030-01-01T10:00:00Z', 'action': 'schedule'})
    denied('draft_repeat', '/api/public/v1/posts', 'POST', {'type': 'draft', 'inter': 7}, True)
    code, editor = request('/api/posts/' + state['postId'])
    check('original_draft_unchanged', code == 200 and state['expectedContent'] in json.dumps(editor) and all(p['state'] == 'DRAFT' for p in editor['posts']))
    body = {'type': 'draft', 'date': (dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=1)).isoformat(),
            'shortLink': False, 'tags': [], 'posts': [{'integration': {'id': state['integrationId']},
            'value': [{'content': 'BTTY Stage A synthetic draft', 'image': []}], 'settings': {'__type': 'telegram'}}]}
    code, created = request('/api/public/v1/posts', 'POST', body, True)
    check('draft_create', code in [200, 201] and bool(created[0]['postId']))
    post_id = created[0]['postId']
    _, editor = request('/api/posts/' + post_id)
    group = editor['posts'][0]['group']
    body['posts'][0]['group'] = group
    body['posts'][0]['value'][0].update(id=post_id, content='BTTY Stage A edited synthetic draft')
    code, _ = request('/api/public/v1/posts', 'POST', body, True)
    check('draft_edit', code in [200, 201])
    code, editor = request('/api/posts/' + post_id)
    check('draft_saved_without_release', code == 200 and editor['posts'][0]['state'] == 'DRAFT'
          and editor['posts'][0]['content'] == 'BTTY Stage A edited synthetic draft'
          and not editor['posts'][0].get('releaseURL') and not editor['posts'][0].get('publishedAt'))
finally:
    report = root / '.local/reports/stage-a/http-tests.json'
    report.write_text(json.dumps(results, indent=2) + '\n')
