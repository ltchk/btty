// Real PostgreSQL integration tests on the restored, isolated Stage B database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const { PrismaClient } = require('@prisma/client');
const { BttyCasesService } = require(path.join(root, 'apps/backend/dist/libraries/btty/src/cases/cases.service.js'));
const { canonicalArticle } = require(path.join(root, 'apps/backend/dist/libraries/btty/src/cases/article-content.js'));
const db = new PrismaClient();
const service = new BttyCasesService(db);
const actor = randomUUID();
const code = n => e => { assert.equal(e.getStatus(), n); return true; };

test('master/case history, tenant isolation, duplicate requests and stale concurrent saves', async t => {
  const a = await db.organization.create({ data: { name: 'BTTY synthetic integration A' } });
  const b = await db.organization.create({ data: { name: 'BTTY synthetic integration B' } });
  const key = randomUUID();
  const input = { title: 'Synthetic tree work', workDate: '2026-12-10', sourceMaterials: [{ kind: 'drive', url: 'https://drive.google.com/drive/folders/synthetic' }],
    master: { title: 'Canonical article', body: '<p>Confirmed original fact.</p>', format: 'html' } };
  let c;
  await t.test('concurrent identical creates return the same case and exactly one master', async () => {
    const copies = await Promise.all(Array.from({ length: 10 }, () => service.create(a.id, actor, key, input)));
    assert.equal(new Set(copies.map(x => x.id)).size, 1); c = copies[0];
    assert.equal(await db.bttyPublication.count({ where: { caseId: c.id, kind: 'MASTER' } }), 1);
    await assert.rejects(service.create(a.id, actor, key, { title: 'Different' }), code(409));
    const other = await service.create(b.id, actor, key, input); assert.notEqual(other.id, c.id);
  });
  await t.test('no Integration or Post is created and foreign workspace cannot read or mutate', async () => {
    const master = await service.master(a.id, c.id); assert.equal(master.version, 1);
    for (const action of [() => service.get(b.id, c.id), () => service.master(b.id, c.id),
      () => service.update(b.id, actor, c.id, { expectedVersion: 1, title: 'Spoof' }),
      () => service.updateMaster(b.id, actor, c.id, { expectedVersion: 1, body: 'Spoof' })]) await assert.rejects(action(), code(404));
    assert.equal(await db.integration.count({ where: { organizationId: a.id } }), 0);
    assert.equal(await db.post.count({ where: { organizationId: a.id } }), 0);
  });
  await t.test('card no-op, concurrent conflict and restore append immutable history', async () => {
    await service.update(a.id, actor, c.id, { expectedVersion: 1, title: input.title });
    assert.equal((await service.get(a.id, c.id)).version, 1);
    const results = await Promise.allSettled(['Edit A', 'Edit B'].map(title => service.update(a.id, actor, c.id, { expectedVersion: 1, title })));
    assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
    assert.equal(results.find(x => x.status === 'rejected').reason.getStatus(), 409);
    await service.update(a.id, actor, c.id, { expectedVersion: 2, revisionNumber: 1 }, true);
    const history = await service.history(a.id, c.id, 100, 0); assert.equal(history.length, 3);
    assert.equal(history[0].origin, 'RESTORE'); assert.equal(history[0].snapshot.title, input.title);
    await assert.rejects(db.bttyCaseRevision.update({ where: { id: history[0].id }, data: { contentHash: 'tamper' } }));
  });
  await t.test('master edit marks derivatives stale without rewriting derivative text', async () => {
    const master = await service.master(a.id, c.id);
    const derived = await db.bttyPublication.create({ data: { organizationId: a.id, caseId: c.id, kind: 'DERIVED', variantKey: 'synthetic-telegram', syncStatus: 'CURRENT' } });
    const revision = await db.bttyRevision.create({ data: { organizationId: a.id, caseId: c.id, publicationId: derived.id, number: 1, title: 'Manual derivative', body: 'Preserve manual change', format: 'text', contentHash: 'synthetic', actorId: actor, sourceMasterRevisionId: master.revision.id, manualChanges: { text: true } } });
    await service.updateMaster(a.id, actor, c.id, { expectedVersion: 1, body: '<p>New confirmed fact.</p>' });
    const current = await db.bttyPublication.findUnique({ where: { id: derived.id } });
    assert.equal(current.syncStatus, 'NEEDS_SYNC'); assert.equal(current.syncGeneration, 1); assert.equal(current.version, 1);
    assert.equal((await db.bttyRevision.findUnique({ where: { id: revision.id } })).body, 'Preserve manual change');
    await service.updateMaster(a.id, actor, c.id, { expectedVersion: 2, body: '<p>New confirmed fact.</p>' });
    assert.equal((await service.master(a.id, c.id)).version, 2);
    assert.equal((await db.bttyPublication.findUnique({ where: { id: derived.id } })).syncGeneration, 1);
    await assert.rejects(db.bttyRevision.update({ where: { id: revision.id }, data: { body: 'tamper' } }));
    await assert.rejects(db.bttyPublication.create({ data: { organizationId: a.id, caseId: c.id, kind: 'MASTER', variantKey: 'another-master' } }));
    await assert.rejects(db.bttyPublication.create({ data: { organizationId: b.id, caseId: c.id, kind: 'MASTER', variantKey: 'master' } }));
    await assert.rejects(db.bttyRevision.create({ data: { organizationId: a.id, caseId: c.id, publicationId: master.id, number: 50, title: '', body: '', format: 'text', contentHash: 'synthetic', actorId: actor, sourceMasterRevisionId: revision.id } }));
  });
  await t.test('concurrent master saves and restoration keep all previous revisions', async () => {
    const results = await Promise.allSettled(['New A', 'New B'].map(body => service.updateMaster(a.id, actor, c.id, { expectedVersion: 2, body })));
    assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
    assert.equal(results.find(x => x.status === 'rejected').reason.getStatus(), 409);
    await service.updateMaster(a.id, actor, c.id, { expectedVersion: 3, revisionNumber: 1 }, true);
    const history = await service.history(a.id, c.id, 100, 0, true); assert.equal(history.length, 4);
    assert.equal(history[0].origin, 'RESTORE'); assert.equal(history[0].restoredFromRevisionId, history[3].id);
    assert.equal(history[0].body, history[3].body);
  });
  await t.test('source Media must belong to this workspace and be ready', async () => {
    const media = await db.media.create({ data: { organizationId: b.id, name: 'synthetic', path: '/synthetic' } });
    await assert.rejects(service.update(a.id, actor, c.id, { expectedVersion: 3, sourceMaterials: [{ kind: 'media', mediaId: media.id }] }), code(422));
    assert.equal((await service.get(a.id, c.id)).version, 3);
  });
  await t.test('HTML sanitizer removes executable content', () => {
    const article = canonicalArticle({ title: 'Fact', body: '<p>Verified</p><script>alert(1)</script><img src="javascript:alert(1)">', format: 'html' });
    assert.ok(article.body.includes('Verified')); assert.ok(!article.body.includes('script')); assert.ok(!article.body.includes('javascript:'));
  });
}).finally(() => db.$disconnect());
