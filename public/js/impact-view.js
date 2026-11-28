// The impact panel at the top of the ledger: real lots only, measured on the clerk's phone.
import { formatINR } from './parser.js';
import { esc } from './copy-view.js';

export function renderImpactPanel(m, stateName) {
  if (!m) return '';
  const v = (x, suffix = '') => (x == null ? '—' : `${formatINR(x)}${suffix}`);
  const sp = m.speak_to_parchi;
  const left = [m.sample_lots_excluded ? `${m.sample_lots_excluded} sample` : '', m.demo_lots_excluded ? `${m.demo_lots_excluded} demo` : ''].filter(Boolean).join(' and ');
  const basis = `Spoken lots only${left ? ` (${left} lots not counted)` : ''}. Timings are recorded by the clerk's phone.`;
  if (!m.lots) {
    return `<section class="impact" aria-label="Impact so far" dir="ltr" lang="en"><h3>Impact so far</h3><p class="impact-empty">No spoken lots yet, so nothing is measured. ${esc(basis)} Speak a boli to start.</p></section>`;
  }
  return `
    <section class="impact" aria-label="Impact so far" dir="ltr" lang="en">
      <h3>Impact so far <span class="sub-inline">${m.lots} spoken lots, ${m.measured_lots} timed</span></h3>
      <p class="impact-basis">${esc(basis)}</p>
      <dl class="impact-grid">
        <div class="${sp.median_s != null && sp.median_s <= sp.target_s ? 'good' : ''}"><dt>Speak to confirmed parchi</dt><dd>${v(sp.median_s, ' s')}</dd><dd class="impact-note">median, target under ${sp.target_s} s${sp.under_15s_pct != null ? `; ${sp.under_15s_pct}% under` : ''}</dd></div>
        <div><dt>Parchi with farmer within 1 min</dt><dd>${v(m.parchi_within_1_min_pct, '%')}</dd><dd class="impact-note">target 90%</dd></div>
        <div><dt>Mistakes caught before agreeing</dt><dd>${v(m.mistakes_caught.total)}</dd><dd class="impact-note">corrections, doubtful numbers, implausible rates</dd></div>
        <div><dt>Low bids flagged before agreeing</dt><dd>${v(m.warned_before_agreeing.below_modal + m.warned_before_agreeing.below_msp)}</dd><dd class="impact-note">${m.warned_before_agreeing.below_modal} below modal, ${m.warned_before_agreeing.below_msp} below MSP</dd></div>
        <div><dt>Paid on time</dt><dd>${v(m.payments.on_time_pct, '%')}</dd><dd class="impact-note">by ${esc(stateName)} rule; median ${v(m.payments.median_hours, ' h')} to pay</dd></div>
        <div><dt>Agreed by the buyer too</dt><dd>${v(m.buyer_confirmed_pct, '%')}</dd><dd class="impact-note">buyer accepted on their own phone</dd></div>
        <div><dt>Complaints per 100 lots</dt><dd>${v(m.disputes_per_100_lots)}</dd><dd class="impact-note">target: half of last season</dd></div>
      </dl>
      ${byInput(m.by_input)}
    </section>`;
}

// How each way of speaking is doing: phone mic, Wispr Flow, server speech, typing.
const INPUT_NAME = { mic: 'Phone mic', flow: 'Wispr Flow', cloud: 'Indian speech (server)', typed: 'Typed' };
function byInput(rows) {
  const entries = Object.entries(rows || {});
  if (entries.length < 1) return '';
  return `<table class="ledger impact-inputs"><caption>By way of speaking</caption>
    <thead><tr><th>Input</th><th class="num">Lots</th><th class="num">Median to parchi</th><th class="num">Fixes per lot</th></tr></thead>
    <tbody>${entries.map(([k, v]) => `<tr><td>${esc(INPUT_NAME[k] || k)}</td><td class="num">${v.lots}</td><td class="num">${v.median_s == null ? '—' : `${v.median_s} s`}</td><td class="num">${v.fixes_per_lot ?? '—'}</td></tr>`).join('')}</tbody>
  </table>`;
}
