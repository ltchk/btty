import { randomUUID } from 'crypto';
import { contentSchema, derivedSchema, importSchema, proposalSchema } from '../src/editorial/contracts';
import { platforms, rulesFor } from '../src/editorial/platforms';
import { parse } from '../src/cases/contracts';
const base = { variantKey: 'telegram-short', platformKey: 'telegram', formatKey: 'short_video', sourceMasterRevisionId: randomUUID(), content: { body: 'Confirmed' } };
describe('editorial contracts', () => {
  it('covers seven requested platforms and allows future platform/format keys', () => {
    expect(platforms().map(p => p.key)).toEqual(['telegram','vk','ok','dzen','max','instagram','tiktok']);
    expect(parse(derivedSchema, {...base, platformKey:'future',formatKey:'carousel'}).platformKey).toBe('future');
  });
  it('retains rich content, media order, cover and inert provider parameters', () => {
    const media=[{assetVersionId:randomUUID(),cover:false},{assetVersionId:randomUUID(),cover:true}];
    const rich=parse(contentSchema,{title:'A',body:'B',summary:'C',hashtags:['tree'],links:['https://example.invalid/a'],settings:{mode:'draft'},media});
    expect(rich.media).toEqual(media); expect(rich.summary).toBe('C');
  });
  it('rejects duplicate media and two covers', () => {
    const id=randomUUID();
    expect(()=>parse(contentSchema,{media:[{assetVersionId:id},{assetVersionId:id}]})).toThrow();
    expect(()=>parse(contentSchema,{media:[{assetVersionId:id,cover:true},{assetVersionId:randomUUID(),cover:true}]})).toThrow();
  });
  it.each(['organizationId','state','approval','send','integrationId'])('does not accept injected %s authority', field => {
    expect(()=>parse(derivedSchema,{...base,[field]:'forged'})).toThrow();
  });
  it('rejects executable URLs, unconstrained nested settings and unsupported formatting', () => {
    for (const v of [{links:['javascript:alert(1)']},{settings:{nested:{a:{b:{c:{d:{e:'too deep'}}}}}}},{format:'script'}]) expect(()=>parse(contentSchema,v)).toThrow();
  });
  it('accepts bounded native provider arrays and rejects prototype keys and non-finite numbers',()=>{
    expect(parse(contentSchema,{settings:{collaborators:['team'],options:{enabled:true}}}).settings.collaborators).toEqual(['team']);
    for(const settings of [JSON.parse('{"__proto__":{"polluted":true}}'),{value:Infinity},{values:Array(101).fill('x')}])expect(()=>parse(contentSchema,{settings})).toThrow();
  });
  it('accepts Telegram button rows in versions and destinations without relaxing the general depth limit',()=>{
    const buttons=[{label:'Канал',url:'https://telegram.org/'},{label:'Боты',url:'https://core.telegram.org/bots'}];
    const fields={button:{label:'',url:'',rows:[buttons,[buttons[1]]]}};
    for(const settings of [{bttyEditorFields:[fields]},{bttyTelegram:fields}])
      expect(parse(contentSchema,{settings}).settings).toEqual(settings);
    for(const settings of [{other:[fields]},{bttyEditorFields:[{button:{rows:[[{...buttons[0],nested:{a:1}}]]}}]}])
      expect(()=>parse(contentSchema,{settings})).toThrow();
  });
  it('has a closed result protocol without approval capabilities', () => {
    expect(parse(proposalSchema,{outcome:'no_change',explanation:'Unrelated fact'}).outcome).toBe('no_change');
    expect(()=>parse(proposalSchema,{outcome:'changed',content:{body:'A'},explanation:'B',approve:true})).toThrow();
    expect(rulesFor('max','post').deliverySupported).toBe(false);
  });
  it('validates import source identities and rejects duplicate external variants', () => {
    const item={externalId:'a',variantKey:'a',platformKey:'vk',formatKey:'post',content:{body:'B'}};
    expect(()=>parse(importSchema,{sourceSystem:'make',externalCaseId:'a',sourceVersion:'1',case:{title:'A'},publications:[item,item]})).toThrow();
  });
});
