import { materialCard } from '../src/workspace/material-card';

test('a standalone draft without destinations has an iterable, empty channel list in both projections', () => {
  const row = { id: 'social-draft', type: 'SOCIAL', caseId: null, revisionId: 'common', platforms: null };
  const result = materialCard(row);
  expect(result).toEqual({ id: 'social-draft', type: 'SOCIAL', caseId: null, platforms: [], photos: [], photoCount: 0 });
  expect([...result.platforms]).toEqual([]);
});
test('projection preserves root identity and channels and caps distinct photo previews at three', () => {
  const result = materialCard({ id: 'article', revisionId: 'master', platforms: ['telegram', 'vk'] }, ['a', 'b', 'a', 'c', 'd']);
  expect(result).toEqual({ id: 'article', platforms: ['telegram', 'vk'], photos: ['a', 'b', 'c'], photoCount: 4 });
});
