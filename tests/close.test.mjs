import { _electron as electron } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-close-'));
const env = { ...process.env, WS_TEST: '1', WS_USER_DATA: userData };
delete env.ELECTRON_RUN_AS_NODE;

async function boot() {
  const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env, timeout: 30000 });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForFunction(() => !!window.__worldsim, null, { timeout: 15000 });
  await page.waitForTimeout(850);
  await page.evaluate(() => window.__worldsim.skipSplash());
  await page.waitForTimeout(900);
  return { app, page, errors };
}

let first = null;
let second = null;
try {
  first = await boot();
  await first.page.click('#ob-skip');
  await first.page.waitForSelector('#ob-take-tour');
  await first.page.click('#ob-tour-later');
  await first.page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
  await first.page.evaluate(() => window.__worldsim.newWorld({ name: 'Close Valley', size: 'small' }));
  await first.page.waitForFunction(() => window.__worldsim.state.screen === 'game');
  await first.page.waitForTimeout(1600);
  assert.equal(await first.page.evaluate(() => window.__worldsim.state.world?.name), 'Close Valley');
  await first.app.close();
  first = null;

  second = await boot();
  const s = await second.page.evaluate(() => window.__worldsim.state);
  assert.equal(s.keySaved, false);
  assert.ok(s.worlds >= 1, 'closing the window should save the live world');
  await second.page.click('[data-nav="play"]');
  await second.page.waitForSelector('.world-card');
  assert.match(await second.page.textContent('.world-card'), /Close Valley/);
  assert.ok(second.errors.length === 0, 'console errors: ' + second.errors.join(' | '));
  console.log('CLOSE PASS: closing the window saves the live world; it appears in the library.');
} finally {
  if (first) await first.app.close().catch(() => {});
  if (second) await second.app.close().catch(() => {});
}
