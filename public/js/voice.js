// Voice layer: push-to-talk speech recognition, spoken read-back and a live mic level meter.
// Uses the browser's Web Speech API, so it needs no API key. Works in Chrome and Edge.

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

export const voiceSupport = {
  stt: Boolean(SR),
  tts: typeof window !== 'undefined' && 'speechSynthesis' in window,
};

/* ---------------- Speech recognition (push to talk) ---------------- */

export class PushToTalk {
  constructor({ onInterim, onFinal, onError, onState }) {
    this.onInterim = onInterim;
    this.onFinal = onFinal;
    this.onError = onError;
    this.onState = onState;
    this.rec = null;
    this.active = false;
    this.startedAt = 0;
    this.finals = [];
    this.lang = 'hi-IN';
  }

  start(lang) {
    if (!SR) { this.onError?.('unsupported'); return false; }
    if (this.active) return true;
    this.lang = lang || this.lang;
    const rec = new SR();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    this.finals = [];
    this.startedAt = performance.now();
    this.active = true;
    this.stopRequested = false;

    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          const alts = Array.from(r).map((a) => ({ transcript: a.transcript.trim(), confidence: a.confidence }));
          this.finals.push(alts);
        } else interim += r[0].transcript;
      }
      const sofar = this.finals.map((a) => a[0].transcript).join(' ');
      this.onInterim?.(`${sofar} ${interim}`.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'aborted') return;
      if (e.error === 'no-speech') return; // handled as an empty result in onend
      this.onError?.(e.error);
    };
    rec.onend = () => {
      // Chrome can stop on its own after a pause; restart while the button is still held.
      if (this.active && !this.stopRequested) {
        try { rec.start(); return; } catch { /* fall through */ }
      }
      this.active = false;
      this.onState?.('idle');
      const duration = performance.now() - this.startedAt;
      this.onFinal?.(this.combine(), { duration });
    };
    try {
      rec.start();
    } catch (err) {
      this.active = false;
      this.onError?.('start-failed');
      return false;
    }
    this.rec = rec;
    this.onState?.('listening');
    return true;
  }

  stop() {
    if (!this.rec || !this.active) return;
    this.stopRequested = true;
    // Give the recogniser a moment to flush the last words.
    setTimeout(() => { try { this.rec.stop(); } catch { /* already stopped */ } }, 250);
  }

  cancel() {
    if (!this.rec) return;
    this.stopRequested = true;
    this.active = false;
    try { this.rec.abort(); } catch { /* ignore */ }
  }

  // Join final segments; build up to 3 whole-utterance alternatives.
  combine() {
    if (!this.finals.length) return { transcript: '', confidence: 0, alternatives: [] };
    const top = this.finals.map((a) => a[0]);
    const transcript = top.map((a) => a.transcript).join(' ').trim();
    const confs = top.map((a) => a.confidence).filter((c) => c > 0);
    const confidence = confs.length ? confs.reduce((s, c) => s + c, 0) / confs.length : 0;
    const alternatives = [];
    for (let k = 1; k < 3; k++) {
      const alt = this.finals.map((a) => (a[k] || a[0]).transcript).join(' ').trim();
      if (alt && alt !== transcript && !alternatives.includes(alt)) alternatives.push(alt);
    }
    return { transcript, confidence, alternatives };
  }
}

/* ---------------- Speech synthesis (read-back) ---------------- */

let voices = [];
function loadVoices() { voices = voiceSupport.tts ? speechSynthesis.getVoices() : []; }
if (voiceSupport.tts) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}

export function hasVoiceFor(lang) {
  const base = lang.split('-')[0];
  return voices.some((v) => v.lang === lang || v.lang.replace('_', '-').startsWith(base));
}

function pickVoice(lang) {
  const base = lang.split('-')[0];
  const exact = voices.filter((v) => v.lang.replace('_', '-') === lang);
  const loose = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const pool = exact.length ? exact : loose;
  // Prefer Google / natural voices where present.
  return pool.find((v) => /google|natural|neural/i.test(v.name)) || pool[0] || null;
}

let speakToken = 0;

// Speak text sentence by sentence (Chrome cuts off long utterances). Resolves when done.
export function speak(text, lang = 'hi-IN', { rate = 0.92 } = {}) {
  if (!voiceSupport.tts || !text) return Promise.resolve(false);
  const token = ++speakToken;
  speechSynthesis.cancel();
  const voice = pickVoice(lang);
  const parts = text.split(/(?<=[.?।!])\s+/).filter(Boolean);
  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (token !== speakToken) return resolve(false);
      if (i >= parts.length) return resolve(true);
      const u = new SpeechSynthesisUtterance(parts[i++]);
      u.lang = voice ? voice.lang : lang;
      if (voice) u.voice = voice;
      u.rate = rate;
      u.onend = next;
      u.onerror = () => resolve(false);
      speechSynthesis.speak(u);
    };
    next();
    // Safety net if the engine never fires onend (some Linux/Android builds).
    setTimeout(() => { if (token === speakToken) resolve(true); }, 2500 + text.length * 90);
  });
}

// Play audio from the server (base64 WAV) as the read-back, when the phone has no voice for it.
let currentAudio = null;
export function playAudio(base64, mime = 'audio/wav') {
  const token = ++speakToken;
  if (voiceSupport.tts) speechSynthesis.cancel();
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  return new Promise((resolve) => {
    try {
      const a = new Audio(`data:${mime};base64,${base64}`);
      currentAudio = a;
      a.onended = () => { if (currentAudio === a) currentAudio = null; resolve(token === speakToken); };
      a.onerror = () => resolve(false);
      a.play().catch(() => resolve(false));
    } catch { resolve(false); }
  });
}

export function stopSpeaking() {
  speakToken++;
  if (voiceSupport.tts) speechSynthesis.cancel();
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
}

/* ---------------- Mic level meter ---------------- */

export class MicMeter {
  constructor(onLevel) {
    this.onLevel = onLevel;
    this.stream = null;
    this.ctx = null;
    this.raf = 0;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) return false;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return false;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const src = this.ctx.createMediaStreamSource(this.stream);
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const rms = Math.sqrt(sum / buf.length);
      this.onLevel(Math.min(1, rms * 4.5));
      this.raf = requestAnimationFrame(tick);
    };
    tick();
    return true;
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.stream = null;
    this.ctx = null;
    this.onLevel(0);
  }
}

/* ---------------- Server speech: record 16 kHz mono WAV ---------------- */
// For Sarvam / Wispr API: record with MediaRecorder, decode, resample to 16 kHz mono, encode WAV.

export const cloudSupport = typeof window !== 'undefined' && 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia);

function encodeWav(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buf;
}

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function blobToWav16k(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const rate = 16000;
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    return { base64: toBase64(encodeWav(rendered.getChannelData(0), rate)), seconds: decoded.duration };
  } finally {
    ctx.close().catch(() => {});
  }
}

export class CloudRecorder {
  constructor({ onState, onResult, onError }) {
    this.onState = onState; this.onResult = onResult; this.onError = onError;
    this.rec = null; this.stream = null; this.chunks = []; this.active = false; this.startedAt = 0;
  }

  async start() {
    if (!cloudSupport) { this.onError?.('unsupported'); return false; }
    if (this.active) return true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch { this.onError?.('not-allowed'); return false; }
    this.chunks = [];
    this.rec = new MediaRecorder(this.stream);
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.onstop = async () => {
      this.stream.getTracks().forEach((t) => t.stop());
      this.active = false;
      this.onState?.('processing');
      const duration = performance.now() - this.startedAt;
      try {
        const blob = new Blob(this.chunks, { type: this.rec.mimeType || 'audio/webm' });
        const wav = await blobToWav16k(blob);
        this.onResult?.(wav, { duration });
      } catch {
        this.onError?.('decode');
      }
    };
    this.startedAt = performance.now();
    this.rec.start();
    this.active = true;
    this.onState?.('listening');
    this.maxTimer = setTimeout(() => this.stop(), 60000);
    return true;
  }

  stop() {
    clearTimeout(this.maxTimer);
    if (this.rec && this.active && this.rec.state !== 'inactive') this.rec.stop();
  }
}
