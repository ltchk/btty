import { fingerprint, normalizeMaterials, parse, createCaseSchema, patchMasterSchema } from '../src/cases/contracts';

describe('master article contracts', () => {
  test('hash ignores JSONB key ordering but preserves editorial array ordering', () => {
    expect(fingerprint({ b: 2, a: ['x', 'y'] })).toBe(fingerprint({ a: ['x', 'y'], b: 2 }));
    expect(fingerprint(['x', 'y'])).not.toBe(fingerprint(['y', 'x']));
  });
  test('rejects publishing directives and tenant spoofing', () => {
    for (const extra of [{ organizationId: 'foreign' }, { state: 'PUBLISHED' }, { approval: true }, { type: 'now' }]) {
      expect(() => parse(createCaseSchema, { title: 'Case', ...extra })).toThrow();
    }
    expect(() => parse(patchMasterSchema, { expectedVersion: 1, sync: true })).toThrow();
  });
  test('requires a valid calendar date', () => {
    expect(() => parse(createCaseSchema, { title: 'Case', workDate: '2026-02-30' })).toThrow();
    expect(parse(createCaseSchema, { title: 'Case', workDate: '2024-02-29' }).workDate).toBe('2024-02-29');
  });
  test('Drive links are normalized without query secrets; no arbitrary fetch targets', () => {
    const links = normalizeMaterials([{ kind: 'drive', url: 'https://docs.google.com/document/d/fixture-id/edit?usp=sharing' }]);
    expect(links[0]).toMatchObject({ url: 'https://docs.google.com/document/d/fixture-id', sourceId: 'fixture-id' });
    for (const url of ['http://127.0.0.1/private', 'https://evil.example/file/d/id', 'https://user:pass@drive.google.com/file/d/id']) {
      expect(() => normalizeMaterials([{ kind: 'drive', url }])).toThrow();
    }
  });
});
