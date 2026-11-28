// Printable day-end report for the commission agent, in the clerk's language: lots, the day seal,
// buyer statements, farmer dues and complaints.
import { formatINR } from './parser.js';
import { MANDIS } from './data.js';
import { cropName, word } from './lang.js';
import { t } from './ui-text.js';
import { esc } from './copy-view.js';
import { pageLang, applyPageLang, languagePicker } from './page-lang.js';

let settings = {};
try { settings = JSON.parse(localStorage.getItem('bs_settings') || '{}'); } catch { /* ignore */ }
const mandi = MANDIS.find((m) => m.id === settings.mandi) || MANDIS[0];
let lang = pageLang();

let pin = '';
try { pin = sessionStorage.getItem('bs_pin') || ''; } catch { /* ignore */ }
const get = async (u) => {
  const r = await fetch(u, { headers: pin ? { 'x-agent-pin': pin } : {} });
  if (r.status === 401) throw new Error('pin');
  return r.json();
};

let data = null;
try {
  const [{ lots, summary }, { disputes }, impact, chain, anchor] = await Promise.all([get('/api/lots'), get('/api/disputes'), get('/api/impact'), get('/api/verify/chain'), get('/api/anchor')]);
  data = { lots, summary, disputes, impact, chain, anchor };
} catch {
  applyPageLang(lang);
  document.getElementById('report').innerHTML = `<p>${esc(t(lang, 'needPin'))}</p>`;
}

const net = (l) => l.deductions?.net ?? l.total;
const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
const time = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

function render() {
  const { lots, summary, disputes, impact, chain, anchor } = data;
  const L = (k, v) => esc(t(lang, k, v));
  const W = (k) => esc(word(lang, k));
  applyPageLang(lang);
  const byFarmer = {};
  for (const l of lots) {
    byFarmer[l.farmer_name] = byFarmer[l.farmer_name] || { lots: 0, gross: 0, net: 0, due: 0 };
    const f = byFarmer[l.farmer_name];
    f.lots++; f.gross += l.total; f.net += net(l);
    if (l.payment?.status !== 'paid') f.due += net(l);
  }
  const deductions = sum(lots, (l) => (l.total - net(l)));
  const left = [impact.sample_lots_excluded ? `${impact.sample_lots_excluded} ${t(lang, 'sample')}` : '', impact.demo_lots_excluded ? `${impact.demo_lots_excluded} demo` : ''].filter(Boolean).join(', ');

  document.getElementById('report').innerHTML = `
  <header>
    <div>
      <h1 lang="hi">दैनिक हिसाब</h1>
      <p class="meta">${esc(mandi.name)}, ${esc(mandi.district)}, ${esc(mandi.state)}. ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${settings.clerk ? `. ${L('colClerk')}: ${esc(settings.clerk)}` : ''}</p>
    </div>
    <div class="tools"><span id="langPick"></span><button class="btn solid" type="button" id="printBtn">${L('print')}</button></div>
  </header>
  <dl class="kpis">
    <div><dt>${L('rLotsSold')}</dt><dd>${summary.lots}</dd></div>
    <div><dt>${W('quintal')}</dt><dd>${formatINR(summary.quintals)}</dd></div>
    <div><dt>${L('rValue')}</dt><dd>₹${formatINR(summary.value)}</dd></div>
    <div><dt>${L('rDeductions')}</dt><dd>₹${formatINR(deductions)}</dd></div>
    <div><dt>${L('stillToPay')}</dt><dd>₹${formatINR(summary.due)}</dd></div>
    <div><dt>${L('belowModal')}</dt><dd>${summary.flagged}</dd></div>
    <div><dt>${L('rBelowMsp')}</dt><dd>${summary.below_msp || 0}</dd></div>
    <div><dt>${L('rAgreed')}</dt><dd>${summary.buyer_accepted || 0} / ${summary.lots}</dd></div>
    <div><dt>${L('rSpeak')}</dt><dd>${impact.speak_to_parchi.median_s == null ? '—' : `${impact.speak_to_parchi.median_s} s`}</dd></div>
    <div><dt>${L('rCaught')}</dt><dd>${impact.mistakes_caught.total}</dd></div>
    <div><dt>${L('rOnTime')}</dt><dd>${impact.payments.on_time_pct == null ? '—' : `${impact.payments.on_time_pct}%`}</dd></div>
  </dl>
  <p class="meta">${L('rImpactNote')}${left ? ` (${esc(left)})` : ''}</p>
  <p class="meta"><strong>${chain.valid ? L('rChainOk', { n: chain.lots }) : L('rChainBad', { n: chain.problems.length })}</strong></p>
  ${anchor.today ? `<div class="day-seal">
    <div><p class="meta">${L('daySealFor', { date: anchor.today.date })}</p><p class="day-seal-code">${esc(anchor.today.code)}</p>
    <p class="meta">${L('daySealExplain', { today: anchor.today.lots, total: anchor.today.chain_length })}</p></div>
    <div class="sign"><span>${L('signAgent')}</span><span>${L('signWitness')}</span></div>
  </div>` : ''}

  <h2>${W('lots')}</h2>
  <div class="ledger-wrap" tabindex="0" role="region" aria-label="Scrollable table"><table class="ledger">
    <thead><tr><th>${W('lot')}</th><th>${L('colTime')}</th><th>${L('colClerk')}</th><th>${W('farmer')}</th><th>${W('crop')}</th><th class="num">${W('quintal')}</th><th class="num">${W('rate')}</th><th class="num">${W('total')}</th><th class="num">${W('net')}</th><th>${W('buyer')}</th><th>${W('payment')}</th><th>${L('colSeal')}</th></tr></thead>
    <tbody>${lots.map((l) => `<tr class="${l.status === 'flagged' ? 'flagged' : ''}">
      <td class="lotno">${esc(l.lot_no)}</td><td>${time(l.created_at)}</td><td>${esc(l.clerk || '—')}</td><td dir="auto">${esc(l.farmer_name)}${l.sample ? ` <span class="tag sample">${L('sample')}</span>` : ''}</td><td>${esc(cropName(l.crop, lang))}</td>
      <td class="num">${formatINR(l.quantity_qtl)}</td><td class="num">${formatINR(l.rate_per_quintal)}${l.status === 'flagged' ? ` <span class="tag flag">${L('belowModal')}</span>` : ''}${l.below_msp ? ` <span class="tag msp">${L('rBelowMsp')}</span>` : ''}</td>
      <td class="num">₹${formatINR(l.total)}</td><td class="num">₹${formatINR(net(l))}</td><td dir="auto">${esc(l.buyer_name)}${l.buyer_ack?.status === 'accepted' ? ` <span class="tag ok">✓ ${L('buyerOk')}</span>` : l.buyer_ack?.status === 'disputed' ? ` <span class="tag flag">${L('bDispute')}</span>` : ''}</td>
      <td>${l.payment?.status === 'paid' ? `<span class="tag ok">${esc((l.payment.mode || '').toUpperCase())}</span>` : `<span class="tag due">${L('due')}</span>`}</td>
      <td>${esc(l.seal?.code || '')}</td>
    </tr>`).join('')}</tbody>
  </table></div>

  <h2>${L('hBuyers')}</h2>
  <div class="ledger-wrap" tabindex="0" role="region" aria-label="Scrollable table"><table class="ledger">
    <thead><tr><th>${W('buyer')}</th><th class="num">${W('lots')}</th><th class="num">${W('quintal')}</th><th class="num">${W('total')}</th></tr></thead>
    <tbody>${summary.buyers.map((b) => `<tr><td dir="auto">${esc(b.buyer)}</td><td class="num">${b.lots}</td><td class="num">${formatINR(b.quintals)}</td><td class="num"><strong>₹${formatINR(b.amount)}</strong></td></tr>`).join('')}</tbody>
  </table></div>

  <h2>${L('hFarmerPay')}</h2>
  <div class="ledger-wrap" tabindex="0" role="region" aria-label="Scrollable table"><table class="ledger">
    <thead><tr><th>${W('farmer')}</th><th class="num">${W('lots')}</th><th class="num">${L('colGross')}</th><th class="num">${W('net')}</th><th class="num">${L('colStillDue')}</th></tr></thead>
    <tbody>${Object.entries(byFarmer).sort((a, b) => b[1].due - a[1].due).map(([n, f]) => `<tr class="${f.due ? 'flagged' : ''}"><td dir="auto">${esc(n)}</td><td class="num">${f.lots}</td><td class="num">₹${formatINR(f.gross)}</td><td class="num">₹${formatINR(f.net)}</td><td class="num"><strong>${f.due ? `₹${formatINR(f.due)}` : W('paid')}</strong></td></tr>`).join('')}</tbody>
  </table></div>

  <h2>${L('complaintsH')}</h2>
  ${disputes.length ? `<div class="ledger-wrap" tabindex="0" role="region" aria-label="Scrollable table"><table class="ledger">
    <thead><tr><th>${W('lot')}</th><th>${W('farmer')}</th><th>${L('colType')}</th><th>${L('colSaid')}</th><th>${L('colStatus')}</th></tr></thead>
    <tbody>${disputes.map((d) => `<tr><td class="lotno">${esc(d.lot_no)}</td><td dir="auto">${esc(d.farmer_name)}</td><td>${esc(d.category)}${d.from === 'buyer' ? ` (${W('buyer')})` : ''}</td><td dir="auto">${esc(d.text)}${d.resolution?.note ? `<br><small dir="auto">→ ${esc(d.resolution.note)}</small>` : ''}</td><td>${d.status === 'open' ? `<span class="tag flag">${L('stOpen')}</span>` : `<span class="tag ok">${L('stResolved')}</span>`}</td></tr>`).join('')}</tbody>
  </table></div>` : `<p>${L('noComplaints')}</p>`}
  `;
  document.getElementById('printBtn').addEventListener('click', () => window.print());
  languagePicker(document.getElementById('langPick'), lang, (l) => { lang = l; render(); });
}

if (data) render();
