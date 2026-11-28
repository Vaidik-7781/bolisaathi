// Tests, on the actual phone, which of the 13 languages the browser can hear and speak.
import { LANGS, say } from './lang.js';
import { esc } from './copy-view.js';

const $ = (s) => document.querySelector(s);
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

async function env() {
  let server = {};
  try { server = await (await fetch('/api/status')).json(); } catch { /* offline */ }
  const sw = 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistration()) : null;
  const items = [
    ['Secure page (needed for the mic)', window.isSecureContext],
    ['Browser speech recognition', Boolean(SR)],
    ['Speech output', 'speechSynthesis' in window],
    ['Audio recording (for server speech)', 'MediaRecorder' in window],
    ['Works offline (service worker)', Boolean(sw)],
    [`Server speech: ${server.stt?.enabled ? server.stt.providers.join(', ') : 'no key set'}`, Boolean(server.stt?.enabled)],
    [`Server voice for read-back: ${server.tts?.enabled ? 'Sarvam' : 'no key set (phone voices only)'}`, Boolean(server.tts?.enabled)],
  ];
  $('#env').innerHTML = items.map(([label, ok]) => `<li class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${esc(label)}</li>`).join('');
}

function voicesFor(tag) {
  const base = tag.split('-')[0];
  return speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(base));
}

function rows() {
  $('#langTable tbody').innerHTML = Object.entries(LANGS).map(([k, v]) => {
    const voices = 'speechSynthesis' in window ? voicesFor(v.tts) : [];
    return `<tr data-lang="${k}">
      <td><strong lang="${k}">${esc(v.name)}</strong><span class="sub">${esc(v.label)}, ${esc(v.stt)}</span></td>
      <td><button class="btn small" type="button" data-hear="${k}" ${SR ? '' : 'disabled'}>Test mic</button><span class="sub" id="hear-${k}">${SR ? '' : 'Not available in this browser'}</span></td>
      <td>${voices.length ? `<button class="btn small" type="button" data-speak="${k}">Play</button><span class="sub">${voices.length} voice${voices.length > 1 ? 's' : ''}: ${esc(voices.slice(0, 2).map((x) => x.name).join(', '))}</span>` : '<span class="sub">No voice on this phone</span>'}</td>
    </tr>`;
  }).join('');
}

function hear(k) {
  const out = $(`#hear-${k}`);
  const r = new SR();
  r.lang = LANGS[k].stt;
  r.interimResults = false;
  r.maxAlternatives = 1;
  out.textContent = 'Listening… say a sentence';
  r.onresult = (e) => { out.textContent = `✓ Heard: “${e.results[0][0].transcript}”`; };
  r.onerror = (e) => { out.textContent = e.error === 'language-not-supported' ? '✗ Language not supported here' : `✗ ${e.error}`; };
  r.onend = () => { if (out.textContent.startsWith('Listening')) out.textContent = '✗ Nothing heard'; };
  try { r.start(); } catch { out.textContent = '✗ Could not start'; }
}

function speakSample(k) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(say(k, 'ready'));
  const v = voicesFor(LANGS[k].tts)[0];
  if (v) u.voice = v;
  u.lang = v ? v.lang : LANGS[k].tts;
  speechSynthesis.speak(u);
}

document.addEventListener('click', (e) => {
  const h = e.target.closest('[data-hear]');
  if (h) return hear(h.dataset.hear);
  const s = e.target.closest('[data-speak]');
  if (s) speakSample(s.dataset.speak);
});

env();
rows();
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = rows;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
