// Shareable farmer's copy: /parchi/:id?lang=hi
// The farmer can listen to the parchi and report a problem by voice (or with Wispr Flow).
import { renderFarmerCopy, bindFarmerCopy } from './copy-view.js';
import { LANGS, say, word } from './lang.js';
import { brandFor } from './page-lang.js';
import { PushToTalk, voiceSupport, speak } from './voice.js';

const id = decodeURIComponent(location.pathname.split('/').pop());
const params = new URLSearchParams(location.search);
let settings = {};
try { settings = JSON.parse(localStorage.getItem('bs_settings') || '{}'); } catch { /* ignore */ }
const lang = LANGS[params.get('lang')] ? params.get('lang') : settings.lang || 'hi';
document.documentElement.lang = lang;
brandFor(lang);

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  setTimeout(() => { t.hidden = true; }, 3000);
}

document.getElementById('langPick').innerHTML = Object.entries(LANGS)
  .map(([k, v]) => `<a href="?lang=${k}" lang="${k}" aria-current="${k === lang}">${v.name}</a>`).join('');

function bindComplaint(lot) {
  const mic = document.getElementById('complainMic');
  const box = document.getElementById('complainText');
  const status = document.getElementById('complainStatus');
  if (!mic) return;
  const rec = new PushToTalk({
    onInterim: (t) => { box.value = t; },
    onState: (s) => mic.classList.toggle('listening', s === 'listening'),
    onError: () => { status.textContent = 'Could not use the microphone. Type here, or dictate with Wispr Flow.'; },
    onFinal: (r) => { if (r.transcript) box.value = r.transcript; },
  });
  if (!voiceSupport.stt) mic.hidden = true;
  mic.addEventListener('pointerdown', (e) => { e.preventDefault(); rec.start(LANGS[lang].stt); });
  mic.addEventListener('pointerup', () => rec.stop());
  mic.addEventListener('pointerleave', () => rec.stop());
  document.getElementById('complainSend').addEventListener('click', async () => {
    const text = box.value.trim();
    if (!text) { status.textContent = word(lang, 'complain'); return; }
    try {
      const res = await fetch('/api/disputes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lot_id: lot.id, text, language: LANGS[lang].stt }) });
      if (!res.ok) throw new Error((await res.json()).error);
      box.value = '';
      const msg = say(lang, 'disputeSaved');
      status.textContent = msg;
      speak(msg, LANGS[lang].tts);
    } catch (e) { status.textContent = e.message || 'Could not send. Try again.'; }
  });
}

async function load() {
  let lot = null;
  try {
    const res = await fetch(`/api/lots/${encodeURIComponent(id)}`);
    if (res.ok) lot = await res.json();
  } catch { /* offline */ }
  if (!lot) {
    // Not synced yet: it may still be waiting on this phone.
    try { lot = JSON.parse(localStorage.getItem('bs_pending') || '[]').find((l) => l.id === id); if (lot) lot.pending = true; } catch { /* ignore */ }
  }
  const box = document.getElementById('copy');
  if (!lot) {
    box.innerHTML = '<p class="parchi-missing">This parchi was not found. Check the link, or ask the commission agent to send it again.</p>';
    return;
  }
  document.title = `Parchi #${lot.lot_no} · ${lot.farmer_name}`;
  box.innerHTML = renderFarmerCopy(lot, lang, { complaint: !lot.pending });
  bindFarmerCopy(box, () => lot, lang, toast);
  bindComplaint(lot);
}

load();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
