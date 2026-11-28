// The trust fixes: nothing re-seals a tampered ledger, day seals pin history, buyer acceptance is
// signed, and client addresses come from the socket unless a proxy is declared.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-trust-'));
process.env.DATA_DIR = dir;
process.env.SEAL_SECRET = 'trust-test';
process.env.STORE = 'json'; // easy to tamper with on disk
const store = await import('../server/store.js');
const sealer = await import('../server/seal.js');

const input = (n) => ({ id: `trust-lot-${n}0000`, lot_no: n, farmer_name: 'Ramesh Yadav', crop: 'Wheat', quantity_qtl: 10, rate_per_quintal: 2500, buyer_name: 'Balaji Traders', mandi: 'indore' });

test('a tampered lot with its seal removed is not re-sealed on restart', async () => {
  await store.load();
  store.save(store.sanitize(input(1)).lot);
  store.save(store.sanitize(input(2)).lot);
  assert.equal(store.verifyChain().valid, true);
  const file = path.join(dir, 'lots.json');
  const lots = JSON.parse(fs.readFileSync(file, 'utf8'));
  const last = lots[lots.length - 1];
  last.rate_per_quintal = 1500; last.total = 15000; delete last.seal; // edit, then hide the evidence
  fs.writeFileSync(file, JSON.stringify(lots));
  await store.load();
  const chain = store.verifyChain();
  assert.equal(chain.valid, false);
  assert.equal(chain.unsealed, 1);
  assert.equal(chain.problems[0].reason, 'not_sealed');
});

test('a closed day seal catches a re-sealed history', async () => {
  store.reset();
  store.save(store.sanitize(input(3)).lot);
  const { anchor } = await store.closeDay(store.dayOf(new Date().toISOString()));
  assert.ok(anchor.code);
  // Someone with the key rewrites the last lot and re-seals the chain: the day seal no longer matches.
  const lot = store.get('trust-lot-30000');
  lot.rate_per_quintal = 1; lot.seal = sealer.seal(lot, lot.seal.prev);
  const chain = store.verifyChain();
  assert.equal(chain.valid, false);
  assert.ok(chain.problems.some((p) => p.reason === 'day_seal_mismatch'));
});

test('buyer acceptance is signed against the lot', async () => {
  store.reset();
  const { lot } = store.save(store.sanitize(input(4)).lot);
  assert.equal(store.buyerAct(lot.id, 'wrong-token', { action: 'accept' }).error, 'Link not valid');
  const out = store.buyerAct(lot.id, lot.buyer_token, { action: 'accept' });
  assert.equal(out.lot.buyer_ack.valid, true);
  lot.buyer_ack.status = 'disputed'; // edited in the file
  assert.equal(store.publicLot(lot).buyer_ack.valid, false);
});

test('sample lots are excluded from impact', () => {
  store.reset();
  const imp = store.impact();
  assert.equal(imp.lots, 0);
  assert.equal(imp.sample_lots_excluded, 5);
  assert.equal(imp.payments.on_time_pct, null);
});

test('a backup restores only if it verifies with this key', async () => {
  store.reset();
  store.save(store.sanitize(input(5)).lot);
  const bundle = JSON.parse(JSON.stringify(store.backupBundle()));
  assert.equal(bundle.chain.valid, true);
  store.reset();
  assert.equal(store.restoreBundle(bundle).ok, true);
  assert.ok(store.get('trust-lot-50000'));
  bundle.lots[bundle.lots.length - 1].rate_per_quintal = 1; // tampered backup
  assert.match(store.restoreBundle(bundle).error, /does not verify/);
});
