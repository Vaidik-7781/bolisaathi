// Tamper-evident parchi.
// Each confirmed lot is sealed with HMAC-SHA256 over its sale terms plus the previous lot's seal,
// so the ledger forms a hash chain. Changing any sealed field (rate, weight, buyer…) or deleting or
// reordering a lot breaks verification. Payment status is not sealed: it changes legitimately later.
//
// Trust model, stated plainly: whoever holds the key (the server operator) could re-seal a rewritten
// ledger. Two things stop that from going unnoticed: every farmer holds the code of their own lot,
// which commits to every lot before it, and each day's closing hash (the "day seal") is sent out of
// the server (webhook, printed day report). Rewriting history changes codes people already hold.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
const KEY_FILE = path.join(DATA_DIR, 'seal.key');
const SEALED_FIELDS = ['id', 'lot_no', 'mandi', 'farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'total', 'buyer_name', 'created_at', 'received_at', 'clerk'];
const GENESIS = '0'.repeat(64);
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

let secret = null;

// Key: SEAL_SECRET env, else a random key generated once and kept in the data volume.
export function loadKey() {
  if (process.env.SEAL_SECRET) { secret = Buffer.from(process.env.SEAL_SECRET, 'utf8'); return 'env'; }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(KEY_FILE)) { secret = Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'hex'); return 'file'; }
  const k = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, k.toString('hex'), { mode: 0o600 });
  secret = k;
  return 'generated';
}

function canonical(lot, prev) {
  // Fixed field order and number formatting so the same lot always hashes the same.
  const body = SEALED_FIELDS.map((f) => {
    const v = lot[f];
    return [f, typeof v === 'number' ? Number(v.toFixed(4)) : String(v ?? '')];
  });
  return JSON.stringify({ v: 2, prev, fields: body });
}

function base32(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += CROCKFORD[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += CROCKFORD[(value << (5 - bits)) & 31];
  return out;
}

// Short code a farmer can read out or type: 8 Crockford base32 characters, e.g. "7K2M-Q9PX".
export function codeFor(hash) {
  const c = base32(Buffer.from(hash, 'hex').subarray(0, 5));
  return `${c.slice(0, 4)}-${c.slice(4, 8)}`;
}

export function normalizeCode(code) {
  return String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
}

export function seal(lot, prevHash = GENESIS) {
  if (!secret) loadKey();
  const hash = crypto.createHmac('sha256', secret).update(canonical(lot, prevHash)).digest('hex');
  return { alg: 'HMAC-SHA256', hash, prev: prevHash, code: codeFor(hash), sealed_at: new Date().toISOString() };
}

export function verifyLot(lot) {
  if (!lot?.seal) return { valid: false, reason: 'not_sealed' };
  if (!secret) loadKey();
  const expect = crypto.createHmac('sha256', secret).update(canonical(lot, lot.seal.prev)).digest('hex');
  const ok = expect.length === lot.seal.hash.length && crypto.timingSafeEqual(Buffer.from(expect, 'hex'), Buffer.from(lot.seal.hash, 'hex'));
  return ok ? { valid: true } : { valid: false, reason: 'changed_after_sealing' };
}

// Walk the ledger in sealing order: every lot must verify and point at the one before it.
export function verifyChain(lotsInOrder) {
  let prev = GENESIS;
  const problems = [];
  for (const lot of lotsInOrder) {
    if (!lot.seal) { problems.push({ id: lot.id, lot_no: lot.lot_no, reason: 'not_sealed' }); continue; }
    const v = verifyLot(lot);
    if (!v.valid) problems.push({ id: lot.id, lot_no: lot.lot_no, reason: v.reason });
    if (lot.seal.prev !== prev) problems.push({ id: lot.id, lot_no: lot.lot_no, reason: 'chain_broken' });
    prev = lot.seal.hash;
  }
  return { valid: problems.length === 0, lots: lotsInOrder.length, problems, head: prev };
}

// The buyer's acceptance is signed against the lot's seal, so it can't be moved to another lot.
export function signAck(lotHash, ack) {
  if (!secret) loadKey();
  return crypto.createHmac('sha256', secret).update(JSON.stringify({ lot: lotHash, status: ack.status, at: ack.at })).digest('hex').slice(0, 32);
}
export function verifyAck(lotHash, ack) {
  if (!ack?.sig) return false;
  const want = signAck(lotHash, ack);
  return want.length === ack.sig.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(ack.sig));
}

export const GENESIS_HASH = GENESIS;
