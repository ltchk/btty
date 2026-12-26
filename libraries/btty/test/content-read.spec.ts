import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BttyContentService } from '../src/content/content.service';

jest.mock('@gitroom/nestjs-libraries/database/prisma/prisma.service', () => ({}), {virtual: true});
jest.mock('../src/cases/cases.service', () => ({}));
jest.mock('../src/editorial/assets.service', () => ({}));
jest.mock('../src/content/social-content', () => ({}));

const publications = [
  { id: 'common', kind: 'COMMON', version: 3 },
  { id: 'channel', kind: 'STANDALONE', version: 5 },
  { id: 'archived', kind: 'STANDALONE', version: 2, archived: true },
];
const heads = publications.map(p => ({
  id: 'revision-' + p.id, publicationId: p.id, number: p.version, body: p.id, format: 'html', content: {},
}));

function fixture() {
  const tx = {
    $queryRaw: jest.fn(),
    userOrganization: {findUnique: jest.fn().mockResolvedValue({role: 'USER', organization: {deletedAt: null}})},
    bttyContentItem: {findFirst: jest.fn().mockResolvedValue({id: 'item', type: 'SOCIAL'})},
    bttyPublication: {findMany: jest.fn().mockResolvedValue(publications)},
    bttyRevision: {findMany: jest.fn().mockResolvedValue([...heads].reverse())},
  };
  const transaction = jest.fn(async callback => callback(tx));
  const service = new BttyContentService({$transaction: transaction} as any, null!, null!, null!);
  return {tx, transaction, load: () => service.get('org', 'actor', 'item')};
}

test('a material read fetches all pinned revisions once and keeps publication order', async () => {
  const {tx, transaction, load} = fixture();
  const result = await load();
  expect(transaction).toHaveBeenCalledWith(expect.any(Function), {isolationLevel: 'RepeatableRead', timeout: 15000});
  expect(tx.bttyRevision.findMany).toHaveBeenCalledTimes(1);
  expect(tx.bttyRevision.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: {
      organizationId: 'org', contentItemId: 'item',
      OR: publications.map(p => ({publicationId: p.id, number: p.version})),
    },
  }));
  expect(result.publications.map(p => p.revisionId)).toEqual(heads.map(h => h.id));
  expect(result.common?.content.body).toBe('common');
  expect(result.publications[2].archived).toBe(true);
});

test('missing pinned revisions fail the whole read instead of returning partial material', async () => {
  const {tx, load} = fixture();
  tx.bttyRevision.findMany.mockResolvedValueOnce(heads.slice(1));
  await expect(load()).rejects.toBeInstanceOf(NotFoundException);
});

test('membership is checked before any content is read', async () => {
  const {tx, load} = fixture();
  tx.userOrganization.findUnique.mockResolvedValueOnce(null);
  await expect(load()).rejects.toBeInstanceOf(ForbiddenException);
  expect(tx.bttyContentItem.findFirst).not.toHaveBeenCalled();
  expect(tx.bttyRevision.findMany).not.toHaveBeenCalled();
});
