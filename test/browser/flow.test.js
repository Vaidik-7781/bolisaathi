// Browser end to end: a boli spoken (as recogniser text) becomes a sealed parchi, the buyer accepts
// it on their own link, the farmer's page shows it, and /verify says it is genuine.
// Run: npm run test:browser   (CHROME_PATH=/path/to/chrome to use an installed Chrome)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { stopAndClean } from '../helpers/cleanup.js';

const PORT = 4100 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-browser-'));
let server, browser;
const errors = [];

test.before(async () => {
  server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORT), DATA_DIR, SEAL_SECRET: 'browser-test' }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${BASE}/healthz`)).ok) break; } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
});
test.after(async () => { await browser?.close(); await stopAndClean(server, DATA_DIR); });

async function page(ctx) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
  return p;
}

test('boli to sealed parchi, buyer accepts, farmer and verify agree', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('bs_settings')) localStorage.setItem('bs_settings', JSON.stringify({ v: 3, mandi: 'indore', lang: 'hi' }));
    if (window.speechSynthesis) window.speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 10);
  });
  const p = await page(ctx);
  await p.goto(BASE);
  await p.waitForFunction(() => window.__bolisaathi);
  const say = (text) => p.evaluate((t) => window.__bolisaathi.handleUtterance(t, { confidence: 0.92 }), text);

  await say('Dheri chaudah, Ramesh Yadav, atharah quintal gehu, chhattis sau pachaas final, Balaji Traders');
  await p.waitForFunction(() => window.__bolisaathi.S.phase === 'confirming');
  assert.match(await p.textContent('#saysText'), /3,650/);
  await say('nahi, rate chhattis sau saath');
  await p.waitForFunction(() => window.__bolisaathi.S.draft?.fields.rate_per_quintal === 3660);
  await say('haan');
  await p.waitForFunction(() => window.__bolisaathi.S.phase === 'saved' && window.__bolisaathi.S.lastSaved?.seal);
  const lot = await p.evaluate(() => window.__bolisaathi.S.lastSaved);
  assert.equal(lot.rate_per_quintal, 3660);
  assert.match(await p.textContent('.stamp'), new RegExp(lot.seal.code));

  const buyer = await page(ctx);
  await buyer.goto(`${BASE}/kharidar/${lot.id}?t=${lot.buyer_token}`);
  await buyer.click('#bAccept');
  await buyer.waitForSelector('#bLot .verdict.good'); // accepted, in whatever language the page shows

  const farmer = await page(ctx);
  await farmer.goto(`${BASE}/parchi/${lot.id}?lang=hi`);
  await farmer.waitForSelector('.fc-ack.ok');
  assert.match(await farmer.textContent('.fc-seal-code'), new RegExp(lot.seal.code));

  const verify = await page(ctx);
  await verify.goto(`${BASE}/verify?code=${lot.seal.code}&lang=en`);
  await verify.waitForSelector('.verdict');
  assert.match(await verify.textContent('.verdict h2'), /Genuine/);
  await verify.goto(`${BASE}/verify?code=${lot.seal.code}&lang=ta`);
  await verify.waitForSelector('.verdict.good');
  assert.equal(await verify.evaluate(() => document.documentElement.lang), 'ta');
  await ctx.close();
});

test('bags without a weight are asked about, never assumed', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    localStorage.setItem('bs_settings', JSON.stringify({ v: 3, mandi: 'indore', lang: 'en' }));
    if (window.speechSynthesis) window.speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 10);
  });
  const p = await page(ctx);
  await p.goto(BASE);
  await p.waitForFunction(() => window.__bolisaathi);
  await p.evaluate(() => window.__bolisaathi.handleUtterance('dheri 9, Mohan, 20 bori soyabean, 76 40, Jain Traders', { confidence: 0.9 }));
  await p.waitForFunction(() => window.__bolisaathi.S.phase === 'asking');
  assert.match(await p.textContent('#saysText'), /20 bags/);
  await p.evaluate(() => window.__bolisaathi.handleUtterance('60 kilo', { confidence: 0.9 }));
  await p.waitForFunction(() => window.__bolisaathi.S.phase === 'confirming');
  assert.equal(await p.evaluate(() => window.__bolisaathi.S.draft.fields.quantity_qtl), 12);
  assert.equal(await p.evaluate(() => window.__bolisaathi.S.draft.fields.rate_per_quintal), 7640);
  await ctx.close();
});

test('screens in other languages load without errors', async () => {
  for (const lang of ['ta', 'ur', 'or']) {
    const ctx = await browser.newContext();
    await ctx.addInitScript((l) => localStorage.setItem('bs_settings', JSON.stringify({ v: 3, mandi: 'indore', lang: l })), lang);
    const p = await page(ctx);
    await p.goto(BASE);
    await p.waitForFunction(() => window.__bolisaathi);
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    await ctx.close();
  }
  for (const route of ['/fieldtest', '/check', '/kisan', '/report']) {
    const ctx = await browser.newContext();
    const p = await page(ctx);
    await p.goto(BASE + route);
    await p.waitForLoadState('networkidle');
    await ctx.close();
  }
  assert.deepEqual(errors, []);
});

// Accessibility: WCAG 2 A and AA rules (axe-core) on every page and the main app states.
test('accessibility: no WCAG 2 A/AA violations', async () => {
  const axe = fs.readFileSync(new URL('../../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
  const found = [];
  const audit = async (p, name) => {
    await p.addScriptTag({ content: axe });
    const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} (${x.nodes.length})`));
    if (v.length) found.push(`${name}: ${v.join(', ')}`);
  };
  for (const viewport of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
    // The audit script is injected inline, which the app's Content-Security-Policy rightly blocks.
    const ctx = await browser.newContext({ viewport, bypassCSP: true });
    await ctx.addInitScript(() => {
      localStorage.setItem('bs_settings', JSON.stringify({ v: 3, mandi: 'indore', lang: 'hi' }));
      if (window.speechSynthesis) window.speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 5);
    });
    const p = await page(ctx);
    await p.goto(BASE);
    await p.waitForFunction(() => window.__bolisaathi);
    await p.evaluate(() => window.__bolisaathi.handleUtterance('Dheri 3, Mohan, 10 quintal gehu, 2500 final, Balaji Traders', { confidence: 0.9 }));
    await p.waitForFunction(() => window.__bolisaathi.S.phase === 'confirming');
    await audit(p, `${viewport.width} confirming`);
    for (const view of ['copy', 'bahi', 'bhav', 'bhugtan']) {
      await p.click(viewport.width < 500 ? `.bottom-nav [data-go="${view}"]` : `.side-tab[data-view="${view}"]`);
      await p.waitForTimeout(400);
      await audit(p, `${viewport.width} ${view}`);
    }
    for (const route of ['/parchi/seed-1', '/verify?code=SEED', '/kisan', '/report', '/check', '/fieldtest', '/jform/seed-1', '/kharidar/seed-1?t=x']) {
      await p.goto(BASE + route);
      await p.waitForLoadState('load');
      await p.waitForTimeout(700); // the service worker keeps refreshing in the background, so no "network idle"
      await audit(p, `${viewport.width} ${route}`);
    }
    await ctx.close();
  }
  assert.deepEqual(found, []);
});

// "Find the best mandi" must work with the numbers already in the form (a step rule once blocked the default 40).
test('where to sell answers with the default numbers', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('bs_settings', JSON.stringify({ v: 3, mandi: 'indore', lang: 'en' })));
  const p = await page(ctx);
  await p.goto(BASE);
  await p.waitForFunction(() => window.__bolisaathi);
  await p.click('.side-tab[data-view="bhav"]');
  await p.waitForSelector('#adviceForm button[type=submit]');
  assert.equal(await p.evaluate(() => document.querySelector('#adviceForm').checkValidity()), true);
  await p.click('#adviceForm button[type=submit]');
  await p.waitForSelector('.advice-best', { timeout: 10000 });
  await ctx.close();
});
