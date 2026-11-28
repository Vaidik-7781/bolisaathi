// The clerk's main screen (Pit Mode): what BoliSaathi says, the slip, actions, the talk button, status.
import { checkRate, formatINR } from '../parser.js';
import { LANGS, cropName, dateLocale, UI, fieldLabel, word } from '../lang.js';
import { cloudSupport, voiceSupport } from '../voice.js';
import { t, applyText } from '../ui-text.js';
import { CROPS, computeDeductions } from '../data.js';
import { esc } from '../copy-view.js';
import { $, allLots, glossOn, lang, mandiName, newFlowWords, S, showDetails, usingCloud } from '../core.js';
import { renderCopy } from './copy.js';
import { renderBahi } from './bahi.js';
import { renderBhav } from './bhav.js';
import { renderBhugtan } from './bhugtan.js';

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

export function renderText() {
  const l = lang();
  applyText(l);
  document.querySelectorAll('[data-field-label]').forEach((el) => { el.textContent = fieldLabel(el.dataset.fieldLabel, l); });
  $('#transcript').dataset.empty = t(l, 'saysHere');
  $('#flowInput').placeholder = t(l, 'flowPlaceholder');
  // The brand in the clerk's own script: बोलीसाथी for Hindi and Marathi, BoliSaathi otherwise.
  const deva = ['hi', 'mr'].includes(l);
  $('.brand-latin').hidden = deva;
  $('.brand-deva').hidden = !deva;
  $('#showEnglishRow').hidden = l === 'en';
  document.documentElement.dir = LANGS[l].dir || 'ltr';
  document.documentElement.lang = l;
}

export function render(opts = {}) {
  renderText();
  renderToday();
  renderSlip(opts);
  renderActions();
  renderPtt();
  renderStatus();
  renderSide();
}

export function renderSays() {
  $('#saysText').textContent = S.says.text;
  $('#saysText').lang = lang();
  $('#saysGloss').textContent = glossOn() ? S.says.gloss : '';
  $('#saysBox').classList.toggle('warn', S.says.warn);
}

export function setTranscript(t) {
  $('#transcript').textContent = t ? `“${t}”` : '';
}

export function renderToday() {
  const lots = allLots();
  const value = lots.reduce((s, l) => s + (l.total || 0), 0);
  const qtl = lots.reduce((s, l) => s + (l.quantity_qtl || 0), 0);
  const flagged = lots.filter((l) => l.status === 'flagged').length;
  const l = lang();
  $('#todayLine').innerHTML = `${esc(t(l, 'today'))}: <strong>${lots.length} ${esc(word(l, 'lots'))}</strong>, ${formatINR(qtl)} ${esc(word(l, 'quintal'))}, <strong>₹${formatINR(value)}</strong>${flagged ? `, ${flagged} ${esc(t(l, 'belowModal'))}` : ''}`;
}

export function fieldValueHtml(field, v) {
  const l = lang();
  if (v == null || v === '') return null;
  if (field === 'crop') return `${esc(cropName(v, l))}${glossOn() ? ` <span class="per" lang="en">${esc(v)}</span>` : ''}`;
  if (field === 'quantity_qtl') return `${formatINR(v)} <span class="per">${esc(word(l, 'quintal'))}</span>`;
  if (field === 'rate_per_quintal') return `₹${formatINR(v)}<span class="per">${esc(t(l, 'perQtl'))}</span>`;
  return esc(v);
}

export function renderSlip({ stamp = false } = {}) {
  const el = $('#slip');
  const l = lang();
  const showing = S.phase === 'saved' && S.lastSaved ? S.lastSaved : S.draft ? { ...S.draft.fields } : null;
  if (!showing) {
    el.className = 'slip is-empty';
    el.innerHTML = `
      <div class="slip-head"><h2 class="slip-title">${esc(t(l, 'parchiWord'))}<small>${esc(t(l, 'draft'))}</small></h2><span class="slip-meta">${esc(mandiName())}</span></div>
      <p class="slip-empty-hint" dir="auto">“${esc(t(l, 'slipExample'))}”</p>
      <p class="slip-notes" lang="${l}">${esc(t(l, 'slipHint'))}</p>`;
    return;
  }
  const saved = S.phase === 'saved';
  const d = S.draft;
  const rows = ['lot_no', 'farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'buyer_name'];
  const rowHtml = rows.map((f) => {
    const html = fieldValueHtml(f, showing[f]);
    const cls = [];
    if (f === 'rate_per_quintal') cls.push('rate');
    if (!html) cls.push('blank');
    if (!saved && d) {
      if (html && (d.conf[f] ?? 1) < 0.7) cls.push('doubt');
      if (d.fixed.has(f) && d.corrections.some((c) => c.startsWith(f))) cls.push('fixed');
      if (S.phase === 'asking' && S.awaiting === f) cls.push('asking');
      if (S.phase === 'choosing' && S.choice?.field === f) cls.push('asking');
    }
    return `<div class="${f === 'rate_per_quintal' ? 'rate-row' : ''}" style="display:contents"><dt>${esc(fieldLabel(f, l))}</dt><dd class="${cls.join(' ')}" dir="auto">${html || '—'}</dd></div>`;
  }).join('');
  const qty = showing.quantity_qtl, rate = showing.rate_per_quintal;
  const total = qty && rate ? Math.round(qty * rate) : null;
  const modal = saved ? S.lastSaved.modal_price : d?.modal?.modal;
  const chk = rate && showing.crop ? checkRate(rate, showing.crop, modal) : { ok: true };
  const flagged = chk.ok && chk.below;
  const ded = total ? (saved ? S.lastSaved.deductions : computeDeductions(total, qty, S.settings.deductions)) : null;
  const time = saved ? new Date(S.lastSaved.created_at).toLocaleTimeString(dateLocale(l), { hour: 'numeric', minute: '2-digit' }) : t(l, 'nowWord');
  const notes = !saved && d ? d.notes.filter(Boolean) : [];
  const srcType = saved ? S.lastSaved.price_source : d?.modal?.source;
  const srcLabel = { live: 'live Agmarknet', import: 'imported Agmarknet file', snapshot: 'Agmarknet, latest snapshot', sample: 'sample price' }[srcType] || 'national median';
  const basis = saved ? null : d?.modal?.basis;
  const modalWhere = basis === 'nearby' ? `at ${esc(d.modal.market)}, the nearest mandi with data,` : basis === 'state' ? `across ${esc(d.modal.market)}` : basis === 'national' ? 'nationally' : 'here';
  const mspVal = saved ? S.lastSaved.msp : d?.modal?.msp;
  const mspYear = saved ? '' : d?.modal?.mspYear;

  el.className = 'slip';
  el.innerHTML = `
    <div class="slip-head">
      <h2 class="slip-title">${esc(t(l, 'parchiWord'))}<small>${esc(t(l, saved ? 'confirmed' : 'draft'))}</small></h2>
      <span class="slip-meta">${esc(mandiName())}<br>${esc(time)}</span>
    </div>
    <dl class="slip-grid">${rowHtml}</dl>
    <div class="slip-total"><span>${esc(word(l, 'total'))}</span><span>${total ? `₹${formatINR(total)}` : ''}</span></div>
    ${ded && (ded.commission || ded.hammali || ded.other) ? `<p class="slip-ded">${esc(t(l, 'dedLine', { c: formatINR(ded.commission), h: formatINR(ded.hammali) }))}${ded.other ? `, ${esc(t(l, 'dedOtherAmt', { o: formatINR(ded.other) }))}` : ''}. <strong>${esc(t(l, 'farmerGets'))} ₹${formatINR(ded.net)}</strong></p>` : ''}
    ${flagged ? `<p class="slip-flag" title="${esc(`Modal price ${modalWhere.replace(/<[^>]+>/g, '')}: ${srcLabel}`)}"><span>${esc(t(l, 'flagModal', { modal: formatINR(chk.modal), pct: chk.pctBelow }))}${showDetails() ? `<span class="sub" lang="en">Modal price ${modalWhere}, ${srcLabel}.</span>` : ''}</span></p>` : ''}
    ${mspVal && rate ? `<p class="slip-msp ${rate < mspVal ? 'below' : ''}">${rate < mspVal ? esc(t(l, 'belowMspLine', { msp: formatINR(mspVal), diff: formatINR(mspVal - rate) })) : `MSP${mspYear ? ` ${esc(mspYear)}` : ''}: ₹${formatINR(mspVal)}`}</p>` : ''}
    ${notes.length ? `<p class="slip-notes">${notes.map(esc).join('. ')}</p>` : ''}
    ${saved ? `<div class="stamp ${flagged ? 'flagged' : ''} ${stamp ? 'stamp-in' : ''}">${esc(t(l, 'confirmed'))}<small>${S.lastSaved.pending ? esc(t(l, 'sealsOnSync')) : `${esc(t(l, 'sealCode'))} ${esc(S.lastSaved.seal?.code || '')}`}</small></div>` : ''}`;
}

export function renderActions() {
  const el = $('#actions');
  const l = lang();
  const again = `<button class="btn ghost" type="button" data-act="restart">${esc(UI.again[l])}</button>`;
  if (S.phase === 'confirming') {
    el.innerHTML = `<button class="btn yes" type="button" data-act="yes">${esc(UI.yes[l])}</button>${again}`;
  } else if (S.phase === 'choosing') {
    const { field, options } = S.choice;
    const fmt = (v) => (field === 'rate_per_quintal' ? `₹${formatINR(v)}` : `${formatINR(v)} q`);
    el.innerHTML = options.map((v, i) => `<button class="btn choice" type="button" data-choice="${i}">${fmt(v)}</button>`).join('') + again;
  } else if (S.phase === 'suggesting') {
    el.innerHTML = `<button class="btn yes" type="button" data-act="sugg-yes">Yes, ₹${formatINR(S.suggestion)}</button><button class="btn ghost" type="button" data-act="sugg-no">No, say again</button>`;
  } else if (S.phase === 'asking' && S.awaiting === 'crop') {
    el.innerHTML = Object.keys(CROPS).map((c) => `<button class="btn ghost small" type="button" data-crop="${c}">${esc(cropName(c, l))}</button>`).join('') + again;
  } else if (S.phase === 'asking') {
    el.innerHTML = again;
  } else if (S.phase === 'saved' && S.lastSaved) {
    el.innerHTML = `<button class="btn solid" type="button" data-act="copy">${esc(t(l, 'showCopy'))}</button><button class="btn ghost" type="button" data-act="play">${esc(t(l, 'playNote'))}</button>`;
  } else el.innerHTML = '';
}

function renderFlowNew() {
  const el = $('#flowNew');
  if (!el) return;
  const n = newFlowWords().length;
  el.hidden = !n;
  el.textContent = n ? `${n} ${t(lang(), 'newNames')}` : '';
}

export function renderPtt() {
  renderFlowNew();
  const mode = S.settings?.input || 'mic';
  const flow = mode === 'flow';
  document.querySelectorAll('.input-mode [data-mode]').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.mode === mode));
    if (b.dataset.mode === 'cloud') {
      const on = S.status.stt?.enabled && cloudSupport;
      b.disabled = !on;
      b.hidden = !on; // not set up on this server: one less choice on the clerk's screen
      b.title = on ? `Server speech: ${(S.status.stt.providers || []).join(', ')}` : 'Server speech key not set (SARVAM_API_KEY or WISPR_API_KEY)';
      b.querySelector('.mode-sub').textContent = on ? (S.status.stt.providers || []).map((x) => (x === 'wispr' ? 'Wispr API' : 'Sarvam')).join(' + ') : t(lang(), 'keyNotSet');
    }
  });
  $('#ptt').hidden = flow;
  $('#meter').hidden = flow;
  $('#flowPad').hidden = !flow;
  $('#typeForm').hidden = flow;
  const btn = $('#ptt');
  const l = lang();
  btn.classList.toggle('listening', S.listening);
  btn.classList.toggle('busy', Boolean(S.phase === 'thinking' || S.cloudBusy));
  btn.disabled = (!voiceSupport.stt && !usingCloud()) || S.demo;
  $('#pttLabel').textContent = S.listening ? UI.listening[l] : (S.phase === 'thinking' || S.cloudBusy) ? UI.thinking[l] : UI.hold[l];
  $('#pttLabel').lang = l;
  $('#pttSub').textContent = S.cloudBusy ? `Sending to ${(S.status.stt?.providers || []).includes('wispr') ? 'Wispr' : 'Sarvam'}…`
    : (!voiceSupport.stt && !usingCloud())
    ? 'This browser has no speech recognition. Switch to Wispr Flow above, or use Chrome or Edge.'
    : S.demo ? t(l, 'demoPlaying')
    : S.listening && S.handsFree ? t(l, 'handsFreeHint')
    : S.listening ? t(l, 'releaseHint')
    : t(l, 'holdHint');
}

export function renderStatus() {
  // Plain words for the clerk: how fresh the prices are, and anything waiting. The technical setup
  // (price source, AI check) is in the tooltip, and on screen only with "show English too".
  const l = lang();
  const ps = S.status.prices || {};
  const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(dateLocale(l), { day: 'numeric', month: 'long' }) : '');
  const tech = [ps.live ? 'Prices: data.gov.in live' : ps.imported ? 'Prices: imported Agmarknet file' : ps.snapshot ? `Prices: Agmarknet, up to ${ps.snapshot.latest_date}` : 'Prices: sample data',
    S.status.ai.enabled ? 'AI check: Gemini' : 'Gemini key not set, on-device parser'];
  const bits = [];
  bits.push(esc(ps.live || ps.imported ? t(l, 'statusLive') : ps.snapshot ? t(l, 'statusPrices', { date: fmtDay(ps.snapshot.latest_date) }) : t(l, 'statusSample')));
  if (S.status.auth?.clerk) bits.push(`<b dir="auto">${esc(S.status.auth.clerk)}</b>`);
  if (S.pending.length) bits.push(`<b>${esc(t(l, 'statusWaiting', { n: S.pending.length }))}</b>`);
  if (!S.online) bits.push(`<b>${esc(t(l, 'statusOffline'))}</b>`);
  if (showDetails() && l !== 'en') bits.push(`<span lang="en">${esc(tech.join('. '))}</span>`);
  if (l === 'en') bits.splice(0, 1, ...tech.map(esc));
  $('#statusLine').innerHTML = bits.join('<br>');
  $('#statusLine').title = tech.join('. ');
  $('#whereMandi').textContent = mandiName();
  $('#whereLang').textContent = LANGS[lang()].name;
  const due = allLots().filter((x) => x.payment?.status !== 'paid').length;
  $('#dueCount').textContent = due ? String(due) : '';
  const banner = $('#banner');
  if (!voiceSupport.stt && S.settings?.input !== 'flow') {
    banner.hidden = false;
    banner.innerHTML = `${esc(t(lang(), 'noSttBanner'))} <button class="btn link" type="button" data-mode-switch="flow">Wispr Flow</button>`;
  } else if (!S.online) {
    banner.hidden = false;
    banner.textContent = t(lang(), 'offline');
  } else if (!banner.dataset.sticky) banner.hidden = true;
}

export function renderSide() {
  document.querySelectorAll('.side-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === S.view)));
  document.querySelectorAll('.side-view').forEach((v) => { v.hidden = v.dataset.view !== S.view; });
  if (S.view === 'copy') renderCopy();
  else if (S.view === 'bhav') renderBhav();
  else if (S.view === 'bhugtan') renderBhugtan();
  else renderBahi();
}


/* ------------------------------------------------------------------ */
/* Number pad fallback                                                 */
/* ------------------------------------------------------------------ */

let npTarget = null;
export const numpadTarget = () => npTarget;
export function openNumpad() {
  const pad = $('#numpad');
  pad.hidden = false;
  $('#npRate').value = S.draft?.fields.rate_per_quintal ?? '';
  $('#npQty').value = S.draft?.fields.quantity_qtl ?? '';
  setNpTarget($('#npRate'));
  pad.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
export function setNpTarget(input) {
  npTarget = input;
  [$('#npRate'), $('#npQty')].forEach((i) => i.classList.toggle('focus', i === input));
}


export function showView(v) {
  S.view = v;
  if (!window.matchMedia('(min-width: 900px)').matches) { showScreen(v); return; }
  renderSide();
}

export function showScreen(s) {
  document.body.dataset.screen = s;
  document.querySelectorAll('.bottom-nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === s));
  if (s !== 'boli') { S.view = s; renderSide(); }
  window.scrollTo({ top: 0 });
}
