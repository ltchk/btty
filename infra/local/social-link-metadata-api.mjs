// Isolated acceptance only. Read-only metadata requests; no material/provider writes.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const origin='http://localhost:14037';
async function session(reader=false){
 const r=await fetch(origin+'/preview'+(reader?'?role=reader':''),{redirect:'manual'});assert.equal(r.status,302);
 const cookie=r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
 const s=await fetch(origin+'/api/btty/v1/session',{headers:{cookie}});assert.equal(s.status,200);
 return {cookie,origin,'content-type':'application/json','x-btty-csrf':(await s.json()).csrfToken};
}
const request=(headers,url)=>fetch(origin+'/api/btty/v1/link-preview',{method:'POST',headers,body:JSON.stringify({url})});
assert.equal((await request({'content-type':'application/json'},'https://editorjs.io/')).status,401);
const admin=await session(),reader=await session(true);
assert.equal((await request({...admin,'x-btty-csrf':''},'https://editorjs.io/')).status,403);
assert.equal((await request(reader,'https://editorjs.io/')).status,403);
for(const url of ['http://127.0.0.1','http://[::1]','http://169.254.169.254','file:///etc/passwd'])assert.equal((await request(admin,url)).status,400);
const response=await request(admin,'https://editorjs.io/');assert.equal(response.status,201);
const data=await response.json();assert.equal(data.status,'ready');assert(data.title);assert(data.description);assert(data.imageId);
const imagePath=origin+'/api/btty/v1/link-preview/images/'+data.imageId;
assert.equal((await fetch(imagePath)).status,401);
assert.equal((await fetch(imagePath,{headers:{...admin,showorg:randomUUID()}})).status,403);
const image=await fetch(imagePath,{headers:admin});assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/webp');assert.match(image.headers.get('cache-control'),/no-store/);const bytes=await image.arrayBuffer();assert(bytes.byteLength>0&&bytes.byteLength<=512*1024);
const cached=await (await request(admin,'https://editorjs.io/')).json();assert.equal(cached.imageId,data.imageId);
console.log(JSON.stringify({result:'PASS',groups:['session/CSRF/reader denial','blocked URL rejection','public site title/description/image','protected local WebP and foreign-org denial','cache'],imageBytes:bytes.byteLength}));
