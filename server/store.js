// The ledger: lots, buyer confirmations, complaints and day seals.
// Confirmed lots are sealed (see seal.js) and their sale terms never change after that.
// Storage is SQLite (or JSON files) through db.js; an in-memory copy serves reads.
import path from 'node:path';
import crypto from 'node:crypto';
import { seedLots, MODAL_PRICES, MANDIS, DEFAULT_DEDUCTIONS, computeDeductions, paymentDueAt, ruleFor } from '../public/js/data.js';
import * as sealer from './seal.js';
import { open } from './db.js';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
const ANCHOR_WEBHOOK_URL = process.env.ANCHOR_WEBHOOK_URL || '';
const MAX_DEVICE_AGE = 24 * 60 * 60 * 1000; // an offline phone may sync lots up to a day old

let db = null;
let lots = [];          // array order = sealing order
let disputes = [];
let anchors = [];

const lastHash = () => (lots.length ? lots[lots.length - 1].seal?.hash : undefined) || sealer.GENESIS_HASH;

function sealAll(list) {
  let prev = sealer.GENESIS_HASH;
  for (const l of list) { l.seal = sealer.seal(l, prev); prev = l.seal.hash; }
  return list;
}

function samples() {
  return seedLots().map((l) => {
    l.sample = true;
    l.received_at = l.created_at;
    l.clerk = 'Sample';
    l.buyer_token = token();
    if (l.payment.status === 'paid') l.buyer_ack = { status: 'accepted', at: l.created_at, note: '' };
    return l;
  });
}

const token = () => crypto.randomBytes(16).toString('base64url');

export async function load() {
  sealer.loadKey();
  db = await open(DATA_DIR);
  lots = db.loadLots();
  disputes = db.loadDisputes();
  anchors = db.loadAnchors();
  if (!lots.length) {
    lots = sealAll(samples());
    for (const l of lots) if (l.buyer_ack) l.buyer_ack.sig = sealer.signAck(l.seal.hash, l.buyer_ack);
    db.replaceLots(lots);
  }
  // Lots without a seal are never sealed after the fact: that would bless whatever is in the file.
  // They stay unsealed and the chain check reports them.
  return lots.length;
}

export const storeKind = () => db?.kind || 'none';
export const flush = async () => {};
export const close = () => db?.close();

const NUM = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp = (v, lo, hi, d) => (v == null || Number.isNaN(v) ? d : Math.min(hi, Math.max(lo, v)));
const PAY_MODES = ['upi', 'cash', 'cheque', 'bank'];
const INPUTS = ['mic', 'cloud', 'flow', 'typed', 'demo'];

function cleanMetrics(m) {
  if (!m || typeof m !== 'object') return null;
  const int = (v, max) => clamp(NUM(v), 0, max, 0);
  return {
    speak_to_confirm_ms: NUM(m.speak_to_confirm_ms) != null ? clamp(NUM(m.speak_to_confirm_ms), 0, 3600000, null) : null,
    corrections: int(m.corrections, 50),
    choices: int(m.choices, 50),
    suggestions: int(m.suggestions, 50),
    asks: int(m.asks, 50),
    noise_failures: int(m.noise_failures, 50),
    warned_modal: Boolean(m.warned_modal),
    warned_msp: Boolean(m.warned_msp),
    input: INPUTS.includes(m.input) ? m.input : 'mic',
  };
}

// Validate and normalise a lot coming from the clerk's phone.
// `clerk` is the name behind the PIN that sent it; with no PINs configured the phone's own label is
// kept but marked as unverified.
export function sanitize(input, { clerk = null } = {}) {
  const errors = [];
  const crop = String(input.crop || '').trim();
  const base = MODAL_PRICES[crop] || null;
  const mandiId = MANDIS.some((m) => m.id === input.mandi) ? input.mandi : 'indore';
  const now = Date.now();
  const receivedAt = new Date(now).toISOString();
  // The phone's clock is trusted only within a day back (offline queue) and a minute ahead.
  const deviceTime = Date.parse(input.created_at);
  const deviceOk = Number.isFinite(deviceTime) && deviceTime <= now + 60000 && deviceTime >= now - MAX_DEVICE_AGE;
  const lot = {
    id: typeof input.id === 'string' && /^[\w-]{8,64}$/.test(input.id) ? input.id : crypto.randomUUID(),
    lot_no: NUM(input.lot_no),
    farmer_name: String(input.farmer_name || '').trim().slice(0, 80),
    crop,
    quantity_qtl: NUM(input.quantity_qtl),
    rate_per_quintal: NUM(input.rate_per_quintal),
    buyer_name: String(input.buyer_name || '').trim().slice(0, 80),
    transcript: String(input.transcript || '').slice(0, 1000),
    corrections: Array.isArray(input.corrections) ? input.corrections.slice(0, 20).map((c) => String(c).slice(0, 120)) : [],
    language: String(input.language || 'hi-IN').slice(0, 12),
    mandi: mandiId,
    market: String(input.market || '').slice(0, 120),
    clerk: clerk || String(input.clerk || '').slice(0, 60),
    clerk_verified: Boolean(clerk),
    created_at: deviceOk ? new Date(deviceTime).toISOString() : receivedAt,
    received_at: receivedAt,
    source: ['demo', 'flow', 'voice', 'typed', 'cloud'].includes(input.source) ? input.source : 'voice',
    price_source: String(input.price_source || 'reference').slice(0, 20),
    metrics: cleanMetrics(input.metrics),
  };
  if (!deviceOk && input.created_at) lot.time_note = 'phone_clock_ignored';
  if (lot.lot_no != null && !(Number.isInteger(lot.lot_no) && lot.lot_no >= 0 && lot.lot_no < 1e6)) errors.push('lot_no');
  if (!lot.farmer_name) errors.push('farmer_name');
  if (!base) errors.push('crop');
  if (!(lot.quantity_qtl > 0 && lot.quantity_qtl <= 100000)) errors.push('quantity_qtl');
  if (!(lot.rate_per_quintal > 0 && lot.rate_per_quintal <= 1000000)) errors.push('rate_per_quintal');
  if (!lot.buyer_name) errors.push('buyer_name');

  // Modal price the clerk was shown (live / imported / snapshot data); fall back to the reference.
  const sent = NUM(input.modal_price);
  lot.modal_price = base && sent && sent > base * 0.2 && sent < base * 5 ? sent : base;
  const msp = NUM(input.msp);
  lot.msp = base && msp && msp > base * 0.2 && msp < base * 3 ? msp : null;
  lot.below_msp = Boolean(lot.msp && lot.rate_per_quintal < lot.msp);
  lot.total = Math.round((lot.quantity_qtl || 0) * (lot.rate_per_quintal || 0));
  lot.status = lot.modal_price && lot.rate_per_quintal < lot.modal_price * 0.9 ? 'flagged' : 'confirmed';

  const d = input.deductions || {};
  const rates = {
    commission_pct: clamp(NUM(d.commission_pct), 0, 10, DEFAULT_DEDUCTIONS.commission_pct),
    hammali_per_qtl: clamp(NUM(d.hammali_per_qtl), 0, 200, DEFAULT_DEDUCTIONS.hammali_per_qtl),
    other_per_qtl: clamp(NUM(d.other_per_qtl), 0, 200, DEFAULT_DEDUCTIONS.other_per_qtl),
  };
  lot.deductions = { ...rates, ...computeDeductions(lot.total, lot.quantity_qtl || 0, rates) };
  lot.payment = { status: 'pending' };
  const state = MANDIS.find((m) => m.id === mandiId).state;
  lot.payment_due_at = paymentDueAt(lot.created_at, state);
  return { lot, errors };
}

export function all() {
  return [...lots].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function get(id) {
  return lots.find((l) => l.id === id) || null;
}

// Save a confirmed lot and seal it. Idempotent by id: a lot synced twice from an offline phone is
// stored once, and a sealed lot's terms can never be overwritten by re-posting the same id.
export function save(lot) {
  const existing = get(lot.id);
  if (existing) return { lot: existing, created: false };
  lot.buyer_token = token();
  lot.seal = sealer.seal(lot, lastHash());
  db.insertLot(lot);
  lots.push(lot);
  return { lot, created: true };
}

export function setPayment(id, { status, mode, ref }) {
  const lot = get(id);
  if (!lot) return null;
  if (status === 'paid') {
    lot.payment = { status: 'paid', mode: PAY_MODES.includes(mode) ? mode : 'cash', ref: String(ref || '').slice(0, 40), paid_at: new Date().toISOString() };
  } else lot.payment = { status: 'pending' };
  db.updateLot(lot);
  return lot;
}

export function reset() {
  lots = sealAll(samples());
  for (const l of lots) if (l.buyer_ack) l.buyer_ack.sig = sealer.signAck(l.seal.hash, l.buyer_ack);
  disputes = [];
  anchors = [];
  db.replaceLots(lots);
  db.clearDisputes();
  db.clearAnchors();
}

/* ---------------- Buyer confirmation ---------------- */

// The buyer gets a private link (QR on the clerk's screen) and accepts the lot, or disputes it,
// from their own phone. The parchi then says it was agreed by both sides.
function tokenOk(lot, t) {
  if (!lot?.buyer_token || typeof t !== 'string' || !t) return false;
  const a = Buffer.from(lot.buyer_token), b = Buffer.from(t);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function buyerView(id, t) {
  const lot = get(id);
  if (!tokenOk(lot, t)) return null;
  return { ...publicLot(lot), rule: ruleForLot(lot) };
}

export function buyerAct(id, t, { action, note }) {
  const lot = get(id);
  if (!tokenOk(lot, t)) return { error: 'Link not valid', status: 404 };
  if (!['accept', 'dispute'].includes(action)) return { error: 'action must be accept or dispute', status: 400 };
  if (lot.buyer_ack?.status === 'accepted') return { lot: publicLot(lot), already: true };
  const ack = { status: action === 'accept' ? 'accepted' : 'disputed', at: new Date().toISOString(), note: String(note || '').trim().slice(0, 300) };
  ack.sig = sealer.signAck(lot.seal.hash, ack);
  lot.buyer_ack = ack;
  db.updateLot(lot);
  if (action === 'dispute') addDispute({ lot_id: lot.id, text: ack.note || 'Buyer disputes this lot', language: 'buyer', from: 'buyer' });
  return { lot: publicLot(lot) };
}

/* ---------------- Verification ---------------- */

function ackPublic(l) {
  if (!l.buyer_ack) return { status: 'pending' };
  return { status: l.buyer_ack.status, at: l.buyer_ack.at, valid: l.seal ? sealer.verifyAck(l.seal.hash, l.buyer_ack) : false };
}

export function verifyById(id) {
  const lot = get(id);
  if (!lot) return null;
  return { lot: publicLot(lot), ...sealer.verifyLot(lot) };
}

export function verifyByCode(code) {
  const want = sealer.normalizeCode(code);
  if (want.length < 8) return null;
  const lot = lots.find((l) => l.seal && sealer.normalizeCode(l.seal.code) === want.slice(0, 8));
  if (!lot) return null;
  return { lot: publicLot(lot), ...sealer.verifyLot(lot) };
}

export function verifyChain() {
  const out = sealer.verifyChain(lots);
  // Each closed day's seal must still match the chain at that position.
  for (const a of anchors) {
    const l = lots[a.index];
    if (!l || l.seal?.hash !== a.head) out.problems.push({ day: a.date, reason: 'day_seal_mismatch' });
  }
  out.valid = out.problems.length === 0;
  out.unsealed = lots.filter((l) => !l.seal).length;
  out.days_closed = anchors.length;
  return out;
}

// What a farmer or anyone with the code may see: the sale, not the whole ledger.
export function publicLot(l) {
  return {
    id: l.id, lot_no: l.lot_no, farmer_name: l.farmer_name, crop: l.crop, quantity_qtl: l.quantity_qtl,
    rate_per_quintal: l.rate_per_quintal, total: l.total, buyer_name: l.buyer_name, mandi: l.mandi, market: l.market,
    created_at: l.created_at, received_at: l.received_at, modal_price: l.modal_price, msp: l.msp, below_msp: l.below_msp, status: l.status,
    deductions: l.deductions, payment: l.payment, payment_due_at: l.payment_due_at, price_source: l.price_source,
    seal: l.seal ? { code: l.seal.code, alg: l.seal.alg, sealed_at: l.seal.sealed_at, hash: l.seal.hash } : null,
    chain_no: lots.indexOf(l) + 1,
    buyer_ack: ackPublic(l),
    clerk: l.clerk || '', clerk_verified: Boolean(l.clerk_verified),
    transcript: l.transcript, language: l.language, sample: Boolean(l.sample),
  };
}

/* ---------------- Day seal ---------------- */

// India date (UTC+5:30) of an ISO time.
export const dayOf = (iso) => new Date(Date.parse(iso) + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

// The last lot received on `date` closes that day's part of the chain. Its hash commits to every
// lot before it, so a short day seal sent out of the server pins the whole ledger up to that day.
export function dayHead(date) {
  let index = -1, count = 0;
  lots.forEach((l, i) => { if (l.seal && dayOf(l.received_at || l.created_at) === date) { index = i; count++; } });
  if (index < 0) return null;
  const head = lots[index].seal.hash;
  return { date, index, lots: count, chain_length: index + 1, head, code: sealer.codeFor(head) };
}

export async function closeDay(date) {
  const h = dayHead(date);
  if (!h) return { error: 'No sealed lots on that day', status: 404 };
  const a = { ...h, closed_at: new Date().toISOString(), sent: null };
  if (ANCHOR_WEBHOOK_URL) {
    try {
      const ctrl = AbortSignal.timeout(8000);
      const res = await fetch(ANCHOR_WEBHOOK_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl,
        body: JSON.stringify({ text: `BoliSaathi day seal ${a.date}: ${a.code} (${a.lots} lots, ledger length ${a.chain_length})`, ...a }),
      });
      a.sent = { ok: res.ok, status: res.status, at: new Date().toISOString() };
    } catch (e) { a.sent = { ok: false, error: e.message }; }
  }
  anchors = anchors.filter((x) => x.date !== a.date).concat(a).sort((p, q) => p.date.localeCompare(q.date));
  db.putAnchor(a);
  return { anchor: a };
}

export function anchorsPublic() {
  const today = dayOf(new Date().toISOString());
  return { today: dayHead(today), closed: anchors.slice(-30).reverse(), webhook: Boolean(ANCHOR_WEBHOOK_URL) };
}

/* ---------------- Complaints ---------------- */

const CATEGORY = [
  ['payment', /payment|paisa|paise|money|bhugtan|पैसा|पैसे|भुगतान|পেমেন্ট|টাকা|డబ్బు|பணம்|પૈસા|ಹಣ|പണം|ଟଙ୍କା|پیسے|ادائیگی|ਪੈਸੇ|ਭੁਗਤਾਨ/i],
  ['weight', /weight|vajan|wajan|kaanta|kanta|quintal|kilo|वजन|कांटा|तौल|ওজন|బరువు|எடை|વજન|ತೂಕ|തൂക്കം|ଓଜନ|وزن|ਵਜ਼ਨ/i],
  ['rate', /rate|bhav|bhaav|price|daam|भाव|रेट|दाम|दर|ভাব|দর|ధర|விலை|ભાવ|ದರ|വില|ଦର|ریٹ|بھاؤ|ਰੇਟ|ਭਾਅ/i],
];
export function categorize(text) {
  for (const [c, re] of CATEGORY) if (re.test(text)) return c;
  return 'other';
}

export function addDispute(input) {
  const lot = get(String(input.lot_id || ''));
  if (!lot) return { error: 'Lot not found' };
  const text = String(input.text || '').trim().slice(0, 1000);
  if (!text) return { error: 'Say or type what is wrong' };
  if (disputes.filter((d) => d.lot_id === lot.id && d.status === 'open').length >= 5) return { error: 'This parchi already has 5 open complaints' };
  const d = {
    id: crypto.randomUUID(),
    lot_id: lot.id, lot_no: lot.lot_no, farmer_name: lot.farmer_name, buyer_name: lot.buyer_name,
    text, category: categorize(text), language: String(input.language || '').slice(0, 12),
    from: input.from === 'buyer' ? 'buyer' : 'farmer',
    status: 'open', created_at: new Date().toISOString(), resolution: null,
  };
  disputes.push(d);
  db.putDispute(d);
  return { dispute: d };
}

export function listDisputes() {
  return [...disputes].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function resolveDispute(id, note) {
  const d = disputes.find((x) => x.id === id);
  if (!d) return null;
  d.status = 'resolved';
  d.resolution = { note: String(note || '').slice(0, 300), at: new Date().toISOString() };
  db.putDispute(d);
  return d;
}

/* ---------------- Backup ---------------- */

// Everything needed to rebuild the ledger: lots (with seals and buyer tokens), complaints, day seals.
// The sealing key is NOT included: keep SEAL_SECRET (or data/seal.key) safe separately, or the
// restored seals can't be verified.
export function backupBundle() {
  const chain = verifyChain();
  return {
    app: 'BoliSaathi', format: 1, created_at: new Date().toISOString(), store: storeKind(),
    chain: { valid: chain.valid, lots: chain.lots, head: chain.head },
    lots, disputes, anchors,
  };
}

// Replace the ledger with a bundle, after checking it. Used by scripts/restore.js.
export function restoreBundle(bundle) {
  if (bundle?.app !== 'BoliSaathi' || !Array.isArray(bundle.lots)) return { error: 'Not a BoliSaathi backup' };
  const check = sealer.verifyChain(bundle.lots);
  for (const a of bundle.anchors || []) {
    if (bundle.lots[a.index]?.seal?.hash !== a.head) check.problems.push({ day: a.date, reason: 'day_seal_mismatch' });
  }
  if (check.problems.length) return { error: 'The backup does not verify with this server’s sealing key', problems: check.problems.slice(0, 10) };
  lots = bundle.lots;
  disputes = Array.isArray(bundle.disputes) ? bundle.disputes : [];
  anchors = Array.isArray(bundle.anchors) ? bundle.anchors : [];
  db.replaceLots(lots);
  db.clearDisputes();
  for (const d of disputes) db.putDispute(d);
  db.clearAnchors();
  for (const a of anchors) db.putAnchor(a);
  return { ok: true, lots: lots.length, disputes: disputes.length, anchors: anchors.length };
}

/* ---------------- Summary, impact and export ---------------- */

const median = (xs) => { const a = [...xs].sort((p, q) => p - q); if (!a.length) return null; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);

export function summary() {
  const byBuyer = {};
  let value = 0, qtl = 0, flagged = 0, due = 0, dueLots = 0, belowMsp = 0, overdue = 0, accepted = 0;
  const now = Date.now();
  for (const l of lots) {
    value += l.total;
    qtl += l.quantity_qtl;
    if (l.status === 'flagged') flagged++;
    if (l.below_msp) belowMsp++;
    if (l.buyer_ack?.status === 'accepted') accepted++;
    if (l.payment?.status !== 'paid') {
      due += l.deductions?.net ?? l.total; dueLots++;
      if (l.payment_due_at && Date.parse(l.payment_due_at) < now) overdue++;
    }
    byBuyer[l.buyer_name] = byBuyer[l.buyer_name] || { buyer: l.buyer_name, lots: 0, quintals: 0, amount: 0 };
    byBuyer[l.buyer_name].lots++;
    byBuyer[l.buyer_name].quintals += l.quantity_qtl;
    byBuyer[l.buyer_name].amount += l.total;
  }
  return {
    lots: lots.length, sample_lots: lots.filter((l) => l.sample).length, value, quintals: Math.round(qtl * 100) / 100, flagged, below_msp: belowMsp,
    buyer_accepted: accepted, due, due_lots: dueLots, overdue, open_disputes: disputes.filter((d) => d.status === 'open').length,
    buyers: Object.values(byBuyer).sort((a, b) => b.amount - a.amount),
  };
}

// The Activity 3 measures, from real use only: sample lots and lots made by "Play demo boli" are
// left out (the demo types instantly, so its timings are not a person's). Timings are recorded by
// the clerk's phone (self-reported), which is said wherever they are shown.
const isDemo = (l) => l.source === 'demo' || l.metrics?.input === 'demo';
export function impact() {
  const real = lots.filter((l) => !l.sample && !isDemo(l));
  const timed = real.filter((l) => l.metrics?.speak_to_confirm_ms != null);
  const secs = timed.map((l) => l.metrics.speak_to_confirm_ms / 1000);
  const withMetrics = real.filter((l) => l.metrics);
  const caught = withMetrics.reduce((s, l) => s + l.metrics.corrections + l.metrics.choices + l.metrics.suggestions, 0);
  const lotsCaught = withMetrics.filter((l) => l.metrics.corrections + l.metrics.choices + l.metrics.suggestions > 0).length;
  const delivered = real.filter((l) => l.received_at && l.created_at);
  const within1min = delivered.filter((l) => Date.parse(l.received_at) - Date.parse(l.created_at) <= 60000).length;
  const paid = real.filter((l) => l.payment?.status === 'paid' && l.payment.paid_at);
  const onTime = paid.filter((l) => !l.payment_due_at || Date.parse(l.payment.paid_at) <= Date.parse(l.payment_due_at)).length;
  const hoursToPay = paid.map((l) => (Date.parse(l.payment.paid_at) - Date.parse(l.created_at)) / 36e5).filter((h) => h >= 0);
  const realDisputes = disputes.filter((d) => real.some((l) => l.id === d.lot_id));
  return {
    lots: real.length,
    sample_lots_excluded: lots.filter((l) => l.sample).length,
    demo_lots_excluded: lots.filter((l) => !l.sample && isDemo(l)).length,
    measured_by: 'clerk_phone',
    measured_lots: timed.length,
    speak_to_parchi: { median_s: secs.length ? Math.round(median(secs) * 10) / 10 : null, under_15s_pct: pct(secs.filter((s) => s <= 15).length, secs.length), target_s: 15 },
    parchi_within_1_min_pct: pct(within1min, delivered.length),
    mistakes_caught: { total: caught, lots: lotsCaught, per_100_lots: withMetrics.length ? Math.round((caught / withMetrics.length) * 1000) / 10 : null },
    warned_before_agreeing: { below_modal: withMetrics.filter((l) => l.metrics.warned_modal).length, below_msp: withMetrics.filter((l) => l.metrics.warned_msp).length },
    buyer_confirmed_pct: pct(real.filter((l) => l.buyer_ack?.status === 'accepted').length, real.length),
    payments: { paid: paid.length, on_time_pct: pct(onTime, paid.length), median_hours: hoursToPay.length ? Math.round(median(hoursToPay) * 10) / 10 : null },
    disputes_per_100_lots: real.length ? Math.round((realDisputes.length / real.length) * 1000) / 10 : null,
    by_input: Object.fromEntries(['mic', 'flow', 'cloud', 'typed'].map((k) => {
      const ls = withMetrics.filter((l) => l.metrics.input === k);
      const s2 = ls.map((l) => l.metrics.speak_to_confirm_ms).filter((x) => x != null).map((x) => x / 1000);
      const fixes = ls.reduce((n, l) => n + l.metrics.corrections + l.metrics.choices + l.metrics.suggestions, 0);
      return [k, { lots: ls.length, median_s: s2.length ? Math.round(median(s2) * 10) / 10 : null, fixes_per_lot: ls.length ? Math.round((fixes / ls.length) * 100) / 100 : null }];
    }).filter(([, v]) => v.lots)),
  };
}

export function ruleForLot(l) {
  const m = MANDIS.find((x) => x.id === l.mandi);
  return ruleFor(m?.state);
}

export function toCSV() {
  const cols = ['lot_no', 'created_at', 'received_at', 'mandi', 'market', 'clerk', 'farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'total', 'commission', 'hammali', 'other', 'net_to_farmer', 'buyer_name', 'buyer_confirmed', 'modal_price', 'msp', 'below_msp', 'status', 'payment_status', 'payment_mode', 'paid_at', 'payment_due_at', 'seal_code', 'sample', 'transcript'];
  const esc = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // no spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = all().map((l) => [l.lot_no, l.created_at, l.received_at, l.mandi, l.market, l.clerk, l.farmer_name, l.crop, l.quantity_qtl, l.rate_per_quintal, l.total,
    l.deductions?.commission, l.deductions?.hammali, l.deductions?.other, l.deductions?.net, l.buyer_name, l.buyer_ack?.status || 'pending', l.modal_price, l.msp, l.below_msp, l.status,
    l.payment?.status, l.payment?.mode, l.payment?.paid_at, l.payment_due_at, l.seal?.code, l.sample ? 'yes' : '', l.transcript].map(esc).join(','));
  return `\uFEFF${cols.join(',')}\n${rows.join('\n')}\n`;
}
