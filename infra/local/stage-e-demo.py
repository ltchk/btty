#!/usr/bin/env python3
"""Create/resume a clearly marked, owner-visible demo via guarded HTTP only."""
import http.cookiejar,json,urllib.request,urllib.error,uuid
from pathlib import Path
root=Path(__file__).resolve().parents[2];report=root/'.local/reports/stage-e';proof=report/'demo-proof.json';fixtures=root/'.local/fixtures/stage-e'
env=dict(line.split('=',1) for line in (root/'.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'));origin=env['BTTY_ORIGIN'].rstrip('/');assert origin.startswith('http://127.0.0.1:')
credentials=json.loads((root/'.secrets/local-admin.json').read_text());http=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def raw(path,method='GET',body=None,headers=None):
 request=urllib.request.Request(origin+'/api'+path,data=body,method=method,headers={'Origin':origin,**(headers or {})})
 try:
  with http.open(request,timeout=60) as response:return json.load(response)
 except urllib.error.HTTPError as error:raise RuntimeError('Demo API request refused: HTTP '+str(error.code)+' '+path) from None
raw('/auth/login','POST',json.dumps({'email':credentials['email'],'password':credentials['password'],'provider':'LOCAL'}).encode(),{'Content-Type':'application/json'})
csrf=raw('/btty/v1/session')['csrfToken']
def call(path,method='GET',body=None,key=None):return raw('/btty/v1'+path,method,None if body is None else json.dumps(body).encode(),{'Content-Type':'application/json','X-BTTY-CSRF':csrf,**({'Idempotency-Key':key} if key else {})})
state=json.loads(proof.read_text()) if proof.exists() else {}
def save():proof.write_text(json.dumps(state,indent=2,ensure_ascii=False)+'\n')
if state.get('complete'):
 call('/cases/'+state['caseId']);print('Existing demo retained without overwriting user edits:',origin+'/btty/cases/'+state['caseId']);raise SystemExit()
body='<p><strong>Демонстрационный материал.</strong> Это учебный пример, а не отчёт о реальном объекте.</p><h2>Работы в Берёзовом парке</h2><p>Команда выполнила санитарный уход: убрала сухие ветви, сохранила здоровые деревья и вывезла порубочные остатки.</p><h3>Что вошло в работу</h3><ol start="1"><li>Осмотр деревьев и выбор безопасного порядка работ.</li><li>Удаление сухих ветвей.</li><li>Уборка территории после завершения.</li></ol><p><em>Главное — аккуратная работа и сохранение здоровых деревьев.</em></p><p><a href="https://example.invalid/btty-demo">Демонстрационная ссылка на материалы</a></p>'
if not state.get('caseId'):
 case=call('/cases','POST',{'title':'Демо · Берёзовый парк','address':'Учебная аллея, участок 7 · вымышленный адрес','workDate':'2026-12-10','sourceDescription':'Демонстрационный объект для визуальной приёмки Бэтти. Фотографии — схемы, видео — демонстрация схем. Реальных клиентов, публикаций и внешних подключений нет.','sourceMaterials':[{'kind':'drive','url':'https://docs.google.com/document/d/btty-demo-source/edit','label':'Демонстрационная ссылка · файл не существует'}],'master':{'title':'Санитарный уход в Берёзовом парке','body':body,'format':'html'}},'btty-stage-e-visual-20261214');state={'caseId':case['id'],'media':{},'assets':{},'publications':{}};save()
cid=state['caseId']
for name,mime in [('BTTY-demo-park-before.png','image/png'),('BTTY-demo-park-after.png','image/png'),('BTTY-demo-video.mp4','video/mp4')]:
 if name not in state['media']:
  file=fixtures/name;assert file.is_file(),name
  boundary='btty'+uuid.uuid4().hex;payload=('--'+boundary+'\r\nContent-Disposition: form-data; name="file"; filename="'+name+'"\r\nContent-Type: '+mime+'\r\n\r\n').encode()+file.read_bytes()+('\r\n--'+boundary+'--\r\n').encode()
  m=raw('/media/upload-simple','POST',payload,{'Content-Type':'multipart/form-data; boundary='+boundary});state['media'][name]=m['id'];save()
 if name not in state['assets']:
  a=call('/cases/'+cid+'/assets','POST',{'mediaId':state['media'][name],'sourceSystem':'stage-e-demo','externalId':name,'expectedVersion':0,'sourceVersion':'v1'});state['assets'][name]=a['revision']['id'];save()
a,b,v=[state['assets'][n] for n in ['BTTY-demo-park-before.png','BTTY-demo-park-after.png','BTTY-demo-video.mp4']]
refs=lambda *ids:[{'assetVersionId':id,'cover':i==0 and id!=v} for i,id in enumerate(ids)]
if not state.get('masterPrepared'):
 m=call('/cases/'+cid+'/master');html=body+'<img src="https://btty-assets.invalid/'+a+'" data-btty-asset-version="'+a+'" alt="Демонстрационная схема берёзового парка">'
 m=call('/cases/'+cid+'/master','PATCH',{'expectedVersion':m['version'],'body':html,'media':refs(a,b,v)});state['masterPrepared']=True;state['masterId']=m['id'];state['masterRevisionId']=m['revision']['id'];save()
master=call('/cases/'+cid+'/master')
for platform,format,media in [('telegram','post',refs(a)),('vk','post',refs(a,b)),('ok','post',refs(b)),('dzen','article',refs(a,b)),('max','post',refs(a)),('instagram','short_video',refs(a,v)),('tiktok','short_video',refs(v,b))]:
 if platform not in state['publications']:
  text='Демонстрационный материал для '+{'telegram':'Telegram','vk':'ВКонтакте','ok':'Одноклассников','dzen':'Дзена','max':'MAX','instagram':'Instagram','tiktok':'TikTok'}[platform]+'.\n\nВ учебном Берёзовом парке выполнен санитарный уход: удалены сухие ветви, сохранены здоровые деревья, территория убрана.\n\nЭто подготовленная тестовая версия основной статьи. Реальной внешней публикации нет.'
  p=call('/cases/'+cid+'/publications','POST',{'variantKey':'visual-'+platform,'platformKey':platform,'formatKey':format,'sourceMasterRevisionId':master['revision']['id'],'content':{'title':'Берёзовый парк · '+platform,'body':text,'format':'text','summary':'Демонстрационный результат ухода за деревьями','hashtags':['#БэттиДемо','#уходзадеревьями'],'links':['https://example.invalid/btty-demo'],'media':media}});state['publications'][platform]=p['id'];save()
# Targets are explicit test/manual destinations, never real account connections.
for platform,pid in {'wordpress':master['id'],**state['publications']}.items():
 p=call('/cases/'+cid+'/master') if platform=='wordpress' else call('/cases/'+cid+'/publications/'+pid)
 if p['deliveryVersion']==0:
  mode='MANUAL' if platform in ['wordpress','dzen'] else 'FAKE';label='Демо · '+platform+' · '+('ручная отметка' if mode=='MANUAL' else 'тестовый получатель')
  target={'mode':mode,'recipientKey':('manual:' if mode=='MANUAL' else 'fake:')+'visual-'+platform,'label':label}
  if mode=='FAKE':target['simulation']={'vk':'reject_once','ok':'timeout_after'}.get(platform,'success')
  call('/cases/'+cid+'/publications/'+pid+'/target','PATCH',{'expectedVersion':p['version'],'expectedDeliveryVersion':p['deliveryVersion'],'target':target})
state['complete']=True;save();print('Demo ready without external services:',origin+'/btty/cases/'+cid)
