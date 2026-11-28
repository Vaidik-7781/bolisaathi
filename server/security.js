// Clerk PINs, brute-force lockout, client IP, rate limiting and security headers.
import crypto from 'node:crypto';

/* ---------------- Who is calling ---------------- */

// Behind a reverse proxy (Render, Railway, nginx) the socket address is the proxy's. Set
// TRUST_PROXY to the number of proxies in front of the app (Render: 1) and the client address is
// taken from X-Forwarded-For, counting from the right, so a client can't spoof it.
const TRUST_PROXY = Math.max(0, parseInt(process.env.TRUST_PROXY || '0', 10) || 0);
export function clientIp(req) {
  const sock = req.socket?.remoteAddress || '';
  if (!TRUST_PROXY) return sock;
  const hops = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!hops.length) return sock;
  return hops[Math.max(0, hops.length - TRUST_PROXY)];
}

/* ---------------- PINs ---------------- */

// AGENT_PIN: one PIN for the commission agent. CLERK_PINS: one per clerk, "Raju:482913,Sita:771204".
// With per-clerk PINs, each sealed lot records which clerk entered it.
function parsePins() {
  const list = [];
  if (process.env.AGENT_PIN) list.push({ name: (process.env.AGENT_NAME || 'Agent').slice(0, 40), pin: String(process.env.AGENT_PIN) });
  // Anything after a # is a comment (some .env loaders keep inline comments in the value).
  for (const part of String(process.env.CLERK_PINS || '').split('#')[0].split(',')) {
    const i = part.indexOf(':');
    if (i < 1) continue;
    const name = part.slice(0, i).trim().slice(0, 40), pin = part.slice(i + 1).trim();
    if (name && pin) list.push({ name, pin });
  }
  return list;
}
const PINS = parsePins();
export const pinEnabled = () => PINS.length > 0;
export const weakPins = () => PINS.filter((p) => p.pin.length < 6).map((p) => p.name);
export const resetAllowed = () => process.env.ALLOW_RESET !== 'false';

// Lockout: 5 wrong PINs from one address in 15 minutes locks that address for 15 minutes. If more
// than 50 wrong PINs arrive from anywhere in 15 minutes (someone rotating addresses), only addresses
// that logged in successfully in the last 12 hours may try for the next 15 minutes.
const WINDOW = 15 * 60 * 1000;
const PER_IP = 5, GLOBAL = 50, TRUST_FOR = 12 * 60 * 60 * 1000;
const fails = new Map();        // ip -> [timestamps]
let globalFails = [];
let globalLockUntil = 0;
const trusted = new Map();      // ip -> last successful login

const recent = (xs, now) => xs.filter((t) => now - t < WINDOW);

function lockedFor(ip, now) {
  const f = recent(fails.get(ip) || [], now);
  if (f.length >= PER_IP) return Math.max(1, Math.ceil((f[0] + WINDOW - now) / 60000));
  const isTrusted = now - (trusted.get(ip) || 0) < TRUST_FOR;
  if (globalLockUntil > now && !isTrusted) return Math.ceil((globalLockUntil - now) / 60000);
  return 0;
}

function matchPin(given) {
  const got = Buffer.from(given);
  let found = null;
  for (const p of PINS) {
    const want = Buffer.from(p.pin);
    // Compare every PIN, always, so timing doesn't reveal which one nearly matched.
    const same = got.length === want.length && crypto.timingSafeEqual(got, want);
    if (same && !found) found = p;
  }
  return found;
}

// auth(req) -> { ok, clerk, locked (minutes), tried }
export function auth(req) {
  if (!pinEnabled()) return { ok: true, clerk: null, tried: false };
  const given = String(req.headers['x-agent-pin'] || '');
  if (!given) return { ok: false, clerk: null, tried: false };
  const ip = clientIp(req), now = Date.now();
  const locked = lockedFor(ip, now);
  if (locked) return { ok: false, clerk: null, locked, tried: true };
  const p = matchPin(given);
  if (p) {
    trusted.set(ip, now);
    fails.delete(ip);
    return { ok: true, clerk: p.name, tried: true };
  }
  fails.set(ip, [...recent(fails.get(ip) || [], now), now]);
  globalFails = [...recent(globalFails, now), now];
  if (globalFails.length > GLOBAL) globalLockUntil = now + WINDOW;
  if (fails.size > 5000) for (const [k, v] of fails) if (!recent(v, now).length) fails.delete(k);
  return { ok: false, clerk: null, locked: lockedFor(ip, now), tried: true };
}

export function _resetAuthForTests() { fails.clear(); globalFails = []; globalLockUntil = 0; trusted.clear(); }

/* ---------------- Rate limits ---------------- */

// Token bucket per client address and bucket name.
const buckets = new Map();
export function rateLimit(req, name, perMinute) {
  const key = `${name}|${clientIp(req)}`;
  const now = Date.now();
  const b = buckets.get(key) || { tokens: perMinute, at: now };
  b.tokens = Math.min(perMinute, b.tokens + ((now - b.at) / 60000) * perMinute);
  b.at = now;
  if (b.tokens < 1) { buckets.set(key, b); return false; }
  b.tokens -= 1;
  buckets.set(key, b);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (now - v.at > 600000) buckets.delete(k);
  return true;
}

export const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'self' blob: data:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'X-Frame-Options': 'DENY',
};
