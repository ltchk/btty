import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const origin = 'http://localhost:14037';
async function session(reader = false) {
  const r = await fetch(origin + '/preview' + (reader ? '?role=reader' : ''), { redirect: 'manual' });
  assert.equal(r.status, 302);
  const cookie = r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  const s = await fetch(origin + '/api/btty/v1/session', { headers: { cookie } });
  assert.equal(s.status, 200);
  return { cookie, origin, 'content-type': 'application/json', 'x-btty-csrf': (await s.json()).csrfToken };
}
const admin = await session(), reader = await session(true);
const title = 'API 5.1 · ' + randomUUID();
const r = await fetch(origin + '/api/btty/v1/content', { method: 'POST', headers: { ...admin, 'idempotency-key': randomUUID() }, body: JSON.stringify({ type: 'SOCIAL', format: 'post', title }) });
assert.equal(r.status, 201); const item = await r.json();
for (const path of ['/catalog/materials?q=' + encodeURIComponent(title), '/home']) {
  const response = await fetch(origin + '/api/btty/v1' + path, { headers: admin });
  assert.equal(response.status, 200); const data = await response.json();
  const row = (data.rows || data.materials).find(row => row.id === item.id);
  assert(row); assert.deepEqual(row.platforms, []); assert.deepEqual(row.photos, []); assert.equal(row.caseId, null); assert.equal(row.type, 'SOCIAL');
}
for (const path of ['/catalog/materials', '/content/capabilities']) {
  const response = await fetch(origin + '/api/btty/v1' + path, { headers: admin }); assert.equal(response.status, 200);
  const data = await response.json();
  if (data.rows) for (const row of data.rows) { assert(Array.isArray(row.platforms)); assert(Array.isArray(row.photos)); }
  else for (const account of data) {
    assert('picture' in account); assert.equal('token' in account, false); assert.equal('refreshToken' in account, false);
    assert.equal('scopes' in account, false); assert.equal(typeof account.integrationId, 'string');
  }
}
for (const headers of [reader, { ...admin, 'x-btty-csrf': '' }]) {
  const response = await fetch(origin + '/api/btty/v1/content', { method: 'POST', headers: { ...headers, 'idempotency-key': randomUUID() }, body: JSON.stringify({ type: 'SOCIAL', format: 'post', title }) });
  assert.equal(response.status, 403);
}
const foreign = await fetch(origin + '/api/btty/v1/catalog/materials', { headers: { ...admin, showorg: randomUUID() } }); assert.equal(foreign.status, 403);
console.log(JSON.stringify({ result: 'PASS', groups: ['zero-account SOCIAL home/catalog contract', 'all material arrays and safe account avatar projection', 'reader and CSRF write denial', 'foreign-project denial'] }));
