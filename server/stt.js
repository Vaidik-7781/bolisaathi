// Server speech-to-text for Indian languages, used when the browser's recogniser can't help
// (unsupported language, no Chrome, noisy yard). Optional: the app works without any key.
//
//   WISPR_API_KEY   Wispr Flow API (exclusive access; organisation approval required)
//                   REST, base64 16 kHz WAV, language codes and dictionary context.
//                   Request shape follows api-docs.wisprflow.ai (request_schema.md). Verify the
//                   field names against your approved account's docs before relying on it.
//   SARVAM_API_KEY  Sarvam AI speech-to-text, pay as you go.
//
// The browser sends 16 kHz mono WAV as base64; both providers accept WAV.

const WISPR_KEY = process.env.WISPR_API_KEY || '';
const WISPR_URL = process.env.WISPR_API_URL || 'https://platform-api.wisprflow.ai/api/v1/dash/api';
const SARVAM_KEY = process.env.SARVAM_API_KEY || '';
const SARVAM_URL = process.env.SARVAM_STT_URL || 'https://api.sarvam.ai/speech-to-text';
const SARVAM_MODEL = process.env.SARVAM_STT_MODEL || 'saarika:v2.5';
const TIMEOUT_MS = 20000;
const MAX_BYTES = 6 * 1024 * 1024; // ~3 minutes of 16 kHz mono 16-bit audio

// Words the recogniser should expect in a mandi: helps with names and jargon.
export const MANDI_DICTIONARY = ['dheri', 'quintal', 'boli', 'final', 'arhatiya', 'arhtiya', 'munshi', 'parchi', 'mandi', 'bhav', 'kanta',
  'hammali', 'gehu', 'soyabean', 'chana', 'sarson', 'makka', 'kapas', 'tuar', 'moongfali', 'pyaz', 'aloo', 'tamatar', 'Traders', 'Enterprises'];

export function sttStatus() {
  const providers = [];
  if (WISPR_KEY) providers.push('wispr');
  if (SARVAM_KEY) providers.push('sarvam');
  return {
    enabled: providers.length > 0,
    providers,
    message: providers.length ? null : 'No server speech key set (WISPR_API_KEY or SARVAM_API_KEY). The browser recogniser and Wispr Flow mode still work.',
  };
}

// Sarvam names Odia "od-IN"; Assamese and Urdu fall back to auto-detect.
const SARVAM_LANG = { 'or-IN': 'od-IN', 'as-IN': 'unknown', 'ur-IN': 'unknown', 'pa-Guru-IN': 'pa-IN' };

async function withTimeout(fn) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try { return await fn(ctrl.signal); } finally { clearTimeout(t); }
}

async function sarvam(wav, lang) {
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'boli.wav');
  form.append('model', SARVAM_MODEL);
  form.append('language_code', SARVAM_LANG[lang] || lang || 'unknown');
  const res = await withTimeout((signal) => fetch(SARVAM_URL, { method: 'POST', headers: { 'api-subscription-key': SARVAM_KEY }, body: form, signal }));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Sarvam HTTP ${res.status}: ${data?.error?.message || data?.message || 'error'}`);
  return { text: String(data.transcript || '').trim(), language: data.language_code || lang };
}

async function wispr(wav, lang) {
  const base = String(lang || 'hi-IN').split('-')[0];
  const body = {
    audio: Buffer.from(wav).toString('base64'),
    language: [base, 'en'],
    context: { dictionary_context: MANDI_DICTIONARY },
  };
  const res = await withTimeout((signal) => fetch(WISPR_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WISPR_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  }));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Wispr HTTP ${res.status}: ${data?.error || data?.message || 'error'}`);
  const text = data.text ?? data.transcript ?? data.result?.text ?? data.data?.text ?? '';
  return { text: String(text).trim(), language: lang };
}

export async function transcribe({ audio, lang, provider }) {
  const status = sttStatus();
  if (!status.enabled) return { ok: false, reason: 'key_not_set', message: status.message };
  const wav = Buffer.from(String(audio || ''), 'base64');
  if (wav.length < 1000) return { ok: false, reason: 'no_audio' };
  if (wav.length > MAX_BYTES) return { ok: false, reason: 'too_long' };
  if (wav.subarray(0, 4).toString('ascii') !== 'RIFF' || wav.subarray(8, 12).toString('ascii') !== 'WAVE') return { ok: false, reason: 'not_wav' };

  const order = provider && status.providers.includes(provider) ? [provider, ...status.providers.filter((p) => p !== provider)] : status.providers;
  const errors = [];
  for (const p of order) {
    try {
      const out = p === 'wispr' ? await wispr(wav, lang) : await sarvam(wav, lang);
      return { ok: true, provider: p, ...out };
    } catch (e) {
      errors.push(`${p}: ${e.name === 'AbortError' ? 'timed out' : e.message}`);
    }
  }
  return { ok: false, reason: 'provider_error', message: errors.join('; ') };
}

/* ---------------- Text to speech (read-back fallback) ---------------- */

// Many phones have no Odia, Punjabi or Malayalam voice, and then the read-back (the safety net)
// would be silent. With SARVAM_API_KEY the server speaks those languages instead.
// Sarvam's Bulbul TTS covers these 11; Assamese and Urdu are not offered.
// Request shape follows Sarvam's public docs (text-to-speech, bulbul:v2). Check it against your
// account's docs before relying on it.
const SARVAM_TTS_URL = process.env.SARVAM_TTS_URL || 'https://api.sarvam.ai/text-to-speech';
const SARVAM_TTS_MODEL = process.env.SARVAM_TTS_MODEL || 'bulbul:v2';
const SARVAM_SPEAKER = process.env.SARVAM_TTS_SPEAKER || 'anushka';
const TTS_LANGS = { 'hi-IN': 'hi-IN', 'en-IN': 'en-IN', 'bn-IN': 'bn-IN', 'ta-IN': 'ta-IN', 'te-IN': 'te-IN', 'kn-IN': 'kn-IN', 'ml-IN': 'ml-IN', 'mr-IN': 'mr-IN', 'gu-IN': 'gu-IN', 'pa-IN': 'pa-IN', 'or-IN': 'od-IN' };
const ttsCache = new Map(); // same sentence, same language -> same audio; keeps the cost down
const TTS_CACHE_MAX = 300;

export function ttsStatus() {
  return { enabled: Boolean(SARVAM_KEY), provider: SARVAM_KEY ? 'sarvam' : null, languages: SARVAM_KEY ? Object.keys(TTS_LANGS) : [] };
}

export async function synthesize({ text, lang }) {
  if (!SARVAM_KEY) return { ok: false, reason: 'key_not_set' };
  const code = TTS_LANGS[lang];
  if (!code) return { ok: false, reason: 'language_not_offered' };
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!clean) return { ok: false, reason: 'no_text' };
  const key = `${code}|${clean}`;
  if (ttsCache.has(key)) return { ok: true, cached: true, ...ttsCache.get(key) };
  const res = await withTimeout((signal) => fetch(SARVAM_TTS_URL, {
    method: 'POST',
    headers: { 'api-subscription-key': SARVAM_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: clean, target_language_code: code, speaker: SARVAM_SPEAKER, model: SARVAM_TTS_MODEL }),
    signal,
  })).catch((e) => ({ ok: false, status: 0, json: async () => ({ message: e.name === 'AbortError' ? 'timed out' : e.message }) }));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, reason: 'provider_error', message: `Sarvam TTS HTTP ${res.status}: ${data?.error?.message || data?.message || 'error'}` };
  const audio = Array.isArray(data.audios) ? data.audios[0] : data.audio;
  if (!audio) return { ok: false, reason: 'provider_error', message: 'Sarvam TTS returned no audio' };
  const out = { audio, mime: 'audio/wav' };
  if (ttsCache.size >= TTS_CACHE_MAX) ttsCache.delete(ttsCache.keys().next().value);
  ttsCache.set(key, out);
  return { ok: true, ...out };
}
