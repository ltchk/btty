#!/usr/bin/env python3
"""Full production bootstrap acceptance on the restored stage-6 environment only."""
import argparse, base64, concurrent.futures, http.cookiejar, json, time, urllib.error, urllib.request, uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
REPORT=ROOT/'.local/reports/universal-stage-6'
ORIGIN='http://127.0.0.1:14047'
fixtures=json.loads((REPORT/'fixtures.json').read_text())
credentials=json.loads((ROOT/'.secrets/local-admin.json').read_text())
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--resume',action='store_true');args=parser.parse_args()
results=json.loads((REPORT/'production-http.json').read_text()) if args.resume else []
def key():return str(uuid.uuid4())
class Client:
    def __init__(self,email=None,org=None):
        self.jar=http.cookiejar.CookieJar();self.http=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar));self.org=org;self.csrf=''
        if email:
            self.ok('/auth/login','POST',{'email':email,'password':credentials['password'],'provider':'LOCAL'})
            assert any(c.name=='auth' for c in self.jar),'Ordinary login did not issue a cookie'
            self.csrf=self.ok('/btty/v1/session')['csrfToken']
    def call(self,path,method='GET',body=None,headers=None):
        h={'Origin':ORIGIN,'Content-Type':'application/json','Idempotency-Key':key(),'X-BTTY-CSRF':self.csrf}
        if self.org:h['showorg']=self.org
        h.update(headers or {})
        data=body if isinstance(body,bytes) else json.dumps(body).encode() if body is not None else None
        try:r=self.http.open(urllib.request.Request(ORIGIN+'/api'+path,data=data,method=method,headers=h),timeout=60)
        except urllib.error.HTTPError as e:r=e
        text=r.read()
        try:value=json.loads(text)
        except ValueError:value=text.decode(errors='replace')
        return r.code,value
    def ok(self,path,method='GET',body=None,headers=None):
        status,value=self.call(path,method,body,headers)
        assert status in (200,201),(path,status,str(value)[:300])
        return value
def check(name,work):
    if any(r['name']==name and r['passed'] for r in results):
        print('REUSE '+name,flush=True);return
    work();results.append({'name':name,'passed':True})
    (REPORT/'production-http.json').write_text(json.dumps(results,indent=2)+'\n')
    print('PASS '+name,flush=True)
admin=Client(fixtures['actor']['email'],fixtures['org'])
reader=Client(fixtures['reader']['email'],fixtures['org'])
foreign=Client(fixtures['actor']['email'],fixtures['foreign'])
anon=Client()
def get(cid):return admin.ok('/btty/v1/content/'+cid)
def pubs(item):return [p for p in item['publications'] if p['kind']!='COMMON' and not p['archived']]
def selected(ids):return {'kind':'SELECTED','publicationIds':ids}
def preview(purpose,ids,extra=None):return admin.ok('/btty/v1/review/preview','POST',{'purpose':purpose,'selection':selected(ids),**(extra or {})})
def review(purpose,ids):
    v=preview(purpose,ids)
    return admin.ok('/btty/v1/review/confirm','POST',{'token':v['token'],'key':key()})
def dispatch(ids,extra=None):
    v=preview('DISPATCH',ids,extra)
    return admin.ok('/btty/v1/dispatch/confirm','POST',{'token':v['token'],'key':key()})
def configure(item,p,simulation='success'):
    return admin.ok('/btty/v1/content/'+item['id']+'/publications/'+p['id']+'/target','PATCH',{'expectedVersion':p['version'],'expectedDeliveryVersion':p['deliveryVersion'],'target':{'mode':'FAKE','recipientKey':'fake:stage6:'+p['id'],'simulation':simulation,**({'providerSettings':{'type':'post'}} if p['platformKey']=='wordpress' else {})}})
def social(simulations=()):
    destinations=[{'clientId':key(),'platformKey':'telegram','formatKey':'post','integrationId':fixtures['channels'][i]['id'],'overrides':{'body':'Индивидуальный текст'} if i==1 else {}} for i in range(len(simulations))]
    created=admin.ok('/btty/v1/content','POST',{'type':'SOCIAL','format':'post','title':'Stage 6 · самостоятельный материал','common':{'body':'Общий текст для теста','format':'text'},'destinations':destinations})
    item=get(created['id'])
    for p,simulation in zip(pubs(item),simulations):configure(item,p,simulation)
    return get(item['id'])
def wait_command(cid,expected):
    for _ in range(60):
        c=admin.ok('/btty/v1/dispatch/'+cid)
        if c['status'] in expected:return c
        time.sleep(.5)
    raise AssertionError('Fake worker did not reach expected result')
def authentication():
    assert anon.call('/btty/v1/home')[0] in (401,403)
    assert anon.call('/btty/v1/home',headers={'Cookie':'auth=not-a-session'})[0] in (401,403)
    assert anon.call('/preview')[0] in (401,403,404)
    assert admin.ok('/user/self')['id']==fixtures['actor']['id']
    assert reader.ok('/user/self')['id']==fixtures['reader']['id']
check('normal login cookies, production AuthMiddleware, invalid/anonymous sessions, no test issuer',authentication)
blank=social()
def empty_draft():
    assert blank['caseId'] is None and not any(p['kind']=='MASTER' for p in blank['publications'])
    home=admin.ok('/btty/v1/home');catalog=admin.ok('/btty/v1/catalog/materials')
    for rows in [home['materials'],catalog['rows']]:
        cards=[r for r in rows if r['id']==blank['id']];assert len(cards)==1 and cards[0]['platforms']==[]
    assert reader.ok('/btty/v1/content/'+blank['id'])['id']==blank['id']
check('SOCIAL without channel/case/MASTER; one home/catalog card and non-null arrays',empty_draft)
def authority():
    body={'type':'SOCIAL','format':'post'}
    assert reader.call('/btty/v1/content','POST',body)[0]==403
    for headers in [{'X-BTTY-CSRF':''},{'Origin':'https://foreign.invalid'},{'impersonate':fixtures['reader']['id']}]:
        assert admin.call('/btty/v1/content','POST',body,headers)[0]==403
    assert foreign.call('/btty/v1/content/'+blank['id'])[0]==404
    assert not any(x['id']==blank['id'] for x in foreign.ok('/btty/v1/catalog/materials')['rows'])
check('reader, CSRF, Origin, impersonation, project isolation through full middleware',authority)
def receipts_cas():
    body={'type':'SOCIAL','format':'post','title':'Idempotent stage 6'};headers={'Idempotency-Key':key()}
    a=admin.ok('/btty/v1/content','POST',body,headers);assert admin.ok('/btty/v1/content','POST',body,headers)==a
    assert admin.call('/btty/v1/content','POST',{**body,'title':'different'},headers)[0]==409
    patch={'expectedVersion':get(a['id'])['version'],'common':{'body':'Parallel edit'}}
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        responses=list(pool.map(lambda _:admin.call('/btty/v1/content/'+a['id'],'PATCH',patch),range(2)))
    assert sorted(x[0] for x in responses)==[200,409]
check('idempotent create, conflicting receipts and concurrent CAS',receipts_cas)
item=social(['success','success'])
def common_overrides():
    ids=[p['integrationId'] for p in pubs(item)];assert len(ids)==2 and len(set(ids))==2
    admin.ok('/btty/v1/content/'+item['id'],'PATCH',{'expectedVersion':item['version'],'common':{'body':'Изменённый общий текст'}})
    fresh=get(item['id']);bodies=[p['content']['body'] for p in pubs(fresh)]
    assert set(bodies)=={'Изменённый общий текст','Индивидуальный текст'}
    caps=admin.ok('/btty/v1/content/capabilities')
    assert {c['integrationId'] for c in caps}=={c['id'] for c in fixtures['channels']}
    assert all(c['status']=='VERIFIED' for c in caps)
check('multiple accounts of one network, capabilities and preserved individual text',common_overrides)
def media():
    data=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==')
    boundary='stage6-'+key();body=('--'+boundary+'\r\nContent-Disposition: form-data; name="file"; filename="stage6.png"\r\nContent-Type: image/png\r\n\r\n').encode()+data+('\r\n--'+boundary+'--\r\n').encode()
    uploaded=admin.ok('/media/upload-server','POST',body,{'Content-Type':'multipart/form-data; boundary='+boundary})
    asset=admin.ok('/btty/v1/content/'+blank['id']+'/assets','POST',{'mediaId':uploaded['id'],'externalId':key(),'expectedVersion':0})
    current=get(blank['id']);admin.ok('/btty/v1/content/'+blank['id'],'PATCH',{'expectedVersion':current['version'],'common':{'media':[{'assetVersionId':asset['revision']['id']}]}})
    assert admin.ok('/btty/v1/content/'+blank['id']+'/assets')
    assert admin.ok('/btty/v1/content/'+blank['id']+'/history')['revisions']
check('native upload, immutable media registration and revision history',media)
def approve_and_invalidate():
    fresh=get(item['id']);ids=[p['id'] for p in pubs(fresh)]
    review('SUBMIT',ids);review('APPROVE',ids)
    h=admin.ok('/btty/v1/content/'+item['id']+'/delivery-history');assert len(h['approvals'])==2 and not h['commands']
    fresh=get(item['id']);admin.ok('/btty/v1/content/'+item['id'],'PATCH',{'expectedVersion':fresh['version'],'common':{'body':'Материальная правка'}})
    assert not next(p for p in pubs(get(item['id'])) if not p['overrides'])['activeApprovalId']
check('selected submit/approval, no implicit sends and revision invalidation',approve_and_invalidate)
def duplicate():
    draft=social(['success']);review('APPROVE',[p['id'] for p in pubs(draft)])
    fresh=get(draft['id']);assert pubs(fresh)[0]['activeApprovalId']
    dupe=admin.ok('/btty/v1/content/'+draft['id']+'/duplicate','POST',{'expectedVersion':fresh['version']})
    h=admin.ok('/btty/v1/content/'+dupe['id']+'/delivery-history');assert not h['approvals'] and not h['commands']
check('duplicate preserves content without old approvals or commands',duplicate)
def schedule():
    scheduled=social(['success','success']);ids=[p['id'] for p in pubs(scheduled)];review('APPROVE',ids)
    at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()+7200))
    result=dispatch(ids,{'schedule':{'when':'SCHEDULE','at':at,'timeZone':'UTC'},'plans':[{'publicationId':ids[1],'when':'SCHEDULE','at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()+10800)),'timeZone':'UTC'}]})
    commands=result['commands'];assert len(commands)==2
    rows=admin.ok('/btty/v1/calendar?filter=scheduled')['rows'];assert all(sum(r['id']==c['id'] for r in rows)==1 for c in commands)
    c=admin.ok('/btty/v1/dispatch/'+commands[0]['id']);later=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()+14400))
    admin.ok('/btty/v1/dispatch/'+c['id']+'/reschedule','POST',{'expectedVersion':c['version'],'key':key(),'at':later,'timeZone':'UTC'})
    assert admin.call('/btty/v1/dispatch/'+c['id']+'/cancel','POST',{'expectedVersion':c['version'],'key':key()})[0]==409
    c=admin.ok('/btty/v1/dispatch/'+c['id']);admin.ok('/btty/v1/dispatch/'+c['id']+'/cancel','POST',{'expectedVersion':c['version'],'key':key()})
    assert admin.ok('/btty/v1/dispatch/'+c['id'])['status']=='CANCELLED'
check('common/individual schedule, unique calendar events, reschedule/cancel CAS',schedule)
def timezones():
    t=social(['success']);ids=[p['id'] for p in pubs(t)];review('APPROVE',ids)
    for at,zone in [('2027-03-14T02:30:00-05:00','America/New_York'),('2027-01-03T15:00:00Z','Europe/Moscow')]:
        assert admin.call('/btty/v1/review/preview','POST',{'purpose':'DISPATCH','selection':selected(ids),'schedule':{'when':'SCHEDULE','at':at,'timeZone':zone}})[0]==422
check('server rejects DST gaps and mismatched offset/IANA zone',timezones)
def results_partial():
    partial=social(['success','safe_error','timeout_after']);ids=[p['id'] for p in pubs(partial)];review('APPROVE',ids)
    view=preview('DISPATCH',ids);body={'token':view['token'],'key':key()}
    result=admin.ok('/btty/v1/dispatch/confirm','POST',body)
    replay=admin.ok('/btty/v1/dispatch/confirm','POST',body)
    assert [c['id'] for c in replay['commands']]==[c['id'] for c in result['commands']]
    commands=[wait_command(c['id'],{'SENT','FAILED_SAFE','UNKNOWN'}) for c in result['commands']]
    assert {c['status'] for c in commands}=={'SENT','FAILED_SAFE','UNKNOWN'}
    unknown=next(c for c in commands if c['status']=='UNKNOWN');assert unknown['requiresReconciliation']
    at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()+7200))
    assert admin.call('/btty/v1/dispatch/'+unknown['id']+'/retry','POST',{'expectedVersion':unknown['version'],'key':key(),'at':at,'timeZone':'UTC'})[0] in (409,422)
    time.sleep(2);again=admin.ok('/btty/v1/dispatch/'+unknown['id']);assert len(again['attempts'])==1
    h=admin.ok('/btty/v1/content/'+partial['id']+'/delivery-history');assert len(h['commands'])==3
check('real interval fake worker, partial SENT/FAILED_SAFE/UNKNOWN and no blind retry',results_partial)
def article():
    c=admin.ok('/btty/v1/content','POST',{'type':'ARTICLE','title':'Stage 6 · статья','master':{'title':'Stage 6 · статья','body':'Каноническая статья','format':'text'}})
    a=get(c['id']);assert a['caseId']
    assert admin.ok('/btty/v1/cases/'+a['caseId'])['id']==a['caseId']
    p=next(p for p in a['publications'] if p['kind']=='MASTER')
    admin.ok('/btty/v1/content/'+a['id']+'/publications/'+p['id']+'/target','PATCH',{'expectedVersion':p['version'],'expectedDeliveryVersion':p['deliveryVersion'],'integrationId':fixtures['channels'][3]['id'],'target':{'mode':'FAKE','recipientKey':'fake:stage6:'+p['id'],'simulation':'success','providerSettings':{'type':'post'}}})
    review('APPROVE',[p['id']]);r=dispatch([p['id']]);assert wait_command(r['commands'][0]['id'],{'SENT'})['status']=='SENT'
check('ARTICLE legacy case/master compatibility, exact WordPress approval and fake dispatch',article)
def native_denials():
    for mode in ['now','schedule','draft']:
        status,body=admin.call('/posts','POST',{'type':mode});assert status==403 and body.get('code') in ('BTTY_PUBLISHING_DISABLED','BTTY_NATIVE_WRITER_DISABLED')
    common=next(p for p in blank['publications'] if p['kind']=='COMMON')
    assert admin.call('/btty/v1/review/preview','POST',{'purpose':'APPROVE','selection':selected([common['id']])})[0] in (409,422)
check('native editor cannot bypass BTTY; COMMON excluded from approval/delivery',native_denials)
print('Full production bootstrap HTTP acceptance passed: '+str(len(results))+' groups',flush=True)
