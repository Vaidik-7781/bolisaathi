// BoliSaathi server: static files + JSON API. Node standard library only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as store from './store.js';
import * as prices from './prices.js';
import { extractWithGemini, llmEnabled, llmModel } from './llm.js';
import { transcribe, sttStatus, synthesize, ttsStatus, MANDI_DICTIONARY } from './stt.js';
import { auth, pinEnabled, weakPins, resetAllowed, rateLimit, SECURITY_HEADERS } from './security.js';
import { MODAL_PRICES, MANDIS, CROPS, KNOWN_BUYERS, KNOWN_FARMERS, STATE_RULES } from '../public/js/data.js';
import { say, LANGS } from '../public/js/lang.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.resolve(__dirname, '..', 'public');
const PORT = Number(process.env.PORT || 3000);
const VERSION = '1.2.0';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    ...headers,
  });
  res.end(isObj ? JSON.stringify(body) : body);
}

function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error(`Body too large (${Math.round(limit / 1e6)} MB max)`), { status: 413 })); req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
const readText = async (req, limit = 6_000_000) => (await readRaw(req, limit)).toString('utf8');
async function readBody(req, limit = 200_000) {
  const raw = await readRaw(req, limit);
  if (!raw.length) return {};
  try { return JSON.parse(raw.toString('utf8')); }
  catch { throw Object.assign(new Error('invalid JSON'), { status: 400 }); }
}

function serveStatic(req, res, urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { return send(res, 400, 'Bad path'); }
  if (rel === '/') rel = '/index.html';
  if (rel.includes('\0')) return send(res, 400, 'Bad path');
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found');
    const ext = path.extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache',
      ...SECURITY_HEADERS,
      ...(path.basename(file) === 'sw.js' ? { 'Service-Worker-Allowed': '/' } : {}),
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

function knownNames() {
  const lots = store.all();
  const uniq = (xs) => [...new Set(xs.filter(Boolean))];
  return {
    farmers: uniq([...lots.map((l) => l.farmer_name), ...KNOWN_FARMERS]),
    buyers: uniq([...lots.map((l) => l.buyer_name), ...KNOWN_BUYERS]),
  };
}

// Route table: [method, regex, handler, options]. options.pin: needs the agent PIN; options.limit: requests/min per IP.
const PIN = { pin: true };
const routes = [
  ['GET', /^\/api\/status$/, (req, res) => {
    const a = auth(req);
    send(res, 200, {
      ok: true,
      version: VERSION,
      ai: { enabled: llmEnabled(), provider: llmEnabled() ? 'gemini' : null, model: llmEnabled() ? llmModel() : null, message: llmEnabled() ? null : 'GEMINI_API_KEY not set. Using the on-device parser.' },
      stt: sttStatus(),
      tts: ttsStatus(),
      prices: prices.priceStatus(),
      auth: { pin: pinEnabled(), ok: a.ok, clerk: a.clerk, locked: a.locked || 0 },
      reset: resetAllowed(),
      store: store.storeKind(),
    });
  }, { limit: 60 }],
  ['GET', /^\/api\/reference$/, (req, res) => send(res, 200, { mandis: MANDIS, crops: Object.keys(CROPS), referencePrices: MODAL_PRICES, stateRules: STATE_RULES })],

  // Prices and advice: public, read-only.
  ['GET', /^\/api\/prices$/, async (req, res, m, url) => {
    send(res, 200, await prices.pricesFor(url.searchParams.get('crop') || 'Wheat', url.searchParams.get('mandi') || 'indore', { market: url.searchParams.get('market') || undefined }));
  }, { limit: 120 }],
  ['GET', /^\/api\/advise$/, async (req, res, m, url) => {
    const q = Object.fromEntries(url.searchParams);
    send(res, 200, await prices.advise({ ...q, crop: q.crop || 'Wheat', from: q.from || 'indore' }));
  }, { limit: 120 }],
  ['GET', /^\/api\/msp$/, (req, res) => send(res, 200, prices.mspAll())],
  ['GET', /^\/api\/markets$/, (req, res, m, url) => send(res, 200, { markets: prices.searchMarkets(url.searchParams.get('q') || '', url.searchParams.get('state') || '') }), { limit: 240 }],
  ['POST', /^\/api\/prices\/import$/, async (req, res, m, url) => {
    const text = await readText(req);
    const meta = prices.importCSV(text, String(req.headers['x-filename'] || 'upload.csv'), { state: url.searchParams.get('state') || undefined, commodity: url.searchParams.get('commodity') || undefined });
    send(res, 201, { ok: true, ...meta });
  }, { ...PIN, limit: 10 }],
  ['DELETE', /^\/api\/prices\/import$/, (req, res) => { prices.clearImport(); send(res, 200, { ok: true }); }, { ...PIN, limit: 10 }],

  // The ledger: commission agent only.
  ['GET', /^\/api\/lots$/, (req, res) => send(res, 200, { lots: store.all(), summary: store.summary() }), { ...PIN, limit: 120 }],
  ['GET', /^\/api\/impact$/, (req, res) => send(res, 200, store.impact()), { ...PIN, limit: 120 }],
  ['POST', /^\/api\/lots$/, async (req, res) => {
    const body = await readBody(req);
    const items = Array.isArray(body.lots) ? body.lots : [body];
    const saved = [], rejected = [];
    for (const item of items.slice(0, 200)) {
      const { lot, errors } = store.sanitize(item, { clerk: req.clerk });
      if (errors.length) rejected.push({ id: lot.id, missing: errors });
      else saved.push(store.save(lot).lot);
    }
    send(res, rejected.length && !saved.length ? 422 : 201, { saved, rejected, summary: store.summary() });
  }, { ...PIN, limit: 120 }],
  ['POST', /^\/api\/lots\/([\w-]+)\/payment$/, async (req, res, m) => {
    const lot = store.setPayment(m[1], await readBody(req));
    return lot ? send(res, 200, lot) : send(res, 404, { error: 'Lot not found' });
  }, { ...PIN, limit: 120 }],
  ['POST', /^\/api\/reset$/, async (req, res) => {
    if (!resetAllowed()) return send(res, 403, { error: 'Reset is turned off on this server (ALLOW_RESET=false)' });
    store.reset();
    send(res, 200, { ok: true, summary: store.summary() });
  }, { ...PIN, limit: 6 }],
  ['GET', /^\/api\/lots\/([\w-]+)\/full$/, (req, res, m) => {
    const lot = store.get(m[1]);
    return lot ? send(res, 200, { ...lot, rule: store.ruleForLot(lot), chain_no: store.publicLot(lot).chain_no }) : send(res, 404, { error: 'Lot not found' });
  }, { ...PIN, limit: 120 }],

  // Buyer confirmation: private link held by the buyer (QR on the clerk's screen).
  ['GET', /^\/api\/buyer\/([\w-]+)$/, (req, res, m, url) => {
    const out = store.buyerView(m[1], url.searchParams.get('t'));
    return out ? send(res, 200, out) : send(res, 404, { error: 'Link not valid' });
  }, { limit: 30 }],
  ['POST', /^\/api\/buyer\/([\w-]+)$/, async (req, res, m) => {
    const body = await readBody(req, 20_000);
    const out = store.buyerAct(m[1], body.t, body);
    return out.error ? send(res, out.status || 400, { error: out.error }) : send(res, 200, out);
  }, { limit: 10 }],

  // Day seal: the hash that closes each day's part of the chain.
  ['GET', /^\/api\/anchor$/, (req, res) => send(res, 200, store.anchorsPublic()), { limit: 60 }],
  ['POST', /^\/api\/anchor\/close$/, async (req, res) => {
    const body = await readBody(req, 2000);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? body.date : store.dayOf(new Date().toISOString());
    const out = await store.closeDay(date);
    return out.error ? send(res, out.status || 400, { error: out.error }) : send(res, 200, out);
  }, { ...PIN, limit: 10 }],
  ['GET', /^\/api\/backup$/, (req, res) => send(res, 200, JSON.stringify(store.backupBundle()), {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="bolisaathi-backup-${new Date().toISOString().slice(0, 10)}.json"`,
  }), { ...PIN, limit: 5 }],
  ['GET', /^\/api\/export\.csv$/, (req, res) => send(res, 200, store.toCSV(), {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="bolisaathi-${new Date().toISOString().slice(0, 10)}.csv"`,
  }), { ...PIN, limit: 20 }],

  // One parchi: anyone holding its link (unguessable id) or its seal code.
  ['GET', /^\/api\/lots\/([\w-]+)$/, (req, res, m) => {
    const lot = store.get(m[1]);
    return lot ? send(res, 200, { ...store.publicLot(lot), rule: store.ruleForLot(lot) }) : send(res, 404, { error: 'Lot not found' });
  }, { limit: 120 }],
  ['GET', /^\/api\/verify$/, (req, res, m, url) => {
    const id = url.searchParams.get('id'), code = url.searchParams.get('code');
    const out = id ? store.verifyById(id) : store.verifyByCode(code);
    if (!out) return send(res, 404, { valid: false, reason: 'not_found' });
    if (id && code && out.lot.seal && out.lot.seal.code.replace('-', '') !== String(code).toUpperCase().replace(/[^0-9A-Z]/g, '')) {
      return send(res, 200, { ...out, valid: false, reason: 'code_mismatch' });
    }
    return send(res, 200, out);
  }, { limit: 60 }],
  ['GET', /^\/api\/verify\/chain$/, (req, res) => send(res, 200, store.verifyChain()), { ...PIN, limit: 30 }],

  // Complaints: farmers raise them from their parchi link; the agent reads and resolves.
  ['GET', /^\/api\/disputes$/, (req, res) => send(res, 200, { disputes: store.listDisputes() }), { ...PIN, limit: 120 }],
  ['POST', /^\/api\/disputes$/, async (req, res) => {
    const out = store.addDispute(await readBody(req, 20_000));
    return out.error ? send(res, 422, out) : send(res, 201, out);
  }, { limit: 10 }],
  ['POST', /^\/api\/disputes\/([\w-]+)\/resolve$/, async (req, res, m) => {
    const d = store.resolveDispute(m[1], (await readBody(req)).note);
    return d ? send(res, 200, d) : send(res, 404, { error: 'Complaint not found' });
  }, { ...PIN, limit: 60 }],

  // AI helpers (cost money with a key): agent only.
  ['POST', /^\/api\/extract$/, async (req, res) => {
    const body = await readBody(req);
    if (!body.text) return send(res, 400, { error: 'text is required' });
    send(res, 200, await extractWithGemini(String(body.text).slice(0, 2000), knownNames()));
  }, { ...PIN, limit: 60 }],
  ['POST', /^\/api\/stt$/, async (req, res) => {
    const body = await readBody(req, 9_000_000);
    send(res, 200, await transcribe({ audio: body.audio, lang: String(body.lang || 'hi-IN').slice(0, 12), provider: body.provider }));
  }, { ...PIN, limit: 40 }],
  // Read-back in languages the phone has no voice for. Clerk: any short text. Farmer page: only the
  // voice note of a real lot (built here), so the key can't be used as a free speech service.
  ['POST', /^\/api\/tts$/, async (req, res) => {
    const body = await readBody(req, 10_000);
    const lang = String(body.lang || '').slice(0, 12);
    if (body.lot_id) {
      const lot = store.get(String(body.lot_id));
      if (!lot) return send(res, 404, { ok: false, reason: 'not_found' });
      const l = Object.keys(LANGS).find((k) => LANGS[k].tts === lang) || 'hi';
      return send(res, 200, await synthesize({ text: say(l, 'farmerFull', store.publicLot(lot)), lang: LANGS[l].tts }));
    }
    const a = auth(req);
    if (a.locked) return send(res, 429, { error: `Too many wrong PINs. Try again in ${a.locked} min.` });
    if (!a.ok) return send(res, 401, { error: 'Agent PIN required', pin: true });
    send(res, 200, await synthesize({ text: String(body.text || '').slice(0, 500), lang }));
  }, { limit: 40 }],

  // Word list for Wispr Flow's dictionary: mandi words, crops, numbers, and this ledger's names.
  ['GET', /^\/api\/wispr\/dictionary\.txt$/, (req, res) => {
    const names = knownNames();
    const crops = Object.values(CROPS).flatMap((c) => [...c.syn.filter((w) => !/\s/.test(w)), ...Object.values(c.names)]);
    const numbers = ['sau', 'hazaar', 'saadhe', 'sava', 'paune', 'dhai', 'dedh', 'chhattis', 'chaubees', 'pachchis', 'chhihattar', 'pachaas'];
    const mandis = MANDIS.map((m) => m.name);
    const words = [...new Set([...MANDI_DICTIONARY, 'bori', 'tulai', 'dharmkanta', 'J-form', 'kharidar', ...numbers, ...crops, ...mandis, ...names.buyers, ...names.farmers])]
      .filter((w) => w && w.length <= 60);
    send(res, 200, `${words.join('\n')}\n`, { 'Content-Disposition': 'attachment; filename="bolisaathi-wispr-dictionary.txt"' });
  }, { ...PIN, limit: 20 }],

  ['GET', /^\/healthz$/, (req, res) => send(res, 200, 'ok')],
  ['GET', /^\/parchi\/([\w-]+)$/, (req, res) => serveStatic(req, res, '/parchi.html')],
  ['GET', /^\/report$/, (req, res) => serveStatic(req, res, '/report.html')],
  ['GET', /^\/kisan$/, (req, res) => serveStatic(req, res, '/kisan.html')],
  ['GET', /^\/verify$/, (req, res) => serveStatic(req, res, '/verify.html')],
  ['GET', /^\/check$/, (req, res) => serveStatic(req, res, '/check.html')],
  ['GET', /^\/kharidar\/([\w-]+)$/, (req, res) => serveStatic(req, res, '/buyer.html')],
  ['GET', /^\/jform\/([\w-]+)$/, (req, res) => serveStatic(req, res, '/jform.html')],
  ['GET', /^\/fieldtest$/, (req, res) => serveStatic(req, res, '/fieldtest.html')],
];

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return send(res, 400, 'Bad request'); }
  try {
    for (const [method, re, handler, opts = {}] of routes) {
      const m = url.pathname.match(re);
      if (!m || (req.method !== method && !(method === 'GET' && req.method === 'HEAD'))) continue;
      if (opts.limit && !rateLimit(req, url.pathname.replace(/\/[\w-]{8,}/g, '/:id'), opts.limit)) return send(res, 429, { error: 'Too many requests. Wait a minute and try again.' });
      if (opts.pin) {
        const a = auth(req);
        if (a.locked) return send(res, 429, { error: `Too many wrong PINs. Try again in ${a.locked} min.`, pin: true, locked: a.locked });
        if (!a.ok) return send(res, 401, { error: 'Agent PIN required', pin: true });
        req.clerk = a.clerk;
      }
      return await handler(req, res, m, url);
    }
    if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Unknown endpoint' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
    serveStatic(req, res, url.pathname);
  } catch (e) {
    if (!e.status) console.error(e);
    if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'Server error' });
  }
});

const count = await store.load();
prices.load();
server.listen(PORT, '0.0.0.0', () => {
  const ps = prices.priceStatus();
  console.log(`BoliSaathi ${VERSION} running at http://localhost:${PORT}  (${count} lots, chain ${store.verifyChain().valid ? 'verified' : 'BROKEN'})`);
  console.log(llmEnabled() ? `AI extraction: Gemini (${llmModel()})` : 'AI extraction: key not set, on-device parser');
  console.log(sttStatus().enabled ? `Server speech: ${sttStatus().providers.join(', ')}` : 'Server speech: no key set (browser recogniser and Wispr Flow mode work)');
  console.log(prices.liveEnabled() ? 'Mandi prices: data.gov.in live' : `Mandi prices: bundled Agmarknet snapshot (${ps.snapshot?.rows || 0} rows, up to ${ps.snapshot?.latest_date || 'n/a'})`);
  console.log(`Market directory: ${ps.markets} active entries. Storage: ${store.storeKind()}. PIN: ${pinEnabled() ? 'on' : 'off'}. Reset: ${resetAllowed() ? 'allowed' : 'off'}`);
  if (weakPins().length) console.warn(`Warning: PIN shorter than 6 digits for ${weakPins().join(', ')}. Use 6 or more on a public server.`);
  if (pinEnabled() && !process.env.TRUST_PROXY) console.log('Note: behind a proxy (Render, Railway), set TRUST_PROXY=1 so limits apply per visitor.');
});

const shutdown = async () => { await store.flush(); store.close(); process.exit(0); };
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
