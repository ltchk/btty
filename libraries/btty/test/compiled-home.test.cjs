const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { BttyWorkspaceService } = require('/app/apps/backend/dist/libraries/btty/src/workspace/workspace.service');
const { BttyCasesService } = require('/app/apps/backend/dist/libraries/btty/src/cases/cases.service');
const { BttyEditorialService } = require('/app/apps/backend/dist/libraries/btty/src/editorial/editorial.service');

test('home uses tenant-scoped canonical articles, and project creation is atomic and idempotent', async () => {
  const name = new URL(process.env.DATABASE_URL).pathname.slice(1);
  assert.match(name, /^btty_check_home_[a-f0-9]+$/, 'Use a disposable home-check database');
  const db = new PrismaClient();
  try {
    const [owner, other] = await db.user.findMany({ take: 2, orderBy: { id: 'asc' }, select: { id: true } });
    assert.ok(owner && other);
    const workspace = new BttyWorkspaceService(db);
    const cases = new BttyCasesService(db);
    const editorial = new BttyEditorialService(db);
    const orgId = randomUUID();
    const anotherOrgId = randomUUID();
    const project = await workspace.createProject(owner.id, orgId, 'Тест главной');
    assert.deepEqual(await workspace.createProject(owner.id, orgId, 'Тест главной'), project);
    await assert.rejects(workspace.createProject(other.id, orgId, 'Тест главной'), error => error.getStatus() === 409);
    await assert.rejects(workspace.createProject(owner.id, orgId, 'Другое название'), error => error.getStatus() === 409);
    const members = await db.userOrganization.findMany({ where: { organizationId: orgId } });
    assert.deepEqual(members.map(m => [m.userId, m.role, m.disabled]), [[owner.id, 'SUPERADMIN', false]]);
    assert.equal((await workspace.home(orgId)).counts.cases, 0);
    await workspace.createProject(other.id, anotherOrgId, 'Отдельный проект');
    const card = await cases.create(orgId, owner.id, randomUUID(), {
      title: 'Объект', master: { body: 'Основная статья' },
    });
    const main = await cases.master(orgId, card.id);
    for (const [platformKey, formatKey] of [['telegram', 'post'], ['instagram', 'story']]) {
      await editorial.create(orgId, owner.id, card.id, {
        variantKey: platformKey, platformKey, formatKey, sourceMasterRevisionId: main.revision.id,
        content: { title: 'Производная', body: 'Текст версии' },
      });
    }
    const home = await workspace.home(orgId);
    assert.deepEqual(home.materials.map(m => m.id), [card.id]);
    assert.deepEqual(home.materials[0].platforms, ['instagram', 'telegram']);
    assert.equal(home.materials[0].title, 'Объект');
    assert.equal(home.materials[0].body, 'Основная статья');
    assert.equal(home.counts.drafts, 3);
    assert.equal(home.counts.draftCases, 1);
    assert.deepEqual((await workspace.home(anotherOrgId)).materials, []);
    assert.deepEqual(home.channels, []);
    const channel = await db.integration.create({ data: {
      organizationId: orgId, internalId: 'fixture', name: 'Тестовый канал',
      providerIdentifier: 'telegram', type: 'social', disabled: true, token: 'test-only',
    } });
    const [listed] = (await workspace.home(orgId)).channels;
    assert.equal(listed.id, channel.id);
    assert.equal(listed.name, channel.name);
    assert.equal(listed.providerIdentifier, 'telegram');
    assert.equal('token' in listed, false);
    assert.deepEqual((await workspace.home(anotherOrgId)).channels, []);
  } finally {
    await db.$disconnect();
  }
});
