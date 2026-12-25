import { canonicalSocial } from '../src/content/social-content';
import { canonicalArticle } from '../src/cases/article-content';
import { fingerprint } from '../src/cases/contracts';
it('SOCIAL canonical revisions preserve both spoiler forms and include them in the approval hash', () => {
 const body='<p><b><a href="https://example.com/"><tg-spoiler>Скрыто</tg-spoiler></a></b> <span data-btty-spoiler="true">Старое</span></p>';
 const content={body,format:'html' as const};
 expect(canonicalSocial(content).body).toBe(body);
 expect(canonicalSocial({...canonicalSocial(content)})).toEqual(canonicalSocial(content));
 expect(fingerprint(canonicalSocial(content))).not.toBe(fingerprint(canonicalSocial({...content,body:body.replace(/<\/?tg-spoiler>/g,'')})));
 expect(canonicalArticle(content).body).not.toContain('tg-spoiler');
 expect(canonicalArticle(content).body).not.toContain('data-btty-spoiler');
});
it('SOCIAL spoiler support does not allow active markup, unsafe links, events or arbitrary attributes', () => {
 const body=canonicalSocial({format:'html',body:'<script>bad()</script><tg-spoiler onclick="bad()">Текст</tg-spoiler><span data-btty-spoiler="true" onmouseover="bad()">Скрыто</span><a href="javascript:bad()">Ссылка</a><iframe src="https://example.com/"></iframe>'}).body;
 expect(body).toBe('<tg-spoiler>Текст</tg-spoiler><span data-btty-spoiler="true">Скрыто</span><a>Ссылка</a>');
 expect(canonicalSocial({body:'<tg-spoiler>plain</tg-spoiler>',format:'text'}).body).toBe('<tg-spoiler>plain</tg-spoiler>');
});
