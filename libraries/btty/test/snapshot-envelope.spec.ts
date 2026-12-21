import { snapshotEnvelope, snapshotVersion } from '../src/content/snapshot-envelope';
import { fingerprint } from '../src/cases/contracts';

const legacy = { organizationId: 'org', caseId: 'case', publicationId: 'pub', revisionId: 'revision',
  contentHash: 'a'.repeat(64), platform: 'telegram', format: 'post', plannedAt: null,
  target: { mode: 'FAKE' as const, recipientKey: 'fake:test', label: '', simulation: 'success' as const }, media: [] };
describe('versioned delivery snapshots', () => {
  it('keeps the original untagged article snapshot unchanged', () => {
    const stored = JSON.parse(JSON.stringify(legacy));
    const result = snapshotEnvelope(stored, { id: 'item', type: 'ARTICLE' }, 1);
    expect(result).toBe(stored);
    expect(snapshotVersion(result)).toBe(1);
    expect(fingerprint(result)).toBe(fingerprint(legacy));
  });
  it('distinguishes a social snapshot without manufacturing a case', () => {
    const value = snapshotEnvelope({ ...legacy, caseId: null }, { id: 'social', type: 'SOCIAL' }, 2);
    expect(value).toMatchObject({ snapshotVersion: 2, contentItemId: 'social', contentItemType: 'SOCIAL', caseId: null });
    expect(snapshotVersion(value)).toBe(2);
    expect(() => snapshotEnvelope({ ...legacy, caseId: null }, { id: 'social', type: 'SOCIAL' }, 1)).toThrow();
  });
  it('supports explicit article v2 while keeping existing approvals v1', () => {
    const value = snapshotEnvelope(legacy, { id: 'article', type: 'ARTICLE' }, 2);
    expect(snapshotVersion(value)).toBe(2);
    expect(snapshotVersion(legacy)).toBe(1);
    expect(fingerprint(value)).not.toBe(fingerprint(legacy));
  });
  it('binds v2 to the selected account without changing an unbound legacy v2', () => {
    const base = { ...legacy, caseId: null };
    const first = snapshotEnvelope({ ...base, snapshotVersion: 2, contentItemId: 'social', contentItemType: 'SOCIAL', integrationId: 'first' }, { id: 'social', type: 'SOCIAL' }, 2);
    const second = snapshotEnvelope({ ...base, snapshotVersion: 2, contentItemId: 'social', contentItemType: 'SOCIAL', integrationId: 'second' }, { id: 'social', type: 'SOCIAL' }, 2);
    expect(fingerprint(first)).not.toBe(fingerprint(second));
    expect(snapshotVersion(snapshotEnvelope(base, { id: 'social', type: 'SOCIAL' }, 2))).toBe(2);
  });
  it.each([null, [], { ...legacy, snapshotVersion: 1 }, { ...legacy, snapshotVersion: 3 },
    { ...legacy, caseId: null }, { ...legacy, contentItemId: 'hidden' },
    { ...legacy, snapshotVersion: 2, contentItemId: 'x', contentItemType: 'SOCIAL' },
    { ...legacy, snapshotVersion: 2, contentItemId: 'x' }])
    ('rejects malformed, mixed, and unknown envelopes without falling back', value => {
      expect(() => snapshotVersion(value)).toThrow();
    });
});
