// Bhugtan: farmer payments against the state's deadline, and complaints.
import { formatINR } from '../parser.js';
import { cropName, word } from '../lang.js';
import { ruleFor } from '../data.js';
import { esc } from '../copy-view.js';
import { $, S, allLots, api, lang, mandi, netOf, showDetails, toast } from '../core.js';
import { t } from '../ui-text.js';
import { replaceLot } from '../flow.js';

/* ---------------- Bhugtan (payments) and complaints ---------------- */

// Example voice commands, shown only in a script the clerk reads. Each one is understood by intents.js.
const PAY_EXAMPLES = {
  hi: ['रमेश यादव का पेमेंट हो गया, UPI से, रेफ़ 4521', 'किसका पेमेंट बाकी है?', 'रमेश की शिकायत सुलझा दी'],
  en: ['Ramesh Yadav ka payment ho gaya, UPI se, ref 4521', 'Kiska payment baaki hai?', 'Ramesh ki shikayat suljha di'],
};

export function renderBhugtan() {
  const el = $('#viewBhugtan');
  const l = lang();
  const lots = allLots();
  const due = lots.filter((x) => x.payment?.status !== 'paid' && !x.pending);
  const paid = lots.filter((x) => x.payment?.status === 'paid');
  const dueAmt = due.reduce((s, x) => s + netOf(x), 0);
  const rule = ruleFor(mandi().state).payment;
  const dueInfo = (x) => {
    const at = Date.parse(x.payment_due_at || x.created_at);
    const left = at - Date.now();
    if (left < 0) return { late: true, text: `<strong>${esc(t(l, 'overdueBy', { h: Math.max(1, Math.round(-left / 36e5)) }))}</strong>` };
    return { late: false, text: esc(t(l, 'dueIn', { h: Math.max(1, Math.round(left / 36e5)) })) };
  };
  const open = S.disputes.filter((d) => d.status === 'open');
  const closed = S.disputes.filter((d) => d.status !== 'open').slice(0, 5);
  el.innerHTML = `
  <div class="bahi-page">
    <div class="bahi-top">
      <h2 class="bahi-title">${esc(t(l, 'tabBhugtan'))}</h2>
      <dl class="bahi-sum">
        <div class="flag"><dt>${esc(t(l, 'stillToPay'))}</dt><dd>₹${formatINR(dueAmt)}</dd></div>
        <div><dt>${esc(t(l, 'lotsDue'))}</dt><dd>${due.length}</dd></div>
        <div><dt>${esc(word(l, 'paid'))}</dt><dd>${paid.length}</dd></div>
        <div class="flag"><dt>${esc(t(l, 'openComplaints'))}</dt><dd>${open.length}</dd></div>
      </dl>
    </div>
    ${PAY_EXAMPLES[l] || showDetails() ? `<p class="bhav-ask">${esc(t(l, 'sayIt'))}: <span dir="auto">${(PAY_EXAMPLES[l] || PAY_EXAMPLES.en).map((x) => `“${esc(x)}”`).join(', ')}</span></p>` : ''}
    ${showDetails() ? `<p class="rule-note" lang="en"><strong>${esc(mandi().state)} rule:</strong> ${esc(rule.text)}${rule.source ? ` <a href="${esc(rule.source)}" target="_blank" rel="noopener">Source</a>` : ''}</p>` : ''}
    <div class="pay-list">
      ${due.length ? due.map((x) => `
        <div class="pay-row ${dueInfo(x).late ? 'late' : ''}">
          <div class="pay-who"><a href="#" data-open="${esc(x.id)}" class="hand" dir="auto">${esc(x.farmer_name)}</a><span class="sub">${esc(word(l, 'lot'))} ${esc(x.lot_no)}, ${esc(cropName(x.crop, l))}, ${formatINR(x.quantity_qtl)} ${esc(word(l, 'quintal'))}, ${dueInfo(x).text}</span></div>
          <div class="pay-amt">₹${formatINR(netOf(x))}</div>
          <div class="pay-btns" role="group" aria-label="Mark paid">
            <button class="btn small" type="button" data-pay="${esc(x.id)}" data-mode="upi">UPI</button>
            <button class="btn small" type="button" data-pay="${esc(x.id)}" data-mode="cash">${esc(t(l, 'payCash'))}</button>
            <button class="btn small" type="button" data-pay="${esc(x.id)}" data-mode="cheque">${esc(t(l, 'payCheque'))}</button>
          </div>
          <label class="pay-ref"><span class="sr-only">${esc(t(l, 'refPlaceholder'))}: ${esc(x.farmer_name)}</span><input type="text" data-ref-for="${esc(x.id)}" maxlength="40" dir="auto" placeholder="${esc(t(l, 'refPlaceholder'))}"></label>
        </div>`).join('') : `<p class="ledger-empty">${esc(t(l, 'allPaid'))}</p>`}
    </div>

    <div class="buyers"><h3>${esc(t(l, 'complaintsH'))}</h3>
      <p class="bhav-ask">${esc(t(l, 'complaintsHint'))}</p>
      ${open.length ? open.map((d) => `
        <div class="dispute">
          <div><span class="tag flag">${esc(d.category)}</span>${d.from === 'buyer' ? ` <span class="tag">${esc(word(l, 'buyer'))}</span>` : ''} <strong dir="auto">${esc(d.farmer_name)}</strong>, ${esc(word(l, 'lot'))} ${esc(d.lot_no)}<span class="sub">${new Date(d.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></div>
          <p class="dispute-text" dir="auto">“${esc(d.text)}”</p>
          <label class="dispute-note"><span>${esc(t(l, 'resolveNote'))}</span><textarea rows="2" maxlength="300" dir="auto" data-note-for="${esc(d.id)}" placeholder="${esc(t(l, 'notePlaceholder'))}"></textarea></label>
          <div class="dispute-act"><a href="#" data-open="${esc(d.lot_id)}" class="btn ghost small">${esc(t(l, 'openParchi'))}</a><button class="btn solid small" type="button" data-resolve="${esc(d.id)}">${esc(t(l, 'markResolved'))}</button></div>
        </div>`).join('') : `<p class="ledger-empty">${esc(t(l, 'noOpen'))}</p>`}
      ${closed.length ? `<ul class="resolved-list">${closed.map((d) => `<li><strong dir="auto">${esc(d.farmer_name)}</strong>, ${esc(word(l, 'lot'))} ${esc(d.lot_no)}: <span dir="auto">${esc(d.resolution?.note || '')}</span></li>`).join('')}</ul>` : ''}
    </div>
  </div>`;
}

export async function markPaid(id, mode, ref = '') {
  const field = document.querySelector(`[data-ref-for="${CSS.escape(id)}"]`);
  const reference = (ref || field?.value || '').trim().slice(0, 40);
  try {
    const upd = await api(`/api/lots/${id}/payment`, { method: 'POST', body: JSON.stringify({ status: 'paid', mode, ref: reference }) });
    replaceLot(upd);
    const l = lang();
    const modeName = mode === 'cash' ? t(l, 'payCash') : mode === 'cheque' ? t(l, 'payCheque') : 'UPI';
    toast(`${t(l, 'paidToast', { name: upd.farmer_name, amt: formatINR(netOf(upd)), mode: modeName })}${reference ? `, ref ${reference}` : ''}`);
  } catch (e) { toast(e.message); }
}

// The resolution note is a free sentence: dictate it with Wispr Flow (or type). Empty means "resolved at the yard".
export async function resolveDispute(id) {
  const field = document.querySelector(`[data-note-for="${CSS.escape(id)}"]`);
  const note = (field?.value || '').trim() || 'Resolved at the yard';
  try {
    const d = await api(`/api/disputes/${id}/resolve`, { method: 'POST', body: JSON.stringify({ note }) });
    S.disputes = S.disputes.map((x) => (x.id === d.id ? d : x));
    renderBhugtan();
  } catch (e) { toast(e.message); }
}
