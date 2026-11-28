// Bahi-khata: the day's ledger, impact panel, search and day-end tools.
import { formatINR, nameKey, similarity } from '../parser.js';
import { cropName, word } from '../lang.js';
import { voiceSupport } from '../voice.js';
import { t } from '../ui-text.js';
import { renderImpactPanel } from '../impact-view.js';
import { esc } from '../copy-view.js';
import { $, S, allLots, lang, mandi, netOf, showDetails } from '../core.js';

export function renderBahi() {
  const el = $('#viewBahi');
  const l = lang();
  const lots = allLots();
  let rows = lots;
  if (S.filter === 'flagged') rows = rows.filter((x) => x.status === 'flagged');
  if (S.search) {
    const q = nameKey(S.search);
    rows = rows.filter((x) => {
      const k = nameKey(x.farmer_name);
      return k.includes(q) || similarity(k, q) > 0.6 || k.split(' ').some((w) => similarity(w, q) > 0.75);
    });
  }
  const value = lots.reduce((s, x) => s + x.total, 0);
  const qtl = lots.reduce((s, x) => s + x.quantity_qtl, 0);
  const flagged = lots.filter((x) => x.status === 'flagged').length;
  const buyers = {};
  lots.forEach((x) => {
    buyers[x.buyer_name] = buyers[x.buyer_name] || { lots: 0, qtl: 0, amount: 0 };
    buyers[x.buyer_name].lots++; buyers[x.buyer_name].qtl += x.quantity_qtl; buyers[x.buyer_name].amount += x.total;
  });
  const buyerRows = Object.entries(buyers).sort((a, b) => b[1].amount - a[1].amount)
    .map(([name, b]) => `<div class="buyer-row"><span dir="auto">${esc(name)}</span><span>${b.lots} ${esc(word(l, b.lots === 1 ? 'lot' : 'lots'))}, ${formatINR(b.qtl)} ${esc(word(l, 'quintal'))}</span><span>₹${formatINR(b.amount)}</span></div>`).join('');
  const time = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

  el.innerHTML = `
  <div class="bahi-page">
    <div class="bahi-top">
      <h2 class="bahi-title">${esc(t(l, 'tabBahi'))}</h2>
      <dl class="bahi-sum">
        <div><dt>${esc(word(l, 'lots'))}</dt><dd>${lots.length}</dd></div>
        <div><dt>${esc(word(l, 'quintal'))}</dt><dd>${formatINR(qtl)}</dd></div>
        <div><dt>${esc(t(l, 'rValue'))}</dt><dd>₹${formatINR(value)}</dd></div>
        <div class="flag"><dt>${esc(t(l, 'belowModal'))}</dt><dd>${flagged}</dd></div>
      </dl>
    </div>
    ${renderImpact()}
    <div class="bahi-tools">
      <button class="search-mic ${S.searchListening ? 'listening' : ''}" type="button" id="searchMic" ${voiceSupport.stt ? '' : 'disabled'}>${esc(S.searchListening ? word(l, 'listening') : t(l, 'findByVoice'))}</button>
      <input class="search-input" id="searchInput" type="search" placeholder="${esc(t(l, 'typeFarmer'))}" value="${esc(S.search)}" aria-label="Search farmer">
      <div class="seg" role="group" aria-label="Filter lots">
        <button type="button" data-filter="all" aria-pressed="${S.filter === 'all'}">${esc(t(l, 'all'))}</button>
        <button type="button" data-filter="flagged" aria-pressed="${S.filter === 'flagged'}">${esc(t(l, 'belowModal'))}</button>
      </div>
    </div>
    <div class="ledger-wrap" tabindex="0" role="region" aria-label="Scrollable table">
      <table class="ledger">
        <thead><tr><th>${esc(word(l, 'lot'))}</th><th>${esc(word(l, 'farmer'))}</th><th>${esc(word(l, 'crop'))}</th><th class="num">${esc(word(l, 'quintal'))}</th><th class="num">${esc(word(l, 'rate'))}</th><th class="num">${esc(word(l, 'total'))}</th><th class="num hide-sm">${esc(word(l, 'net'))}</th><th class="hide-sm">${esc(word(l, 'buyer'))}</th><th class="hide-sm">${esc(t(l, 'colPaid'))}</th><th class="hide-sm">${esc(t(l, 'colTime'))}</th></tr></thead>
        <tbody>
        ${rows.length ? rows.map((x) => `
          <tr class="${x.status === 'flagged' ? 'flagged' : ''} ${x.id === S.freshId ? 'fresh' : ''}">
            <td class="lotno">${esc(x.lot_no)}</td>
            <td class="hand"><a href="#" data-open="${esc(x.id)}" dir="auto">${esc(x.farmer_name)}</a>${x.pending ? ` <span class="tag pending">${esc(t(l, 'pendingSend'))}</span>` : ''}${x.sample ? ` <span class="tag sample">${esc(t(l, 'sample'))}</span>` : ''}</td>
            <td>${esc(cropName(x.crop, l))}</td>
            <td class="num">${formatINR(x.quantity_qtl)}</td>
            <td class="num hand">${formatINR(x.rate_per_quintal)}${x.status === 'flagged' || x.below_msp ? `<span class="sub">${x.status === 'flagged' ? `<span class="tag flag">${esc(t(l, 'belowModal'))}</span>` : ''}${x.below_msp ? ` <span class="tag msp">${esc(t(l, 'rBelowMsp'))}</span>` : ''}</span>` : ''}</td>
            <td class="num"><strong>₹${formatINR(x.total)}</strong></td>
            <td class="num hide-sm">₹${formatINR(netOf(x))}</td>
            <td class="hide-sm" dir="auto">${esc(x.buyer_name)}${x.buyer_ack?.status === 'accepted' ? ` <span class="tag ok" title="${esc(t(l, 'buyerOk'))}">✓</span>` : ''}</td>
            <td class="hide-sm">${x.payment?.status === 'paid' ? `<span class="tag ok">${esc((x.payment.mode || '').toUpperCase())}</span>` : `<span class="tag due">${esc(t(l, 'due'))}</span>`}</td>
            <td class="hide-sm">${time(x.created_at)}</td>
          </tr>`).join('') : `<tr><td colspan="10" class="ledger-empty">${esc(S.search ? t(l, 'noMatch', { q: S.search }) : t(l, 'noLots'))}</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="buyers"><h3>${esc(t(l, 'buyersTitle'))}</h3>${buyerRows || `<p>${esc(t(l, 'noBuyers'))}</p>`}</div>
    <div class="bahi-foot">
      <span><a class="btn solid small" href="/report" target="_blank" rel="noopener">${esc(t(l, 'dayReport'))}</a> <button class="btn ghost small" type="button" id="csvBtn">${esc(t(l, 'downloadCsv'))}</button> <button class="btn ghost small" type="button" id="closeDayBtn">${esc(t(l, 'closeDay'))}</button> <button class="btn ghost small" type="button" id="backupBtn">${esc(t(l, 'backup'))}</button></span>
      ${S.status.reset === false ? '' : `<button class="btn link" type="button" id="resetBtn">${esc(t(l, S.resetArmed ? 'tapAgain' : 'resetSample'))}</button>`}
    </div>
  </div>`;
}

export function renderImpact() {
  // The measurement panel is for the organisation and visitors; the day report carries it in every language.
  return showDetails() ? renderImpactPanel(S.impact, mandi().state) : '';
}
