// Copies only synthetic fixture material inside localhost:14037. Never touches 14007.
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const origin='http://localhost:14037';
const fixture=JSON.parse(await readFile('.local/reports/universal-stage-5/fixtures.json','utf8'));
const r=await fetch(origin+'/preview',{redirect:'manual'});assert.equal(r.status,302);
const cookie=r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
const s=await fetch(origin+'/api/btty/v1/session',{headers:{cookie}});assert.equal(s.status,200);
const headers={cookie,origin,'content-type':'application/json','x-btty-csrf':(await s.json()).csrfToken};
async function api(path,method='GET',body){
  const r=await fetch(origin+'/api/btty/v1'+path,{method,headers:{...headers,'idempotency-key':randomUUID()},...(body?{body:JSON.stringify(body)}:{})});
  assert(r.ok,'Isolated fixture API status '+r.status);return r.json();
}
const source=await api('/content/'+fixture.contentIds[1]);assert.equal(source.type,'SOCIAL');
const copy=await api('/content/'+source.id+'/duplicate','POST',{expectedVersion:source.version});
let item=await api('/content/'+copy.id);
await api('/content/'+item.id,'PATCH',{expectedVersion:item.version,title:'Самостоятельная публикация · новый редактор'});
item=await api('/content/'+item.id);
assert.equal(item.type,'SOCIAL');assert.equal(item.caseId,null);
const history=await api('/content/'+item.id+'/delivery-history');
assert.equal(history.approvals.length,0);assert.equal(history.commands.length,0);
const accounts=await api('/content/capabilities');
await writeFile('.local/reports/social-workspace/fixture.json',JSON.stringify({id:item.id,url:origin+'/btty/content/'+item.id,publications:item.publications.map(p=>({id:p.id,kind:p.kind,integrationId:p.integrationId})),accounts:accounts.map(a=>({name:a.name,platformKey:a.platformKey,formats:a.formats,unverifiedFormats:a.unverifiedFormats,status:a.status})),isolated:true,noApprovalsOrCommands:true},null,2));
console.log('Synthetic SOCIAL copy prepared on isolated preview, without approvals/dispatch commands');
