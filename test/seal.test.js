// Tampering with a sealed lot, or removing one, must be detected.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-seal-'));
process.env.SEAL_SECRET = 'unit-test';
const sealer = await import('../server/seal.js');

const lot = (n, rate) => ({ id: `lot-${n}-abcdef`, lot_no: n, mandi: 'indore', farmer_name: 'A', crop: 'Wheat', quantity_qtl: 10, rate_per_quintal: rate, total: 10 * rate, buyer_name: 'B', created_at: '2026-11-27T05:00:00.000Z' });

test('seal, tamper, chain', () => {
  const a = lot(1, 2500); a.seal = sealer.seal(a);
  const b = lot(2, 2600); b.seal = sealer.seal(b, a.seal.hash);
  const c = lot(3, 2700); c.seal = sealer.seal(c, b.seal.hash);
  assert.equal(sealer.verifyChain([a, b, c]).valid, true);

  b.rate_per_quintal = 2000; // someone edits the rate after sealing
  assert.equal(sealer.verifyLot(b).valid, false);
  b.rate_per_quintal = 2600;

  const removed = sealer.verifyChain([a, c]); // a lot deleted from the ledger
  assert.equal(removed.valid, false);
  assert.equal(removed.problems[0].reason, 'chain_broken');
});

test('codes are short, readable and forgiving of O/0 and I/1', () => {
  const a = lot(1, 2500); a.seal = sealer.seal(a);
  assert.match(a.seal.code, /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
  assert.equal(sealer.normalizeCode(a.seal.code.toLowerCase().replace(/0/g, 'o')), sealer.normalizeCode(a.seal.code));
});
