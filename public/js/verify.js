// Verify a sealed parchi by link (?id=…&code=…) or by typing its seal code, in 13 languages.
import { formatINR } from './parser.js';
import { MANDIS } from './data.js';
import { cropName, dateLocale, word } from './lang.js';
import { t } from './ui-text.js';
import { esc } from './copy-view.js';
import { pageLang, applyPageLang, languagePicker } from './page-lang.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
let lang = pageLang();
let last = null;

function chrome() {
  applyPageLang(lang);
  $('#vTitle').textContent = t(lang, 'vTitle');
  $('#vIntro').textContent = t(lang, 'vIntro');
  $('#vCode').placeholder = t(lang, 'vCodeHint');
  $('#vCodeLabel').textContent = t(lang, 'sealCode');
  $('#vBtn').textContent = t(lang, 'vCheck');
  languagePicker($('#langPick'), lang, (l) => { lang = l; chrome(); if (last) show(last); });
}

function show(out) {
  last = out;
  const box = $('#vResult');
  if (!out || out.reason === 'not_found') {
    box.innerHTML = `<div class="verdict bad"><h2>${esc(t(lang, 'vNotFound'))}</h2><p>${esc(t(lang, 'vNotFoundHelp'))}</p></div>`;
    return;
  }
  const l = out.lot;
  const w = (k) => word(lang, k);
  const m = MANDIS.find((x) => x.id === l.mandi);
  const when = new Date(l.created_at).toLocaleString(dateLocale(lang), { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const reason = { changed_after_sealing: 'vChanged', code_mismatch: 'vWrongCode', not_sealed: 'vNotSealed' }[out.reason];
  const sealedAt = l.seal ? new Date(l.seal.sealed_at).toLocaleString(dateLocale(lang)) : '';
  box.innerHTML = `
    <div class="verdict ${out.valid ? 'good' : 'bad'}">
      <h2>${esc(t(lang, out.valid ? 'vGenuine' : 'vMismatch'))}</h2>
      ${reason ? `<p>${esc(t(lang, reason))}</p>` : ''}
      <dl class="fc-lines">
        <dt>${esc(t(lang, 'sealCode'))}</dt><dd>${esc(l.seal?.code || '')}</dd>
        <dt>${esc(w('farmer'))}</dt><dd dir="auto">${esc(l.farmer_name)}</dd>
        <dt>${esc(w('crop'))}</dt><dd>${esc(cropName(l.crop, lang))}, ${formatINR(l.quantity_qtl)} ${esc(w('quintal'))}</dd>
        <dt>${esc(w('rate'))}</dt><dd>₹${formatINR(l.rate_per_quintal)} / ${esc(w('quintal'))}</dd>
        <dt>${esc(w('total'))}</dt><dd>₹${formatINR(l.total)}</dd>
        <dt>${esc(w('buyer'))}</dt><dd dir="auto">${esc(l.buyer_name)}${l.buyer_ack?.status === 'accepted' ? ` <span class="tag ok">✓ ${esc(t(lang, 'buyerOk'))}</span>` : ''}</dd>
        <dt>${esc(t(lang, 'mandiLabel'))}</dt><dd>${esc(l.market || m?.name || l.mandi)}, ${esc(w('lot'))} ${esc(l.lot_no)}</dd>
        <dt>${esc(w('time'))}</dt><dd>${esc(when)}</dd>
        <dt>${esc(w('payment'))}</dt><dd>${l.payment?.status === 'paid' ? `${esc(w('paid'))} (${esc((l.payment.mode || '').toUpperCase())})` : esc(w('pending'))}</dd>
      </dl>
      ${l.seal ? `<p class="fc-note">${esc(t(lang, 'vSealedNote', { alg: l.seal.alg, at: sealedAt }))}</p>` : ''}
      ${out.valid ? `<p><a class="btn ghost" href="/parchi/${encodeURIComponent(l.id)}?lang=${lang}">${esc(t(lang, 'openParchi'))}</a></p>` : ''}
    </div>`;
}

async function verify(q) {
  $('#vResult').innerHTML = `<p class="bhav-loading">${esc(t(lang, 'sending'))}</p>`;
  try {
    const res = await fetch(`/api/verify?${new URLSearchParams(q)}`);
    if (res.status === 429) { $('#vResult').innerHTML = `<p>${esc(t(lang, 'pinLocked'))}</p>`; return; }
    show(await res.json());
  } catch {
    $('#vResult').innerHTML = `<p>${esc(t(lang, 'offline'))}</p>`;
  }
}

$('#vForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = $('#vCode').value.trim();
  if (code) verify({ code });
});

chrome();
if (params.get('id')) {
  $('#vCode').value = params.get('code') || '';
  verify({ id: params.get('id'), ...(params.get('code') ? { code: params.get('code') } : {}) });
} else if (params.get('code')) {
  $('#vCode').value = params.get('code');
  verify({ code: params.get('code') });
}
