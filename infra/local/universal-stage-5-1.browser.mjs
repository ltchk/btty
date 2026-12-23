/** Browser regression via the documented CUA Playwright facade; only isolated 14037. */
export async function catalogSocialRegression(tab, title = 'Регрессия 5.1 · черновик без каналов · ' + Date.now()) {
  if (!String(await tab.url()).startsWith('http://localhost:14037/')) throw new Error('Isolated preview only');
  await tab.goto('http://localhost:14037/btty/content/new?format=post');
  await tab.playwright.locator('[contenteditable="true"]').waitFor({ state: 'visible', timeout: 30000 });
  await tab.playwright.getByLabel('Название материала').fill(title);
  await tab.playwright.locator('[contenteditable="true"]').fill('Самостоятельный черновик без WordPress и выбранных аккаунтов.');
  if (await tab.playwright.locator('.b-social-accounts [aria-pressed="true"]').count()) throw new Error('Destinations must be empty');
  const formatButtons = tab.playwright.getByRole('group', {name:'Тип публикации',exact:true});
  const originalBody = await tab.playwright.locator('[contenteditable="true"]').innerText();
  for (const name of ['История','Reels','Пост']) {
    await formatButtons.getByRole('button', {name,exact:true}).click();
    if (await tab.playwright.locator('[contenteditable="true"]').innerText() !== originalBody) throw new Error('Format switch lost draft content');
  }

  await tab.playwright.locator('.b-social-savebar').getByRole('button', { name: 'Сохранить черновик', exact: true }).click();
  await tab.playwright.getByText('Черновик сохранён', { exact: true }).waitFor({ state: 'visible', timeout: 30000 });
  const editorUrl = await tab.url();
  if (editorUrl.endsWith('/new?format=post')) throw new Error('Draft was not persisted');
  await tab.playwright.getByRole('link', { name: 'Закрыть редактор', exact: true }).click();
  await tab.playwright.getByRole('heading', { name: 'Контент', exact: true }).waitFor({ state: 'visible' });
  await tab.playwright.getByRole('searchbox').fill(title);
  const card = tab.playwright.getByRole('article').filter({ hasText: title });
  await card.waitFor({ state: 'visible', timeout: 30000 });
  if (await card.count() !== 1) throw new Error('One material must yield one card');
  if (await card.getByRole('list', { name: 'Площадки' }).locator('li').count()) throw new Error('No fictitious platform allowed');
  await tab.reload();
  await tab.playwright.getByRole('heading', { name: 'Контент', exact: true }).waitFor({ state: 'visible' });
  await tab.playwright.getByRole('searchbox').fill(title);
  await card.waitFor({ state: 'visible', timeout: 30000 });
  await card.getByRole('link', { name: title, exact: true }).press('Enter');
  await tab.playwright.getByLabel('Название материала').waitFor({ state: 'visible', timeout: 30000 });
  await tab.playwright.locator('[contenteditable="true"]').filter({hasText:'Самостоятельный черновик без WordPress и выбранных аккаунтов.'}).waitFor({state:'visible', timeout:30000});
  if (await tab.playwright.locator('[contenteditable="true"]').innerText() !== 'Самостоятельный черновик без WordPress и выбранных аккаунтов.') throw new Error('Persisted content lost');
  return { result: 'PASS', title, editorUrl, steps: ['create SOCIAL without accounts', 'save', 'catalog one card without fictitious WordPress', 'reload catalog', 'reopen persisted body'] };
}

export async function calendarTimeRegression(tab, fixture) {
  if (!String(await tab.url()).startsWith('http://localhost:14037/')) throw new Error('Isolated preview only');
  await tab.goto('http://localhost:14037/btty/calendar');
  await tab.playwright.getByLabel('Дата', { exact: true }).waitFor({ state: 'visible', timeout: 30000 });
  await tab.playwright.getByLabel('Дата', { exact: true }).fill(fixture.day);
  const evidence = [];
  for (const zone of Object.keys(fixture.rows[0].zones)) {
    await tab.playwright.getByLabel('Часовой пояс').selectOption(zone);
    for (const view of ['month', 'week', 'day', 'list']) {
      await tab.playwright.getByLabel('Вид').selectOption(view);
      const expected = fixture.rows.filter(row => view !== 'day' || row.zones[zone].day === fixture.day);
      const first = expected[0];
      await tab.playwright.locator('.b-protected-event').filter({ hasText: first.title })
        .locator('.b-protected-event-time').filter({ hasText: first.zones[zone].time })
        .waitFor({ state: 'visible', timeout: 30000 });
      const actual = await tab.playwright.locator('.b-protected-event').evaluateAll(elements => elements.map(element => ({
        title: element.querySelector('.b-protected-event-title').textContent,
        time: element.querySelector('.b-protected-event-time').textContent.split(' · ')[0],
      })));
      if (actual.length !== expected.length) throw new Error('Calendar count mismatch: ' + zone + '/' + view);
      for (const row of expected) {
        const found = actual.filter(value => value.title === row.title);
        if (found.length !== 1 || found[0].time !== row.zones[zone].time) throw new Error('Wrong command time: ' + zone + '/' + view + '/' + row.title);
      }
      evidence.push({ zone, view, result: 'PASS', events: actual });
    }
  }
  return evidence;
}
