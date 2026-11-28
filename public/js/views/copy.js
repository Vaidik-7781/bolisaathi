// Farmer's copy as the clerk sees it, with the buyer QR and the J-form link.
import { t } from '../ui-text.js';
import { bindFarmerCopy, esc, qrSvg, renderFarmerCopy, smsHref, smsParts, smsText } from '../copy-view.js';
import { $, S, allLots, lang, toast } from '../core.js';

export function renderCopy() {
  const el = $('#viewCopy');
  const lot = S.copyLot ? (allLots().find((l) => l.id === S.copyLot.id) || S.copyLot) : allLots()[0];
  if (!lot) {
    el.innerHTML = `<div class="copy-wrap"><p class="copy-empty">${esc(t(lang(), 'copyEmpty'))}</p></div>`;
    return;
  }
  const l = lang();
  const buyerUrl = lot.buyer_token && !lot.pending ? `${location.origin}/kharidar/${encodeURIComponent(lot.id)}?t=${encodeURIComponent(lot.buyer_token)}&lang=${l}` : null;
  const ack = lot.buyer_ack?.status;
  const extras = lot.pending ? '' : `
    <aside class="clerk-extras" aria-label="For the clerk">
      ${buyerUrl && ack !== 'accepted' ? `<div class="buyer-qr"><div class="qr">${qrSvg(buyerUrl)}</div><div><strong>${esc(t(l, 'buyerScan'))}</strong><p class="fc-note">${esc(t(l, 'buyerScanNote'))}</p><button class="btn ghost small" type="button" data-copy="${esc(buyerUrl)}">${esc(t(l, 'copyBuyerLink'))}</button></div></div>` : ''}
      ${ack === 'accepted' ? `<p class="tag ok">${esc(t(l, 'buyerOk'))}</p>` : ack === 'disputed' ? `<p class="tag flag">${esc(t(l, 'bDispute'))}</p>` : ''}
      ${lot.seal ? `<div class="sms-box"><strong>${esc(t(l, 'smsTitle'))}</strong> <span class="tag">${esc(t(l, 'smsParts', { n: smsParts(smsText(lot, l)) }))}</span><p class="sms-text" dir="auto" lang="${l}">${esc(smsText(lot, l))}</p><a class="btn ghost small" href="${esc(smsHref(smsText(lot, l)))}">${esc(t(l, 'smsSend'))}</a></div>` : ''}
      <a class="btn ghost small" href="/jform/${encodeURIComponent(lot.id)}" target="_blank" rel="noopener">${esc(t(l, 'printJform'))}</a>
    </aside>`;
  el.innerHTML = `<div class="copy-wrap">${renderFarmerCopy(lot, l, { showTranscript: true })}${extras}</div>`;
  bindFarmerCopy(el, (id) => allLots().find((l) => l.id === id) || lot, lang(), toast);
}
