// Language for the public pages (buyer, verify, report, J-form): the link's ?lang=, else the
// person's own earlier choice, else the clerk's setting on this phone, else the phone's language.
import { LANGS } from './lang.js';
import { t } from './ui-text.js';

const KEY = 'bs_page_lang';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export function pageLang() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (fromUrl && LANGS[fromUrl]) return fromUrl;
  const own = read(KEY);
  if (own && LANGS[own]) return own;
  try { const s = JSON.parse(read('bs_settings') || '{}'); if (LANGS[s.lang]) return s.lang; } catch { /* ignore */ }
  const nav = (navigator.language || '').split('-')[0];
  return LANGS[nav] ? nav : 'hi';
}

export function applyPageLang(lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = LANGS[lang]?.dir || 'ltr';
  brandFor(lang);
}

// The brand in the reader's script: बोलीसाथी for Hindi and Marathi, BoliSaathi otherwise.
export function brandFor(lang) {
  const deva = ['hi', 'mr'].includes(lang);
  document.querySelectorAll('.parchi-brand').forEach((el) => { el.textContent = deva ? 'बोलीसाथी' : 'BoliSaathi'; el.lang = deva ? 'hi' : 'en'; });
}

// A small language picker. Calls onChange(lang) and remembers the choice.
export function languagePicker(el, lang, onChange) {
  el.innerHTML = `<label class="lang-pick"><span>${t(lang, 'langLabel')}</span><select>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>`;
  el.querySelector('select').addEventListener('change', (e) => {
    try { localStorage.setItem(KEY, e.target.value); } catch { /* ignore */ }
    onChange(e.target.value);
  });
}
