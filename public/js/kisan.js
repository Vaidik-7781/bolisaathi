// Farmer page: "Kahan bechein?" Ask by voice which mandi pays most after transport and charges.
import { t } from './ui-text.js';
import { LANGS, say, word, cropName } from './lang.js';
import { CROPS, DEFAULT_DEDUCTIONS, DEFAULT_VEHICLE, KNOWN_BUYERS, KNOWN_FARMERS, MANDIS, transportRate } from './data.js';
import { detectIntent } from './intents.js';
import { extractFields, findCrop, tokenize } from './parser.js';
import { PushToTalk, voiceSupport, speak, stopSpeaking, hasVoiceFor } from './voice.js';
import { renderAdvice } from './advice-view.js';
import { esc } from './copy-view.js';
import { brandFor } from './page-lang.js';

const $ = (s) => document.querySelector(s);
const saved = (() => { try { return JSON.parse(localStorage.getItem('bs_kisan') || '{}'); } catch { return {}; } })();
const params = new URLSearchParams(location.search);
const K = {
  lang: LANGS[params.get('lang')] ? params.get('lang') : saved.lang || 'hi',
  from: MANDIS.some((m) => m.id === params.get('from')) ? params.get('from') : saved.from || 'indore',
  crop: CROPS[params.get('crop')] ? params.get('crop') : saved.crop || null,
  qty: saved.qty || 20,
  fare: saved.fare ?? DEFAULT_VEHICLE.fare_per_km,
  load: saved.load ?? DEFAULT_VEHICLE.load_qtl,
};
const transport = () => transportRate(K.fare, K.load);
const persist = () => { try { localStorage.setItem('bs_kisan', JSON.stringify(K)); } catch { /* ignore */ } };

function audioLang(l) {
  if (l === 'hi' || l === 'en' || hasVoiceFor(LANGS[l].tts)) return l;
  return ['mr', 'pa', 'ur'].includes(l) && hasVoiceFor('hi-IN') ? 'hi' : 'en';
}
function tell(key, ...args) {
  const text = say(K.lang, key, ...args);
  $('#kSaysText').textContent = text;
  $('#kSaysText').lang = K.lang;
  const al = audioLang(K.lang);
  return speak(al === K.lang ? text : say(al, key, ...args), LANGS[al].tts);
}

function render() {
  const l = K.lang;
  document.documentElement.lang = l;
  brandFor(l);
  $('#kTitle').textContent = word(l, 'whereSell');
  $('#kMicLabel').textContent = word(l, 'hold');
  $('#kLang').innerHTML = Object.entries(LANGS).map(([k, v]) => `<a href="#" data-lang="${k}" lang="${k}" aria-current="${k === l}">${v.name}</a>`).join('');
  const states = [...new Set(MANDIS.map((m) => m.state))];
  $('#kFrom').innerHTML = states.map((st) => `<optgroup label="${esc(st)}">${MANDIS.filter((m) => m.state === st).map((m) => `<option value="${m.id}" ${m.id === K.from ? 'selected' : ''}>${esc(m.name)}, ${esc(m.district)}</option>`).join('')}</optgroup>`).join('');
  const crops = Object.keys(CROPS);
  $('#kCrops').innerHTML = crops.map((c) => `<button type="button" class="crop-chip" data-crop="${c}" aria-pressed="${c === K.crop}">${esc(cropName(c, l))}</button>`).join('');
  $('#kQty').value = K.qty;
  $('#kFare').value = K.fare;
  $('#kLoad').value = K.load;
  $('#kCalc').textContent = t(l, 'kCalc', { r: transport() });
  $('#kIntro').textContent = t(l, 'kIntro');
  $('#kNearest').textContent = t(l, 'kNearest');
  $('#kText').placeholder = t(l, 'kType');
  $('#kAskBtn').textContent = t(l, 'kAsk');
  $('#kQtyLabel').textContent = word(l, 'quintal');
  $('#kFareLabel').textContent = t(l, 'kFare');
  $('#kLoadLabel').textContent = t(l, 'kLoad');
  $('#kFareSummary').textContent = t(l, 'fareDetails');
  $('#kAgentLink').textContent = t(l, 'forAgents');
  document.documentElement.dir = LANGS[l].dir || 'ltr';
  const c = K.crop || 'Soybean';
  $('#kExample').innerHTML = `${esc(t(l, 'sayIt'))}: <span dir="auto" lang="${l}">“${K.qty} ${esc(word(l, 'quintal'))} ${esc(cropName(c, l))}, ${esc(word(l, 'whereSell'))}”</span>`;
}

async function ask() {
  if (!K.crop) return tell('ask.crop');
  persist();
  $('#kResult').innerHTML = `<p class="bhav-loading">${esc(t(K.lang, 'kComparing'))}</p>`;
  const d = DEFAULT_DEDUCTIONS;
  const q = new URLSearchParams({ crop: K.crop, qty: String(K.qty), from: K.from, transport: String(transport()), commission_pct: String(d.commission_pct), hammali_per_qtl: String(d.hammali_per_qtl) });
  try {
    const res = await fetch(`/api/advise?${q}`);
    const a = await res.json();
    if (!res.ok) throw new Error(a.error || 'error');
    $('#kResult').innerHTML = `<div class="bhav-page">${renderAdvice(a, K.lang)}</div>`;
    tell('advice', a);
  } catch {
    $('#kResult').innerHTML = `<p class="ledger-empty">${esc(t(K.lang, 'offline'))}</p>`;
  }
}

// Understand "40 quintal soyabean kahan bechun?" or just "soyabean 40".
function understand(text) {
  if (!text.trim()) return;
  const ctx = { knownBuyers: KNOWN_BUYERS, knownFarmers: KNOWN_FARMERS };
  const intent = detectIntent(text, ctx);
  const crop = intent?.crop || findCrop(tokenize(text))?.crop;
  const qty = intent?.qty || extractFields(text, ctx).fields.quantity_qtl;
  if (crop) K.crop = crop;
  if (qty) K.qty = qty;
  render();
  ask();
}

const rec = new PushToTalk({
  onInterim: (t) => { $('#kText').value = t; },
  onState: (s) => $('#kMic').classList.toggle('listening', s === 'listening'),
  onError: () => { $('#kSaysText').textContent = t(K.lang, 'micUnavailable'); },
  onFinal: (r) => understand(r.transcript || ''),
});
if (!voiceSupport.stt) $('#kMic').hidden = true;
$('#kMic').addEventListener('pointerdown', (e) => { e.preventDefault(); stopSpeaking(); rec.start(LANGS[K.lang].stt); });
$('#kMic').addEventListener('pointerup', () => rec.stop());
$('#kMic').addEventListener('pointerleave', () => rec.stop());
$('#kForm').addEventListener('submit', (e) => { e.preventDefault(); understand($('#kText').value); });
$('#kLang').addEventListener('click', (e) => { const a = e.target.closest('[data-lang]'); if (!a) return; e.preventDefault(); K.lang = a.dataset.lang; persist(); render(); });
$('#kCrops').addEventListener('click', (e) => { const b = e.target.closest('[data-crop]'); if (!b) return; K.crop = b.dataset.crop; render(); ask(); });
$('#kFrom').addEventListener('change', (e) => { K.from = e.target.value; persist(); if (K.crop) ask(); });
$('#kQty').addEventListener('change', (e) => { K.qty = parseFloat(e.target.value) || 10; if (K.crop) ask(); });
const onVehicle = () => {
  const f = parseFloat($('#kFare').value), q = parseFloat($('#kLoad').value);
  if (Number.isFinite(f) && f >= 0) K.fare = f;
  if (Number.isFinite(q) && q > 0) K.load = q;
  render();
  if (K.crop) ask();
};
$('#kFare').addEventListener('change', onVehicle);
$('#kLoad').addEventListener('change', onVehicle);

render();
$('#kSaysText').textContent = say(K.lang, 'ask.crop');
if (K.crop) ask();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
