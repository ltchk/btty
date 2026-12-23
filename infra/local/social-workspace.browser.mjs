/** Repeatable browser regression through the documented CUA facade, 14037 only. */
export async function socialWorkspaceRegression(tab, url) {
  if (!String(url).startsWith('http://localhost:14037/btty/content/')) throw new Error('Isolated SOCIAL copy only');
  if (await tab.url() === url) await tab.reload(); else await tab.goto(url);
  const editor=tab.playwright.locator('[contenteditable="true"]');
  await editor.waitFor({state:'visible',timeout:30000});
  const initial=await editor.innerText();
  if (!initial.trim()) throw new Error('Cold-loaded native editor is empty');
  if (await tab.playwright.locator('#btty-project-panel,#btty-main-panel').count()) throw new Error('Global navigation still mounted');
  const recipients=()=>tab.playwright.locator('.b-social-accounts button[aria-pressed="true"]').allTextContents({timeout:10000});
  const before=await recipients();
  const pick=name=>tab.playwright.getByRole('tab',{name,exact:true}).click();
  const images=()=>tab.playwright.locator('.b-social-editor .sortable-container > div').count();
  await pick('Telegram: Арбокультура');
  const count=await images();
  if (!count) throw new Error('No fixture media to test version isolation');
  const individual='Индивидуальный текст для Арбокультуры. Проверка нового редактора.';
  await editor.fill(individual);
  await tab.playwright.locator('.b-social-editor .sortable-container > div > svg.rounded-full.bg-white').first().click();
  if (await images() !== count-1) throw new Error('Attachment not removed from active version');
  await pick('Telegram: Новости команды');
  const news=await editor.innerText();
  if (news === individual || await images() !== count) throw new Error('Individual content leaked to another account');
  await pick('Общий контент');
  const common='Готовим публикацию о работе команды. Общий текст сохраняется для выбранных площадок, индивидуальные версии остаются самостоятельными.';
  await editor.fill(common);
  await pick('Telegram: Арбокультура');
  if (await editor.innerText() !== individual || await images() !== count-1) throw new Error('Common edit overwrote account override');
  await pick('Telegram: Новости команды');
  if (await editor.innerText() !== news || await images() !== count) throw new Error('Common edit overwrote another override');
  if (JSON.stringify(await recipients()) !== JSON.stringify(before)) throw new Error('Version tabs changed recipients');
  await tab.playwright.locator('.b-social-savebar').getByRole('button',{name:'Сохранить черновик',exact:true}).click();
  await tab.playwright.getByText('Черновик сохранён',{exact:true}).waitFor({state:'visible',timeout:30000});
  await tab.reload();
  await editor.waitFor({state:'visible',timeout:30000});
  if (await editor.innerText() !== common) throw new Error('Saved common text missing on cold reload');
  await pick('Telegram: Арбокультура');
  if (await editor.innerText() !== individual || await images() !== count-1) throw new Error('Saved individual text/media missing');
  await pick('Telegram: Новости команды');
  if (await editor.innerText() !== news || await images() !== count) throw new Error('Other version changed after save');
  // Tab traversal itself must leave a persisted draft clean.
  if (await tab.playwright.getByText('Не сохранено',{exact:true}).isVisible()) throw new Error('Opening a version falsely dirtied saved content');
  return {result:'PASS',url,initial,common,individual,news,media:{common:count,individual:count-1},recipients:before.length,coldReload:true,globalPanelsAbsent:true};
}
