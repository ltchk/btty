#!/usr/bin/env python3
"""Capture/verify owner-visible demo content and bytes through ordinary session API."""
import argparse,hashlib,http.cookiejar,json,urllib.request,urllib.parse
from pathlib import Path
parser=argparse.ArgumentParser();parser.add_argument('action',choices=['capture','verify']);args=parser.parse_args()
root=Path(__file__).resolve().parents[2];report=root/'.local/reports/stage-e'
env=dict(line.split('=',1) for line in (root/'.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'));origin=env['BTTY_ORIGIN'].rstrip('/');assert origin.startswith('http://127.0.0.1:')
credentials=json.loads((root/'.secrets/local-admin.json').read_text());http=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def raw(path,body=None):
 request=urllib.request.Request(origin+'/api'+path,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json','Origin':origin})
 with http.open(request,timeout=30) as r:return r.read()
def get(path):return json.loads(raw('/btty/v1'+path))
raw('/auth/login',{'email':credentials['email'],'password':credentials['password'],'provider':'LOCAL'})
cases=get('/catalog/cases?q='+urllib.parse.quote('Демо')+'&limit=100')['rows'];snapshot={}
for case in sorted(cases,key=lambda c:c['id']):
 cid=case['id'];card=get('/cases/'+cid);master=get('/cases/'+cid+'/master');publications=get('/cases/'+cid+'/publications');assets=get('/cases/'+cid+'/assets')
 entries=[]
 for pub in [master,*[get('/cases/'+cid+'/publications/'+p['id']) for p in sorted(publications,key=lambda p:p['id'])]]:
  entries.append({'id':pub['id'],'version':pub['version'],'hash':pub['revision']['contentHash'],'approval':pub['activeApprovalId'],'editorialStatus':pub['editorialStatus'],'syncStatus':pub.get('syncStatus'),'fresh':pub.get('fresh'),'publishedRevisionId':pub.get('publishedRevisionId'),'review':get('/publications/'+pub['id']+'/review-history'),'dispatches':get('/publications/'+pub['id']+'/dispatches')})
 media={}
 for asset in assets:
  for v in asset['versions']:
   data=raw('/btty/v1/cases/'+cid+'/asset-versions/'+v['id']+'/download');digest=hashlib.sha256(data).hexdigest();assert digest==v['sha256'];media[v['id']]=digest
 snapshot[cid]={'cardVersion':card['version'],'cardTitle':card['title'],'publications':entries,'media':media}
file=report/'owner-demo-before-restart.json'
if args.action=='capture':file.write_text(json.dumps(snapshot,indent=2,ensure_ascii=False)+'\n');print('Owner demo content/history, commands and media checksums captured:',len(snapshot),'cases')
else:
 assert snapshot==json.loads(file.read_text()),'Owner demo changed across restart'
 (report/'owner-demo-persistence.json').write_text(json.dumps({'cases':len(snapshot),'contentAndDeliveryPreserved':True,'allMediaChecksumsMatch':True})+'\n');print('Owner-visible demo content, commands and all media bytes after restart: PASS')
