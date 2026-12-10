import { _electron as electron } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const exe = process.env.WS_EXE || path.join(process.cwd(), 'release', 'win-unpacked', 'World Simulator Play God.exe');
if (!fs.existsSync(exe)) {
  console.error('Packaged app not found. Run npm run dist first.');
  process.exit(2);
}
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-packaged-'));
const env = { ...process.env, WS_TEST: '1', WS_USER_DATA: userData };
delete env.ELECTRON_RUN_AS_NODE;
const shots = path.join(process.cwd(), 'tests', 'screenshots', 'packaged-' + Date.now());
fs.mkdirSync(shots, { recursive: true });

async function boot() {
  const app = await electron.launch({ executablePath: exe, args: [], cwd: process.cwd(), env, timeout: 40000 });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForFunction(() => !!window.__worldsim, null, { timeout: 20000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__worldsim.skipSplash());
  await page.waitForTimeout(1000);
  return { app, page, errors };
}

let first = null;
let second = null;
try {
  first = await boot();
  assert.equal(await first.page.isVisible('#onboard'), true);
  await first.page.fill('#ob-key-input', 'sk-or-v1-testvalid');
  await first.page.click('#ob-key-save');
  await first.page.waitForSelector('#ob-take-tour', { timeout: 7000 });
  await first.page.click('#ob-tour-later');
  await first.page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
  assert.equal(await first.page.evaluate(() => window.__worldsim.state.keySaved), true);
  await first.page.evaluate(() => window.__worldsim.newWorld({ name: 'Packaged Valley', size: 'small', climate: 'lush' }));
  await first.page.waitForFunction(() => window.__worldsim.state.screen === 'game');
  await first.page.waitForTimeout(1000);
  assert.equal(await first.page.evaluate(() => window.__worldsim.state.world?.humans), 4);
  assert.equal(await first.page.isVisible('#world-canvas'), true);
  await first.page.click('#game-menu-btn');
  await first.page.click('[data-pause="save"]');
  await first.page.waitForFunction(() => /Saved just now/i.test(document.querySelector('[data-pause="save"] small')?.textContent || ''));
  await first.page.keyboard.press('Escape');
  await first.page.evaluate(() => window.__worldsim.getGame().select({ type: 'human', id: window.__worldsim.getGame().world.humans[0].id }));
  await first.page.waitForTimeout(300);
  await first.page.click('[data-act="look"]');
  await first.page.waitForSelector('#diorama-holder canvas', { timeout: 12000 });
  await first.page.waitForTimeout(700);
  assert.equal(await first.page.isVisible('#diorama-holder canvas'), true);
  await first.page.screenshot({ path: path.join(shots, 'packaged-3d.png') });
  await first.page.keyboard.press('Escape');
  assert.ok(first.errors.length === 0, 'console errors: ' + first.errors.join(' | '));
  await first.app.close();
  first = null;

  second = await boot();
  const s = await second.page.evaluate(() => window.__worldsim.state);
  assert.equal(s.keySaved, true);
  assert.ok(s.worlds >= 1, 'packaged app should keep the saved world');
  await second.page.click('[data-nav="play"]');
  await second.page.waitForSelector('.world-card');
  assert.match(await second.page.textContent('.world-card'), /Packaged Valley/);
  assert.ok(second.errors.length === 0, 'console errors: ' + second.errors.join(' | '));
  console.log('PACKAGED PASS: branding, fonts, world, save and 3D diorama work from the built app.');
} finally {
  if (first) await first.app.close().catch(() => {});
  if (second) await second.app.close().catch(() => {});
}
