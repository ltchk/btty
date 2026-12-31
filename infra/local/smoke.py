#!/usr/bin/env python3
"""Local-only Postiz smoke checks. No external accounts, tokens or publication commands."""
from pathlib import Path
import argparse, base64, datetime as dt, hashlib, http.cookiejar, json, os, secrets, struct, subprocess, time, urllib.error, urllib.parse, urllib.request, zlib
root = Path(__file__).resolve().parents[2]
os.chdir(root)
parser = argparse.ArgumentParser()
parser.add_argument('phase', choices=['bootstrap', 'verify'])
args = parser.parse_args()
report = root / '.local/reports/first-local-run'
report.mkdir(parents=True, exist_ok=True)
env = dict(line.split('=', 1) for line in (root/'.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'))
origin = env['BTTY_ORIGIN'].rstrip('/')
if urllib.parse.urlparse(origin).hostname not in ['127.0.0.1', 'localhost']:
    raise SystemExit('Smoke tests are restricted to loopback')
credentials_path = root / '.secrets/local-admin.json'
if not credentials_path.exists():
    if args.phase != 'bootstrap': raise SystemExit('Bootstrap is required')
    fd = os.open(credentials_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, 'w') as stream:
        json.dump({'email': 'admin@btty.local', 'password': secrets.token_urlsafe(24), 'company': 'BTTY Local'}, stream, indent=2)
credentials = json.loads(credentials_path.read_text())
jar = http.cookiejar.CookieJar()
http = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
results = []

def check(name, passed, details=None):
    item = {'check': name, 'passed': bool(passed)}
    if details is not None: item['details'] = details
    results.append(item)
    print(json.dumps(item), flush=True)
    if not passed: raise RuntimeError('Smoke check failed: '+name)

def request(path, method='GET', value=None, key=None, raw=None, content_type=None, allow_error=False):
    headers = {}
    if key: headers['Authorization'] = key
    if value is not None:
        raw = json.dumps(value).encode(); headers['Content-Type'] = 'application/json'
    if content_type: headers['Content-Type'] = content_type
    req = urllib.request.Request(origin+path, data=raw, method=method, headers=headers)
    try:
        with http.open(req, timeout=30) as response:
            body = response.read(); status = response.status
    except urllib.error.HTTPError as error:
        status = error.code; body = error.read()
        (report/'smoke-last-http-error.txt').write_bytes(body)
        if not allow_error: raise RuntimeError(f'{method} {path}: HTTP {status}; see private smoke-last-http-error.txt')
    try: body = json.loads(body)
    except (ValueError, UnicodeDecodeError): pass
    return status, body

compose = ['docker','compose','-p','btty-dev','--env-file','.secrets/dev.env','-f','compose.yaml','-f','compose.local.yaml']
def prisma(body):
    script = "const {PrismaClient}=require('@prisma/client'); const p=new PrismaClient(); (async()=>{"+body+"})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>p.$disconnect());"
    process = subprocess.run(compose+['exec','-T','app','node','-'], input=script, text=True, capture_output=True, timeout=30)
    if process.returncode:
        (report/'smoke-prisma-error.txt').write_text(process.stderr)
        raise RuntimeError('Local fixture query failed; inspect private log')
    return json.loads(process.stdout.strip())

state_path = report/'smoke-state.json'
try:
    status, page = request('/auth/login')
    check('login_page_http', status == 200 and isinstance(page, bytes) and b'<html' in page.lower())
    status, registration = request('/api/auth/can-register')
    if args.phase == 'bootstrap' and registration.get('register'):
        request('/api/auth/register', 'POST', {**credentials, 'provider': 'LOCAL', 'trackSignup': False})
        check('local_admin_registration', True)
    request('/api/auth/login', 'POST', {'email': credentials['email'], 'password': credentials['password'], 'provider': 'LOCAL'})
    check('local_admin_login', True)
    status, owner=request('/api/user/self')
    check('authenticated_session_and_workspace',status==200 and owner.get('email')==credentials['email'] and owner.get('role')=='SUPERADMIN')
    status, registration = request('/api/auth/can-register')
    check('further_registration_closed', registration.get('register') is False)
    if args.phase == 'bootstrap':
        email = json.dumps(credentials['email'])
        fixture = prisma("""
        const u=await p.user.findFirst({where:{email:"""+email+"""},select:{id:true,activated:true}});
        if(!u) throw new Error('Registered owner missing');
        const m=await p.userOrganization.findFirst({where:{userId:u.id},include:{organization:true}});
        if(!m || m.role!=='SUPERADMIN') throw new Error('Local owner role is not SUPERADMIN');
        process.stdout.write(JSON.stringify({organizationId:m.organizationId,organization:m.organization.name,role:m.role,activated:u.activated,apiKey:m.organization.apiKey}));
        """)
        check('workspace_and_owner', fixture['role']=='SUPERADMIN' and fixture['activated'], {'workspace': fixture['organization']})
        # A generated two-pixel image is synthetic test data, not a user asset.
        def chunk(kind, data): return struct.pack('!I',len(data))+kind+data+struct.pack('!I',zlib.crc32(kind+data)&0xffffffff)
        png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',2,2,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\x00'+b'\x30\x90\x60'*2)*2))+chunk(b'IEND',b'')
        if not png.startswith(b'\x89PNG\r\n\x1a\n'):
            raise RuntimeError('PNG fixture encoding error')
        boundary='btty-local-'+secrets.token_hex(12)
        payload=('--'+boundary+'\r\nContent-Disposition: form-data; name="file"; filename="btty-smoke.png"\r\nContent-Type: image/png\r\n\r\n').encode()+png+('\r\n--'+boundary+'--\r\n').encode()
        _, media=request('/api/public/v1/upload','POST',key=fixture['apiKey'],raw=payload,content_type='multipart/form-data; boundary='+boundary)
        media_path=media.get('path') or media.get('url')
        if not media_path: raise RuntimeError('Upload response has no path; inspect API contract')
        relative=media_path.removeprefix(origin)
        if not relative.startswith('/'): relative='/'+relative
        status, uploaded=request(relative)
        check('media_upload_and_read',status==200 and isinstance(uploaded,bytes) and hashlib.sha256(uploaded).digest()==hashlib.sha256(png).digest())
        date=dt.datetime.now(dt.timezone.utc).isoformat()
        # The native draft check needs a recipient only during the two writes.
        fixture['integrationId']='btty-smoke-'+secrets.token_hex(16)
        recipient = json.dumps({'id':fixture['integrationId'],'internalId':fixture['integrationId'],
            'organizationId':fixture['organizationId'],'providerIdentifier':'telegram','type':'social',
            'name':'Проверка черновика','token':'LOCAL_TEST_NO_VALID_TOKEN'})
        prisma("await p.integration.create({data:"+recipient+"});process.stdout.write('true');")
        try:
            body={'type':'draft','date':date,'shortLink':False,'tags':[],'posts':[{'integration':{'id':fixture['integrationId']},'value':[{'content':'Local smoke test draft. No external publication.','image':[{'id':media['id'],'path':media_path}]}],'settings':{'__type':'telegram'}}]}
            request('/api/public/v1/posts','POST',body,key=fixture['apiKey'])
            post=prisma("const x=await p.post.findFirst({where:{organizationId:"+json.dumps(fixture['organizationId'])+",integrationId:"+json.dumps(fixture['integrationId'])+",deletedAt:null},orderBy:{createdAt:'desc'},select:{id:true,group:true,state:true,content:true,publishDate:true,releaseURL:true,publishedAt:true}});process.stdout.write(JSON.stringify(x));")
            check('draft_created_without_publication',post['state']=='DRAFT' and not post['releaseURL'] and not post['publishedAt'])
            body['posts'][0]['value'][0]['id']=post['id']; body['posts'][0]['group']=post['group']
            body['posts'][0]['value'][0]['content']='Local smoke test draft - edited and saved. No external publication.'
            request('/api/public/v1/posts','POST',body,key=fixture['apiKey'])
        finally:
            prisma("await p.integration.update({where:{id:"+json.dumps(fixture['integrationId'])+
                "},data:{disabled:true,deletedAt:new Date()}});process.stdout.write('true');")
        state={**fixture,'postId':post['id'],'mediaPath':relative,'mediaSha256':hashlib.sha256(png).hexdigest(),'expectedContent':body['posts'][0]['value'][0]['content']}
        fd=os.open(state_path,os.O_CREAT|os.O_TRUNC|os.O_WRONLY,0o600)
        with os.fdopen(fd,'w') as stream: json.dump(state,stream,indent=2)
    state=json.loads(state_path.read_text())
    status, integrations=request('/api/public/v1/integrations',key=state['apiKey'])
    check('authenticated_public_api',status==200)
    status, denied=request('/api/public/v1/integrations',key='BTTY_INVALID_TEST_KEY',allow_error=True)
    check('invalid_api_key_rejected',status in [400,401,403])
    status, editor=request('/api/posts/'+state['postId'])
    check('editor_loads_saved_draft',status==200 and state['expectedContent'] in json.dumps(editor))
    post=prisma("const x=await p.post.findUnique({where:{id:"+json.dumps(state['postId'])+"},select:{id:true,state:true,content:true,releaseURL:true,publishedAt:true,publishDate:true}});process.stdout.write(JSON.stringify(x));")
    check('saved_draft_state_and_content',post['state']=='DRAFT' and post['content']==state['expectedContent'] and not post['releaseURL'] and not post['publishedAt'])
    status, media=request(state['mediaPath'])
    check('media_checksum',status==200 and isinstance(media,bytes) and hashlib.sha256(media).hexdigest()==state['mediaSha256'])
    anchor=dt.datetime.fromisoformat(post['publishDate'].replace('Z','+00:00')); start=(anchor-dt.timedelta(days=2)).isoformat(); end=(anchor+dt.timedelta(days=2)).isoformat()
    status, calendar=request('/api/public/v1/posts?'+urllib.parse.urlencode({'startDate':start,'endDate':end}),key=state['apiKey'])
    check('calendar_api_contains_draft',status==200 and state['postId'] in json.dumps(calendar))
    status, ui=request('/')
    check('authenticated_app_page_http',status==200 and isinstance(ui,bytes) and b'<html' in ui.lower())
finally:
    (report/('smoke-'+args.phase+'-results.json')).write_text(json.dumps({'phase':args.phase,'results':results},indent=2)+'\n')
