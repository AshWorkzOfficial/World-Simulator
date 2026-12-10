// End-to-end test for World Simulator: Play God.
// Uses Electron + Playwright and the WS_TEST OpenRouter mock.
// Run with: npm run test:e2e
import { _electron as electron } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(root, 'tests', 'screenshots', 'run-' + Date.now());
fs.mkdirSync(shots, { recursive: true });
console.log('Screenshots: ' + shots);
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-e2e-'));
const env = { ...process.env, WS_TEST: '1', WS_USER_DATA: userData };
delete env.ELECTRON_RUN_AS_NODE;

const consoleErrors = [];
let app = null;
let page = null;
let stepNo = 0;

async function step(name, fn) {
  stepNo += 1;
  process.stdout.write('\n[' + stepNo + '] ' + name + '\n');
  await fn();
  console.log('  ok');
}
const wait = (ms) => page.waitForTimeout(ms);
const state = () => page.evaluate(() => window.__worldsim.state);
const game = () => page.evaluate(() => {
  const g = window.__worldsim.getGame();
  return g ? { name: g.world?.name, humans: g.world?.humans.length, props: g.world?.props.length, tasks: g.world?.tasks.length, mode: g.mode } : null;
});

async function launch() {
  app = await electron.launch({ args: ['.'], cwd: root, env, timeout: 30000 });
  page = await app.firstWindow();
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
  await page.waitForFunction(() => !!window.__worldsim, null, { timeout: 15000 });
  await page.waitForTimeout(850);
  await page.waitForFunction(() => window.__worldsim.state.splashDone === false, null, { timeout: 6000 });
  await page.evaluate(() => window.__worldsim.skipSplash());
  await page.waitForFunction(() => window.__worldsim.state.splashDone === true, null, { timeout: 6000 });
  await page.waitForTimeout(950);
}

async function shot(name) {
  await page.waitForTimeout(420);
  await page.screenshot({ path: path.join(shots, name) });
}

try {
  await step('launch, splash and first-launch onboarding appear', async () => {
    await launch();
    assert.equal(await page.evaluate(() => window.__worldsim.state.splashDone), true);
    await page.waitForFunction(() => window.__worldsim.state.screen === 'onboard', null, { timeout: 6000 });
    await page.waitForSelector('#onboard-card h1');
    assert.match(await page.textContent('#onboard-card h1'), /world is waiting/i);
    assert.match(await page.textContent('.onboard-foot'), /AshWorkz/i);
    await shot('e2e-01-onboarding.png');
  });

  await step('invalid keys are rejected and a valid key is encrypted', async () => {
    await page.fill('#ob-key-input', 'obviously-not-a-key');
    await page.click('#ob-key-save');
    await page.waitForFunction(() => /does not look like/i.test(document.querySelector('#ob-key-status')?.textContent || ''), null, { timeout: 6000 });
    assert.equal((await state()).keySaved, false);
    await page.fill('#ob-key-input', 'sk-or-v1-testvalid');
    await page.click('#ob-key-save');
    await page.waitForFunction(() => window.__worldsim.state.keySaved === true, null, { timeout: 8000 });
    await page.waitForSelector('#ob-take-tour', { timeout: 6000 });
    assert.match(await page.textContent('#ob-take-tour'), /Take the tour/);
    assert.equal(await page.locator('#ob-key-input').count(), 0);
    await shot('e2e-02-tour-offer.png');
  });

  await step('first-launch tour can be taken, and its five steps work', async () => {
    await page.click('#ob-take-tour');
    await page.waitForFunction(() => window.__worldsim.state.world && window.__worldsim.state.world.tutorial === true);
    await page.waitForFunction(() => !document.querySelector('#tutorial-panel')?.classList.contains('hidden'));
    assert.match(await page.textContent('#tutorial-title'), /Welcome to the valley/);
    await shot('e2e-03-tutorial.png');
    await page.click('#tutorial-next');
    await page.waitForFunction(() => /People worth meeting/.test(document.querySelector('#tutorial-title')?.textContent || ''));
    await page.click('#tutorial-next');
    await page.waitForFunction(() => /Speak a wish/.test(document.querySelector('#tutorial-title')?.textContent || ''));
    await page.fill('#command-input', 'Scatter wildflowers near the village');
    await page.press('#command-input', 'Enter');
    await page.waitForFunction(() => /People build by hand/.test(document.querySelector('#tutorial-title')?.textContent || ''), null, { timeout: 5000 });
    await page.click('#tutorial-next');
    await page.waitForFunction(() => /There is no ending/.test(document.querySelector('#tutorial-title')?.textContent || ''));
    const g = await game();
    assert.ok(g.tasks >= 1, 'the tutorial should hand a build to a person');
    await page.click('#tutorial-next');
    await page.waitForFunction(() => window.__worldsim.getGame().tutorial === null);
    await page.waitForFunction(() => window.__worldsim.state.tutorialSeen === true);
    assert.equal(await page.isVisible('#tutorial-panel'), false);
  });

  await step('pause menu and main menu navigation work', async () => {
    await page.click('#game-menu-btn');
    await page.waitForSelector('[data-pause="menu"]');
    await shot('e2e-04-pause.png');
    await page.click('[data-pause="menu"]');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
    assert.match(await page.textContent('.menu-nav'), /Play/);
    assert.match(await page.textContent('.menu-nav'), /Tutorial/);
    assert.match(await page.textContent('.menu-nav'), /Settings/);
    assert.match(await page.textContent('.menu-nav'), /Quit/);
    assert.match(await page.textContent('.menu-foot'), /AshWorkz/i);
    await shot('e2e-05-menu.png');
  });

  await step('settings validate, update and persist display/audio/model choices', async () => {
    await page.click('[data-nav="settings"]');
    await page.waitForSelector('#settings-key-label');
    assert.match(await page.textContent('#settings-key-label'), /Saved and encrypted by Windows/);
    assert.equal(await page.inputValue('#settings-key-input'), '');
    await page.selectOption('#settings-model', 'anthropic/claude-haiku-4.5');
    await page.waitForFunction(() => window.__worldsim.state.model === 'anthropic/claude-haiku-4.5');
    await page.evaluate(() => {
      const v = document.querySelector('#settings-volume');
      v.value = '32';
      v.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await wait(300);
    await page.check('#settings-motion');
    await page.waitForFunction(() => document.body.classList.contains('reduce-motion'));
    await page.uncheck('#settings-motion');
    await page.waitForFunction(() => !document.body.classList.contains('reduce-motion'));
    await page.uncheck('#settings-names');
    await page.uncheck('#settings-minimap');
    await page.check('#settings-fullscreen');
    await wait(600);
    const full = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    assert.equal(full, true, 'fullscreen should be applied by the main process');
    await page.uncheck('#settings-fullscreen');
    await wait(500);
    const notFull = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    assert.equal(notFull, false);
    await wait(500);
    await page.click('#settings-key-remove');
    assert.match(await page.textContent('#settings-key-remove'), /Click again/);
    await wait(300);
    await page.click('#settings-key-remove');
    await page.waitForFunction(() => window.__worldsim.state.keySaved === false, null, { timeout: 5000 });
    assert.match(await page.textContent('#settings-key-label'), /No key saved/);
    await page.fill('#settings-key-input', 'sk-or-v1-testvalid');
    await page.click('#settings-key-save');
    await page.waitForFunction(() => window.__worldsim.state.keySaved === true, null, { timeout: 6000 });
    assert.match(await page.textContent('#settings-key-label'), /encrypted/i);
    await shot('e2e-06-settings.png');
    await page.keyboard.press('Escape');
    await wait(400);
    assert.equal(await page.isVisible('#modal'), false);
  });

  await step('About shows publisher and stays readable', async () => {
    await page.click('[data-nav="about"]');
    await page.waitForSelector('#modal-title');
    assert.match(await page.textContent('#modal-body'), /ASHWORKZ|AshWorkz/);
    assert.match(await page.textContent('#modal-body'), /Built Simple/);
    await shot('e2e-07-about.png');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('#modal-root')?.classList.contains('hidden'));
  });

  await step('world setup generates a seed, applies size/climate and creates the world', async () => {
    await page.click('[data-nav="play"]');
    await page.waitForTimeout(500);
    if (await page.isVisible('#new-world-btn')) await page.click('#new-world-btn');
    await page.waitForSelector('#setup-create');
    const seed1 = await page.inputValue('#setup-seed');
    assert.ok(seed1.length >= 3);
    await page.click('#seed-reroll');
    const seed2 = await page.inputValue('#setup-seed');
    assert.notEqual(seed1, seed2);
    await page.fill('#setup-name', 'Ashfall Test');
    await page.selectOption('#setup-template', 'frost');
    assert.equal(await page.isChecked('input[name="size"][value="large"]'), true);
    assert.equal(await page.isChecked('input[name="climate"][value="frost"]'), true);
    await page.selectOption('#setup-template', 'valley');
    assert.equal(await page.isChecked('input[name="size"][value="medium"]'), true);
    await page.locator('label.seg', { hasText: 'Small' }).click();
    await page.locator('label.climate', { hasText: 'Frost' }).click();
    assert.equal(await page.isChecked('input[name="size"][value="small"]'), true);
    assert.equal(await page.isChecked('input[name="climate"][value="frost" ]'), true);
    assert.equal(await page.isChecked('#setup-humans'), true);
    await page.click('#setup-create');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'game', null, { timeout: 10000 });
    await page.waitForTimeout(900);
    const s = await state();
    assert.equal(s.world.name, 'Ashfall Test');
    assert.equal(s.world.size, 64);
    assert.equal(s.world.climate, 'frost');
    assert.equal(s.world.humans, 4);
    assert.ok(s.world.structures >= 1);
    assert.equal(await page.isVisible('#world-canvas'), true);
    assert.equal(await page.isVisible('#minimap-wrap'), false, 'minimap begins hidden from settings');
    assert.equal(await page.evaluate(() => window.__worldsim.getGame().view.showNames), false);
    await shot('e2e-08-world.png');
  });

  await step('a wish is interpreted through the API mock and changes the world', async () => {
    const before = await game();
    await page.fill('#command-input', 'Plant a pine grove near the water');
    await page.press('#command-input', 'Enter');
    await page.waitForFunction((n) => window.__worldsim.getGame().world.props.length > n, before.props, { timeout: 8000 });
    const after = await game();
    assert.ok(after.props > before.props);
    await shot('e2e-09-wish.png');
  });

  await step('talking to a person asks them to build by hand, then they finish', async () => {
    const human = await page.evaluate(() => {
      const g = window.__worldsim.getGame();
      const h = g.world.humans[0];
      g.view.focus(h.x, h.y);
      return { id: h.id, name: h.name };
    });
    await wait(500);
    const pt = await page.evaluate((id) => {
      const g = window.__worldsim.getGame();
      const h = g.world.humans.find(x => x.id === id);
      return g.view.worldToScreen(h.x, h.y);
    }, human.id);
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(250);
    await page.waitForSelector('#entity-card');
    assert.ok((await page.textContent('#entity-card')).includes(human.name));
    await page.click('[data-act="talk"]');
    await page.waitForSelector('#chat-input');
    await page.fill('#chat-input', 'Could you build me a small shrine by the path?');
    await page.press('#chat-input', 'Enter');
    await page.waitForFunction(() => /gather/i.test(document.querySelector('#chat-log')?.innerText || ''), null, { timeout: 8000 });
    await page.waitForFunction(() => window.__worldsim.getGame().world.tasks.length > 0);
    const detail = await page.evaluate(() => {
      const g = window.__worldsim.getGame();
      const t = g.world.tasks[0];
      const s = g.world.structures.find(x => x.id === t.structureId);
      return { id: s.id, complete: s.complete, stage: s.stage, progress: s.progress, kind: s.kind };
    });
    assert.equal(detail.complete, false);
    assert.equal(detail.stage, 'gathering');
    await shot('e2e-10-chat.png');
    await page.click('#chat-close');
    await page.waitForFunction(() => !window.__worldsim.getGame().chatHumanId);
    await page.waitForFunction((id) => {
      const g = window.__worldsim.getGame();
      const s = g.world.structures.find(x => x.id === id);
      return s && s.stage === 'building';
    }, detail.id, { timeout: 70000 });
    await shot('e2e-11-building.png');
    await page.waitForFunction((id) => {
      const g = window.__worldsim.getGame();
      const s = g.world.structures.find(x => x.id === id);
      return s && s.complete === true;
    }, detail.id, { timeout: 70000 });
    await page.waitForFunction(() => window.__worldsim.getGame().world.tasks.length === 0);
    const done = await page.evaluate((id) => {
      const g = window.__worldsim.getGame();
      return g.world.structures.find(x => x.id === id);
    }, detail.id);
    assert.equal(done.progress, 100);
    assert.equal(done.kind, 'shrine');
    assert.ok(done.builderId);
    const eventText = await page.evaluate(() => window.__worldsim.getGame().world.events.map(e => e.text).join('\n'));
    assert.match(eventText, /finished building/i);
  });

  await step('turning names and minimap back on works, and the 3D diorama opens', async () => {
    await page.click('#game-menu-btn');
    await page.waitForSelector('[data-pause="settings"]');
    await page.click('[data-pause="settings"]');
    await page.waitForSelector('#settings-names');
    await page.check('#settings-names');
    await page.check('#settings-minimap');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    assert.equal(await page.isVisible('#minimap-wrap'), true);
    assert.equal(await page.evaluate(() => window.__worldsim.getGame().view.showNames), true);
    await page.click('[data-act="look"]');
    await page.waitForSelector('#diorama-holder canvas', { timeout: 10000 });
    await page.waitForTimeout(900);
    assert.equal(await page.isVisible('#diorama-holder canvas'), true);
    await shot('e2e-12-diorama.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const structureId = await page.evaluate(() => {
      const g = window.__worldsim.getGame();
      const s = g.world.structures.find(x => x.complete);
      if (!s) return null;
      g.select({ type: 'structure', id: s.id });
      return s.id;
    });
    assert.ok(structureId, 'a completed structure should exist for the 3D check');
    await page.waitForTimeout(250);
    await page.click('#entity-card [data-act="look"]');
    await page.waitForSelector('#diorama-holder canvas', { timeout: 10000 });
    await page.waitForTimeout(700);
    assert.equal(await page.isVisible('#diorama-holder canvas'), true);
    await shot('e2e-12b-structure-3d.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__worldsim.getGame().select(null));
    await page.waitForTimeout(150);
    await page.click('#hud-journal');
    await page.waitForSelector('.journal-list');
    assert.match(await page.textContent('.journal-list'), /finished building/i);
    await shot('e2e-13-journal.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  });

  await step('save, world library and reload keep the same world', async () => {
    await page.click('#game-menu-btn');
    await page.click('[data-pause="save"]');
    await page.waitForFunction(() => /Saved just now/i.test(document.querySelector('[data-pause="save"] small')?.textContent || ''), null, { timeout: 7000 });
    await page.keyboard.press('Escape');
    await page.click('#game-menu-btn');
    await page.click('[data-pause="menu"]');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
    await page.click('[data-nav="play"]');
    await page.waitForSelector('.world-card');
    await page.waitForFunction(() => [...document.querySelectorAll('.world-card h3')].some(x => x.textContent === 'Ashfall Test'));
    await shot('e2e-14-worlds.png');
    const card = page.locator('.world-card', { hasText: 'Ashfall Test' });
    await card.locator('.world-open').click();
    await page.waitForFunction(() => window.__worldsim.state.screen === 'game' && window.__worldsim.state.world?.name === 'Ashfall Test');
    await page.waitForTimeout(700);
    assert.ok((await state()).world.structures >= 4);
    assert.ok((await state()).world.humans === 4);
  });

  await step('a world can be exported, re-imported, and opened again', async () => {
    const exportPath = path.join(userData, 'ashfall-shared.worldsim.json');
    await page.click('#game-menu-btn');
    await page.click('[data-pause="menu"]');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
    await page.click('[data-nav="play"]');
    await page.waitForSelector('.world-card');
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
    }, exportPath);
    const card = page.locator('.world-card', { hasText: 'Ashfall Test' }).first();
    await card.locator('.world-export').click();
    await page.waitForFunction(() => /exported/i.test(document.querySelector('#toast-root')?.textContent || ''), null, { timeout: 6000 });
    assert.equal(fs.existsSync(exportPath), true, 'the export should be written');
    const record = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
    assert.equal(record.format, 'worldsim-world');
    assert.equal(record.world.name, 'Ashfall Test');
    const beforeImport = (await state()).worlds;
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, exportPath);
    await page.click('#worlds-import');
    await page.waitForFunction((n) => window.__worldsim.state.worlds > n, beforeImport, { timeout: 6000 });
    assert.match(await page.textContent('#toast-root'), /Imported/i);
    const cardAgain = page.locator('.world-card', { hasText: 'Ashfall Test' }).first();
    await cardAgain.locator('.world-open').click();
    await page.waitForFunction(() => window.__worldsim.state.screen === 'game' && window.__worldsim.state.world?.name === 'Ashfall Test', null, { timeout: 8000 });
    await page.waitForTimeout(500);
  });

  await step('held time is unnoticed, and a blessing is written into the world', async () => {
    await page.click('#time-speeds [data-speed="4"]');
    await page.click('#time-pause');
    await page.waitForTimeout(200);
    const held = await page.evaluate(() => window.__worldsim.getGame().world.clock);
    await page.waitForTimeout(420);
    const heldAgain = await page.evaluate(() => window.__worldsim.getGame().world.clock);
    assert.ok(Math.abs(heldAgain - held) < 0.01, 'time should be held');
    assert.match(await page.textContent('#time-state'), /HELD/);
    await page.click('#time-pause');
    await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => window.__worldsim.getGame().world.clock) > heldAgain);
    await page.click('#time-pause');
    await page.click('#hud-powers');
    await page.waitForSelector('[data-ptab="bless"]');
    await page.click('[data-ptab="bless"]');
    await page.click('[data-power="bless"]');
    await page.waitForFunction(() => /blessing settles/i.test(document.querySelector('#toast-root')?.textContent || ''), null, { timeout: 5000 });
    const blessed = await page.evaluate(() => window.__worldsim.getGame().world.history.some(h => h.kind === 'blessing'));
    assert.equal(blessed, true);
    await shot('e2e-16-blessing.png');
  });

  await step('a custom inhabitant arrives with their own life and appears in the journal', async () => {
    await page.click('#hud-powers');
    await page.waitForSelector('[data-ptab="create"]');
    await page.click('[data-ptab="create"]');
    await page.click('[data-power="custom"]');
    await page.waitForSelector('#custom-name');
    const before = (await state()).world.humans;
    await page.fill('#custom-name', 'Mara Ash');
    await page.fill('#custom-age', '31');
    await page.fill('#custom-dedication', '0.9');
    await page.fill('#custom-personality', 'Quietly stubborn; collects river stones.');
    await page.fill('#custom-fear', 'deep water');
    await page.fill('#custom-habit', 'humming while she works');
    await page.getByRole('button', { name: 'Let them arrive' }).click();
    await page.waitForSelector('.profile-top');
    await page.waitForFunction(() => window.__worldsim.getGame().world.humans.some(h => h.name === 'Mara Ash'));
    assert.equal((await state()).world.humans, before + 1);
    const mara = await page.evaluate(() => {
      const h = window.__worldsim.getGame().world.humans.find(x => x.name === 'Mara Ash');
      return { dedication: h.dedication, fears: h.fears, habits: h.habits };
    });
    assert.equal(mara.dedication, 0.9);
    assert.ok(mara.fears.includes('deep water'));
    assert.ok(mara.habits.length > 0);
    await page.click('[data-profile="edit"]');
    await page.waitForSelector('#edit-hairstyle');
    await page.selectOption('#edit-hairstyle', 'braid');
    await page.selectOption('#edit-accessory', 'scarf');
    await page.getByRole('button', { name: 'Save the face' }).click();
    await page.waitForSelector('.profile-top');
    assert.equal(await page.evaluate(() => window.__worldsim.getGame().world.humans.find(h => h.name === 'Mara Ash').appearance.hairStyle), 'braid');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    await page.click('#open-journal');
    await page.waitForSelector('.journal-stats');
    await page.click('[data-journal-tab="lives"]');
    assert.match(await page.textContent('#journal-content'), /Mara Ash/);
    assert.doesNotMatch(await page.textContent('#journal-content'), /\[object Object\]/);
    await shot('e2e-17-journal-lives.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  });

  await step('a custom OpenAI-compatible provider can be saved without exposing its key', async () => {
    await page.click('#game-menu-btn');
    await page.waitForSelector('[data-pause="settings"]');
    await page.click('[data-pause="settings"]');
    await page.waitForSelector('#settings-provider');
    await page.selectOption('#settings-provider', 'custom');
    await page.waitForTimeout(250);
    assert.equal(await page.isVisible('#settings-custom-provider'), true);
    await page.fill('#settings-base-url', 'https://example.com/v1');
    await page.fill('#settings-custom-model', 'test-model');
    await page.click('#settings-key-save');
    await page.waitForFunction(() => /saved/i.test(document.querySelector('#settings-key-response')?.textContent || ''), null, { timeout: 6000 });
    const settings = await page.evaluate(() => window.__worldsim.getSettings());
    assert.equal(settings.provider, 'custom');
    assert.equal(settings.baseUrl, 'https://example.com/v1');
    assert.equal(settings.customModel, 'test-model');
    await shot('e2e-18-provider.png');
    await page.selectOption('#settings-provider', 'openrouter');
    await page.waitForTimeout(250);
    assert.equal(await page.isVisible('#settings-custom-provider'), false);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
  });

  await step('the updater verifies a downloaded installer and rejects a bad checksum', async () => {
    const goodBytes = Buffer.from('World Simulator test installer 1.0.2');
    const badBytes = Buffer.from('tampered installer bytes');
    const digest = crypto.createHash('sha256').update(goodBytes).digest('hex');
    let origin = '';
    const server = http.createServer((req, res) => {
      if (req.url === '/manifest.json') {
        const body = JSON.stringify({
          version: '1.0.2',
          notes: 'A test release.',
          platforms: { 'win32-x64': { url: origin + '/WorldSimulator-1.0.2-Setup.exe', sha256: digest, size: goodBytes.length } }
        });
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
        res.end(body);
      } else if (req.url === '/WorldSimulator-1.0.2-Setup.exe') {
        res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': goodBytes.length });
        res.end(goodBytes);
      } else if (req.url === '/bad-manifest.json') {
        const body = JSON.stringify({
          version: '1.0.2',
          platforms: { 'win32-x64': { url: origin + '/bad-setup.exe', sha256: digest, size: badBytes.length } }
        });
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
        res.end(body);
      } else if (req.url === '/bad-setup.exe') {
        res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': badBytes.length });
        res.end(badBytes);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    try {
      const base = 'http://127.0.0.1:' + server.address().port;
      origin = base;
      const savedSettings = await page.evaluate((url) => window.ash.settings.set({ updates: { manifestUrl: url, checkOnLaunch: false } }), base + '/manifest.json');
      assert.equal(savedSettings.settings.updates.manifestUrl, base + '/manifest.json');
      const checked = await page.evaluate(() => window.ash.updates.check());
      assert.equal(checked.ok, true, JSON.stringify(checked));
      assert.equal(checked.available, true);
      assert.equal(checked.artifactReady, true);
      assert.equal(checked.latestVersion, '1.0.2');
      const downloaded = await page.evaluate(() => window.ash.updates.download());
      assert.equal(downloaded.ok, true);
      assert.equal(downloaded.version, '1.0.2');
      assert.equal(downloaded.size, goodBytes.length);

      await page.evaluate((url) => window.ash.settings.set({ updates: { manifestUrl: url } }), base + '/bad-manifest.json');
      const badCheck = await page.evaluate(() => window.ash.updates.check());
      assert.equal(badCheck.available, true);
      const badDownload = await page.evaluate(() => window.ash.updates.download());
      assert.equal(badDownload.ok, false);
      assert.equal(badDownload.code, 'bad_checksum');

      await page.evaluate(() => window.ash.settings.set({ updates: { manifestUrl: '', checkOnLaunch: false } }));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await step('the tutorial can be started from the menu and skipped safely', async () => {
    await page.click('#game-menu-btn');
    await page.click('[data-pause="menu"]');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
    await page.click('[data-nav="tutorial"]');
    await page.waitForFunction(() => window.__worldsim.state.world?.tutorial === true);
    await page.waitForFunction(() => !document.querySelector('#tutorial-panel')?.classList.contains('hidden'));
    await page.click('#tutorial-skip');
    await page.waitForFunction(() => window.__worldsim.getGame().tutorial === null);
    assert.equal(await page.isVisible('#tutorial-panel'), false);
  });

  await step('ending a world asks for confirmation, saves first, and reaches setup', async () => {
    await page.click('#game-menu-btn');
    await page.click('[data-pause="end"]');
    await page.waitForSelector('#modal-title');
    assert.match(await page.textContent('#modal-title'), /End this world/);
    await page.click('#modal-actions .btn.danger');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'setup', null, { timeout: 8000 });
    await page.waitForTimeout(500);
    assert.ok(await page.isVisible('#setup-create'));
    await shot('e2e-15-end-world.png');
    await page.click('#setup-back');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
  });

  await step('Quit closes the process cleanly', async () => {
    await page.click('[data-nav="quit"]');
    const proc = app.process();
    const started = Date.now();
    while (proc.exitCode === null && Date.now() - started < 9000) await new Promise(r => setTimeout(r, 200));
    assert.notEqual(proc.exitCode, null, 'app should exit after Quit');
    app = null;
    page = null;
  });

  await step('relaunch keeps the key and saved worlds; quit works again', async () => {
    await launch();
    await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
    const s = await state();
    assert.equal(s.keySaved, true);
    assert.equal(s.model, 'anthropic/claude-haiku-4.5');
    assert.ok(s.worlds >= 3, 'saved worlds should survive relaunch');
    await page.click('[data-nav="play"]');
    await page.waitForSelector('.world-card');
    assert.ok(await page.isVisible('text=Ashfall Test'));
    await shot('e2e-16-relaunch.png');
    const before = await page.evaluate(() => window.__worldsim.state.worlds);
    const deletable = page.locator('.world-card', { hasText: 'The First Valley' }).first();
    await deletable.locator('.world-delete').click();
    await page.waitForSelector('#modal-title');
    assert.match(await page.textContent('#modal-title'), /Forget this valley/);
    await page.click('#modal-actions .btn.danger');
    await page.waitForFunction((n) => window.__worldsim.state.worlds === n - 1, before, { timeout: 6000 });
    assert.equal(await page.evaluate(() => window.__worldsim.state.worlds), before - 1);
    await page.click('[data-back="menu"]');
    await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
    await page.click('[data-nav="quit"]');
    const proc = app.process();
    const started = Date.now();
    while (proc.exitCode === null && Date.now() - started < 9000) await new Promise(r => setTimeout(r, 200));
    assert.notEqual(proc.exitCode, null, 'app should exit after Quit');
    app = null;
    page = null;
  });

  if (consoleErrors.length) {
    throw new Error('Renderer console errors:\n' + consoleErrors.join('\n'));
  }
  console.log('\nE2E PASS: ' + stepNo + ' steps, full flow');
} catch (err) {
  console.error('\nE2E FAIL:', err && err.stack ? err.stack : err);
  if (page) {
    try { await shot('e2e-failure.png'); } catch (e) {}
    try {
      console.error('STATE', await page.evaluate(() => ({
        screen: window.__worldsim?.state?.screen,
        world: window.__worldsim?.state?.world,
        modal: document.querySelector('#modal')?.innerText?.slice(0, 400),
        toast: document.querySelector('#toast')?.textContent,
        command: document.querySelector('#command-hint')?.textContent
      })));
    } catch (e) {}
  }
  if (consoleErrors.length) console.error('CONSOLE', consoleErrors.join('\n'));
  if (app) { try { await app.close(); } catch (e) {} }
  process.exit(1);
}
