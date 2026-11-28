// BoliSaathi app: wiring. Input (mic, server speech, Wispr Flow), demo, events, setup and start-up.
// The voice flow lives in flow.js, the screens in views/, shared state in core.js.
import { t } from './ui-text.js';
import { fuzzyMatch } from './parser.js';
import { say, LANGS } from './lang.js';
import { PushToTalk, MicMeter, CloudRecorder, cloudSupport, stopSpeaking, voiceSupport } from './voice.js';
import { DEFAULT_DEDUCTIONS, MANDIS, ruleFor, transportRate } from './data.js';
import { esc, playFarmerNote } from './copy-view.js';
import { $, allLots, api, download, flowWords, hooks, knownNames, lang, mandi, newFlowWords, rawFetch, S, SETTINGS_DEFAULT, showDetails, sleep, store, sttLang, toast, usingCloud } from './core.js';
import { acceptSuggestion, applyField, closeDay, confirmLot, handleUtterance, loadLots, next, noiseFail, pickChoice, restart, syncPending, tell } from './flow.js';
import { numpadTarget, render, renderPtt, renderSays, renderStatus, setNpTarget, setTranscript, showScreen, showView } from './views/pit.js';
import { renderBahi } from './views/bahi.js';
import { importCsv, loadBhav, renderBhav, runAdvice } from './views/bhav.js';
import { markPaid, renderBhugtan, resolveDispute } from './views/bhugtan.js';

/* ------------------------------------------------------------------ */
/* Wispr Flow mode                                                     */
/* ------------------------------------------------------------------ */
// Wispr Flow types what you say into whatever text box has focus, in many languages.
// In Flow mode BoliSaathi keeps a dictation pad focused and takes the text once Flow
// stops typing for 1.5 s, so the clerk never touches the keyboard.

const FLOW_IDLE_MS = 1500;
let flowTimer = 0, flowTick = 0;

function setInputMode(mode) {
  if (mode === 'cloud' && !(S.status.stt?.enabled && cloudSupport)) { toast('Server speech needs SARVAM_API_KEY or WISPR_API_KEY on the server.'); return; }
  S.settings.input = mode;
  store.set('bs_settings', S.settings);
  renderPtt();
  renderStatus();
  if (mode === 'flow') setTimeout(() => $('#flowInput').focus(), 50);
}

function onFlowInput() {
  clearTimeout(flowTimer);
  cancelAnimationFrame(flowTick);
  const ta = $('#flowInput');
  const text = ta.value.trim();
  const bar = $('#flowBar');
  if (!text) { bar.style.width = '0'; return; }
  if (!S.speechStartAt) markSpeechStart();
  setTranscript(text);
  const started = performance.now();
  const tick = () => {
    const p = Math.min(1, (performance.now() - started) / FLOW_IDLE_MS);
    bar.style.width = `${p * 100}%`;
    if (p < 1) flowTick = requestAnimationFrame(tick);
  };
  tick();
  flowTimer = setTimeout(() => {
    const final = ta.value.trim();
    ta.value = '';
    bar.style.width = '0';
    if (final) { stopSpeaking(); handleUtterance(final, { confidence: 0.95, source: 'flow' }); }
    ta.focus();
  }, FLOW_IDLE_MS);
}

/* ------------------------------------------------------------------ */
/* Demo                                                                */
/* ------------------------------------------------------------------ */

// Rates are set against Indore APMC's real prices (Agmarknet, 25 Nov 2026): wheat 3,675, soybean 7,660.
const DEMO = [
  ['Dheri chaudah, Ramesh Yadav, atharah quintal gehu, chhattis sau pachaas final, Balaji Traders.', 'Haan, sahi hai.'],
  ['Dheri pandrah, Sunita Patidar, barah quintal gehu, pachchis sau final, Shree Ganesh Trading.', 'Haan.'],
  ['Dheri solah, Harpreet Singh, saadhe nau quintal soyabean, chhihattar sau final, Gurdev Singh and Co.', 'Nahi, rate chhihattar sau chaalis.', 'Haan, theek hai.'],
  ['Ramesh Yadav ka payment ho gaya, UPI se.'],
  ['Mere paas chaalis quintal soyabean hai, kahan bechun?'],
];

async function typeOut(text) {
  markSpeechStart();
  const el = $('#transcript');
  for (let i = 1; i <= text.length; i++) {
    if (S.demoAbort) return;
    el.textContent = `“${text.slice(0, i)}”`;
    await sleep(text.length > 40 ? 22 : 45);
  }
}

async function runDemo() {
  if (S.demo) { S.demoAbort = true; stopSpeaking(); return; }
  S.demo = true; S.demoAbort = false;
  $('#demoBtn').setAttribute('aria-pressed', 'true');
  $('#demoBtn').textContent = t(lang(), 'stopDemo');
  S.draft = null; S.phase = 'idle'; S.lastSaved = null;
  render();
  try {
    for (const lines of DEMO) {
      for (const line of lines) {
        if (S.demoAbort) throw new Error('stopped');
        S.listening = true; renderPtt(); animateMeterDemo(true);
        await typeOut(line);
        S.listening = false; renderPtt(); animateMeterDemo(false);
        await sleep(250);
        await handleUtterance(line, { confidence: 0.92, demo: true, duration: 3000 });
        await sleep(700);
      }
      await sleep(900);
    }
  } catch { /* stopped */ }
  S.demo = false; S.demoAbort = false; S.listening = false;
  $('#demoBtn').setAttribute('aria-pressed', 'false');
  $('#demoBtn').textContent = t(lang(), 'demo');
  animateMeterDemo(false);
  render();
}

/* ------------------------------------------------------------------ */
/* Meter                                                               */
/* ------------------------------------------------------------------ */

const BARS = 28;
function buildMeter() {
  $('#meter').innerHTML = Array.from({ length: BARS }, () => '<i></i>').join('');
}
function drawLevel(level) {
  const bars = $('#meter').children;
  $('#meter').classList.toggle('live', level > 0.02);
  for (let i = 0; i < bars.length; i++) {
    const shape = Math.sin((i / (bars.length - 1)) * Math.PI);
    const h = 4 + level * 22 * shape * (0.6 + Math.random() * 0.4);
    bars[i].style.height = `${Math.min(26, h)}px`;
  }
}
let demoMeterTimer = 0;
function animateMeterDemo(on) {
  clearInterval(demoMeterTimer);
  if (on) demoMeterTimer = setInterval(() => drawLevel(0.35 + Math.random() * 0.5), 90);
  else drawLevel(0);
}

/* ------------------------------------------------------------------ */
/* Wiring                                                              */
/* ------------------------------------------------------------------ */


const meter = new MicMeter(drawLevel);
const ptt = new PushToTalk({
  onInterim: (t) => setTranscript(t),
  onState: (s) => { S.listening = s === 'listening'; renderPtt(); },
  onError: (err) => {
    S.listening = false; S.handsFree = false; meter.stop(); renderPtt();
    const banner = $('#banner');
    const flowBtn = ' <button class="btn link" type="button" data-mode-switch="flow">Switch to Wispr Flow</button>';
    const msg = {
      'not-allowed': 'Microphone access is blocked. Allow the microphone from the address bar, or type below.',
      'service-not-allowed': 'Microphone access is blocked. Allow the microphone from the address bar, or type below.',
      network: `The browser's speech service could not be reached.${flowBtn} works without it.`,
      'audio-capture': 'No microphone was found. Plug one in, or type below.',
      'language-not-supported': `This browser can't recognise ${LANGS[lang()].label} speech.${flowBtn} to dictate in ${LANGS[lang()].label}.`,
    }[err];
    if (msg) { banner.hidden = false; banner.dataset.sticky = '1'; banner.innerHTML = msg; }
  },
  onFinal: async (result, { duration }) => {
    meter.stop();
    S.listening = false; S.handsFree = false;
    renderPtt();
    if (!result.transcript) return noiseFail();
    if (duration < 1000 && (S.phase === 'idle' || S.phase === 'saved') && result.transcript.split(/\s+/).length < 3) return noiseFail();
    await handleUtterance(result.transcript, { confidence: result.confidence, alternatives: result.alternatives, duration });
  },
});

let downAt = 0;

const recorder = () => (usingCloud() ? cloud : ptt);

function markSpeechStart() {
  // The clock for "speak to parchi" starts when a new boli begins, not on replies.
  if (S.phase === 'idle' || S.phase === 'saved') S.speechStartAt = Date.now();
}

async function pttDown() {
  if (S.demo || S.settings.input === 'flow' || S.cloudBusy) return;
  if (!usingCloud() && !voiceSupport.stt) return;
  stopSpeaking();
  if (S.listening) { recorder().stop(); return; }
  downAt = performance.now();
  $('#banner').dataset.sticky = '';
  markSpeechStart();
  const started = usingCloud() ? await cloud.start() : ptt.start(sttLang());
  if (started) {
    S.listening = true;
    meter.start();
    renderPtt();
  }
}
function pttUp() {
  if (!S.listening || S.handsFree) return;
  if (performance.now() - downAt < 350) { S.handsFree = true; renderPtt(); return; }
  recorder().stop();
}

// Server speech (Sarvam / Wispr API): record, send 16 kHz WAV, then the same flow as the mic.
const cloud = new CloudRecorder({
  onState: (st) => {
    S.listening = st === 'listening';
    S.cloudBusy = st === 'processing';
    if (st !== 'listening') meter.stop();
    renderPtt();
  },
  onError: (err) => {
    S.listening = false; S.cloudBusy = false; S.handsFree = false; meter.stop(); renderPtt();
    toast(err === 'not-allowed' ? 'Microphone access is blocked. Allow it from the address bar.' : 'Could not record audio. Try the phone mic or Wispr Flow.');
  },
  onResult: async (wav, { duration }) => {
    S.handsFree = false;
    if (wav.seconds < 0.6) { S.cloudBusy = false; renderPtt(); return noiseFail(); }
    try {
      const out = await api('/api/stt', { method: 'POST', body: JSON.stringify({ audio: wav.base64, lang: sttLang() }) });
      S.cloudBusy = false; renderPtt();
      if (!out.ok) {
        toast(out.reason === 'key_not_set' ? 'Server speech key not set. Using the phone mic.' : `Speech service: ${out.message || out.reason}`);
        if (out.reason === 'key_not_set') setInputMode('mic');
        return;
      }
      if (!out.text) return noiseFail();
      await handleUtterance(out.text, { confidence: 0.9, duration, source: 'cloud' });
    } catch (e) {
      S.cloudBusy = false; renderPtt();
      toast(`Speech service unreachable: ${e.message}`);
    }
  },
});

function bindEvents() {
  const btn = $('#ptt');
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.setPointerCapture?.(e.pointerId); pttDown(); });
  btn.addEventListener('pointerup', pttUp);
  btn.addEventListener('pointercancel', pttUp);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); pttDown(); } });
  btn.addEventListener('keyup', (e) => { if (e.key === 'Enter') pttUp(); });

  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat) return;
    if (e.target.closest('input, textarea, select, dialog, button')) return;
    e.preventDefault();
    pttDown();
  });
  document.addEventListener('keyup', (e) => {
    if (e.code !== 'Space' || e.target.closest('input, textarea, select, dialog, button')) return;
    pttUp();
  });

  $('#typeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#typeInput').value.trim();
    if (!v) return;
    $('#typeInput').value = '';
    stopSpeaking();
    handleUtterance(v, { confidence: 0.95, source: 'typed' });
  });

  document.querySelectorAll('.input-mode [data-mode]').forEach((b) => b.addEventListener('click', () => setInputMode(b.dataset.mode)));
  document.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-mode-switch]');
    if (sw) { $('#banner').dataset.sticky = ''; $('#banner').hidden = true; setInputMode(sw.dataset.modeSwitch); }
  });
  $('#flowInput').addEventListener('input', onFlowInput);
  $('#flowInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); clearTimeout(flowTimer); const v = e.target.value.trim(); e.target.value = ''; $('#flowBar').style.width = '0'; if (v) handleUtterance(v, { confidence: 0.95, source: 'flow' }); }
  });

  $('#actions').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    stopSpeaking();
    if (b.dataset.act === 'yes') confirmLot();
    else if (b.dataset.act === 'restart') restart();
    else if (b.dataset.act === 'sugg-yes') acceptSuggestion(true);
    else if (b.dataset.act === 'sugg-no') acceptSuggestion(false);
    else if (b.dataset.act === 'copy') showView('copy');
    else if (b.dataset.act === 'play' && S.lastSaved) playFarmerNote(S.lastSaved, lang());
    else if (b.dataset.choice != null) pickChoice(S.choice.options[+b.dataset.choice]);
    else if (b.dataset.crop) { applyField('crop', b.dataset.crop); next(); }
  });

  // Number pad
  const keys = ['1', '2', '3', '⌫', '4', '5', '6', '.', '7', '8', '9', '0'];
  $('#npKeys').innerHTML = keys.map((k) => `<button type="button" data-k="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`).join('');
  $('#npKeys').addEventListener('click', (e) => {
    const k = e.target.closest('button')?.dataset.k;
    const target = numpadTarget();
    if (!k || !target) return;
    target.value = k === '⌫' ? target.value.slice(0, -1) : target.value + k;
  });
  [$('#npRate'), $('#npQty')].forEach((i) => i.addEventListener('focus', () => setNpTarget(i)));
  $('#npClose').addEventListener('click', () => { $('#numpad').hidden = true; S.failures = 0; });
  $('#numpad').addEventListener('submit', (e) => {
    e.preventDefault();
    const rate = parseFloat($('#npRate').value), qty = parseFloat($('#npQty').value);
    if (!S.draft) {
      S.draft = { fields: {}, conf: {}, alts: {}, notes: ['Numbers entered by hand'], transcript: '', corrections: [], fixed: new Set(), rateChecked: false, source: 'typed', modal: null };
      S.lastSaved = null;
    }
    if (rate > 0) applyField('rate_per_quintal', rate);
    if (qty > 0) applyField('quantity_qtl', qty);
    $('#numpad').hidden = true;
    S.failures = 0;
    next();
  });

  // Side panel
  document.querySelectorAll('.side-tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.view)));
  document.querySelectorAll('.bottom-nav button').forEach((b) => b.addEventListener('click', () => showScreen(b.dataset.go)));

  $('#paneSide').addEventListener('click', async (e) => {
    const open = e.target.closest('[data-open]');
    if (open) { e.preventDefault(); S.copyLot = allLots().find((l) => l.id === open.dataset.open); showView('copy'); return; }
    const f = e.target.closest('[data-filter]');
    if (f) { S.filter = f.dataset.filter; renderBahi(); return; }
    const bh = e.target.closest('[data-bhav]');
    if (bh) { loadBhav(bh.dataset.bhav); return; }
    const pay = e.target.closest('[data-pay]');
    if (pay) { markPaid(pay.dataset.pay, pay.dataset.mode); return; }
    const rs = e.target.closest('[data-resolve]');
    if (rs) { resolveDispute(rs.dataset.resolve); return; }
    if (e.target.id === 'clearImport') { await rawFetch('/api/prices/import', { method: 'DELETE' }); S.status = await api('/api/status'); S.modalCache = {}; loadBhav(); return; }
    if (e.target.id === 'searchMic') return voiceSearch();
    if (e.target.id === 'bhavAll') { S.bhavAll = !S.bhavAll; renderBhav(); return; }
    if (e.target.id === 'csvBtn') return download('/api/export.csv', `bolisaathi-${new Date().toISOString().slice(0, 10)}.csv`);
    if (e.target.id === 'closeDayBtn') return closeDay();
    if (e.target.id === 'backupBtn') return download('/api/backup', `bolisaathi-backup-${new Date().toISOString().slice(0, 10)}.json`, 'Backup downloaded. Keep it with your SEAL_SECRET; restore with scripts/restore.js.');
    const cp = e.target.closest('.clerk-extras [data-copy]');
    if (cp) { navigator.clipboard?.writeText(cp.dataset.copy).then(() => toast('Buyer link copied'), () => toast(cp.dataset.copy)); return; }
    if (e.target.id === 'resetBtn') {
      if (!S.resetArmed) { S.resetArmed = true; renderBahi(); setTimeout(() => { S.resetArmed = false; if (S.view === 'bahi') renderBahi(); }, 4000); return; }
      S.resetArmed = false;
      const r = await rawFetch('/api/reset', { method: 'POST' }).catch(() => null);
      if (!r || !r.ok) { toast('Reset is turned off on this server.'); return; }
      S.pending = []; store.set('bs_pending', []);
      await loadLots();
      S.copyLot = null; S.lastSaved = null; S.draft = null; S.phase = 'idle';
      render();
      toast('Sample data restored');
    }
  });
  $('#paneSide').addEventListener('change', (e) => { if (e.target.id === 'csvInput') importCsv(e.target.files[0]); });
  $('#paneSide').addEventListener('submit', async (e) => {
    if (e.target.id !== 'adviceForm') return;
    e.preventDefault();
    S.adviceQty = parseFloat($('#adviceQty').value) || 10;
    const fare = parseFloat($('#adviceFare').value), load = parseFloat($('#adviceLoad').value);
    if (Number.isFinite(fare) && fare >= 0 && Number.isFinite(load) && load > 0) {
      S.settings.vehicle = { fare_per_km: fare, load_qtl: load };
      S.settings.transport = transportRate(fare, load);
      store.set('bs_settings', S.settings);
    }
    await runAdvice();
    if (S.advice) tell(['advice', S.advice]);
  });
  $('#viewBahi').addEventListener('input', (e) => {
    if (e.target.id !== 'searchInput') return;
    S.search = e.target.value;
    const pos = e.target.selectionStart;
    renderBahi();
    const inp = $('#searchInput'); inp.focus(); inp.setSelectionRange(pos, pos);
  });

  $('#wisprDict').addEventListener('click', refreshFlowWords);
  $('#demoBtn').addEventListener('click', runDemo);
  $('#setupBtn').addEventListener('click', openSetup);
  $('#setupForm').addEventListener('submit', saveSetup);
  $('#mandiSelect').addEventListener('change', (e) => {
    const m = MANDIS.find((x) => x.id === e.target.value);
    const radio = m && document.querySelector(`#langChoices input[value="${m.lang}"]`);
    if (radio) radio.checked = true;
    $('#marketInput').value = '';
    fillMarkets('');
    fillRuleNote();
    // Verified states put commission on the buyer: reset the farmer's commission to that state's figure.
    if (m) $('#dedCommission').value = ruleFor(m.state).commission.pct;
  });
  let marketTimer = 0;
  $('#marketInput').addEventListener('input', (e) => { clearTimeout(marketTimer); marketTimer = setTimeout(() => fillMarkets(e.target.value), 150); });

  window.addEventListener('online', () => { S.online = true; renderStatus(); syncPending(); });
  window.addEventListener('offline', () => { S.online = false; renderStatus(); });
  setInterval(syncPending, 15000);
  setInterval(async () => { try { S.disputes = (await api('/api/disputes')).disputes; if (S.view === 'bhugtan') renderBhugtan(); renderStatus(); } catch { /* offline */ } }, 20000);
}



// Voice search in the ledger: say a farmer's name.
const searchPtt = new PushToTalk({
  onInterim: (t) => { S.search = t; },
  onState: (s) => { S.searchListening = s === 'listening'; renderBahi(); },
  onError: () => { S.searchListening = false; renderBahi(); },
  onFinal: (r) => {
    S.searchListening = false;
    const m = fuzzyMatch(r.transcript, knownNames().knownFarmers);
    S.search = m ? m.name : r.transcript;
    renderBahi();
  },
});
function voiceSearch() {
  if (S.searchListening) { searchPtt.stop(); return; }
  stopSpeaking();
  searchPtt.start(sttLang());
  setTimeout(() => searchPtt.stop(), 3500);
}

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */

function openSetup() {
  const s = S.settings || SETTINGS_DEFAULT;
  const states = [...new Set(MANDIS.map((m) => m.state))];
  $('#mandiSelect').innerHTML = states.map((st) => `<optgroup label="${esc(st)}">${MANDIS.filter((m) => m.state === st).map((m) => `<option value="${m.id}" ${m.id === s.mandi ? 'selected' : ''}>${esc(m.name)}, ${esc(m.district)}</option>`).join('')}</optgroup>`).join('');
  $('#langChoices').innerHTML = Object.entries(LANGS).map(([k, v]) => `<label><input type="radio" name="lang" value="${k}" ${k === s.lang ? 'checked' : ''}><span lang="${k}">${esc(v.name)}</span></label>`).join('');
  $('#dedCommission').value = s.deductions.commission_pct;
  $('#dedHammali').value = s.deductions.hammali_per_qtl;
  $('#dedOther').value = s.deductions.other_per_qtl;
  $('#clerkInput').value = s.clerk || '';
  $('#firmInput').value = s.firm || '';
  $('#licenceInput').value = s.licence || '';
  $('#englishInput').checked = Boolean(s.english);
  $('#marketInput').value = s.market || '';
  fillMarkets('');
  fillRuleNote();
  $('#setup').showModal();
}

function fillRuleNote() {
  const m = MANDIS.find((x) => x.id === $('#mandiSelect').value) || mandi();
  const r = ruleFor(m.state);
  $('#ruleNote').hidden = !showDetails(); // the state rule text is in English
  $('#ruleNote').innerHTML = `<strong>${esc(m.state)}:</strong> ${esc(r.commission.text)}${r.commission.source ? ` <a href="${esc(r.commission.source)}" target="_blank" rel="noopener">Source</a>` : ''}<br><strong>Payment:</strong> ${esc(r.payment.text)}`;
}

async function fillMarkets(q) {
  const m = MANDIS.find((x) => x.id === $('#mandiSelect').value) || mandi();
  try {
    const out = await api(`/api/markets?state=${encodeURIComponent(m.state === 'Kerala' ? 'Keralam' : m.state)}&q=${encodeURIComponent(q)}`);
    $('#marketList').innerHTML = out.markets.map((x) => `<option value="${esc(x.name)}">${esc(x.district)}, ${esc(x.category)}</option>`).join('');
  } catch { /* offline */ }
}

function saveSetup() {
  const f = new FormData($('#setupForm'));
  const numOr = (v, d) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : d);
  S.settings = {
    ...(S.settings || SETTINGS_DEFAULT),
    mandi: $('#mandiSelect').value || 'indore',
    market: $('#marketInput').value.trim(),
    lang: f.get('lang') || 'hi',
    clerk: $('#clerkInput').value.trim(),
    firm: $('#firmInput').value.trim().slice(0, 80),
    licence: $('#licenceInput').value.trim().slice(0, 40),
    english: $('#englishInput').checked,
    deductions: {
      commission_pct: numOr($('#dedCommission').value, DEFAULT_DEDUCTIONS.commission_pct),
      hammali_per_qtl: numOr($('#dedHammali').value, DEFAULT_DEDUCTIONS.hammali_per_qtl),
      other_per_qtl: numOr($('#dedOther').value, DEFAULT_DEDUCTIONS.other_per_qtl),
    },
  };
  store.set('bs_settings', S.settings);
  document.documentElement.lang = S.settings.lang;
  S.modalCache = {};
  S.bhav = null;
  S.advice = null;
  const crops = mandi().crops;
  if (!crops.includes(S.bhavCrop)) S.bhavCrop = crops[0];
  render();
  tell(['ready']);
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */

// After the PIN is accepted, load what the locked requests couldn't.
let reloading = false;
async function unlocked() {
  if (reloading) return;
  reloading = true;
  try {
    S.status = await api('/api/status');
    await loadLots();
    render();
  } catch { /* stays as it was */ } finally { reloading = false; }
}

// One tap after each day: download the full word list for Wispr Flow's dictionary, and copy just
// the new names (today's new buyers and farmers) so they can be pasted straight into Flow.
async function refreshFlowWords() {
  const fresh = newFlowWords();
  await download('/api/wispr/dictionary.txt', 'bolisaathi-wispr-dictionary.txt');
  store.set('bs_flow_words', flowWords());
  if (fresh.length && navigator.clipboard) {
    try { await navigator.clipboard.writeText(fresh.join('\n')); } catch { /* clipboard not allowed */ }
  }
  toast(fresh.length ? `${t(lang(), 'flowCopied')}: ${fresh.slice(0, 4).join(', ')}${fresh.length > 4 ? '…' : ''}` : t(lang(), 'flowNoNew'));
  renderPtt();
}

async function init() {
  hooks.onUnlock = unlocked;
  buildMeter();
  bindEvents();
  document.body.dataset.screen = 'boli';
  try { S.status = await api('/api/status'); } catch { /* offline start */ }
  await loadLots();
  if (!S.settings) {
    // First visit: start in the browser's own Indian language if it has one, otherwise English, so
    // nobody meets a screen they can't read. The setup dialog that opens next lets them pick any of 13.
    const first = (navigator.languages || [navigator.language || '']).map((x) => String(x).slice(0, 2).toLowerCase()).find((x) => LANGS[x] && x !== 'en');
    S.settings = { ...SETTINGS_DEFAULT, lang: first || 'en' };
    render();
    openSetup();
  } else {
    document.documentElement.lang = lang();
    if (!mandi().crops.includes(S.bhavCrop)) S.bhavCrop = mandi().crops[0];
    render();
  }
  const l = lang();
  S.says = { text: say(l, 'ready'), gloss: l === 'en' ? '' : say('en', 'ready'), warn: false };
  renderSays();
  syncPending();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  window.__bolisaathi = { S, handleUtterance, setInputMode }; // handy for debugging and tests
}

init();
