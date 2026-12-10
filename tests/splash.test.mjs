import { _electron as electron } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-splash-'));
const env = { ...process.env, WS_TEST: '1', WS_USER_DATA: userData };
delete env.ELECTRON_RUN_AS_NODE;
const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env, timeout: 30000 });
try {
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForSelector('#splash');
  await page.waitForTimeout(3100);
  const skip = page.locator('#splash-skip');
  assert.equal(await skip.isVisible(), true);
  const box = await skip.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1150);
  await page.mouse.up();
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(() => window.__worldsim.state.screen), 'onboard');
  assert.equal(await page.locator('#onboard').isVisible(), true);
  assert.ok(errors.length === 0, 'console errors: ' + errors.join(' | '));
  console.log('SPLASH PASS: holding the skip control reaches onboarding.');
} finally {
  await app.close();
}
