const {test}=require('node:test'),assert=require('node:assert/strict');
const {canonicalArticle}=require('/app/apps/backend/dist/libraries/btty/src/cases/article-content');
test('canonical HTML retains rich article structures without changing the native sanitizer',()=>{
 const html='<h4>Заголовок</h4><p>Абзац <em>курсив</em> <strong>жирный</strong></p><ol start="3"><li>Первый</li><li>Второй</li></ol><a href="https://example.invalid">Источник</a><img src="https://btty-assets.invalid/00000000-0000-4000-8000-000000000001" alt="Схема" data-btty-asset-version="00000000-0000-4000-8000-000000000001">';
 const result=canonicalArticle({body:html,format:'html'}).body;for(const part of ['<h4>','<em>','<ol start="3">','Источник','alt="Схема"','data-btty-asset-version'])assert.ok(result.includes(part),part);assert.equal(canonicalArticle({body:result,format:'html'}).body,result);
});
test('canonical sanitizer removes active content and event attributes',()=>{
 const body=canonicalArticle({body:'<script>alert(1)</script><p onclick="alert(1)">Текст</p><a href="javascript:alert(1)">ссылка</a><img src="https://example.invalid/x.png" onerror="alert(1)"><iframe src="https://example.invalid"></iframe>',format:'html'}).body;assert.doesNotMatch(body,/<script|onclick|javascript:|onerror|iframe/);assert.match(body,/Текст/);
});
