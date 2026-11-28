// Bhav: today's prices, MSP, trends and "where to sell".
import { t } from '../ui-text.js';
import { formatINR } from '../parser.js';
import { cropName, word } from '../lang.js';
import { CROPS, DEFAULT_TRANSPORT, DEFAULT_VEHICLE } from '../data.js';
import { esc } from '../copy-view.js';
import { renderAdvice, trendBadge, mspLine } from '../advice-view.js';
import { $, S, api, getPrices, lang, mandi, mandiName, rawFetch, showDetails, toast } from '../core.js';

/* ---------------- Bhav (prices) ---------------- */

export async function loadBhav(crop = S.bhavCrop) {
  S.bhavCrop = crop;
  S.bhavLoading = true;
  renderBhav();
  try { S.bhav = await getPrices(crop); } catch { S.bhav = null; }
  S.bhavLoading = false;
  if (S.view === 'bhav') renderBhav();
}

export async function runAdvice() {
  const q = new URLSearchParams({
    crop: S.bhavCrop, qty: String(S.adviceQty || 10), from: S.settings.mandi,
    transport: String(S.settings.transport ?? 1),
    commission_pct: String(S.settings.deductions.commission_pct), hammali_per_qtl: String(S.settings.deductions.hammali_per_qtl),
  });
  try { S.advice = await api(`/api/advise?${q}`); } catch { S.advice = null; }
  if (S.view === 'bhav') renderBhav();
  return S.advice;
}

// The nearby list can run to 100+ mandis; the closest ones first, the rest on request.
const NEARBY_SHOWN = 12;

export function renderBhav() {
  const el = $('#viewBhav');
  const l = lang();
  const p = S.bhav && S.bhav.crop === S.bhavCrop && S.bhav.mandi === S.settings.mandi ? S.bhav : null;
  if (!p && !S.bhavLoading) { loadBhav(); return; }
  const chips = Object.keys(CROPS).map((c) => `<button type="button" class="crop-chip" data-bhav="${c}" aria-pressed="${c === S.bhavCrop}">${esc(cropName(c, l))}</button>`).join('');
  const src = p?.source;
  const home = p?.home;
  const best = p?.best;
  const ref = p?.reference;
  const adv = S.advice && S.advice.crop === S.bhavCrop && S.advice.from === S.settings.mandi ? S.advice : null;
  const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
  el.innerHTML = `
  <div class="bhav-page">
    <div class="bhav-top">
      <h2 class="bhav-title">${esc(t(l, 'bhavTitle'))}</h2>
      <p class="bhav-ask">${esc(t(l, 'askByVoice'))}: <span dir="auto" lang="${l}">“${esc(cropName(S.bhavCrop, l))} ${esc(word(l, 'rate'))}?”${l === 'hi' ? `, “40 क्विंटल ${esc(cropName(S.bhavCrop, 'hi'))} कहाँ बेचूं?”` : ''}</span></p>
    </div>
    <div class="crop-chips">${chips}</div>
    ${src ? (showDetails() ? `<p class="src src-${src.type}" lang="en"><strong>${esc(src.label)}</strong>${src.note ? `<br>${esc(src.note)}` : ''}</p>` : `<p class="src src-${src.type}"><strong>${esc(src.type === 'live' || src.type === 'import' ? t(l, 'statusLive') : src.type === 'sample' ? t(l, 'statusSample') : t(l, 'statusPrices', { date: fmtDate(S.status.prices?.snapshot?.latest_date) }))}</strong> <span lang="en">Agmarknet</span></p>`) : ''}
    ${S.bhavLoading && !p ? `<p class="bhav-loading">${esc(t(l, 'loadingPrices'))}</p>` : ''}
    ${p ? `
    <div class="bhav-cards">
      <div class="bhav-card here">
        <p class="bc-label">${esc(home ? home.market : (S.settings.market || mandiName()))}${home?.variety && showDetails() ? `, ${esc(home.variety)}` : ''}</p>
        <p class="bc-modal">${home ? `₹${formatINR(home.modal)}` : '—'} ${home ? trendBadge(home.trend) : ''}</p>
        <p class="bc-range">${home ? `${esc(t(l, 'colMin'))} ₹${formatINR(home.min)}, ${esc(t(l, 'colMax'))} ₹${formatINR(home.max)}, ${fmtDate(home.date)}` : `${esc(t(l, 'noArrivals'))}${ref && showDetails() ? ` <span lang="en">Fair-price check uses ₹${formatINR(ref.modal)} (${ref.basis === 'nearby' ? `${esc(ref.market)}, ${ref.km} km` : ref.basis === 'state' ? `${esc(ref.market)} median` : 'national median'}).</span>` : ''}`}</p>
        ${p.msp ? `<p class="bc-range">${mspLine(p.msp)}</p>` : ''}
      </div>
      ${best ? `<div class="bhav-card best ${home && best.modal > home.modal ? 'better' : ''}">
        <p class="bc-label">${esc(t(l, 'highest150', { m: best.market }))}, ${best.approx ? '~' : ''}${best.km} km</p>
        <p class="bc-modal">₹${formatINR(best.modal)} ${trendBadge(best.trend)}</p>
        <p class="bc-range">${home ? esc(best.modal > home.modal ? t(l, 'moreThanHere', { d: formatINR(best.modal - home.modal) }) : t(l, 'highestHere')) : esc(best.district)}</p>
      </div>` : ''}
    </div>

    <section class="kahan" aria-label="Where to sell">
      <h3 lang="${l}" dir="auto">${esc(word(l, 'whereSell'))}</h3>
      <form class="kahan-form" id="adviceForm">
        <label>${esc(word(l, 'quintal'))}<input id="adviceQty" type="number" min="0.1" step="any" inputmode="decimal" value="${esc(S.adviceQty)}"></label>
        <label>${esc(t(l, 'kFare'))}<input id="adviceFare" type="number" min="0" step="any" inputmode="decimal" value="${esc(S.settings.vehicle?.fare_per_km ?? DEFAULT_VEHICLE.fare_per_km)}"></label>
        <label>${esc(t(l, 'kLoad'))}<input id="adviceLoad" type="number" min="1" step="any" inputmode="decimal" value="${esc(S.settings.vehicle?.load_qtl ?? DEFAULT_VEHICLE.load_qtl)}"></label>
        <button class="btn solid" type="submit">${esc(t(l, 'findBest'))}</button>
      </form>
      <p class="k-calc">${esc(t(l, 'kCalc', { r: formatINR(S.settings.transport ?? DEFAULT_TRANSPORT) }))}</p>
      ${adv ? renderAdvice(adv, l) : `<p class="bhav-ask">${esc(t(l, 'kahanIntro'))}</p>`}
    </section>

    <h3 class="bhav-sub">${esc(t(l, 'allNearby'))}</h3>
    <div class="ledger-wrap" tabindex="0" role="region" aria-label="Scrollable table">
      <table class="ledger bhav-table">
        <thead><tr><th>${esc(t(l, 'aMandi'))}</th><th class="hide-sm">${esc(t(l, 'colDistrict'))}</th><th class="num">km</th><th class="num hide-sm">${esc(t(l, 'colMin'))}</th><th class="num">${esc(word(l, 'modal'))}</th><th class="num hide-sm">${esc(t(l, 'colMax'))}</th><th>${esc(t(l, 'col2w'))}</th><th class="hide-sm">${esc(word(l, 'time'))}</th></tr></thead>
        <tbody>${(S.bhavAll ? p.rows : p.rows.slice(0, NEARBY_SHOWN)).map((r) => `
          <tr class="${r.home ? 'home' : ''} ${best && r.market === best.market ? 'best' : ''}">
            <td><strong>${esc(r.market)}</strong>${r.variety && showDetails() ? `<span class="sub">${esc(r.variety)}</span>` : ''}</td>
            <td class="hide-sm">${esc(r.district)}</td>
            <td class="num">${r.home ? '0' : r.km == null ? '' : `${r.approx ? '~' : ''}${r.km}`}</td>
            <td class="num hide-sm">${formatINR(r.min)}</td>
            <td class="num hand">${formatINR(r.modal)}</td>
            <td class="num hide-sm">${formatINR(r.max)}</td>
            <td>${trendBadge(r.trend)}</td>
            <td class="hide-sm">${fmtDate(r.date)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    ${p.rows.length > NEARBY_SHOWN ? `<p><button class="btn ghost small" type="button" id="bhavAll" aria-expanded="${Boolean(S.bhavAll)}">${esc(S.bhavAll ? t(l, 'showLess') : t(l, 'showAll', { n: p.rows.length }))}</button></p>` : ''}` : ''}
    ${showDetails() ? `<details class="import" lang="en">
      <summary>Price data sources</summary>
      <p><strong>Bundled:</strong> ${S.status.prices?.snapshot ? `${formatINR(S.status.prices.snapshot.rows)} Agmarknet price rows up to ${esc(S.status.prices.snapshot.latest_date)}, from data.gov.in (Government Open Data Licence, India).` : 'none'}</p>
      <p><strong>Live:</strong> get a free API key at data.gov.in and start BoliSaathi with <code>DATA_GOV_IN_API_KEY=your-key docker compose up</code> for daily prices.</p>
      <p><strong>From a file:</strong> download a price CSV from agmarknet.gov.in or data.gov.in and import it.</p>
      <label class="btn solid small file-btn">Import CSV<input type="file" id="csvInput" accept=".csv,text/csv" hidden></label>
      ${S.status.prices?.imported ? `<p class="src">Imported: ${esc(S.status.prices.imported.file)}, ${S.status.prices.imported.rows} rows. <button class="btn link" type="button" id="clearImport">Remove</button></p>` : ''}
    </details>` : ''}
  </div>`;
}

export async function importCsv(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const res = await rawFetch(`/api/prices/import?state=${encodeURIComponent(mandi().state)}`, { method: 'POST', headers: { 'Content-Type': 'text/csv', 'x-filename': file.name }, body: text });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || 'Import failed');
    toast(`Imported ${out.rows} price rows from ${file.name}`);
    S.status = await api('/api/status');
    S.modalCache = {};
    loadBhav();
  } catch (e) { toast(e.message); }
}
