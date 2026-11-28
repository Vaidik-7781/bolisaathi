// The buyer's side: accept the lot (or dispute it) from their own phone, in their language. The
// link carries a private token that only the buyer was shown, as a QR on the clerk's screen.
import { formatINR } from './parser.js';
import { cropName, dateLocale, word } from './lang.js';
import { t } from './ui-text.js';
import { esc } from './copy-view.js';
import { pageLang, applyPageLang, languagePicker } from './page-lang.js';

const $ = (s) => document.querySelector(s);
const id = decodeURIComponent(location.pathname.split('/').pop() || '');
const token = new URLSearchParams(location.search).get('t') || '';
let lang = pageLang();
let lot = null;
let status = '';

function chrome() {
  applyPageLang(lang);
  $('#bTitle').textContent = t(lang, 'bTitle');
  $('#bIntro').textContent = t(lang, 'bIntro');
  $('#bAccept').textContent = t(lang, 'bAccept');
  $('#bWrong').textContent = t(lang, 'bWrong');
  $('#bDispute').textContent = t(lang, 'bDispute');
  $('#bVerify').textContent = t(lang, 'verifyLink');
  $('#bStatus').textContent = status ? t(lang, status) : '';
  languagePicker($('#langPick'), lang, (l) => { lang = l; chrome(); if (lot) show(lot); });
}

function show(l) {
  lot = l;
  const ack = l.buyer_ack || { status: 'pending' };
  const w = (k) => word(lang, k);
  const when = l.payment_due_at ? new Date(l.payment_due_at).toLocaleString(dateLocale(lang), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '—';
  $('#bLot').innerHTML = `
    <div class="verdict ${ack.status === 'accepted' ? 'good' : ack.status === 'disputed' ? 'bad' : ''}">
      <h2>${esc(t(lang, ack.status === 'accepted' ? 'bAccepted' : ack.status === 'disputed' ? 'bDisputed' : 'bConfirm'))}</h2>
      <dl class="fc-lines">
        <dt>${esc(w('lot'))}</dt><dd>${esc(l.lot_no)}</dd>
        <dt>${esc(w('farmer'))}</dt><dd dir="auto">${esc(l.farmer_name)}</dd>
        <dt>${esc(w('crop'))}</dt><dd>${esc(cropName(l.crop, lang))}</dd>
        <dt>${esc(w('weight'))}</dt><dd>${formatINR(l.quantity_qtl)} ${esc(w('quintal'))}</dd>
        <dt>${esc(w('rate'))}</dt><dd><strong>₹${formatINR(l.rate_per_quintal)}</strong> / ${esc(w('quintal'))}</dd>
        <dt>${esc(w('total'))}</dt><dd><strong>₹${formatINR(l.total)}</strong></dd>
        <dt>${esc(w('buyer'))}</dt><dd dir="auto">${esc(l.buyer_name)}</dd>
        <dt>${esc(t(lang, 'paymentDue'))}</dt><dd>${esc(when)}${l.rule?.payment?.text && lang === 'en' ? `<br><small>${esc(l.rule.payment.text)}</small>` : ''}</dd>
        <dt>${esc(t(lang, 'sealCode'))}</dt><dd>${esc(l.seal?.code || '')}</dd>
      </dl>
    </div>`;
  $('#bActions').hidden = ack.status === 'accepted';
}

function fail(message) {
  $('#bLot').innerHTML = `<div class="verdict bad"><h2>${esc(t(lang, 'notFound'))}</h2><p>${esc(message)}</p></div>`;
}

async function load() {
  if (!id || !token) return fail(t(lang, 'bBadLink'));
  try {
    const res = await fetch(`/api/buyer/${encodeURIComponent(id)}?t=${encodeURIComponent(token)}`);
    if (!res.ok) return fail(res.status === 429 ? t(lang, 'pinLocked') : t(lang, 'bBadLink'));
    show(await res.json());
  } catch { fail(t(lang, 'offline')); }
}

async function act(action) {
  const note = $('#bNote').value.trim();
  if (action === 'dispute' && !note) { status = 'bSayWhat'; chrome(); $('#bNote').focus(); return; }
  $('#bStatus').textContent = t(lang, 'sending');
  try {
    const res = await fetch(`/api/buyer/${encodeURIComponent(id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token, action, note }) });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || `HTTP ${res.status}`);
    show(out.lot);
    status = out.already ? 'bAlready' : action === 'accept' ? 'bDone' : 'bSent';
    chrome();
  } catch (e) { $('#bStatus').textContent = e.message; }
}

$('#bAccept').addEventListener('click', () => act('accept'));
$('#bDispute').addEventListener('click', () => act('dispute'));
chrome();
load();
