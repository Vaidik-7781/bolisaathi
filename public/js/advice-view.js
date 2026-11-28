// "Kahan bechein?" result: mandis ranked by money in hand after transport and charges.
// Shared by the Bhav tab and the farmer page (/kisan).
import { word, cropName } from './lang.js';
import { formatINR } from './parser.js';
import { t } from './ui-text.js';
import { esc } from './copy-view.js';

const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');

export function trendBadge(t) {
  if (!t || Math.abs(t.pct) < 0.5) return '';
  const up = t.pct > 0;
  return `<span class="trend ${up ? 'up' : 'down'}" title="${esc(`From ₹${formatINR(t.from_modal)} on ${fmtDate(t.from)}`)}">${up ? '▲' : '▼'} ${Math.abs(t.pct)}%</span>`;
}

export function mspLine(msp) {
  if (!msp) return '';
  return `MSP ${msp.year}: <strong>₹${formatINR(msp.msp)}</strong>${msp.stale ? ` <span class="sub-inline">(${esc(msp.current_year)} MSP not in the data yet)</span>` : ''}`;
}

export function renderAdvice(a, lang) {
  if (!a) return '';
  const w = (k) => word(lang, k);
  if (!a.best) return `<p class="ledger-empty">No ${esc(cropName(a.crop, 'en'))} prices within 250 km in the data.</p>`;
  const b = a.best;
  const home = a.home;
  return `
  <div class="advice">
    <div class="advice-best ${b.home ? 'is-home' : ''}">
      <p class="ab-label">${esc(w('best'))}: <strong>${esc(b.market)}</strong>${b.home ? '' : `, ${b.approx ? '~' : ''}${b.km} km`}</p>
      <p class="ab-net">₹${formatINR(b.net_per_qtl)} <small>${esc(w('inHand'))}, / ${esc(w('quintal'))}</small></p>
      <p class="ab-total">${esc(t(lang, 'aFor', { q: formatINR(a.qty) }))}: ₹${formatINR(b.net_total)}${!b.home && a.gain_vs_home > 0 ? `, <strong class="gain">${esc(w('moreThanHome'))} (${esc(home.market)}): ₹${formatINR(a.gain_vs_home)}</strong>` : ''}</p>
      ${a.all_below_msp ? `<p class="ab-msp warn" dir="auto">${esc(w('allBelowMsp'))}</p>` : ''}
    </div>
    <div class="ledger-wrap" tabindex="0" role="region" aria-label="Scrollable table">
      <table class="ledger advice-table">
        <thead><tr><th>${esc(t(lang, 'aMandi'))}</th><th class="num">km</th><th class="num">${esc(w('modal'))}</th><th class="num hide-sm">${esc(t(lang, 'aTransport'))}</th><th class="num hide-sm">${esc(t(lang, 'aCharges'))}</th><th class="num">${esc(w('inHand'))} / ${esc(w('quintal'))}</th><th class="num">${esc(t(lang, 'aFor', { q: formatINR(a.qty) }))}</th></tr></thead>
        <tbody>${a.options.map((o, i) => `
          <tr class="${i === 0 ? 'best' : ''} ${o.home ? 'home' : ''}">
            <td><strong>${esc(o.market)}</strong>${o.home ? ` <span class="tag ok">${esc(t(lang, 'aYours'))}</span>` : ''}<span class="sub">${esc(o.district)}${o.variety ? `, ${esc(o.variety)}` : ''}, ${fmtDate(o.date)} ${trendBadge(o.trend)}</span></td>
            <td class="num">${o.home ? '0' : `${o.approx ? '~' : ''}${o.km}`}</td>
            <td class="num">${formatINR(o.modal)}</td>
            <td class="num hide-sm">${o.transport_per_qtl ? `−${formatINR(o.transport_per_qtl)}` : '0'}</td>
            <td class="num hide-sm">−${formatINR(o.deduct_per_qtl)}</td>
            <td class="num hand">${formatINR(o.net_per_qtl)}</td>
            <td class="num"><strong>₹${formatINR(o.net_total)}</strong></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="advice-note">${esc(t(lang, 'aNote', { r: formatINR(a.transport_per_qtl_km) }))}${a.msp ? ` ${mspLine(a.msp)}.` : ''} ${lang === 'en' ? `Prices: ${esc(a.source.label)}.` : `${esc(t(lang, 'pricesFrom'))}: <span lang="en">Agmarknet</span>.`}</p>
  </div>`;
}
