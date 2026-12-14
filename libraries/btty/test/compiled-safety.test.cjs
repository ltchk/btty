// Run with Node 22 inside the built BTTY image, --network none. These tests
// exercise real compiled Postiz entry points with recording dependencies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
delete process.env.REDIS_URL;
process.env.UPLOAD_DIRECTORY = '/tmp/btty-test-uploads';
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const backend = name => require(path.join(root, 'apps/backend/dist', name));
const worker = name => require(path.join(root, 'apps/orchestrator/dist', name));
const lib = name => backend('libraries/nestjs-libraries/src/' + name);
const { PostsService } = lib('database/prisma/posts/posts.service.js');
const { PostsRepository } = lib('database/prisma/posts/posts.repository.js');
const { IntegrationService } = lib('database/prisma/integrations/integration.service.js');
const { AutomationService } = lib('database/prisma/automations/automation.service.js');
const { AutopostService } = lib('database/prisma/autopost/autopost.service.js');
const { PostActivity } = worker('apps/orchestrator/src/activities/post.activity.js');
const { AutomationActivity } = worker('apps/orchestrator/src/activities/automation.activity.js');
const { AutopostActivity } = worker('apps/orchestrator/src/activities/autopost.activity.js');
const { socialIntegrationList, IntegrationManager } = lib('integrations/integration.manager.js');
const disabled = error => {
  assert.equal(error.getStatus(), 403);
  assert.equal(error.getResponse().code, 'BTTY_PUBLISHING_DISABLED');
  return true;
};
const terminal = error => {
  assert.equal(error.type, 'BTTY_PUBLISHING_DISABLED');
  assert.equal(error.nonRetryable, true);
  return true;
};
const stub = Class => Object.create(Class.prototype);

for (const type of ['now', 'schedule']) {
  test(`common service and repository refuse ${type} before persistence`, async () => {
    await assert.rejects(stub(PostsService).createPost('org-a', { type, posts: [] }, 'API'), disabled);
    await assert.rejects(stub(PostsRepository).createOrUpdatePost(type, 'org-a', '', {}, [], 'API'), disabled);
  });
}
test('repeat and automation directives cannot accompany a draft', async () => {
  await assert.rejects(stub(PostsService).createPost('org-a', { type: 'draft', inter: 7 }, 'WEB'), disabled);
  await assert.rejects(stub(PostsService).createPost('org-a', { type: 'draft', posts: [{ automationId: 'auto' }] }, 'WEB'), disabled);
});
test('status, date, generic QUEUE and direct workflow starts are guarded', async () => {
  await assert.rejects(stub(PostsService).changePostStatus('org-a', 'unknown', 'schedule'), disabled);
  await assert.rejects(stub(PostsService).changeDate('org-a', 'unknown', new Date().toISOString(), 'schedule'), disabled);
  await assert.rejects(stub(PostsService).startWorkflow('telegram', 'unknown', 'org-a', 'QUEUE'), disabled);
  await assert.rejects(stub(PostsRepository).changeState('unknown', 'QUEUE'), disabled);
  await assert.rejects(stub(PostsRepository).changeDate('org-a', 'unknown', '', false, 'schedule'), disabled);
});
test('an update with a new ID creates DRAFT rather than using schema default QUEUE', async () => {
  const repository = stub(PostsRepository);
  const writes = [];
  repository._post = { model: { post: {
    upsert: async data => { writes.push(data); return { id: data.where.id, ...data.create }; },
  } } };
  repository._tagsPosts = { model: { tagsPosts: { deleteMany: async () => {} } } };
  const result = await repository.createOrUpdatePost('update', 'org-a', new Date().toISOString(),
    { integration: { id: 'synthetic' }, value: [{ content: 'Draft', image: [] }], settings: {} }, [], 'API');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].create.state, 'DRAFT');
  assert.equal(result.posts[0].state, 'DRAFT');
});
for (const [method, args] of [
  ['postSocial', [{ organizationId: 'org-a' }, []]],
  ['postSocialPending', [{ organizationId: 'org-a' }, []]],
  ['postComment', ['external', undefined, { organizationId: 'org-a' }, []]],
  ['finalizePost', [{ organizationId: 'org-a' }, { forgedApproval: true }]],
  ['checkPostStatus', [{ organizationId: 'org-a' }, { forgedApproval: true }]],
  ['processPlug', [{}]], ['processInternalPlug', [{}]],
]) {
  test(`old/shared activity ${method} refuses before token lookup or provider invocation`, async () => {
    await assert.rejects(stub(PostActivity)[method](...args), terminal);
  });
}
test('missing-post sweep cannot resurrect an unknown queued Post', async () => {
  const activity = stub(PostActivity);
  activity._postService = { searchForMissingThreeHoursPosts: () => { throw new Error('must not enumerate'); } };
  await activity.searchForMissingThreeHoursPosts();
});
test('direct plugs, automation and autopost services cannot bypass common post paths', async () => {
  await assert.rejects(stub(IntegrationService).processInternalPlug({}), disabled);
  await assert.rejects(stub(IntegrationService).processPlugs({}), disabled);
  await assert.rejects(stub(AutomationService).runAutomation('unknown'), disabled);
  await assert.rejects(stub(AutopostService).startAutopost('unknown'), disabled);
  await assert.rejects(stub(AutomationActivity).runAutomation({ runId: 'unknown' }), terminal);
  await assert.rejects(stub(AutopostActivity).autoPost('unknown'), terminal);
});
test('every registered provider and decorated helper is guarded, including raw-list/MCP access', async () => {
  const manager = new IntegrationManager();
  assert.ok(socialIntegrationList.length >= 30);
  let blocked = 0;
  for (const provider of socialIntegrationList) {
    assert.equal(manager.getSocialIntegration(provider.identifier), provider);
    assert.ok(provider.name);
    assert.equal(typeof provider.maxLength, 'function');
    const prototype = Object.getPrototypeOf(provider);
    const names = new Set(['post', 'postPending', 'comment', 'finalizePost', 'checkPostStatus',
      'changeNickname', 'changeProfilePicture', 'subscribeToAutomations']);
    for (const key of ['custom:plug', 'custom:internal_plug', 'custom:automation', 'custom:tool']) {
      for (const entry of Reflect.getMetadata(key, prototype) || []) names.add(entry.methodName);
    }
    for (let p = prototype; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      for (const name of Object.getOwnPropertyNames(p)) {
        if (Reflect.getMetadata('custom:dashboard_function', p, name)) names.add(name);
      }
    }
    for (const name of names) {
      if (typeof provider[name] !== 'function') continue;
      await assert.rejects(provider[name]('synthetic', 'INVALID_TEST_TOKEN', [], {}), disabled);
      assert.equal(Object.getOwnPropertyDescriptor(provider, name).writable, false);
      blocked++;
    }
  }
  console.log(`Guarded provider methods tested: ${blocked}; providers: ${socialIntegrationList.length}`);
});
