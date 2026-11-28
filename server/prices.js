// Mandi prices, best source first:
//   1. live      data.gov.in Agmarknet daily prices (needs a free DATA_GOV_IN_API_KEY)
//   2. import    an Agmarknet / data.gov.in CSV the user uploads (data/prices-import.json)
//   3. snapshot  real Agmarknet extract bundled in server/seed (built by scripts/build-seed.js)
//   4. sample    generated and clearly labelled; only for a crop with no real rows at all
// Also: 2-week price trends, current MSP, the "where to sell" advisor, and the APMC directory.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANDIS, CROPS, cropFromAgmark, distanceKm } from '../public/js/data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED = path.join(__dirname, 'seed');
const KEY = process.env.DATA_GOV_IN_API_KEY || '';
const RESOURCE = process.env.DATA_GOV_IN_RESOURCE || '9ef84268-d588-465a-a308-a864a43d0070';
const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
const IMPORT_FILE = path.join(DATA_DIR, 'prices-import.json');
const LIVE_TTL_MS = 6 * 60 * 60 * 1000;
const NEARBY_KM = 150;

let imported = null;            // { meta, rows }
let snapshot = null;            // { meta, rows }
let history = {};               // "state|market|crop|variety" -> [[date, modal]]
let mspTable = {};              // crop -> [{ year, season, msp, source }]
let markets = [];               // [name, state, district, category]
const liveCache = new Map();    // state -> { at, rows, error }

const readSeed = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(SEED, f), 'utf8')); } catch { return d; } };

export const liveEnabled = () => Boolean(KEY);

export function load() {
  try { if (fs.existsSync(IMPORT_FILE)) imported = JSON.parse(fs.readFileSync(IMPORT_FILE, 'utf8')); } catch { imported = null; }
  const snap = readSeed('prices-latest.json', null);
  if (snap) {
    const f = snap.meta.fields;
    snapshot = { meta: snap.meta, rows: snap.rows.map((r) => withMandi(Object.fromEntries(f.map((k, i) => [k, r[i]])))) };
  }
  history = readSeed('prices-history.json', {});
  mspTable = readSeed('msp.json', {});
  markets = readSeed('markets.json', []);
}
// Backwards-compatible name used by older callers.
export const loadImported = load;

/* ---------------- Matching rows to known mandis ---------------- */

const normState = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '').replace(/^nctof/, '').slice(0, 6);
const normName = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

// Exact Agmarknet market name -> mandi; otherwise same district -> mandi (distance approximate).
function mandiFor(market, district, state) {
  const m = normName(market), st = normState(state), d = normName(district);
  const exact = MANDIS.find((x) => x.agmark.some((a) => normName(a) === m));
  if (exact) return { mandi: exact, approx: false };
  const byDistrict = MANDIS.find((x) => normState(x.state) === st && [x.district, ...(x.districts || [])].some((dd) => normName(dd) === d));
  return byDistrict ? { mandi: byDistrict, approx: true } : null;
}

function withMandi(r) {
  const hit = mandiFor(r.market, r.district, r.state);
  return { ...r, mandi_id: hit?.mandi.id || null, approx: hit ? hit.approx : null };
}

/* ---------------- Normalising records from any source ---------------- */

const num = (v) => {
  const x = parseFloat(String(v ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(x) ? x : null;
};

function toISODate(v) {
  const s = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{4})$/);
  if (m) {
    const mon = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].toLowerCase()) + 1;
    if (mon) return `${m[3]}-${String(mon).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

// Header names differ between the API, data.gov.in CSVs and Agmarknet's own export. Match on keywords.
function fieldOf(header) {
  const h = String(header).toLowerCase().replace(/_x0020_/g, ' ').replace(/[_.]/g, ' ');
  if (/previous/.test(h)) return null;
  if (/modal/.test(h)) return 'modal';
  if (/min/.test(h)) return 'min';
  if (/max/.test(h)) return 'max';
  if (/commodity/.test(h)) return 'commodity';
  if (/variety/.test(h)) return 'variety';
  if (/grade/.test(h)) return 'grade';
  if (/market|mkt/.test(h)) return 'market';
  if (/district/.test(h)) return 'district';
  if (/state/.test(h)) return 'state';
  if (/date/.test(h)) return 'date';
  return null;
}

export function normalizeRecord(rec, fallback = {}) {
  const out = { ...fallback };
  for (const [k, v] of Object.entries(rec)) {
    const f = fieldOf(k);
    if (f && (out[f] == null || out[f] === fallback[f])) out[f] = v;
  }
  const crop = cropFromAgmark(out.commodity);
  const modal = num(out.modal);
  if (!crop || !modal || modal < 100 || modal > 100000) return null;
  return withMandi({
    state: String(out.state || '').trim(),
    district: String(out.district || '').trim(),
    market: String(out.market || '').trim(),
    crop,
    commodity: String(out.commodity || crop).trim(),
    variety: String(out.variety || '').trim(),
    min: num(out.min),
    max: num(out.max),
    modal,
    date: toISODate(out.date),
  });
}

/* ---------------- CSV import ---------------- */

export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field || row.length) { row.push(field); if (row.some((x) => x.trim() !== '')) rows.push(row); }
  return rows;
}

export function importCSV(text, filename = 'upload.csv', { state, commodity } = {}) {
  const table = parseCSV(text.replace(/^\uFEFF/, ''));
  // Agmarknet exports sometimes have title lines before the header: find the row with "modal".
  const headerIdx = table.findIndex((r) => r.some((c) => /modal/i.test(c)));
  if (headerIdx < 0) throw Object.assign(new Error('No "Modal Price" column found. Upload a price CSV from agmarknet.gov.in or data.gov.in.'), { status: 422 });
  const header = table[headerIdx];
  const rows = [];
  for (const r of table.slice(headerIdx + 1)) {
    const rec = Object.fromEntries(header.map((h, i) => [h, r[i]]));
    const norm = normalizeRecord(rec, { state, commodity });
    if (norm) rows.push(norm);
  }
  if (!rows.length) throw Object.assign(new Error('The file had no rows for the 12 supported crops.'), { status: 422 });
  imported = {
    meta: { file: String(filename).slice(0, 120), imported_at: new Date().toISOString(), rows: rows.length, latest: rows.map((r) => r.date).filter(Boolean).sort().pop() || null },
    rows,
  };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(IMPORT_FILE, JSON.stringify(imported));
  return imported.meta;
}

export function clearImport() {
  imported = null;
  try { fs.unlinkSync(IMPORT_FILE); } catch { /* none */ }
}

/* ---------------- Live data.gov.in ---------------- */

async function fetchLive(state) {
  const hit = liveCache.get(state);
  if (hit && Date.now() - hit.at < LIVE_TTL_MS) return hit;
  const url = new URL(`https://api.data.gov.in/resource/${RESOURCE}`);
  url.searchParams.set('api-key', KEY);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '3000');
  url.searchParams.set('filters[state]', state === 'Kerala' ? 'Keralam' : state);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`data.gov.in HTTP ${res.status}`);
    const data = await res.json();
    const rows = (data.records || []).map((r) => normalizeRecord(r)).filter(Boolean);
    const entry = { at: Date.now(), rows, error: null };
    liveCache.set(state, entry);
    return entry;
  } catch (e) {
    const entry = { at: Date.now() - LIVE_TTL_MS + 10 * 60 * 1000, rows: [], error: e.name === 'AbortError' ? 'data.gov.in timed out' : e.message };
    liveCache.set(state, entry); // retry in 10 minutes
    return entry;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- Sample (offline, labelled) ---------------- */

function seeded(str) {
  let h = 2166136261;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

function sampleRows(crop) {
  const today = new Date().toISOString().slice(0, 10);
  const base = CROPS[crop].base;
  return MANDIS.filter((m) => m.crops.includes(crop)).map((m) => {
    const modal = Math.round((base * (0.9 + seeded(`${m.id}${crop}${today}`) * 0.2)) / 5) * 5;
    return { state: m.state, district: m.district, market: m.name, mandi_id: m.id, approx: false, crop, commodity: crop, variety: '',
      min: Math.round(modal * 0.9 / 5) * 5, max: Math.round(modal * 1.07 / 5) * 5, modal, date: today };
  });
}

/* ---------------- Trend and MSP ---------------- */

function trendOf(r) {
  const series = history[`${r.state}|${r.market}|${r.crop}|${r.variety}`];
  if (!series || !series.length) return null;
  const pts = [...series];
  if (r.date && (!pts.length || r.date > pts[pts.length - 1][0])) pts.push([r.date, r.modal]);
  if (pts.length < 2) return null;
  const [d0, v0] = pts[0], [d1, v1] = pts[pts.length - 1];
  if (d0 === d1 || !v0) return null;
  return { from: d0, to: d1, from_modal: v0, pct: Math.round(((v1 - v0) / v0) * 1000) / 10, points: pts.length };
}

const RABI = new Set(['Wheat', 'Chana', 'Mustard']);

// MSP for the marketing season running on `date`: rabi seasons start in April, kharif in October.
export function currentMSP(crop, date = new Date()) {
  const rows = mspTable[crop];
  if (!rows || !rows.length) return null;
  const y = date.getFullYear(), mo = date.getMonth() + 1;
  const start = RABI.has(crop) ? (mo >= 4 ? y : y - 1) : (mo >= 10 ? y : y - 1);
  const year = `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
  const exact = rows.find((r) => r.year === year);
  const pick = exact || [...rows].filter((r) => r.year <= year).sort((a, b) => a.year.localeCompare(b.year)).pop();
  if (!pick) return null;
  return { crop, msp: pick.msp, year: pick.year, season: pick.season, source: pick.source, current_year: year, stale: !exact };
}

export function mspAll(date = new Date()) {
  return Object.fromEntries(Object.keys(CROPS).map((c) => [c, currentMSP(c, date)]).filter(([, v]) => v));
}

/* ---------------- Query ---------------- */

async function rowsFor(crop, state) {
  let liveNote = null;
  if (KEY) {
    const live = await fetchLive(state);
    const rows = live.rows.filter((r) => r.crop === crop);
    if (rows.length) return { rows, source: { type: 'live', label: 'data.gov.in (Agmarknet), live', note: null, fetched_at: new Date(live.at).toISOString() } };
    if (live.error) liveNote = `Live feed error: ${live.error}. Showing other data.`;
  }
  if (imported) {
    const rows = imported.rows.filter((r) => r.crop === crop);
    if (rows.length) return { rows, source: { type: 'import', label: `Imported file: ${imported.meta.file}`, note: liveNote || null } };
  }
  if (snapshot) {
    const rows = snapshot.rows.filter((r) => r.crop === crop);
    if (rows.length) {
      const age = Math.max(0, Math.round((Date.now() - Date.parse(`${snapshot.meta.latest_date}T12:00:00+05:30`)) / 864e5));
      return { rows, source: {
        type: 'snapshot',
        label: `Agmarknet via data.gov.in, prices up to ${snapshot.meta.latest_date}`,
        note: liveNote || (KEY ? null : `Bundled real snapshot${age ? `, ${age} day${age > 1 ? 's' : ''} old` : ''}. Add a free DATA_GOV_IN_API_KEY for daily prices.`),
      } };
    }
  }
  return { rows: sampleRows(crop), source: { type: 'sample', label: 'Sample prices for offline demo, not real market data', note: liveNote || 'No real price rows for this crop.' } };
}

// Rows for one crop around one mandi, nearest first, with distance, trend and the reference modal.
export async function pricesFor(crop, mandiId, { market } = {}) {
  if (!CROPS[crop]) throw Object.assign(new Error('Unknown crop'), { status: 400 });
  const home = MANDIS.find((m) => m.id === mandiId) || MANDIS[0];
  const { rows: all, source } = await rowsFor(crop, home.state);

  // Latest row per market + variety.
  const latest = new Map();
  for (const r of all) {
    const k = `${r.state}|${r.market}|${r.variety}`;
    if (!latest.has(k) || (r.date || '') > (latest.get(k).date || '')) latest.set(k, r);
  }
  const homeNames = market ? [normName(market)] : home.agmark.map(normName);
  const enrich = (r) => {
    const m = r.mandi_id ? MANDIS.find((x) => x.id === r.mandi_id) : null;
    const isHome = homeNames.includes(normName(r.market)) || (!market && r.mandi_id === home.id && !r.approx && source.type === 'sample');
    // District-level matches are approximate: never treat another yard as 0 km away.
    let km = m ? distanceKm(home, m) : null;
    if (km != null && r.approx && !isHome) km = Math.max(km, 20);
    return { ...r, km, home: isHome, trend: trendOf(r) };
  };
  const sameState = [...latest.values()].filter((r) => normState(r.state) === normState(home.state) || r.mandi_id);
  const out = sameState.map(enrich).filter((r) => r.home || r.km == null || r.km <= 400)
    .sort((a, b) => (b.home - a.home) || ((a.km ?? 9999) - (b.km ?? 9999)) || b.modal - a.modal);

  const homeRows = out.filter((r) => r.home);
  const homeRow = homeRows.sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || null;
  const nearby = out.filter((r) => !r.home && r.km != null && r.km <= NEARBY_KM);
  const best = nearby.reduce((b, r) => (!b || r.modal > b.modal ? r : b), null);

  // The price a bid is compared against: here, else the nearest mandi with data, else state, else national median.
  const median = (xs) => { const a = [...xs].sort((p, q) => p - q); return a.length ? a[Math.floor(a.length / 2)] : null; };
  const nearest = nearby[0];
  const stateMedian = median(out.map((r) => r.modal));
  const reference = homeRow ? { modal: homeRow.modal, basis: 'home', market: homeRow.market, date: homeRow.date }
    : nearest ? { modal: nearest.modal, basis: 'nearby', market: nearest.market, km: nearest.km, date: nearest.date }
    : stateMedian ? { modal: stateMedian, basis: 'state', market: home.state }
    : { modal: CROPS[crop].base, basis: 'national', market: 'India' };

  return { crop, mandi: home.id, source, home: homeRow, best, reference, msp: currentMSP(crop), rows: out.slice(0, 80) };
}

/* ---------------- Where to sell ---------------- */

// Rank mandis by money in hand per quintal: modal − transport − commission − hammali.
export async function advise({ crop, qty = 10, from, transport = 1, commission_pct = 1.5, hammali_per_qtl = 10, maxKm = 250 }) {
  const p = await pricesFor(crop, from);
  const q = Math.max(0.1, Math.min(10000, Number(qty) || 10));
  const perKm = Math.max(0, Math.min(20, Number(transport) || 0));
  // Query-string values arrive as text: coerce, or "+ '10'" concatenates instead of adding.
  const commission = Math.max(0, Math.min(10, Number(commission_pct) || 0));
  const hammali = Math.max(0, Math.min(200, Number(hammali_per_qtl) || 0));
  const options = p.rows.filter((r) => r.home || (r.km != null && r.km <= maxKm)).map((r) => {
    const km = r.home ? 0 : r.km;
    const transportPerQtl = Math.round(km * perKm);
    const deductPerQtl = Math.round((r.modal * commission) / 100 + hammali);
    const net = Math.round(r.modal - transportPerQtl - deductPerQtl);
    return { market: r.market, district: r.district, state: r.state, mandi_id: r.mandi_id, km, approx: r.approx, home: r.home,
      variety: r.variety, modal: r.modal, date: r.date, trend: r.trend,
      transport_per_qtl: transportPerQtl, deduct_per_qtl: deductPerQtl, net_per_qtl: net, net_total: Math.round(net * q) };
  });
  // One row per market: keep the variety with the best net.
  const byMarket = new Map();
  for (const o of options) if (!byMarket.has(o.market) || o.net_per_qtl > byMarket.get(o.market).net_per_qtl) byMarket.set(o.market, o);
  const ranked = [...byMarket.values()].sort((a, b) => b.net_total - a.net_total);
  const homeOpt = ranked.find((o) => o.home) || null;
  const best = ranked[0] || null;
  const msp = p.msp;
  return {
    crop, qty: q, from: p.mandi, transport_per_qtl_km: perKm, source: p.source, msp,
    best, home: homeOpt,
    gain_vs_home: best && homeOpt ? best.net_total - homeOpt.net_total : null,
    all_below_msp: msp ? ranked.length > 0 && ranked.every((o) => o.modal < msp.msp) : false,
    options: ranked.slice(0, 8),
  };
}

/* ---------------- Directory ---------------- */

export function searchMarkets(q, state, limit = 20) {
  const n = normName(q);
  const st = state ? normState(state) : null;
  return markets.filter(([name, s]) => (!st || normState(s) === st) && (!n || normName(name).includes(n)))
    .slice(0, limit).map(([name, s, district, category]) => ({ name, state: s, district, category }));
}

export function priceStatus() {
  return {
    live: liveEnabled(),
    imported: imported ? imported.meta : null,
    snapshot: snapshot ? { latest_date: snapshot.meta.latest_date, rows: snapshot.meta.rows, file: snapshot.meta.file } : null,
    markets: markets.length,
    message: liveEnabled() ? null : 'DATA_GOV_IN_API_KEY not set. Using the bundled Agmarknet snapshot.',
  };
}
