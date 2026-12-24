// Narrow offline checks for the new network boundary. No provider/DB writes.
const assert=require('node:assert/strict');
const {previewUrl,linkMetadata,previewImage}=require('/app/apps/backend/dist/libraries/btty/src/link-preview/metadata');
const {ssrfSafeDispatcher}=require('/app/apps/backend/dist/libraries/nestjs-libraries/src/dtos/webhooks/ssrf.safe.dispatcher');
const sharp=require('/app/node_modules/sharp');
(async()=>{
 for(const url of ['http://127.0.0.1','http://2130706433','http://[::1]','http://[::ffff:127.0.0.1]','http://169.254.169.254','http://10.1.1.1','http://192.168.1.1','http://localhost','https://foo.local','file:///etc/passwd','https://x:pass@example.com','https://example.com:8080'])assert.throws(()=>previewUrl(url));
 assert.equal(previewUrl('/photo.png','https://example.com/a').href,'https://example.com/photo.png');
 const nativeFetch=global.fetch,png=await sharp({create:{width:4,height:4,channels:3,background:'#167'}}).png().toBuffer();let calls=[];
 const reply=(body,type='text/html',status=200,headers={})=>new Response(body,{status,headers:{'content-type':type,...headers}});
 global.fetch=async(url,init)=>{
  assert.equal(init.redirect,'manual');assert.equal(init.dispatcher,ssrfSafeDispatcher);assert(!init.headers.Cookie&&!init.headers.Authorization);calls.push(String(url));
  if(String(url).endsWith('/image.png'))return reply(png,'image/png');
  if(String(url).endsWith('/redirect'))return reply(null,'text/html',302,{location:'http://127.0.0.1/private'});
  if(String(url).endsWith('/large'))return reply('x'.repeat(2*1024*1024+1));
  if(String(url).endsWith('/not-html'))return reply('{}','application/json');
  if(String(url).endsWith('/bad-image'))return reply('<svg/>','image/png');
  const bad=String(url).endsWith('/svg');
  return reply('<title>Fallback</title><meta property="og:title" content="Title &amp; text"><meta name="description" content="Description"><meta property="og:image" content="'+(bad?'/bad-image':'/image.png')+'"><script>globalThis.__metadataScriptRan=true</script>');
 };
 try {
  const metadata=await linkMetadata('orgA','https://example.com/page');assert.equal(metadata.title,'Title & text');assert.equal(metadata.description,'Description');assert(metadata.imageId);assert(previewImage('orgA',metadata.imageId));assert.equal(previewImage('orgB',metadata.imageId),undefined);assert.equal(global.__metadataScriptRan,undefined);
  assert.equal((await sharp(previewImage('orgA',metadata.imageId)).metadata()).format,'webp');
  const count=calls.length;await linkMetadata('orgA','https://example.com/page');assert.equal(calls.length,count);await linkMetadata('orgB','https://example.com/page');assert(calls.length>count);
  for(const path of ['/redirect','/large','/not-html'])assert.equal((await linkMetadata('orgA','https://example.com'+path)).status,'unavailable');
  assert(!calls.some(url=>url.includes('127.0.0.1')));
  const svg=await linkMetadata('orgA','https://example.com/svg');assert.equal(svg.status,'ready');assert.equal(svg.imageId,undefined);
  for(let i=0;i<12;i++){try{await linkMetadata('limited','https://example.com/'+i);}catch{}}
  await assert.rejects(()=>linkMetadata('limited','https://example.com/over-limit'),/RATE_LIMIT/);
  console.log('PASS: URL policy, mandatory pinned dispatcher, redirect rejection, size/type limits, inert HTML, raster normalization, tenant image isolation, cache and rate limit');
 }finally{global.fetch=nativeFetch;}
})().catch(error=>{console.error(error);process.exit(1);});
