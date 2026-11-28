// The farmer's copy of the parchi. Used inside the app and on the shareable /parchi/:id page.
import { say, cropName, dateLocale, LANGS, word } from './lang.js';
import { t } from './ui-text.js';
import { formatINR } from './parser.js';
import { speak, stopSpeaking, hasVoiceFor, playAudio } from './voice.js';
import qrcode from '../vendor/qrcode.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 7h10v10H7z"/></svg>';

export function farmerMessage(lot, lang) {
  return say(lang, 'farmerFull', lot);
}

// Speak the voice note. If the phone has no voice for the language, ask the server to speak it
// (Sarvam, when configured), else fall back to Hindi or English.
export async function playFarmerNote(lot, lang) {
  if (lang !== 'en' && lang !== 'hi' && !hasVoiceFor(LANGS[lang].tts) && !lot.pending && navigator.onLine) {
    try {
      const res = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lot_id: lot.id, lang: LANGS[lang].tts }) });
      const out = await res.json();
      if (out.ok && out.audio) return playAudio(out.audio, out.mime);
    } catch { /* fall back to the phone's own voices */ }
  }
  let l = lang;
  if (!(l === 'hi' || l === 'en' || hasVoiceFor(LANGS[l].tts))) l = ['mr', 'pa', 'ur'].includes(l) && hasVoiceFor('hi-IN') ? 'hi' : 'en';
  return speak(farmerMessage(lot, l), LANGS[l].tts, { rate: 0.9 });
}

export function shareLink(lot, lang) {
  return `${location.origin}/parchi/${encodeURIComponent(lot.id)}?lang=${lang}`;
}

export function verifyLink(lot) {
  return `${location.origin}/verify?id=${encodeURIComponent(lot.id)}&code=${encodeURIComponent(lot.seal?.code || '')}`;
}

export function qrSvg(text) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 3, margin: 2, scalable: true });
}

const payModeName = (mode, lang) => (mode === 'cash' ? t(lang, 'payCash') : mode === 'cheque' ? t(lang, 'payCheque') : (mode || '').toUpperCase());

function dueText(lot, lang = 'en') {
  if (lot.payment?.status === 'paid' || !lot.payment_due_at) return '';
  const left = Date.parse(lot.payment_due_at) - Date.now();
  const when = new Date(lot.payment_due_at).toLocaleString(dateLocale(lang), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  return t(lang, left < 0 ? 'overdueSince' : 'dueBy', { when });
}

// Short text for a farmer with a basic phone: the clerk's phone opens its SMS app with this filled
// in (no gateway needed). Indian scripts take 70 characters per SMS, Latin 160.
export function smsText(lot, lang) {
  const w = (k) => word(lang, k);
  const code = lot.seal?.code || '';
  return `${w('parchi')}: ${lot.farmer_name}, ${w('lot')} ${lot.lot_no}, ${cropName(lot.crop, lang)} ${formatINR(lot.quantity_qtl)} ${w('quintal')}, ₹${formatINR(lot.rate_per_quintal)}/${w('quintal')}, ${w('total')} ₹${formatINR(lot.total)}, ${w('buyer')} ${lot.buyer_name}. ${t(lang, 'sealCode')} ${code} ${location.origin}/verify?code=${code}`;
}
export function smsParts(text) {
  const unicode = /[^\x20-\x7E\n]/.test(text); // ₹ and Indian scripts need Unicode SMS
  const n = [...text].length;
  return unicode ? (n <= 70 ? 1 : Math.ceil(n / 67)) : (n <= 160 ? 1 : Math.ceil(n / 153));
}
export const smsHref = (text) => `sms:?&body=${encodeURIComponent(text)}`;

export function whatsappHref(lot, lang) {
  return `https://wa.me/?text=${encodeURIComponent(`${farmerMessage(lot, lang)}\n${shareLink(lot, lang)}`)}`;
}

export function renderFarmerCopy(lot, lang, { showTranscript = false, complaint = false } = {}) {
  const w = (k) => word(lang, k);
  const when = new Date(lot.created_at).toLocaleString(dateLocale(lang), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  const pct = lot.modal_price ? Math.round((1 - lot.rate_per_quintal / lot.modal_price) * 100) : 0;
  const d = lot.deductions || {};
  const paid = lot.payment?.status === 'paid';
  const dir = LANGS[lang]?.dir || 'ltr';
  return `
  <article class="farmer-copy" lang="${lang}" dir="${dir}" aria-label="Farmer's copy of parchi">
    <header class="fc-head"><h2>${esc(w('parchi'))}</h2><span>#${esc(lot.lot_no)} ${lot.pending ? `<span class="tag pending">${esc(t(lang, 'pendingSend'))}</span>` : ''}</span></header>
    <p class="fc-greet" dir="auto">${esc(lot.farmer_name)}</p>
    <p class="fc-rate">₹${formatINR(lot.rate_per_quintal)} <small>/ ${esc(w('quintal'))}</small></p>
    <!-- Audio first: many farmers would rather hear the parchi than read it. -->
    <button class="fc-play" type="button" data-play="${esc(lot.id)}" data-label="${esc(w('listen'))}" data-stop="${esc(w('stop'))}">${PLAY_ICON}<span>${esc(w('listen'))}</span></button>
    <dl class="fc-lines">
      <dt>${esc(w('crop'))}</dt><dd>${esc(cropName(lot.crop, lang))}</dd>
      <dt>${esc(w('weight'))}</dt><dd>${formatINR(lot.quantity_qtl)} ${esc(w('quintal'))}</dd>
      <dt>${esc(w('buyer'))}</dt><dd dir="auto">${esc(lot.buyer_name)}</dd>
      <dt>${esc(w('lot'))}</dt><dd>${esc(lot.lot_no)}</dd>
      <dt>${esc(w('time'))}</dt><dd>${esc(when)}</dd>
    </dl>
    <div class="fc-total"><span>${esc(w('total'))}</span><span>₹${formatINR(lot.total)}</span></div>
    ${d.net != null && d.net !== lot.total ? `
    <dl class="fc-ded">
      <dt>Commission ${formatINR(d.commission_pct)}%</dt><dd>− ₹${formatINR(d.commission)}</dd>
      <dt>Hammali</dt><dd>− ₹${formatINR(d.hammali)}</dd>
      ${d.other ? `<dt>Other</dt><dd>− ₹${formatINR(d.other)}</dd>` : ''}
    </dl>
    <div class="fc-total fc-net"><span>${esc(w('net'))}</span><span>₹${formatINR(d.net)}</span></div>` : ''}
    <p class="fc-pay ${paid ? 'paid' : 'due'}">${esc(w('payment'))}: <strong>${paid ? `${esc(w('paid'))} (${esc(payModeName(lot.payment.mode, lang))})` : esc(w('pending'))}</strong>${!paid && dueText(lot, lang) ? `<span class="sub">${esc(dueText(lot, lang))}</span>${lot.rule?.payment?.text && lang === 'en' ? `<span class="sub rule-text">${esc(lot.rule.payment.text)}</span>` : ''}` : ''}</p>
    ${lot.buyer_ack?.status === 'accepted' ? `<p class="fc-ack ok">✓ ${esc(t(lang, 'buyerOk'))}${lot.buyer_ack.valid === false ? ' <span class="tag flag">signature does not match</span>' : ''}</p>` : lot.buyer_ack?.status === 'disputed' ? `<p class="fc-ack flag">${esc(t(lang, 'buyerDisputes'))}</p>` : ''}
    ${lot.sample ? `<p class="fc-note"><span class="tag sample">${esc(t(lang, 'sample'))}</span> ${esc(t(lang, 'sampleNote'))}</p>` : ''}
    ${lot.below_msp ? `<p class="fc-flag msp">MSP ₹${formatINR(lot.msp)}. ${esc(w('belowMsp'))}.</p>` : ''}
    ${lot.status === 'flagged' ? `<p class="fc-flag">${esc(w('modal'))} ₹${formatINR(lot.modal_price)}. −${pct}%</p>` : ''}
    ${lot.seal ? `
    <div class="fc-seal">
      <a class="fc-qr" href="${esc(verifyLink(lot))}" aria-label="Verify this parchi">${qrSvg(verifyLink(lot))}</a>
      <div>
        <p class="fc-seal-label">${esc(t(lang, 'sealCode'))}</p>
        <p class="fc-seal-code">${esc(lot.seal.code)}</p>
        <p class="fc-note"><a href="${esc(verifyLink(lot))}">${esc(t(lang, 'scanVerify'))}</a></p>
      </div>
    </div>` : lot.pending ? `<p class="fc-note">${esc(t(lang, 'sealsOnSync'))}</p>` : ''}
    <div class="fc-share">
      <a class="btn ghost" href="${esc(whatsappHref(lot, lang))}" target="_blank" rel="noopener">${esc(t(lang, 'shareWa'))}</a>
      <button class="btn ghost" type="button" data-copy="${esc(shareLink(lot, lang))}">${esc(t(lang, 'copyLink'))}</button>
    </div>
    <p class="fc-note">${esc(t(lang, 'shareNote'))}</p>
    ${complaint ? `
    <section class="fc-complain" aria-label="Report a problem">
      <h3>${esc(w('complain'))}</h3>
      <button class="fc-mic" type="button" id="complainMic"><span>${esc(w('hold'))}</span></button>
      <textarea id="complainText" rows="2" dir="auto" placeholder="…"></textarea>
      <button class="btn solid wide" type="button" id="complainSend">${esc(t(lang, 'send'))}</button>
      <p class="fc-note" id="complainStatus" role="status"></p>
    </section>` : ''}
    ${showTranscript && lot.transcript ? `<p class="fc-transcript" dir="auto">${esc(t(lang, 'heard'))}: “${esc(lot.transcript)}”</p>` : ''}
  </article>`;
}

// Wire play / copy buttons inside a container.
export function bindFarmerCopy(container, getLot, lang, onToast) {
  container.querySelectorAll('[data-play]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (btn.classList.contains('playing')) { stopSpeaking(); return; }
      const lot = getLot(btn.dataset.play);
      if (!lot) return;
      btn.classList.add('playing');
      btn.innerHTML = `${STOP_ICON}<span>${esc(btn.dataset.stop)}</span>`;
      await playFarmerNote(lot, lang);
      btn.classList.remove('playing');
      btn.innerHTML = `${PLAY_ICON}<span>${esc(btn.dataset.label)}</span>`;
    });
  });
  container.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(btn.dataset.copy); onToast?.('Link copied'); }
      catch { onToast?.(btn.dataset.copy); }
    });
  });
}
