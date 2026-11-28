// End-to-end API test: boots the real server with a PIN, then walks a sale from boli to verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stopAndClean } from './helpers/cleanup.js';

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-e2e-'));
const PIN = '482913'; // Raju's clerk PIN
let proc;

const req = (p, opts = {}) => fetch(BASE + p, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
const agent = (p, opts = {}) => req(p, { ...opts, headers: { 'x-agent-pin': PIN, ...(opts.headers || {}) } });

test.before(async () => {
  proc = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORT), DATA_DIR, AGENT_PIN: '771204', CLERK_PINS: `Raju:${PIN}`, ALLOW_RESET: 'false', SEAL_SECRET: 'test-secret', TRUST_PROXY: '' }, stdio: 'pipe' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${BASE}/healthz`)).ok) return; } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
});
test.after(() => stopAndClean(proc, DATA_DIR));

test('security headers and status without keys', async () => {
  const res = await req('/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  const st = await (await req('/api/status')).json();
  assert.equal(st.auth.pin, true);
  assert.equal(st.reset, false);
  assert.equal(st.stt.enabled, false);
  assert.equal(st.prices.snapshot.rows > 1000, true);
});

test('ledger is locked without the PIN', async () => {
  assert.equal((await req('/api/lots')).status, 401);
  assert.equal((await req('/api/lots', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await agent('/api/lots')).status, 200);
});

let lot;
test('a confirmed lot is saved, sealed and verifiable', async () => {
  const res = await agent('/api/lots', { method: 'POST', body: JSON.stringify({
    id: 'e2e-lot-000001', lot_no: 21, farmer_name: 'Ramesh Yadav', crop: 'Wheat', quantity_qtl: 18, rate_per_quintal: 2500,
    buyer_name: 'Balaji Traders', mandi: 'indore', modal_price: 3675, msp: 2585, deductions: { commission_pct: 0 },
    metrics: { speak_to_confirm_ms: 9200, corrections: 1, choices: 0, suggestions: 0, input: 'mic', warned_modal: true, warned_msp: true },
  }) });
  assert.equal(res.status, 201);
  lot = (await res.json()).saved[0];
  assert.equal(lot.total, 45000);
  assert.equal(lot.status, 'flagged');
  assert.equal(lot.below_msp, true);
  assert.match(lot.seal.code, /^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.ok(Date.parse(lot.payment_due_at) > Date.parse(lot.created_at)); // MP: same day
  assert.equal(lot.clerk, 'Raju');           // from the PIN, not from the phone
  assert.equal(lot.clerk_verified, true);
  assert.ok(lot.buyer_token && lot.buyer_token.length >= 20);

  const v = await (await req(`/api/verify?code=${lot.seal.code}`)).json();
  assert.equal(v.valid, true);
  assert.equal(v.lot.farmer_name, 'Ramesh Yadav');
  const wrong = await (await req(`/api/verify?id=${lot.id}&code=AAAA-AAAA`)).json();
  assert.equal(wrong.valid, false);
});

test('re-posting a sealed lot cannot change its terms', async () => {
  const res = await agent('/api/lots', { method: 'POST', body: JSON.stringify({ id: 'e2e-lot-000001', lot_no: 21, farmer_name: 'Ramesh Yadav', crop: 'Wheat', quantity_qtl: 18, rate_per_quintal: 9999, buyer_name: 'Balaji Traders' }) });
  const again = (await res.json()).saved[0];
  assert.equal(again.rate_per_quintal, 2500);
  const chain = await (await agent('/api/verify/chain')).json();
  assert.equal(chain.valid, true);
});

test('the public parchi shows the sale, not the ledger', async () => {
  const p = await (await req(`/api/lots/${lot.id}`)).json();
  assert.equal(p.seal.code, lot.seal.code);
  assert.equal(p.rule.payment.due, 'same_day');
  assert.equal(p.metrics, undefined);
  assert.equal(p.buyer_token, undefined);
  assert.equal(p.buyer_ack.status, 'pending');
});

test('a phone clock more than a day off is not trusted', async () => {
  const old = new Date(Date.now() - 3 * 86400000).toISOString();
  const res = await agent('/api/lots', { method: 'POST', body: JSON.stringify({ id: 'e2e-lot-000002', lot_no: 22, farmer_name: 'Sita Devi', crop: 'Chana', quantity_qtl: 5, rate_per_quintal: 5900, buyer_name: 'Jain Traders', created_at: old }) });
  const l = (await res.json()).saved[0];
  assert.equal(l.created_at, l.received_at);
  assert.equal(l.time_note, 'phone_clock_ignored');
});

test('the buyer accepts the lot from their own link', async () => {
  assert.equal((await req(`/api/buyer/${lot.id}?t=wrong`)).status, 404);
  const view = await (await req(`/api/buyer/${lot.id}?t=${lot.buyer_token}`)).json();
  assert.equal(view.buyer_name, 'Balaji Traders');
  const bad = await req(`/api/buyer/${lot.id}`, { method: 'POST', body: JSON.stringify({ t: 'nope', action: 'accept' }) });
  assert.equal(bad.status, 404);
  const ok = await (await req(`/api/buyer/${lot.id}`, { method: 'POST', body: JSON.stringify({ t: lot.buyer_token, action: 'accept' }) })).json();
  assert.equal(ok.lot.buyer_ack.status, 'accepted');
  assert.equal(ok.lot.buyer_ack.valid, true);
  const again = await (await req(`/api/buyer/${lot.id}`, { method: 'POST', body: JSON.stringify({ t: lot.buyer_token, action: 'dispute' }) })).json();
  assert.equal(again.already, true); // acceptance is final
});

test('day seal closes the chain for the day', async () => {
  const pub = await (await req('/api/anchor')).json();
  assert.ok(pub.today.code);
  assert.equal((await req('/api/anchor/close', { method: 'POST', body: '{}' })).status, 401);
  const closed = await (await agent('/api/anchor/close', { method: 'POST', body: '{}' })).json();
  assert.equal(closed.anchor.code, pub.today.code);
  const chain = await (await agent('/api/verify/chain')).json();
  assert.equal(chain.valid, true);
  assert.equal(chain.days_closed, 1);
});

test('a lot made by the demo never counts as impact', async () => {
  const res = await agent('/api/lots', { method: 'POST', body: JSON.stringify({ id: 'e2e-demo-00001', lot_no: 99, farmer_name: 'Demo Farmer', crop: 'Wheat', quantity_qtl: 10, rate_per_quintal: 2500, buyer_name: 'Demo Traders', source: 'demo', metrics: { speak_to_confirm_ms: 1200, input: 'demo' } }) });
  assert.equal(res.status, 201);
  const imp = await (await agent('/api/impact')).json();
  assert.equal(imp.demo_lots_excluded, 1);
});

test('payment, complaint, impact, export', async () => {
  const paid = await (await agent(`/api/lots/${lot.id}/payment`, { method: 'POST', body: JSON.stringify({ status: 'paid', mode: 'upi' }) })).json();
  assert.equal(paid.payment.status, 'paid');
  const d = await req('/api/disputes', { method: 'POST', body: JSON.stringify({ lot_id: lot.id, text: 'paisa abhi tak nahi mila' }) });
  assert.equal(d.status, 201);
  assert.equal((await d.json()).dispute.category, 'payment');
  const imp = await (await agent('/api/impact')).json();
  assert.equal(imp.sample_lots_excluded, 5);   // sample lots never count as impact
  assert.equal(imp.lots, 2);
  assert.equal(imp.speak_to_parchi.median_s, 9.2);
  assert.equal(imp.by_input.mic.lots, 1);
  assert.equal(imp.mistakes_caught.total, 1);
  assert.equal(imp.warned_before_agreeing.below_msp, 1);
  const csv = await (await agent('/api/export.csv')).text();
  assert.match(csv, /seal_code/);
  assert.match(csv, new RegExp(lot.seal.code));
});

test('reset is off and bad input is rejected', async () => {
  assert.equal((await agent('/api/reset', { method: 'POST' })).status, 403);
  const bad = await agent('/api/lots', { method: 'POST', body: JSON.stringify({ farmer_name: 'X' }) });
  assert.equal(bad.status, 422);
  assert.equal((await req('/api/lots', { method: 'POST', body: 'not json', headers: { 'x-agent-pin': PIN } })).status, 400);
  assert.equal((await req('/%2e%2e/server/index.js')).status, 404);
});

test('advice and server speech without keys', async () => {
  const a = await (await req('/api/advise?crop=Soybean&qty=40&from=indore')).json();
  assert.equal(a.best.market, 'Ujjain APMC');
  const stt = await (await agent('/api/stt', { method: 'POST', body: JSON.stringify({ audio: '', lang: 'hi-IN' }) })).json();
  assert.equal(stt.ok, false);
  assert.equal(stt.reason, 'key_not_set');
  const tts = await (await req('/api/tts', { method: 'POST', body: JSON.stringify({ lot_id: lot.id, lang: 'or-IN' }) })).json();
  assert.equal(tts.reason, 'key_not_set');
  assert.equal((await req('/api/tts', { method: 'POST', body: JSON.stringify({ text: 'free speech', lang: 'hi-IN' }) })).status, 401);
  assert.equal((await req('/api/sms', { method: 'POST' })).status, 404); // no fake SMS endpoint
});

test('Wispr Flow word list includes this ledger', async () => {
  assert.equal((await req('/api/wispr/dictionary.txt')).status, 401);
  const txt = await (await agent('/api/wispr/dictionary.txt')).text();
  assert.match(txt, /^dheri$/m);
  assert.match(txt, /^Ramesh Yadav$/m);
  assert.match(txt, /^Sita Devi$/m);
});

// Last: it locks this address out.
test('wrong PINs lock the address out, even for the right PIN', async () => {
  for (let i = 0; i < 4; i++) assert.equal((await req('/api/lots', { headers: { 'x-agent-pin': `00000${i}` } })).status, 401);
  const locked = await req('/api/lots', { headers: { 'x-agent-pin': '000009' } }); // the fifth wrong PIN locks
  assert.equal(locked.status, 429);
  assert.equal((await agent('/api/lots')).status, 429);
  const st = await (await req('/api/status', { headers: { 'x-agent-pin': PIN } })).json();
  assert.ok(st.auth.locked > 0);
});
