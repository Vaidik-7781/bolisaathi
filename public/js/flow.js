// The voice flow as a small state machine, and saving lots.
//
//   idle ──speak──▶ command? ("pyaz ka bhav", "Ramesh ka payment ho gaya") ──▶ spoken answer
//            └────▶ boli ──▶ missing field? ──▶ asking
//                            implausible rate? ─▶ suggesting
//                            doubtful number? ──▶ choosing
//                            otherwise ─────────▶ confirming ──"haan"──▶ saved (parchi sealed)
//                                                 └─"nahi, rate 2460"──▶ changed-field read-back
import { t } from './ui-text.js';
import { extractFields, parseReply, checkRate, REQUIRED } from './parser.js';
import { say, LANGS } from './lang.js';
import { detectIntent } from './intents.js';
import { speak, hasVoiceFor, playAudio } from './voice.js';
import { MANDIS, MODAL_PRICES, computeDeductions } from './data.js';
import { S, allLots, api, getPrices, knownNames, lang, mandi, modalFor, netOf, nextLotNo, rawFetch, sleep, store, sttLang, toast, uuid } from './core.js';
import { openNumpad, render, renderSays, setTranscript, showView } from './views/pit.js';
import { renderBahi } from './views/bahi.js';
import { runAdvice } from './views/bhav.js';

/* ------------------------------------------------------------------ */
/* Speaking back                                                       */
/* ------------------------------------------------------------------ */

// Without a voice for the chosen language, speak Hindi (same Devanagari family) or English.
export function audioLang(l) {
  if (l === 'hi' || l === 'en' || hasVoiceFor(LANGS[l].tts)) return l;
  return l === 'mr' && hasVoiceFor('hi-IN') ? 'hi' : (hasVoiceFor('hi-IN') && ['pa', 'ur'].includes(l) ? 'hi' : 'en');
}

// parts: [[key, ...args], ...]. Shows the text, speaks it, resolves when finished.
// Read-back audio from the server (Sarvam) when this phone has no voice for the language.
export const serverAudio = new Map();
export async function serverSpeak(text, ttsLang) {
  if (!S.status.tts?.languages?.includes(ttsLang) || !navigator.onLine) return false;
  const key = `${ttsLang}|${text}`;
  let audio = serverAudio.get(key);
  if (!audio) {
    try {
      const out = await api('/api/tts', { method: 'POST', body: JSON.stringify({ text, lang: ttsLang }) });
      if (!out.ok) return false;
      audio = out.audio;
      if (serverAudio.size > 100) serverAudio.delete(serverAudio.keys().next().value);
      serverAudio.set(key, audio);
    } catch { return false; }
  }
  return playAudio(audio);
}

export async function tell(parts, { warn = false } = {}) {
  if (!Array.isArray(parts[0])) parts = [parts];
  const l = lang();
  const text = parts.map(([k, ...a]) => say(l, k, ...a)).join(' ');
  const gloss = l === 'en' ? '' : parts.map(([k, ...a]) => say('en', k, ...a)).join(' ');
  S.says = { text, gloss, warn };
  renderSays();
  if (l !== 'en' && !hasVoiceFor(LANGS[l].tts) && (await serverSpeak(text, LANGS[l].tts))) return;
  const al = audioLang(l);
  const audioText = al === l ? text : parts.map(([k, ...a]) => say(al, k, ...a)).join(' ');
  const spoke = await speak(audioText, LANGS[al].tts);
  if (!spoke && S.demo) await sleep(Math.min(4500, 900 + text.length * 35));
}

/* ------------------------------------------------------------------ */
/* Voice flow                                                          */
/* ------------------------------------------------------------------ */

export async function handleUtterance(rawText, meta = {}) {
  const text = (rawText || '').trim();
  setTranscript(text);
  if (!text) return noiseFail();
  S.failures = 0;
  switch (S.phase) {
    case 'asking': return onAsking(text);
    case 'confirming': return onConfirming(text);
    case 'choosing': return onChoosing(text);
    case 'suggesting': return onSuggesting(text);
    default: return startBoli(text, meta);
  }
}

export function replyCtx(extra = {}) {
  return { ...knownNames(), doubtField: S.draft?.doubtField, lastAskedField: S.awaiting, bags: S.draft?.bags || null, ...extra };
}

export async function startBoli(text, meta) {
  const intent = detectIntent(text, knownNames());
  if (intent) return handleIntent(intent);

  const probe = parseReply(text, { awaiting: 'confirm' });
  if ((probe.type === 'yes' || probe.type === 'no' || probe.type === 'restart') && text.split(/\s+/).length <= 3) {
    S.phase = S.lastSaved ? 'saved' : 'idle';
    return tell(['ready']);
  }
  const sc = meta.confidence > 0 ? meta.confidence : 0.9;
  const r = extractFields(text, { ...knownNames(), speechConfidence: sc });

  // Recogniser alternatives: if another hearing gives a different rate or weight, keep it as a doubt.
  for (const alt of meta.alternatives || []) {
    const a = extractFields(alt, knownNames());
    for (const f of ['rate_per_quintal', 'quantity_qtl']) {
      if (a.fields[f] != null && r.fields[f] != null && a.fields[f] !== r.fields[f]) {
        r.alts[f] = [...new Set([...(r.alts[f] || []), a.fields[f]])];
        r.conf[f] = Math.min(r.conf[f], 0.65);
      }
    }
  }

  S.draft = {
    fields: r.fields, conf: r.conf, alts: r.alts, notes: r.notes,
    transcript: text, corrections: [], fixed: new Set(), rateChecked: false,
    source: meta.demo ? 'demo' : meta.source || 'voice', bags: r.bags || null,
    modal: null,
    // Impact measures, sent with the lot: how long from speaking to a confirmed parchi, what was caught.
    metrics: {
      started: S.speechStartAt || Date.now(),
      corrections: 0, choices: 0, suggestions: 0, asks: 0, noise_failures: S.failures,
      warned_modal: false, warned_msp: false,
      input: meta.demo ? 'demo' : meta.source === 'typed' ? 'typed' : S.settings.input === 'flow' ? 'flow' : S.settings.input === 'cloud' ? 'cloud' : 'mic',
    },
  };
  S.speechStartAt = null;
  S.lastSaved = null;
  S.phase = 'thinking';
  render();

  if (S.status.ai.enabled) await mergeAI(text);
  return next();
}

/* ---------------- Voice commands ---------------- */

export async function handleIntent(intent) {
  const l = lang();
  S.phase = S.lastSaved ? 'saved' : 'idle';
  if (intent.type === 'price') {
    S.bhavCrop = intent.crop;
    const mid = intent.mandi || S.settings.mandi;
    try {
      const p = await getPrices(intent.crop, mid);
      S.bhav = p;
      showView('bhav');
      const here = p.home || p.rows[0];
      if (!here) return tell(['unclear']);
      const near = p.best && p.best.modal > here.modal ? { name: p.best.market, modal: p.best.modal, km: p.best.km } : null;
      const name = (MANDIS.find((m) => m.id === mid) || mandi()).name;
      return tell(['price', name, intent.crop, here.modal, near]);
    } catch {
      return tell(['unclear']);
    }
  }
  if (intent.type === 'advise') {
    if (intent.crop) S.bhavCrop = intent.crop;
    if (intent.qty) S.adviceQty = intent.qty;
    if (!intent.crop) return tell(['ask.crop']);
    await runAdvice();
    showView('bhav');
    return tell(['advice', S.advice]);
  }
  if (intent.type === 'payment') {
    if (!intent.farmer) { toast('Say the farmer’s name with the payment, e.g. “Ramesh Yadav ka payment ho gaya, UPI se”.'); return tell(['unclear']); }
    const due = allLots().filter((x) => x.farmer_name === intent.farmer && x.payment?.status !== 'paid' && !x.pending);
    if (!due.length) { toast(`${intent.farmer} has no pending payments.`); return tell(['dues', 0, 0]); }
    let amount = 0;
    for (const lot of due) {
      try {
        const upd = await api(`/api/lots/${lot.id}/payment`, { method: 'POST', body: JSON.stringify({ status: 'paid', mode: intent.mode, ref: intent.ref || '' }) });
        replaceLot(upd);
        amount += netOf(upd);
      } catch { /* leave pending */ }
    }
    showView('bhugtan');
    return tell(['paid', intent.farmer, amount]);
  }
  if (intent.type === 'dues') {
    let due = allLots().filter((x) => x.payment?.status !== 'paid');
    if (intent.farmer) due = due.filter((x) => x.farmer_name === intent.farmer);
    showView('bhugtan');
    return tell(['dues', due.length, due.reduce((s, x) => s + netOf(x), 0)]);
  }
  if (intent.type === 'summary') {
    let lots = allLots();
    if (intent.buyer) lots = lots.filter((x) => x.buyer_name === intent.buyer);
    if (intent.farmer) lots = lots.filter((x) => x.farmer_name === intent.farmer);
    S.search = intent.farmer || '';
    showView('bahi');
    return tell(['summary', lots.length, lots.reduce((s, x) => s + x.quantity_qtl, 0), lots.reduce((s, x) => s + x.total, 0)]);
  }
  if (intent.type === 'closeDay') {
    const a = await closeDay();
    return a ? tell([['ui', 'daySealSaid', { code: a.code, n: a.lots }]]) : tell(['unclear']);
  }
  if (intent.type === 'language') return switchLanguage(intent.lang);
  if (intent.type === 'jform') {
    const lots = allLots().filter((x) => !x.pending && (!intent.farmer || x.farmer_name === intent.farmer));
    const lot = (!intent.farmer && S.lastSaved && !S.lastSaved.pending) ? S.lastSaved : lots[0];
    if (!lot) return tell([['ui', 'notFound']]);
    S.copyLot = lot;
    showView('copy');
    window.open(`/jform/${encodeURIComponent(lot.id)}?lang=${l}`, '_blank', 'noopener');
    return tell([['ui', 'jformReady', { farmer: lot.farmer_name }]]);
  }
  if (intent.type === 'resolve') {
    const open = S.disputes.filter((d) => d.status === 'open' && (!intent.farmer || d.farmer_name === intent.farmer));
    const who = intent.farmer || open[0]?.farmer_name || '';
    if (!open.length || (!intent.farmer && open.length > 1)) { showView('bhugtan'); return tell([['ui', 'noComplaintFor', { farmer: who || '—' }]]); }
    try {
      const d = await api(`/api/disputes/${open[0].id}/resolve`, { method: 'POST', body: JSON.stringify({ note: intent.note }) });
      S.disputes = S.disputes.map((x) => (x.id === d.id ? d : x));
    } catch (e) { toast(e.message); return tell(['unclear']); }
    showView('bhugtan');
    return tell([['ui', 'resolvedSaid', { farmer: who }]]);
  }
}

// Day seal: close today's part of the chain. Used by the button and by "aaj ka hisaab band karo".
export async function closeDay() {
  try {
    const out = await api('/api/anchor/close', { method: 'POST', body: '{}' });
    const a = out.anchor;
    toast(`${t(lang(), 'daySealSaid', { code: a.code, n: a.lots })}${a.sent ? (a.sent.ok ? ' ✓' : ' (webhook failed)') : ''}`);
    return a;
  } catch (e) { toast(e.message); return null; }
}

// "Bhasha Tamil karo": read-back and screen language switch, then BoliSaathi says so in the new language.
export function switchLanguage(code) {
  S.settings.lang = code;
  store.set('bs_settings', S.settings);
  render();
  return tell([['ui', 'vcLang'], ['raw', LANGS[code].name]]);
}

export function replaceLot(upd) {
  const i = S.lots.findIndex((x) => x.id === upd.id);
  if (i >= 0) S.lots[i] = upd; else S.lots.unshift(upd);
  if (S.copyLot?.id === upd.id) S.copyLot = upd;
  if (S.lastSaved?.id === upd.id) S.lastSaved = upd;
  render();
}

// Optional second opinion from Gemini. Fills gaps; disagreement on numbers becomes a question.
export async function mergeAI(text) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await rawFetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: ctrl.signal });
    const out = await res.json();
    if (!out.ok || !S.draft) return;
    const ai = out.result, c = ai.confidence || {}, d = S.draft;
    for (const f of ['lot_no', 'farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'buyer_name']) {
      const v = ai[f];
      if (v == null || v === '' || (f === 'crop' && !MODAL_PRICES[v])) continue;
      const aiConf = (c[f] ?? 0.8) * 0.95;
      if (d.fields[f] == null || ((d.conf[f] ?? 0) < 0.7 && aiConf >= 0.7)) {
        d.fields[f] = v; d.conf[f] = aiConf;
      } else if (typeof v === 'number' && typeof d.fields[f] === 'number' && v !== d.fields[f] && f !== 'lot_no') {
        d.alts[f] = [...new Set([...(d.alts[f] || []), v])];
        d.conf[f] = Math.min(d.conf[f], 0.65);
      }
    }
    d.notes.push(`Checked with ${out.model}`);
  } catch { /* AI is optional; the on-device result stands */ }
  finally { clearTimeout(timer); }
}

export async function next({ changed = null } = {}) {
  const d = S.draft;
  if (!d) return;
  const missing = REQUIRED.filter((f) => d.fields[f] == null || d.fields[f] === '');
  if (missing.length) {
    S.phase = 'asking'; S.awaiting = missing[0];
    if (d.metrics) d.metrics.asks++;
    render();
    // "20 bori" with no bag weight: ask kilos per bag (or the total), never assume 50 kg.
    if (missing[0] === 'quantity_qtl' && d.bags) return tell([['bags', d.bags]]);
    return tell([`ask.${missing[0]}`]);
  }
  if (d.fields.lot_no == null) {
    d.fields.lot_no = nextLotNo(); d.conf.lot_no = 1; d.autoLot = true;
  }
  if (!d.modal || d.modal.crop !== d.fields.crop) {
    d.modal = { crop: d.fields.crop, ...(await modalFor(d.fields.crop)) };
  }
  if (!d.rateChecked) {
    const chk = checkRate(d.fields.rate_per_quintal, d.fields.crop, d.modal.modal);
    if (!chk.ok) {
      if (chk.suggestion) {
        S.phase = 'suggesting'; S.suggestion = chk.suggestion; S.awaiting = 'suggestion';
        if (d.metrics) d.metrics.suggestions++;
        render();
        return tell(['suggest', d.fields.rate_per_quintal, chk.suggestion]);
      }
      d.fields.rate_per_quintal = null;
      S.phase = 'asking'; S.awaiting = 'rate_per_quintal';
      render();
      return tell(['rateAgain']);
    }
    d.rateChecked = true;
  }
  for (const f of ['rate_per_quintal', 'quantity_qtl']) {
    if ((d.conf[f] ?? 1) < 0.7 && d.alts[f]?.length) {
      S.phase = 'choosing'; S.awaiting = 'choice';
      S.choice = { field: f, options: [d.fields[f], d.alts[f][0]] };
      d.doubtField = f;
      if (d.metrics) d.metrics.choices++;
      render();
      return tell(['choice', f, d.fields[f], d.alts[f][0]]);
    }
  }
  return readback(changed);
}

export async function readback(changed) {
  const d = S.draft;
  S.phase = 'confirming'; S.awaiting = 'confirm';
  const parts = [];
  if (d.autoLot && !d.autoLotSaid) { parts.push(['autoLot', d.fields.lot_no]); d.autoLotSaid = true; }
  const chk = checkRate(d.fields.rate_per_quintal, d.fields.crop, d.modal?.modal);
  const rateTouched = !changed || changed === 'rate_per_quintal' || changed === 'crop';
  if (chk.below && rateTouched) parts.push(['warn', chk.modal, chk.pctBelow]);
  const belowMsp = d.modal?.msp && d.fields.rate_per_quintal < d.modal.msp;
  if (belowMsp && rateTouched) parts.push(['mspWarn', d.modal.msp]);
  if (d.metrics) { d.metrics.warned_modal ||= Boolean(chk.below); d.metrics.warned_msp ||= Boolean(belowMsp); }
  parts.push(changed ? ['changed', changed, d.fields[changed]] : ['readback', d.fields]);
  render();
  return tell(parts, { warn: (chk.below || belowMsp) && rateTouched });
}

export function applyField(field, value, r = {}) {
  const d = S.draft;
  const old = d.fields[field];
  d.fields[field] = value;
  d.conf[field] = 1;
  delete d.alts[field];
  d.fixed.add(field);
  if (old != null && old !== value) d.corrections.push(`${field}: ${old} → ${value}`);
  if (field === 'rate_per_quintal' || field === 'crop') d.rateChecked = false;
  if (r.matched) d.notes.push(`"${r.matched}" matched to ${value}`);
}

export async function onAsking(text) {
  const field = S.awaiting;
  const r = parseReply(text, replyCtx({ awaiting: field }));
  if (r.type === 'restart') return restart();
  if (r.type === 'replace') return replaceDraft(text);
  if ((r.type === 'answer' || r.type === 'correction') && r.field) {
    applyField(r.field, r.value, r);
    if (r.bagKg && S.draft.bags) S.draft.notes.push(`${S.draft.bags} bori × ${r.bagKg} kilo = ${r.value} quintal`);
    if (r.alts?.length) { S.draft.alts[r.field] = r.alts; S.draft.conf[r.field] = 0.65; }
    return next();
  }
  if (field === 'quantity_qtl' && S.draft?.bags) return tell([['bags', S.draft.bags]]);
  return tell([`ask.${field}`]);
}

export async function onConfirming(text) {
  const r = parseReply(text, replyCtx({ awaiting: 'confirm' }));
  if (r.type === 'yes') return confirmLot();
  if (r.type === 'restart') return restart();
  if (r.type === 'replace') return replaceDraft(text);
  if ((r.type === 'correction' || r.type === 'answer') && r.field) {
    applyField(r.field, r.value, r);
    if (S.draft.metrics) S.draft.metrics.corrections++;
    return next({ changed: r.field });
  }
  if (r.type === 'no') return tell(['what']);
  return tell(['unclear']);
}

export async function onChoosing(text) {
  const { field, options } = S.choice;
  const r = parseReply(text, replyCtx({ awaiting: 'choice', choiceField: field }));
  if (r.type === 'restart') return restart();
  let value = null;
  if (r.type === 'choice') value = options[r.index];
  else if (r.type === 'yes') value = options[0];
  else if ((r.type === 'answer' || r.type === 'correction') && typeof r.value === 'number') value = r.value;
  if (value == null) return tell(['choice', field, options[0], options[1]]);
  return pickChoice(value);
}

export function pickChoice(value) {
  applyField(S.choice.field, value);
  S.choice = null;
  return next();
}

export async function onSuggesting(text) {
  const r = parseReply(text, replyCtx({ awaiting: 'suggestion' }));
  if (r.type === 'restart') return restart();
  if (r.type === 'yes') return acceptSuggestion(true);
  if ((r.type === 'answer' || r.type === 'correction') && typeof r.value === 'number') {
    applyField('rate_per_quintal', r.value);
    return next();
  }
  return acceptSuggestion(false);
}

export function acceptSuggestion(yes) {
  const d = S.draft;
  if (yes) {
    applyField('rate_per_quintal', S.suggestion);
    d.rateChecked = true;
    S.suggestion = null;
    return next();
  }
  d.fields.rate_per_quintal = null;
  S.suggestion = null;
  S.phase = 'asking'; S.awaiting = 'rate_per_quintal';
  render();
  return tell(['ask.rate_per_quintal']);
}

export async function replaceDraft(text) {
  S.phase = 'idle';
  return startBoli(text, { confidence: 0.9 });
}

export async function restart() {
  S.draft = null; S.phase = 'idle'; S.awaiting = null; S.choice = null; S.suggestion = null;
  render();
  return tell(['restart']);
}

export async function noiseFail() {
  S.failures++;
  if (S.failures >= 2) {
    openNumpad();
    return tell([['noise'], ['numpad']]);
  }
  return tell(['noise']);
}

/* ------------------------------------------------------------------ */
/* Saving and syncing                                                  */
/* ------------------------------------------------------------------ */

export async function confirmLot() {
  const d = S.draft;
  const f = d.fields;
  const modal = d.modal?.modal || MODAL_PRICES[f.crop];
  const total = Math.round(f.quantity_qtl * f.rate_per_quintal);
  const rates = S.settings.deductions;
  const lot = {
    id: uuid(),
    lot_no: f.lot_no,
    farmer_name: f.farmer_name,
    crop: f.crop,
    quantity_qtl: f.quantity_qtl,
    rate_per_quintal: f.rate_per_quintal,
    buyer_name: f.buyer_name,
    total,
    modal_price: modal,
    price_source: d.modal?.source || 'reference',
    msp: d.modal?.msp || null,
    status: f.rate_per_quintal < modal * 0.9 ? 'flagged' : 'confirmed',
    deductions: { ...rates, ...computeDeductions(total, f.quantity_qtl, rates) },
    payment: { status: 'pending' },
    transcript: d.transcript,
    corrections: d.corrections,
    language: sttLang(),
    mandi: S.settings.mandi,
    clerk: S.settings.clerk || '',
    created_at: new Date().toISOString(),
    source: d.source,
    market: S.settings.market || '',
    metrics: d.metrics ? { ...d.metrics, started: undefined, speak_to_confirm_ms: Date.now() - d.metrics.started } : null,
  };
  const saved = await saveLot(lot);
  S.lastSaved = saved;
  S.copyLot = saved;
  S.freshId = saved.id;
  S.draft = null; S.phase = 'saved'; S.awaiting = null;
  if (window.matchMedia('(min-width: 900px)').matches) S.view = 'copy';
  render({ stamp: true });
  await tell(['saved']);
}

export async function saveLot(lot) {
  try {
    if (!navigator.onLine) throw new Error('offline');
    const out = await api('/api/lots', { method: 'POST', body: JSON.stringify(lot) });
    const saved = out.saved[0];
    S.lots.unshift(saved);
    loadImpact();
    return saved;
  } catch {
    S.pending.push(lot);
    store.set('bs_pending', S.pending);
    toast('No network. The parchi is saved on this phone and will send when you are back online.');
    return { ...lot, pending: true };
  }
}

export async function syncPending() {
  if (!S.pending.length || !navigator.onLine) return;
  try {
    const res = await rawFetch('/api/lots', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lots: S.pending }) });
    if (!res.ok && res.status !== 422) return;
    const out = await res.json();
    const sent = new Set(out.saved.map((l) => l.id));
    S.pending = S.pending.filter((l) => !sent.has(l.id));
    store.set('bs_pending', S.pending);
    S.lots = [...out.saved, ...S.lots.filter((l) => !sent.has(l.id))];
    if (sent.size) toast(`${sent.size} pending parchi${sent.size > 1 ? 's' : ''} sent`);
    render();
  } catch { /* try again later */ }
}

export async function loadLots() {
  try { S.lots = (await api('/api/lots')).lots; } catch { /* offline */ }
  try { S.disputes = (await api('/api/disputes')).disputes; } catch { /* offline */ }
  loadImpact();
}
export async function loadImpact() {
  try { S.impact = await api('/api/impact'); if (S.view === 'bahi') renderBahi(); } catch { /* offline */ }
}
