// Optional AI extraction with Google Gemini.
// The app works fully without it (on-device parser). With GEMINI_API_KEY set,
// the server asks Gemini to read the same transcript, and the client merges both.

const KEY = process.env.GEMINI_API_KEY || '';
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const TIMEOUT_MS = 6000;

export const llmEnabled = () => Boolean(KEY);
export const llmModel = () => MODEL;

const PROMPT = `You read one spoken result of an Indian agricultural mandi auction (boli).
The speech may be Hindi, Hinglish, Marathi, Punjabi or English, in Roman, Devanagari or Gurmukhi script,
and may contain speech-recognition mistakes. Extract the sale.

Rules:
- Hindi number words: "chaubees sau bees" = 2420, "saadhe atharah" = 18.5, "do hazaar chaar sau" = 2400.
- quantity_qtl is in quintals. 1 quintal = 100 kg. Convert kilos and tonnes.
- rate_per_quintal is rupees per quintal (usually 1000-10000 for these crops).
- crop must be one of: Wheat, Soybean, Onion, Mustard, Chana, Maize (or null).
- Write farmer_name and buyer_name in Roman script, Title Case. Keep company words like Traders, & Sons, Co.
- If a field is not clearly spoken, use null. Never invent a value.
- confidence is 0-1 per field: how sure you are it was spoken and heard correctly.

Known farmers today: {{FARMERS}}
Known buyers today: {{BUYERS}}
Prefer these exact spellings when the spoken name clearly refers to one of them.

Transcript: """{{TEXT}}"""`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    lot_no: { type: 'INTEGER', nullable: true },
    farmer_name: { type: 'STRING', nullable: true },
    crop: { type: 'STRING', nullable: true },
    quantity_qtl: { type: 'NUMBER', nullable: true },
    rate_per_quintal: { type: 'NUMBER', nullable: true },
    buyer_name: { type: 'STRING', nullable: true },
    confidence: {
      type: 'OBJECT',
      properties: {
        lot_no: { type: 'NUMBER' }, farmer_name: { type: 'NUMBER' }, crop: { type: 'NUMBER' },
        quantity_qtl: { type: 'NUMBER' }, rate_per_quintal: { type: 'NUMBER' }, buyer_name: { type: 'NUMBER' },
      },
    },
  },
};

export async function extractWithGemini(text, { farmers = [], buyers = [] } = {}) {
  if (!KEY) return { ok: false, reason: 'key_not_set' };
  const prompt = PROMPT
    .replace('{{TEXT}}', String(text).slice(0, 800))
    .replace('{{FARMERS}}', farmers.slice(0, 50).join(', ') || 'none')
    .replace('{{BUYERS}}', buyers.slice(0, 50).join(', ') || 'none');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      signal: ctrl.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: SCHEMA },
      }),
    });
    if (!res.ok) return { ok: false, reason: `gemini_http_${res.status}` };
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return { ok: false, reason: 'gemini_empty' };
    return { ok: true, model: MODEL, result: JSON.parse(raw) };
  } catch (e) {
    return { ok: false, reason: e.name === 'AbortError' ? 'gemini_timeout' : 'gemini_error' };
  } finally {
    clearTimeout(timer);
  }
}
