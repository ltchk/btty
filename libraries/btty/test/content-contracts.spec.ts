import { randomUUID } from 'crypto';
import {
  accountCapabilitiesSchema, createSocialMaterialSchema, formatAvailability,
  parseMaterialDraft, resolveSocialContent,
} from '../src/content/contracts';
import { derivedSchema } from '../src/editorial/contracts';
import { externalPublishingDisabled, assertDraftWrite } from '../src/policy/publishing.policy';

const destination = (changes = {}) => ({
  clientId: randomUUID(), platformKey: 'telegram', formatKey: 'post', ...changes,
});
const capability = accountCapabilitiesSchema.parse({
  platformKey: 'telegram', integrationId: 'channel-one', providerVersion: 'test-adapter-v1',
  status: 'VERIFIED', formats: ['post'],
});

describe('universal material contracts, stage 1', () => {
  it('accepts a social draft without an article, work object or channel', () => {
    const draft = parseMaterialDraft({ type: 'SOCIAL', format: 'post', common: { body: 'Текст' } });
    expect(draft).toMatchObject({ type: 'SOCIAL', destinations: [] });
    expect(draft).not.toHaveProperty('caseId');
    expect(draft).not.toHaveProperty('master');
  });
  it('allows independent drafts without a platform and rejects accounts without a platform', () => {
    const versions = [destination({platformKey:null}),destination({platformKey:null,formatKey:'story'})];
    const draft = createSocialMaterialSchema.parse({type:'SOCIAL',format:'post',destinations:versions});
    expect(draft.destinations.map(v=>[v.platformKey,v.integrationId])).toEqual([[null,null],[null,null]]);
    expect(() => createSocialMaterialSchema.parse({type:'SOCIAL',format:'post',
      destinations:[{...versions[0],integrationId:'channel-one'}]})).toThrow();
  });
  it('keeps canonical article creation separate', () => {
    expect(parseMaterialDraft({ type: 'ARTICLE', title: 'Статья' })).toMatchObject({ type: 'ARTICLE', title: 'Статья' });
    expect(() => parseMaterialDraft({ type: 'ARTICLE', title: 'Статья', destinations: [] })).toThrow();
  });
  it.each(['caseId', 'master', 'sourceMasterRevisionId', 'organizationId', 'approval', 'state', 'send'])
    ('rejects injected %s on a social draft', field => {
      expect(() => parseMaterialDraft({ type: 'SOCIAL', format: 'post', [field]: randomUUID() })).toThrow();
    });
  it('supports independent content per account, including multiple accounts of one network', () => {
    const draft = createSocialMaterialSchema.parse({ type: 'SOCIAL', format: 'post', destinations: [
      destination({ integrationId: 'one', overrides: { body: 'Первый текст' } }),
      destination({ integrationId: 'two', overrides: { body: 'Второй текст' } }),
    ] });
    expect(draft.common).toBeUndefined();
    expect(resolveSocialContent(draft.common, draft.destinations[1].overrides).body).toBe('Второй текст');
  });
  it('rejects repeated destination identities and repeated channel/format combinations', () => {
    const item = destination({ integrationId: 'one' });
    for (const second of [item, { ...item, clientId: randomUUID() }]) {
      expect(() => createSocialMaterialSchema.parse({ type: 'SOCIAL', format: 'post', destinations: [item, second] })).toThrow();
    }
  });
  it('rejects a channel assigned to two post versions, including different formats', () => {
    const first = destination({ integrationId: 'one', overrides: { body: 'Первый' } });
    const second = destination({ integrationId: 'one', overrides: { body: 'Второй' } });
    for (const formatKey of ['post','story']) {
      expect(() => createSocialMaterialSchema.parse({
        type: 'SOCIAL', format: 'post', destinations: [first, {...second, formatKey}],
        common: { settings: { bttyPostVersions: [[first.clientId], [second.clientId]] } },
      })).toThrow();
    }
  });
  it('preserves explicit overrides when shared content changes and does not mutate the source', () => {
    const overrides = { body: 'Свой текст', media: [], settings: { mode: 'custom' } };
    const common = { body: 'Общий', title: 'Заголовок', media: [{ assetVersionId: randomUUID(), cover: true }], settings: { mode: 'shared' } };
    const result = resolveSocialContent(common, overrides);
    expect(result).toMatchObject({ title: 'Заголовок', body: 'Свой текст', media: [], settings: { mode: 'custom' } });
    expect(resolveSocialContent({ ...common, title: 'Новый', body: 'Новый общий' }, overrides)).toMatchObject({ title: 'Новый', body: 'Свой текст' });
    expect(common.media).toHaveLength(1);
  });
  it('validates effective media after applying an override', () => {
    const id = randomUUID();
    expect(() => createSocialMaterialSchema.parse({ type: 'SOCIAL', format: 'post', destinations: [
      destination({ overrides: { media: [{ assetVersionId: id }, { assetVersionId: id }] } }),
    ] })).toThrow();
  });
  it('does not silently relax the existing derivative contract', () => {
    expect(() => derivedSchema.parse({ variantKey: 'old', platformKey: 'telegram', formatKey: 'post', content: {} })).toThrow();
  });
  it('requires the selected account to have verified format support', () => {
    expect(formatAvailability('post', [{ platformKey: 'telegram', integrationId: 'channel-one' }], [capability]).available).toBe(true);
    expect(formatAvailability('story', [{ platformKey: 'telegram', integrationId: 'channel-one' }], [capability]).available).toBe(false);
    expect(formatAvailability('post', [{ platformKey: 'telegram', integrationId: 'other' }], [capability]).available).toBe(false);
    expect(formatAvailability('post', [], [capability]).available).toBe(false);
    expect(formatAvailability('post', [{ platformKey: 'telegram', integrationId: 'channel-one' }], [{ ...capability, status: 'UNKNOWN' }]).available).toBe(false);
  });
  it('checks every selected account and keeps dispatch authorization separate', () => {
    expect(formatAvailability('post', [{ platformKey: 'telegram', integrationId: 'channel-one' }, { platformKey: 'vk', integrationId: 'two' }], [capability]).available).toBe(false);
    expect(externalPublishingDisabled()).toBe(true);
    expect(() => assertDraftWrite('now')).toThrow();
    expect(() => assertDraftWrite('schedule')).toThrow();
  });
  it('does not turn unverified per-format eligibility into supported format', () => {
    const account = accountCapabilitiesSchema.parse({ ...capability, unverifiedFormats: ['story'] });
    const result = formatAvailability('story', [{ platformKey: 'telegram', integrationId: 'channel-one' }], [account]);
    expect(result.available).toBe(false);
    expect(result.reason).toMatch(/не подтверждены/);
  });
});
