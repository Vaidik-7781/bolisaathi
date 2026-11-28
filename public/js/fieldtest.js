// Field test: real speech through this phone's recogniser, scored field by field.
// Results stay on this phone (localStorage) until downloaded. No audio is kept.
import { extractFields, nameKey, similarity, normRoman, levenshtein } from './parser.js';
import { LANGS } from './lang.js';
import { CROPS, KNOWN_BUYERS, KNOWN_FARMERS } from './data.js';
import { PushToTalk, voiceSupport } from './voice.js';
import { esc } from './copy-view.js';

const $ = (s) => document.querySelector(s);
const FIELDS = ['lot_no', 'farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'buyer_name'];
const KEY = 'bs_fieldtest';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const save = (r) => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode: kept in memory */ } };

let results = load();
let prompts = [];
let current = 0;
let lastHeard = null;

const nameOk = (got, want) => got != null && (got === want || similarity(nameKey(got), nameKey(want)) >= 0.85);
const fieldOk = (f, got, want) => (f === 'farmer_name' || f === 'buyer_name' ? nameOk(got, want) : Number.isFinite(Number(want)) && f !== 'crop' ? Number(got) === Number(want) : got === want);

// Share of the spoken words the recogniser got right (word-level edit distance on loose Roman keys).
function wordAccuracy(said, heard) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[,.।]/g, ' ').split(/\s+/).filter(Boolean).map((w) => (/[a-z]/.test(w) ? normRoman(w) : w));
  const a = norm(said), b = norm(heard);
  if (!a.length) return null;
  const d = levenshtein(a, b);
  return Math.max(0, Math.round((1 - d / a.length) * 1000) / 10);
}

function score(expect, heardText, mode) {
  const r = extractFields(heardText, { knownBuyers: KNOWN_BUYERS, knownFarmers: KNOWN_FARMERS });
  const fields = {};
  for (const f of FIELDS) if (expect[f] != null && expect[f] !== '') fields[f] = { want: expect[f], got: r.fields[f] ?? null, ok: fieldOk(f, r.fields[f], expect[f]) };
  return {
    at: new Date().toISOString(), mode,
    speaker: $('#ftSpeaker').value.trim().slice(0, 12), lang: LANGS[$('#ftLang').value].stt, noise: $('#ftNoise').value, input: $('#ftInput').value,
    prompt: mode === 'prompt' ? prompts[current]?.text : null, heard: heardText,
    words_right_pct: mode === 'prompt' ? wordAccuracy(prompts[current]?.text, heardText) : null,
    fields, all_right: Object.values(fields).every((x) => x.ok),
  };
}

function showResult(r) {
  $('#ftResult').innerHTML = `
    <div class="verdict ${r.all_right ? 'good' : 'bad'}"><h2>${r.all_right ? 'All fields right' : 'Some fields wrong'}</h2>
    ${r.words_right_pct != null ? `<p>Recogniser got ${r.words_right_pct}% of the words.</p>` : ''}
    <table class="ledger"><tbody>${Object.entries(r.fields).map(([f, x]) => `<tr><th>${esc(f)}</th><td>${x.ok ? '✓' : '✗'}</td><td dir="auto">${esc(x.got ?? '—')}</td><td dir="auto">${x.ok ? '' : `wanted ${esc(x.want)}`}</td></tr>`).join('')}</tbody></table></div>`;
}

// One row per input (browser mic, Wispr Flow): the comparison the field test is for.
function rowFor(name, rs) {
  const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '—');
  let names = 0, namesN = 0, rate = 0, rateN = 0, f = 0, fN = 0;
  for (const r of rs) for (const [k, x] of Object.entries(r.fields)) {
    fN++; if (x.ok) f++;
    if (k === 'farmer_name' || k === 'buyer_name') { namesN++; if (x.ok) names++; }
    if (k === 'rate_per_quintal') { rateN++; if (x.ok) rate++; }
  }
  const wr = rs.map((r) => r.words_right_pct).filter((x) => x != null);
  return `<tr><th>${esc(name)}</th><td class="num">${rs.length}</td><td class="num"><strong>${pct(rs.filter((r) => r.all_right).length, rs.length)}</strong></td><td class="num">${pct(f, fN)}</td><td class="num">${pct(names, namesN)}</td><td class="num">${pct(rate, rateN)}</td><td class="num">${wr.length ? `${Math.round(wr.reduce((a, b) => a + b, 0) / wr.length * 10) / 10}%` : '—'}</td></tr>`;
}

function summary() {
  const n = results.length;
  if (!n) { $('#ftSummary').innerHTML = '<p class="fc-note">No results yet.</p>'; return; }
  const byInput = ['mic', 'flow'].map((k) => [k, results.filter((r) => (r.input || 'mic') === k)]).filter(([, rs]) => rs.length);
  const compare = `<table class="ledger ft-compare"><caption>Browser mic vs Wispr Flow</caption>
    <thead><tr><th>Input</th><th class="num">Bolis</th><th class="num">Every field right</th><th class="num">Fields right</th><th class="num">Names right</th><th class="num">Rate right</th><th class="num">Words heard right</th></tr></thead>
    <tbody>${byInput.map(([k, rs]) => rowFor(k === 'flow' ? 'Wispr Flow' : 'Browser mic', rs)).join('')}</tbody></table>`;
  const all = results.filter((r) => r.all_right).length;
  let fOk = 0, fN = 0, rateOk = 0, rateN = 0;
  for (const r of results) for (const [f, x] of Object.entries(r.fields)) { fN++; if (x.ok) fOk++; if (f === 'rate_per_quintal') { rateN++; if (x.ok) rateOk++; } }
  const wr = results.map((r) => r.words_right_pct).filter((x) => x != null);
  const speakers = new Set(results.map((r) => r.speaker)).size;
  const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '—');
  $('#ftSummary').innerHTML = `<table class="ledger"><tbody>
    <tr><th>Bolis spoken</th><td>${n} by ${speakers} speaker${speakers === 1 ? '' : 's'}</td></tr>
    <tr><th>Every field right</th><td><strong>${pct(all, n)}</strong></td></tr>
    <tr><th>Fields right</th><td>${pct(fOk, fN)}</td></tr>
    <tr><th>Rate right</th><td>${pct(rateOk, rateN)}</td></tr>
    <tr><th>Words the recogniser got right</th><td>${wr.length ? `${Math.round(wr.reduce((s, x) => s + x, 0) / wr.length * 10) / 10}%` : '—'}</td></tr>
  </tbody></table>${compare}<p class="fc-note">These are first-hearing numbers, before read-back. In the app every rate and weight is read back and can be corrected before sealing.</p>`;
}

function showPrompt() {
  const free = document.querySelector('input[name="ftMode"]:checked').value === 'free';
  $('#ftPrompt').textContent = free ? 'Say any boli the way you would in the yard.' : (prompts[current]?.text || 'No prompts loaded.');
  $('#ftTruth').hidden = true;
  $('#ftHeard').textContent = '';
  $('#ftResult').innerHTML = '';
  lastHeard = null;
}

function download(name, text, type) {
  const href = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}

function takeText(text) {
  if (!text) { $('#ftHeard').textContent = 'Nothing heard. Try again, closer to the phone.'; return; }
  $('#ftHeard').textContent = `“${text}”`;
  lastHeard = text;
  const free = document.querySelector('input[name="ftMode"]:checked').value === 'free';
  if (free) { $('#ftTruth').hidden = false; return; }
  if (!$('#ftSpeaker').value.trim()) { $('#ftResult').innerHTML = '<p class="verdict bad">Enter the speaker\'s initials first.</p>'; return; }
  const res = score(prompts[current].expect, text, 'prompt');
  results.push(res); save(results); showResult(res); summary();
}

const ptt = new PushToTalk({
  onInterim: (t) => { $('#ftHeard').textContent = t; },
  onFinal: (r) => {
    $('#ftPtt').classList.remove('listening');
    takeText((r?.transcript || '').trim());
  },
  onError: (e) => { $('#ftHeard').textContent = `Recogniser error: ${e}`; $('#ftPtt').classList.remove('listening'); },
  onState: () => {},
});

function init() {
  $('#ftLang').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === 'hi' ? 'selected' : ''}>${esc(v.name)} (${esc(v.stt)})</option>`).join('');
  $('#ftCrop').innerHTML = Object.keys(CROPS).map((c) => `<option>${c}</option>`).join('');
  if (!voiceSupport.stt) { $('#ftPtt').disabled = true; $('#ftSub').textContent = 'This browser has no speech recognition. Use Chrome on Android.'; }
  const start = (e) => { e.preventDefault(); $('#ftPtt').classList.add('listening'); ptt.start(LANGS[$('#ftLang').value].stt); };
  const stop = () => ptt.stop();
  $('#ftPtt').addEventListener('pointerdown', start);
  $('#ftPtt').addEventListener('pointerup', stop);
  $('#ftPtt').addEventListener('pointerleave', () => { if (ptt.active) stop(); });
  $('#ftNext').addEventListener('click', () => { current = (current + 1) % Math.max(1, prompts.length); showPrompt(); });
  // Wispr Flow: it types into the box; score 1.5 s after it stops.
  const setInput = () => {
    const flow = $('#ftInput').value === 'flow';
    $('#ftFlowPad').hidden = !flow;
    $('#ftPtt').hidden = flow;
    if (flow) $('#ftFlow').focus();
  };
  $('#ftInput').addEventListener('change', setInput);
  let flowTimer = 0;
  $('#ftFlow').addEventListener('input', () => {
    clearTimeout(flowTimer);
    flowTimer = setTimeout(() => {
      const text = $('#ftFlow').value.trim();
      $('#ftFlow').value = '';
      if (text) { $('#ftHeard').textContent = `“${text}”`; takeText(text); }
    }, 1500);
  });
  document.querySelectorAll('input[name="ftMode"]').forEach((r) => r.addEventListener('change', showPrompt));
  $('#ftTruth').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!lastHeard) return;
    const f = Object.fromEntries(new FormData(e.target));
    const expect = {
      lot_no: f.lot_no ? Number(f.lot_no) : null, farmer_name: f.farmer_name.trim(), crop: f.crop,
      quantity_qtl: Number(f.quantity_qtl), rate_per_quintal: Number(f.rate_per_quintal), buyer_name: f.buyer_name.trim(),
    };
    const res = score(expect, lastHeard, 'free');
    results.push(res); save(results); showResult(res); summary();
    e.target.reset(); e.target.hidden = true;
  });
  $('#ftJson').addEventListener('click', () => download(`bolisaathi-fieldtest-${Date.now()}.json`, JSON.stringify({ app: 'BoliSaathi', device: navigator.userAgent, results }, null, 1), 'application/json'));
  $('#ftCsv').addEventListener('click', () => {
    const rows = results.map((r) => [r.at, r.speaker, r.lang, r.noise, r.mode, r.all_right, r.words_right_pct ?? '', ...FIELDS.map((f) => (r.fields[f] ? (r.fields[f].ok ? 1 : 0) : '')), JSON.stringify(r.prompt || ''), JSON.stringify(r.heard)].join(','));
    download('bolisaathi-fieldtest.csv', `at,speaker,lang,noise,mode,all_right,words_right_pct,${FIELDS.join(',')},prompt,heard\n${rows.join('\n')}\n`, 'text/csv');
  });
  $('#ftClear').addEventListener('click', () => { if (confirmClear()) { results = []; save(results); summary(); } });
  fetch('/fieldtest-prompts.json').then((r) => r.json()).then((d) => { prompts = d.prompts; showPrompt(); }).catch(() => showPrompt());
  summary();
}

// No browser confirm dialog: a second tap within 4 seconds clears.
let armed = 0;
function confirmClear() {
  if (Date.now() - armed < 4000) return true;
  armed = Date.now();
  $('#ftClear').textContent = 'Tap again to clear';
  setTimeout(() => { $('#ftClear').textContent = 'Clear results on this phone'; }, 4000);
  return false;
}

init();
