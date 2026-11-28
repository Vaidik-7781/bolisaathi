// Sale bill laid out like the J-form that commission agents in Punjab and Haryana issue to the
// seller, filled from the sealed lot, in the clerk's language. It is a printout to copy onto (or
// attach to) the statutory form, not the statutory form itself; other states get a generic title.
import { formatINR } from './parser.js';
import { MANDIS } from './data.js';
import { cropName, word } from './lang.js';
import { t } from './ui-text.js';
import { esc, qrSvg, verifyLink } from './copy-view.js';
import { pageLang, applyPageLang, languagePicker } from './page-lang.js';

const $ = (s) => document.querySelector(s);
const id = decodeURIComponent(location.pathname.split('/').pop() || '');
const settings = (() => { try { return JSON.parse(localStorage.getItem('bs_settings') || '{}'); } catch { return {}; } })();
const pin = (() => { try { return sessionStorage.getItem('bs_pin') || ''; } catch { return ''; } })();
const J_STATES = ['Punjab', 'Haryana'];
let lang = pageLang();
let lot = null;

function render() {
  applyPageLang(lang);
  const L = (k, v) => esc(t(lang, k, v));
  const W = (k) => esc(word(lang, k));
  $('#jPrint').textContent = t(lang, 'print');
  $('#jBack').textContent = t(lang, 'back');
  languagePicker($('#langPick'), lang, (l) => { lang = l; render(); });
  if (!lot) return;
  const m = MANDIS.find((x) => x.id === lot.mandi) || {};
  const jState = J_STATES.includes(m.state);
  const d = lot.deductions || {};
  const date = new Date(lot.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const paid = lot.payment?.status === 'paid';
  const line = (label, value) => `<tr><th>${label}</th><td>${value}</td></tr>`;
  document.title = `${t(lang, jState ? 'jTitleJ' : 'jTitle')} · ${lot.lot_no}`;
  $('#jform').innerHTML = `
    <header class="jform-head">
      <div>
        <h1>${L(jState ? 'jTitleJ' : 'jTitle')}</h1>
        <p>${esc(settings.firm || '______________________')}, ${L('signAgent')}. ${L('jLicence')} ${esc(settings.licence || '__________')}</p>
        <p>${esc(lot.market || m.name || '')}${m.district ? `, ${esc(m.district)}` : ''}${m.state ? `, ${esc(m.state)}` : ''}</p>
      </div>
      <div class="jform-qr">${lot.seal ? qrSvg(verifyLink(lot)) : ''}<small>${esc(lot.seal?.code || '—')}</small></div>
    </header>
    <table class="jform-table">
      ${line(L('jBillNo'), `${esc(lot.lot_no)} / ${esc(date)}`)}
      ${line(L('jSeller'), `<span dir="auto">${esc(lot.farmer_name)}</span>`)}
      ${line(L('jVillage'), '<span class="blank"></span>')}
      ${line(W('crop'), esc(cropName(lot.crop, lang)))}
      ${line(W('weight'), `${formatINR(lot.quantity_qtl)} ${W('quintal')}`)}
      ${line(W('rate'), `₹${formatINR(lot.rate_per_quintal)} / ${W('quintal')}`)}
      ${line(L('jValue'), `<strong>₹${formatINR(lot.total)}</strong>`)}
      ${line(`${L('jCommission')} (${formatINR(d.commission_pct || 0)}%)`, `₹${formatINR(d.commission || 0)}`)}
      ${line(L('jLabour'), `₹${formatINR(d.hammali || 0)}`)}
      ${line(L('jOther'), `₹${formatINR(d.other || 0)}`)}
      ${line(W('net'), `<strong>₹${formatINR(d.net ?? lot.total)}</strong>`)}
      ${line(L('jPurchaser'), `<span dir="auto">${esc(lot.buyer_name)}</span>${lot.buyer_ack?.status === 'accepted' ? ` (✓ ${L('buyerOk')})` : ''}`)}
      ${line(W('payment'), paid ? `${esc((lot.payment.mode || '').toUpperCase())}, ${esc(new Date(lot.payment.paid_at).toLocaleDateString('en-IN'))}${lot.payment.ref ? `, ref ${esc(lot.payment.ref)}` : ''}` : `${L('jDueBy')} ${esc(new Date(lot.payment_due_at).toLocaleString('en-IN'))}`)}
      ${line(L('colClerk'), `${esc(lot.clerk || '—')}${lot.clerk_verified ? ` (${L('jByPin')})` : ''}`)}
    </table>
    ${lot.rule?.payment?.text ? `<p class="jform-rule" dir="ltr">${esc(m.state || '')}: ${esc(lot.rule.payment.text)}</p>` : ''}
    <div class="jform-sign"><span>${L('jSeller')}</span><span>${L('signAgent')}</span></div>
    <p class="jform-note">${L('jNote', { code: lot.seal?.code || '' })} ${jState ? L('jNoteJ') : ''}</p>`;
}

async function load() {
  render();
  try {
    const res = await fetch(`/api/lots/${encodeURIComponent(id)}/full`, { headers: pin ? { 'x-agent-pin': pin } : {} });
    if (res.status === 401) throw new Error(t(lang, 'needPin'));
    if (!res.ok) throw new Error(t(lang, 'notFound'));
    lot = await res.json();
    render();
  } catch (e) { $('#jform').innerHTML = `<p class="verdict bad">${esc(e.message)}</p>`; }
}
$('#jPrint').addEventListener('click', () => window.print());
load();
