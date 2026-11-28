// Talking to the server. The clerk's PIN (when the server has one) is asked for once and kept for
// this browser session only. Wrong PINs and lockouts are explained, never retried in a loop.
export function createApi({ text, toast, onUnlock }) {
  const pinStore = {
    get() { try { return sessionStorage.getItem('bs_pin') || ''; } catch { return ''; } },
    set(v) { try { sessionStorage.setItem('bs_pin', v); } catch { /* private mode */ } },
  };
  const authHeaders = () => (pinStore.get() ? { 'x-agent-pin': pinStore.get() } : {});

  let pinPrompt = null;
  function askPin(message = '') {
    if (pinPrompt) return pinPrompt;
    pinPrompt = new Promise((resolve) => {
      const dlg = document.getElementById('pinDialog');
      const input = document.getElementById('pinInput');
      const err = document.getElementById('pinError');
      err.hidden = !message;
      err.textContent = message;
      input.value = '';
      dlg.showModal();
      setTimeout(() => input.focus(), 30);
      dlg.addEventListener('close', () => {
        pinPrompt = null;
        const v = input.value.trim();
        if (v) pinStore.set(v);
        resolve(Boolean(v));
      }, { once: true });
    });
    return pinPrompt;
  }

  // Up to three tries at the PIN; the server's lockout (429) ends it sooner.
  async function rawFetch(url, opts = {}, tries = 3) {
    const res = await fetch(url, { ...opts, headers: { ...authHeaders(), ...(opts.headers || {}) } });
    if (res.status === 401 && tries > 0) {
      const hadPin = Boolean(pinStore.get());
      if (await askPin(hadPin ? text('pinWrong') : '')) {
        const again = await rawFetch(url, opts, tries - 1);
        if (again.ok && tries === 3) onUnlock?.();
        return again;
      }
    }
    if (res.status === 429) {
      const body = await res.clone().json().catch(() => ({}));
      if (body.pin) { pinStore.set(''); toast(`${text('pinLocked')} (${body.locked || 15} min)`); }
    }
    return res;
  }

  async function api(url, opts = {}) {
    const res = await rawFetch(url, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `HTTP ${res.status}`), { status: res.status });
    return out;
  }

  // Downloads that need the PIN header (a plain link can't send it).
  async function download(url, name, note) {
    try {
      const res = await rawFetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const href = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 5000);
      if (note) toast(note);
    } catch (e) { toast(`Download failed: ${e.message}`); }
  }

  return { pinStore, rawFetch, api, download };
}
