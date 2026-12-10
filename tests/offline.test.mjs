import { _electron as electron } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-offline-'));
const env = { ...process.env, WS_TEST: '1', WS_USER_DATA: userData };
delete env.ELECTRON_RUN_AS_NODE;
let app = null;

try {
  app = await electron.launch({ args: ['.'], cwd: process.cwd(), env, timeout: 30000 });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.waitForFunction(() => !!window.__worldsim, null, { timeout: 15000 });
  await page.waitForTimeout(850);
  await page.evaluate(() => window.__worldsim.skipSplash());
  await page.waitForTimeout(900);

  await page.click('#ob-skip');
  await page.waitForSelector('#ob-take-tour', { timeout: 5000 });
  assert.match(await page.textContent('#onboard-card'), /You can add your key later/);
  await page.click('#ob-tour-later');
  await page.waitForFunction(() => window.__worldsim.state.screen === 'menu');
  const s = await page.evaluate(() => window.__worldsim.state);
  assert.equal(s.keySaved, false);
  assert.equal(s.onboarded, true);
  assert.equal(s.tutorialSeen, true);
  assert.equal(s.worlds, 0);

  await page.evaluate(() => window.__worldsim.newWorld({ name: 'No Key Valley', climate: 'temperate', size: 'small' }));
  await page.waitForFunction(() => window.__worldsim.state.screen === 'game');
  await page.waitForTimeout(700);
  await page.fill('#command-input', 'Raise a small hill near the water');
  await page.press('#command-input', 'Enter');
  await page.waitForSelector('#modal-title', { timeout: 5000 });
  assert.match(await page.textContent('#settings-key-label'), /No key saved/);
  assert.match(await page.textContent('#modal-body'), /OpenRouter/);
  assert.ok(errors.length === 0, 'console errors: ' + errors.join(' | '));
  console.log('OFFLINE PASS: Not now leads to the tour offer; keyless wish opens the key panel.');
} finally {
  if (app) await app.close();
}
