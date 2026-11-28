// Shared state and helpers: settings, the ledger in memory, server calls, prices for the fair-price check.
import { LANGS } from './lang.js';
import { cloudSupport } from './voice.js';
import { t } from './ui-text.js';
import { createApi } from './api.js';
import { MANDIS, MODAL_PRICES, KNOWN_BUYERS, KNOWN_FARMERS, DEFAULT_DEDUCTIONS, DEFAULT_TRANSPORT } from './data.js';

export const $ = (sel) => document.querySelector(sel);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `lot-${Date.now()}-${Math.random().toString(16).slice(2)}`);
// Server calls, with the PIN asked for once and kept for this browser session (see api.js).
export const { rawFetch, api, download } = createApi({ text: (k) => t(lang(), k), toast: (m) => toast(m), onUnlock: () => hooks.onUnlock?.() });
// Set by app.js: what to reload once the PIN is accepted.
export const hooks = { onUnlock: null };

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export const SETTINGS_VERSION = 3;
export const SETTINGS_DEFAULT = { v: 3, mandi: 'indore', market: '', lang: 'hi', english: false, clerk: '', firm: '', licence: '', deductions: { ...DEFAULT_DEDUCTIONS }, input: 'mic', transport: DEFAULT_TRANSPORT };

/**
 * @typedef {Object} Lot  A confirmed sale, as stored and sealed by the server.
 * @property {string} id                 random id; the farmer's link is /parchi/:id
 * @property {number} lot_no             heap (dheri) number
 * @property {string} farmer_name
 * @property {string} crop               one of the 15 keys of CROPS, e.g. "Wheat"
 * @property {number} quantity_qtl
 * @property {number} rate_per_quintal
 * @property {string} buyer_name
 * @property {number} total              quantity × rate, rounded
 * @property {{commission_pct:number, hammali_per_qtl:number, other_per_qtl:number, commission:number, hammali:number, other:number, net:number}} deductions
 * @property {{status:'pending'|'paid', mode?:string, ref?:string, paid_at?:string}} payment
 * @property {string} payment_due_at     ISO time, from the state's payment rule
 * @property {{code:string, hash:string, alg:string, sealed_at:string}|null} seal
 * @property {{status:'pending'|'accepted'|'disputed', at?:string, valid?:boolean}} [buyer_ack]
 * @property {string} [buyer_token]      only on the clerk's copy: the buyer's private link token
 * @property {string} clerk
 * @property {boolean} [sample]          one of the 5 sample lots
 * @property {boolean} [pending]         saved on this phone, not yet synced
 */

/**
 * @typedef {Object} Draft  The boli being worked on, before "haan".
 * @property {Object<string, *>} fields         lot_no, farmer_name, crop, quantity_qtl, rate_per_quintal, buyer_name
 * @property {Object<string, number>} conf      0..1 per field; below 0.7 means "ask"
 * @property {Object<string, number[]>} alts    other hearings of a number
 * @property {string[]} notes                   shown under the slip
 * @property {number|null} bags                 "20 bori" said without a bag weight
 * @property {{modal:number, msp:number|null, source:string, basis:string, market:string}|null} modal
 * @property {Object} metrics                   timings and counts sent with the lot
 */

/**
 * The whole client state. Screens render from it; flow.js changes it.
 * @type {{
 *   settings: Object|null, status: Object, lots: Lot[], disputes: Object[], pending: Lot[],
 *   phase: 'idle'|'thinking'|'asking'|'confirming'|'choosing'|'suggesting'|'saved',
 *   awaiting: string|null, choice: {field:string, options:number[]}|null, suggestion: number|null,
 *   draft: Draft|null, lastSaved: Lot|null, copyLot: Lot|null, view: 'copy'|'bahi'|'bhav'|'bhugtan',
 *   [key: string]: *
 * }}
 */
export const S = {
  settings: (() => {
    const s = store.get('bs_settings', null);
    if (!s) return null;
    // Settings v3: farmer commission defaults to 0 (buyer-paid in verified states). Older saved defaults are dropped.
    const deductions = s.v === SETTINGS_VERSION ? { ...DEFAULT_DEDUCTIONS, ...(s.deductions || {}) } : { ...DEFAULT_DEDUCTIONS };
    return { ...SETTINGS_DEFAULT, ...s, deductions, v: SETTINGS_VERSION };
  })(),
  status: { ai: { enabled: false }, stt: { enabled: false }, tts: { enabled: false, languages: [] }, prices: { live: false }, auth: { pin: false, ok: true } },
  lots: [],
  disputes: [],
  pending: store.get('bs_pending', []),
  phase: 'idle',          // idle | thinking | asking | confirming | choosing | suggesting | saved
  awaiting: null,
  choice: null,
  suggestion: null,
  draft: null,
  lastSaved: null,
  copyLot: null,
  failures: 0,
  listening: false,
  handsFree: false,
  demo: false,
  demoAbort: false,
  view: 'bahi',
  filter: 'all',
  search: '',
  freshId: null,
  says: { text: '', gloss: '', warn: false },
  online: navigator.onLine,
  bhavCrop: 'Wheat',
  bhav: null,           // last /api/prices result for the Bhav view
  modalCache: {},       // crop -> { modal, source } for the current mandi
  advice: null,         // last /api/advise result
  adviceQty: 40,
  impact: null,         // /api/impact
  speechStartAt: null,  // when the clerk started speaking the current boli
  cloudBusy: false,     // waiting for server speech
};

export const lang = () => S.settings?.lang || 'hi';
export const sttLang = () => LANGS[lang()].stt;
export const mandi = () => MANDIS.find((m) => m.id === S.settings?.mandi) || MANDIS[0];
export const mandiName = () => mandi().name;
// One screen, one language. English shows up on a non-English screen only when the clerk turns on
// "show English too" (for visitors and officials). In English, the details are the language itself.
export const showDetails = () => lang() === 'en' || Boolean(S.settings?.english);
export const glossOn = () => lang() !== 'en' && Boolean(S.settings?.english);

export function knownNames() {
  const all = [...S.lots, ...S.pending];
  const uniq = (xs) => [...new Set(xs.filter(Boolean))];
  return {
    knownFarmers: uniq([...all.map((l) => l.farmer_name), ...KNOWN_FARMERS]),
    knownBuyers: uniq([...all.map((l) => l.buyer_name), ...KNOWN_BUYERS]),
  };
}

export function allLots() {
  const pend = S.pending.map((l) => ({ ...l, pending: true }));
  return [...pend, ...S.lots].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function nextLotNo() {
  return allLots().reduce((m, l) => Math.max(m, Number(l.lot_no) || 0), 0) + 1;
}

export const netOf = (l) => l.deductions?.net ?? l.total;

/* ------------------------------------------------------------------ */
/* Prices for the fair-price check                                     */
/* ------------------------------------------------------------------ */

export async function getPrices(crop, mandiId = S.settings.mandi) {
  const market = mandiId === S.settings.mandi && S.settings.market ? `&market=${encodeURIComponent(S.settings.market)}` : '';
  return api(`/api/prices?crop=${encodeURIComponent(crop)}&mandi=${encodeURIComponent(mandiId)}${market}`);
}

// Today's modal price for this crop at this mandi (or the nearest mandi with data).
export async function modalFor(crop) {
  const key = `${S.settings.mandi}|${crop}`;
  if (S.modalCache[key]) return S.modalCache[key];
  try {
    const p = await Promise.race([getPrices(crop), sleep(1800).then(() => null)]);
    if (p?.reference) {
      S.modalCache[key] = { modal: p.reference.modal, basis: p.reference.basis, source: p.source.type, market: p.reference.market, msp: p.msp?.msp || null, mspYear: p.msp?.year || null };
      return S.modalCache[key];
    }
  } catch { /* offline */ }
  return { modal: MODAL_PRICES[crop], basis: 'national', source: 'reference', market: 'India', msp: null };
}


export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 3800);
}

export const usingCloud = () => S.settings.input === 'cloud' && S.status.stt?.enabled && cloudSupport;


// Names for Wispr Flow's dictionary, and which of them are new since the last download.
export const flowWords = () => { const n = knownNames(); return [...new Set([...n.knownBuyers, ...n.knownFarmers])]; };
export const newFlowWords = () => { const seen = new Set(store.get('bs_flow_words', [])); return flowWords().filter((w) => !seen.has(w)); };
