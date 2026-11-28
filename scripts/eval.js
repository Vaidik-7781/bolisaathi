// Accuracy evaluation of BoliSaathi's understanding layer.
//
//   npm run eval            prints the table and writes docs/EVAL.md
//
// What it measures: given the text a speech recogniser produces, how often each field of the parchi
// (lot, farmer, crop, weight, rate, buyer) comes out right, across 13 languages and several speaking
// styles, with simulated recogniser noise (misspelt names, fillers, no punctuation, word-order changes).
// What it does not measure: the recogniser itself (audio to text). That needs real recordings from a yard.
import fs from 'node:fs';
import { extractFields, nameKey, similarity, HINDI_ROMAN_WORDS } from '../public/js/parser.js';
import { CROPS, KNOWN_BUYERS, KNOWN_FARMERS } from '../public/js/data.js';

const ctx = { knownBuyers: KNOWN_BUYERS, knownFarmers: KNOWN_FARMERS };

/* ---------- deterministic randomness ---------- */
let seed = 20261127;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

/* ---------- Hindi number words ---------- */
const H = HINDI_ROMAN_WORDS;
function hindiNumber(n) {
  if (n < 100) return H[n];
  if (n % 100 === 0 && n < 10000) return `${H[n / 100]} sau`;
  if (n >= 1000 && n < 10000 && rnd() < 0.5) {
    const th = Math.floor(n / 1000), rest = n % 1000, hu = Math.floor(rest / 100), un = rest % 100;
    return [`${H[th]} hazaar`, hu ? `${H[hu]} sau` : '', un ? H[un] : ''].filter(Boolean).join(' ');
  }
  return `${H[Math.floor(n / 100)]} sau${n % 100 ? ` ${H[n % 100]}` : ''}`; // "chaubees sau bees"
}
const hindiQty = (q) => (q % 1 === 0.5 ? `saadhe ${H[Math.floor(q)]}` : H[q]);

/* ---------- names in scripts ---------- */
const FARMERS = [
  { en: 'Ramesh Yadav', hi: 'रमेश यादव', pa: 'ਰਮੇਸ਼ ਯਾਦਵ' },
  { en: 'Sunita Patidar', hi: 'सुनीता पाटीदार', pa: 'ਸੁਨੀਤਾ ਪਾਟੀਦਾਰ' },
  { en: 'Harpreet Singh', hi: 'हरप्रीत सिंह', pa: 'ਹਰਪ੍ਰੀਤ ਸਿੰਘ' },
  { en: 'Mohan Lal Meena', hi: 'मोहन लाल मीणा', pa: 'ਮੋਹਨ ਲਾਲ ਮੀਣਾ' },
  { en: 'Kailash Choudhary', hi: 'कैलाश चौधरी', pa: 'ਕੈਲਾਸ਼ ਚੌਧਰੀ' },
];
const BUYERS = [
  { en: 'Balaji Traders', hi: 'बालाजी ट्रेडर्स', pa: 'ਬਾਲਾਜੀ ਟ੍ਰੇਡਰਜ਼' },
  { en: 'Agrawal & Sons', alt: 'Agrawal and Sons', hi: 'अग्रवाल एंड संस', pa: 'ਅਗਰਵਾਲ ਐਂਡ ਸੰਨਜ਼' },
  { en: 'Gurdev Singh & Co', alt: 'Gurdev Singh and Co', hi: 'गुरदेव सिंह एंड कंपनी', pa: 'ਗੁਰਦੇਵ ਸਿੰਘ ਐਂਡ ਕੋ' },
  { en: 'Shree Ganesh Trading Co', alt: 'Shree Ganesh Trading', hi: 'श्री गणेश ट्रेडिंग', pa: 'ਸ਼੍ਰੀ ਗਣੇਸ਼ ਟ੍ਰੇਡਿੰਗ' },
];
// Unknown names written in each script: these must be kept as spoken.
const LOCAL = {
  bn: { lot: 'লট', q: 'কুইন্টাল', rs: 'টাকা', farmers: ['রহিম শেখ', 'সুবল দাস'], buyers: ['বালাজি ট্রেডার্স', 'মা তারা ট্রেডার্স'] },
  ta: { lot: 'லாட்', q: 'குவிண்டால்', rs: 'ரூபாய்', farmers: ['முருகன்', 'செல்வம்'], buyers: ['ஸ்ரீ கணேஷ் டிரேடர்ஸ்', 'லட்சுமி டிரேடர்ஸ்'] },
  te: { lot: 'లాట్', q: 'క్వింటాల్', rs: 'రూపాయలు', farmers: ['రామారావు', 'వెంకటేష్'], buyers: ['బాలాజీ ట్రేడర్స్', 'శ్రీ సాయి ట్రేడర్స్'] },
  gu: { lot: 'ઢગલો', q: 'ક્વિન્ટલ', rs: 'રૂપિયા', farmers: ['રમેશભાઈ', 'કાનજીભાઈ'], buyers: ['જય અંબે ટ્રેડર્સ', 'બાલાજી ટ્રેડર્સ'] },
  kn: { lot: 'ಲಾಟ್', q: 'ಕ್ವಿಂಟಾಲ್', rs: 'ರೂಪಾಯಿ', farmers: ['ಬಸವರಾಜ', 'ಮಂಜುನಾಥ'], buyers: ['ಶ್ರೀ ಟ್ರೇಡರ್ಸ್', 'ಬಾಲಾಜಿ ಟ್ರೇಡರ್ಸ್'] },
  ml: { lot: 'ലോട്ട്', q: 'ക്വിന്റൽ', rs: 'രൂപ', farmers: ['ജോസഫ്', 'രാജൻ'], buyers: ['മാതാ ട്രേഡേഴ്സ്', 'ശ്രീ ട്രേഡേഴ്സ്'] },
  or: { lot: 'ଲଟ୍', q: 'କ୍ୱିଣ୍ଟାଲ', rs: 'ଟଙ୍କା', farmers: ['ରମେଶ ସାହୁ', 'ବିଜୟ ପ୍ରଧାନ'], buyers: ['ମା ତାରିଣୀ ଟ୍ରେଡର୍ସ', 'ଜଗନ୍ନାଥ ଟ୍ରେଡର୍ସ'] },
  ur: { lot: 'ڈھیری', q: 'کوئنٹل', rs: 'روپے', farmers: ['رمیش یادو', 'سلیم خان'], buyers: ['بالاجی ٹریڈرز', 'نیو ٹریڈرز'] },
  mr: { lot: 'ढीग', q: 'क्विंटल', rs: 'रुपये', farmers: ['संजय पवार', 'सुनील जाधव'], buyers: ['बालाजी ट्रेडर्स', 'साई ट्रेडर्स'] },
  as: { lot: 'লট', q: 'কুইণ্টল', rs: 'টকা', farmers: ['ৰমেশ দাস', 'বিপুল শইকীয়া'], buyers: ['মা কামাখ্যা ট্ৰেডাৰ্চ', 'বালাজী ট্ৰেডাৰ্চ'] },
};
const NATIVE_DIGITS = { bn: 0x09E6, as: 0x09E6, or: 0x0B66, ur: 0x06F0, gu: 0x0AE6, ta: null, te: null, kn: null, ml: null, mr: 0x0966 };
const toNative = (n, lang) => {
  const z = NATIVE_DIGITS[lang];
  return z && rnd() < 0.6 ? String(n).replace(/\d/g, (d) => String.fromCharCode(z + Number(d))) : String(n);
};

/* ---------- recogniser noise ---------- */
function typo(name) {
  if (!/^[A-Za-z ]+$/.test(name) || name.length < 6) return name;
  const i = int(1, name.length - 2);
  const c = name[i];
  if (c === ' ') return name;
  const swaps = { a: 'e', e: 'a', i: 'ee', o: 'u', u: 'oo', s: 'sh', d: 't', t: 'd' };
  return name.slice(0, i) + (swaps[c.toLowerCase()] || c) + name.slice(i + 1);
}
const FILLERS = ['haan bhai', 'suno', 'ok', 'toh', 'achha'];

/* ---------- case builders ---------- */
const CROP_KEYS = ['Wheat', 'Soybean', 'Onion', 'Chana', 'Maize', 'Mustard', 'Paddy', 'Potato', 'Groundnut', 'Tomato'];
const RATE = { Wheat: [2400, 3700], Soybean: [6800, 8700], Onion: [1500, 5000], Chana: [6000, 8000], Maize: [2200, 2900], Mustard: [6500, 9500], Paddy: [2100, 3200], Potato: [600, 2500], Groundnut: [6000, 8500], Tomato: [1200, 4500] };
const ROMAN_CROP = { Wheat: ['gehu', 'gehun', 'kanak', 'wheat'], Soybean: ['soyabean', 'soybean'], Onion: ['pyaz', 'kanda', 'onion'], Chana: ['chana', 'gram'], Maize: ['makka', 'maize'], Mustard: ['sarson', 'mustard'], Paddy: ['dhan', 'paddy'], Potato: ['aloo', 'potato'], Groundnut: ['moongfali', 'groundnut'], Tomato: ['tamatar', 'tomato'] };

function hinglishCase(style) {
  const f = pick(FARMERS), b = pick(BUYERS), crop = pick(CROP_KEYS);
  const lot = int(1, 99), qty = rnd() < 0.2 ? int(3, 40) + 0.5 : int(2, 60);
  const [lo, hi] = RATE[crop];
  const rate = Math.round(int(lo, hi) / 10) * 10;
  const words = style !== 'digits';
  const L = words ? H[lot] : lot, Q = words ? hindiQty(qty) : qty, R = words ? hindiNumber(rate) : rate;
  const c = pick(ROMAN_CROP[crop]);
  let farmer = f.en, buyer = rnd() < 0.5 && b.alt ? b.alt : b.en;
  if (style === 'noisy') { farmer = typo(farmer); buyer = typo(buyer); }
  const templates = [
    `Dheri ${L}, ${farmer}, ${Q} quintal ${c}, ${R} final, ${buyer}`,
    `dheri ${L} ${farmer} ka ${Q} quintal ${c} rate ${R} rupaye ${buyer} ko`,
    `${farmer} ka ${Q} quintal ${c}, ${R} final, ${buyer}, dheri ${L}`,
    `lot ${L}, ${farmer}, ${c} ${Q} quintal, bhav ${R}, kharidar ${buyer}`,
  ];
  let text = pick(templates);
  if (style === 'noisy') {
    text = text.replace(/,/g, '');
    if (rnd() < 0.6) text = `${pick(FILLERS)} ${text}`;
    if (rnd() < 0.5) text = text.toLowerCase();
  }
  return { lang: style === 'noisy' ? 'hi (Roman, noisy)' : words ? 'hi (Roman, number words)' : 'hi (Roman, digits)', text,
    expect: { lot_no: lot, farmer_name: f.en, crop, quantity_qtl: qty, rate_per_quintal: rate, buyer_name: b.en } };
}

function devaCase(script) {
  const f = pick(FARMERS), b = pick(BUYERS), crop = pick(CROP_KEYS);
  const lot = int(1, 99), qty = int(2, 60);
  const [lo, hi] = RATE[crop];
  const rate = Math.round(int(lo, hi) / 10) * 10;
  if (script === 'hi') {
    const t = `ढेरी ${lot} ${f.hi} ${qty} क्विंटल ${CROPS[crop].names.hi} ${rate} फाइनल ${b.hi}`;
    return { lang: 'hi (Devanagari)', text: t, expect: { lot_no: lot, farmer_name: f.en, crop, quantity_qtl: qty, rate_per_quintal: rate, buyer_name: b.en } };
  }
  const t = `ਢੇਰੀ ${lot} ${f.pa} ${qty} ਕੁਇੰਟਲ ${CROPS[crop].names.pa} ${rate} ਫਾਈਨਲ ${b.pa}`;
  return { lang: 'pa (Gurmukhi)', text: t, expect: { lot_no: lot, farmer_name: f.en, crop, quantity_qtl: qty, rate_per_quintal: rate, buyer_name: b.en } };
}

function localCase(lang) {
  const L = LOCAL[lang];
  const crop = pick(CROP_KEYS);
  const farmer = pick(L.farmers), buyer = pick(L.buyers);
  const lot = int(1, 99), qty = int(2, 60);
  const [lo, hi] = RATE[crop];
  const rate = Math.round(int(lo, hi) / 10) * 10;
  const name = CROPS[crop].names[lang] || CROPS[crop].names.en;
  const order = rnd() < 0.7
    ? `${L.lot} ${toNative(lot, lang)} ${farmer} ${toNative(qty, lang)} ${L.q} ${name} ${toNative(rate, lang)} ${L.rs} ${buyer}`
    : `${name} ${L.lot} ${toNative(lot, lang)} ${farmer} ${toNative(qty, lang)} ${L.q} ${toNative(rate, lang)} ${L.rs} ${buyer}`;
  return { lang, text: order, expect: { lot_no: lot, farmer_name: farmer, crop, quantity_qtl: qty, rate_per_quintal: rate, buyer_name: buyer } };
}

function englishCase() {
  const f = pick(FARMERS), b = pick(BUYERS), crop = pick(CROP_KEYS);
  const lot = int(1, 99), qty = int(2, 60);
  const [lo, hi] = RATE[crop];
  const rate = Math.round(int(lo, hi) / 10) * 10;
  const t = pick([
    `Lot ${lot}, ${f.en}, ${qty} quintal ${crop.toLowerCase()}, rate ${rate} rupees, buyer ${b.en}`,
    `${f.en} sold ${qty} quintal ${crop.toLowerCase()} to ${b.en} at ${rate} per quintal, lot ${lot}`,
  ]);
  return { lang: 'en', text: t, expect: { lot_no: lot, farmer_name: f.en, crop, quantity_qtl: qty, rate_per_quintal: rate, buyer_name: b.en } };
}

// Hard cases written by hand: tricky number words, kilos, partial names, crop words inside names.
const HARD = [
  ['Dheri chaudah, Ramesh Yadav, atharah quintal gehu, chaubees sau bees final, Balaji Traders', { lot_no: 14, farmer_name: 'Ramesh Yadav', crop: 'Wheat', quantity_qtl: 18, rate_per_quintal: 2420, buyer_name: 'Balaji Traders' }],
  ['dheri solah Harpreet Singh saadhe nau quintal soyabean chhihattar sau chaalis final Gurdev Singh and Co', { lot_no: 16, farmer_name: 'Harpreet Singh', crop: 'Soybean', quantity_qtl: 9.5, rate_per_quintal: 7640, buyer_name: 'Gurdev Singh & Co' }],
  ['Sunita Patidar ka 950 kilo soyabean, rate 7610 rupaye, Agrawal and Sons ko', { farmer_name: 'Sunita Patidar', crop: 'Soybean', quantity_qtl: 9.5, rate_per_quintal: 7610, buyer_name: 'Agrawal & Sons' }],
  ['Dheri 20, Dhan Singh, 20 quintal gehu, 2400 final, Balaji Traders', { lot_no: 20, farmer_name: 'Dhan Singh', crop: 'Wheat', quantity_qtl: 20, rate_per_quintal: 2400, buyer_name: 'Balaji Traders' }],
  ['dheri 3 Kailash 22 quintal gehu do hazaar chaar sau final Balaji Tredars', { lot_no: 3, farmer_name: 'Kailash Choudhary', crop: 'Wheat', quantity_qtl: 22, rate_per_quintal: 2400, buyer_name: 'Balaji Traders' }],
  ['dheri 5 mohan lal 2 ton makka 2600 rupaye shree ganesh trading', { lot_no: 5, farmer_name: 'Mohan Lal Meena', crop: 'Maize', quantity_qtl: 20, rate_per_quintal: 2600, buyer_name: 'Shree Ganesh Trading Co' }],
  ['ढेरी चौदह रमेश यादव अठारह क्विंटल गेहूं चौबीस सौ बीस फाइनल बालाजी ट्रेडर्स', { lot_no: 14, farmer_name: 'Ramesh Yadav', crop: 'Wheat', quantity_qtl: 18, rate_per_quintal: 2420, buyer_name: 'Balaji Traders' }],
  ['lot 9 Savitri Bai Pawar paune bees quintal chana saadhe saat hazaar Maa Annapurna Enterprises', { lot_no: 9, farmer_name: 'Savitri Bai Pawar', crop: 'Chana', quantity_qtl: 19.75, rate_per_quintal: 7500, buyer_name: 'Maa Annapurna Enterprises' }],
  ['dheri 7 harpreet 2,420 final 18 quintal kanak gurdev singh & co', { lot_no: 7, farmer_name: 'Harpreet Singh', crop: 'Wheat', quantity_qtl: 18, rate_per_quintal: 2420, buyer_name: 'Gurdev Singh & Co' }],
  ['dheri 12 Ramesh Yadav 40 quintal pyaz ikkis sau pachaas rupaye prati quintal Balaji Traders', { lot_no: 12, farmer_name: 'Ramesh Yadav', crop: 'Onion', quantity_qtl: 40, rate_per_quintal: 2150, buyer_name: 'Balaji Traders' }],
].map(([text, expect]) => ({ lang: 'hand-written hard cases', text, expect }));

/* ---------- build the set ---------- */
const cases = [...HARD];
// Held-out v1 was scored blind once (60.0% / 92.1%), then used for fixes, so it is now part of the tuned set.
const V1 = JSON.parse(fs.readFileSync(new URL('./heldout-v1.json', import.meta.url), 'utf8'));
for (const [text, expect] of V1.cases) cases.push({ lang: 'earlier held-out (v1, now tuned)', text, expect });
for (let i = 0; i < 30; i++) cases.push(hinglishCase('words'));
for (let i = 0; i < 15; i++) cases.push(hinglishCase('digits'));
for (let i = 0; i < 30; i++) cases.push(hinglishCase('noisy'));
for (let i = 0; i < 15; i++) cases.push(devaCase('hi'));
for (let i = 0; i < 10; i++) cases.push(devaCase('pa'));
for (let i = 0; i < 10; i++) cases.push(englishCase());
for (const lang of Object.keys(LOCAL)) for (let i = 0; i < 8; i++) cases.push(localCase(lang));

/* ---------- score ---------- */
const FIELDS = ['lot_no', 'farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'buyer_name'];
const nameOk = (got, want) => got != null && (got === want || similarity(nameKey(got), nameKey(want)) >= 0.85);
const fieldOk = (f, got, want) => (f === 'farmer_name' || f === 'buyer_name' ? nameOk(got, want) : got === want);

const byLang = {};
const totals = Object.fromEntries(FIELDS.map((f) => [f, { ok: 0, n: 0 }]));
let exact = 0;
const failures = [];
for (const c of cases) {
  const r = extractFields(c.text, ctx);
  const L = (byLang[c.lang] = byLang[c.lang] || { n: 0, exact: 0, fields: 0, fieldsOk: 0 });
  L.n++;
  let all = true;
  for (const f of Object.keys(c.expect)) {
    const ok = fieldOk(f, r.fields[f], c.expect[f]);
    totals[f].n++; if (ok) totals[f].ok++;
    L.fields++; if (ok) L.fieldsOk++;
    if (!ok) { all = false; if (failures.length < 25) failures.push({ lang: c.lang, text: c.text, field: f, got: r.fields[f], want: c.expect[f] }); }
  }
  if (all) { exact++; L.exact++; }
}

const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;

/* ---------- held-out set: not used for tuning ---------- */
const HELD = JSON.parse(fs.readFileSync(new URL('./heldout.json', import.meta.url), 'utf8'));
let heldExact = 0, heldFields = 0, heldOk = 0;
const heldMisses = [];
for (const [text, expect] of HELD.cases) {
  const r = extractFields(text, ctx);
  let all = true;
  for (const f of Object.keys(expect)) {
    heldFields++;
    if (fieldOk(f, r.fields[f], expect[f])) heldOk++;
    else { all = false; heldMisses.push({ text, field: f, got: r.fields[f], want: expect[f] }); }
  }
  if (all) heldExact++;
}
const fieldNames = { lot_no: 'Lot number', farmer_name: 'Farmer', crop: 'Crop', quantity_qtl: 'Weight', rate_per_quintal: 'Rate', buyer_name: 'Buyer' };
const allFields = FIELDS.reduce((s, f) => s + totals[f].n, 0), allOk = FIELDS.reduce((s, f) => s + totals[f].ok, 0);

let md = `# Understanding accuracy\n\nGenerated by \`npm run eval\` on ${new Date().toISOString().slice(0, 10)}. Deterministic: the same code gives the same numbers.\n\n`;
md += `**Read this first.** There are two numbers here and only one of them is a fair accuracy claim.\n\n`;
md += `- The **held-out set** is the fair one: sentences written after the parser was last changed, scored once, never tuned on.\n`;
md += `- The **regression suite** (${cases.length} sentences in 13 languages and scripts) was written by the same people who wrote the parser, so it is expected to score high. Its job is to stop old bugs coming back, not to prove accuracy.\n`;
md += `- Neither measures the speech recogniser (audio to text) in a noisy yard. That is what the field test (\`/fieldtest\`, docs/FIELD_TEST.md) is for. In the app, every rate and weight is read back aloud before anyone agrees.\n\n`;
md += `## Regression suite\n\n| Measure | Result |\n|---|---|\n| Every field right in the sentence | **${pct(exact, cases.length)}** (${exact} of ${cases.length}) |\n| Fields right | **${pct(allOk, allFields)}** (${allOk} of ${allFields}) |\n\n`;
md += `## Held-out set\n\nFirst blind score (set v1, before any fixes): **${V1.first_blind_score.sentences_all_right_pct}%** of sentences fully right, **${V1.first_blind_score.fields_right_pct}%** of fields. That set exposed real bugs (split numbers, surnames that are number words, loose name matching, three missing crops), which were fixed; it then joined the tuned set.\n\nCurrent held-out set (v2): ${HELD.cases.length} sentences written after the parser was last tuned, in the styles clerks and recognisers actually produce (split numbers like "24 60", kilos after quintals, bags with a stated weight, fillers, honorifics, Devanagari and Gurmukhi). They are scored as they are and are never used for tuning. **This is the fairer number.**\n\n| Measure | Result |\n|---|---|\n| Every field right in the sentence | **${pct(heldExact, HELD.cases.length)}** (${heldExact} of ${HELD.cases.length}) |\n| Fields right | **${pct(heldOk, heldFields)}** (${heldOk} of ${heldFields}) |\n\n${heldMisses.length ? `Misses:\n\n| Sentence | Field | Got | Expected |\n|---|---|---|---|\n${heldMisses.map((x) => `| ${x.text.replace(/\|/g, '/')} | ${x.field} | ${x.got ?? '—'} | ${x.want} |`).join('\n')}\n\n` : ''}`;
md += `## By field\n\n| Field | Right |\n|---|---|\n${FIELDS.map((f) => `| ${fieldNames[f]} | ${pct(totals[f].ok, totals[f].n)} (${totals[f].ok}/${totals[f].n}) |`).join('\n')}\n\n`;
md += `The rate is the field that matters most. Whatever the parser gets, the clerk hears it read back digit by digit and can correct it before the parchi is sealed.\n\n`;
md += `## By language and style\n\n| Language / style | Sentences | All fields right | Fields right |\n|---|---|---|---|\n${Object.entries(byLang).map(([k, v]) => `| ${k} | ${v.n} | ${pct(v.exact, v.n)} | ${pct(v.fieldsOk, v.fields)} |`).join('\n')}\n\n`;
md += `## Misses (up to 25)\n\n| Language | Sentence | Field | Got | Expected |\n|---|---|---|---|---|\n${failures.map((x) => `| ${x.lang} | ${x.text.replace(/\|/g, '/')} | ${x.field} | ${x.got ?? '—'} | ${x.want} |`).join('\n') || '| | none | | | |'}\n`;

// The fair number first: held-out, then the regression suite and its breakdowns.
const parts = md.split(/\n(?=## )/);
const held = parts.find((x) => x.startsWith('## Held-out'));
md = [parts[0], held, ...parts.slice(1).filter((x) => x !== held)].join('\n');
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/EVAL.md', md);
console.log(`Sentences: ${cases.length}. All fields right: ${pct(exact, cases.length)}. Fields right: ${pct(allOk, allFields)}.`);
console.log(`Held-out: ${HELD.cases.length}. All fields right: ${pct(heldExact, HELD.cases.length)}. Fields right: ${pct(heldOk, heldFields)}.`);
for (const x of heldMisses) console.log(`  held-out miss ${x.field}: got ${JSON.stringify(x.got)} want ${JSON.stringify(x.want)}  <- ${x.text}`);
for (const f of FIELDS) console.log(`  ${fieldNames[f].padEnd(11)} ${pct(totals[f].ok, totals[f].n)}`);
for (const [k, v] of Object.entries(byLang)) console.log(`  ${k.padEnd(28)} ${pct(v.fieldsOk, v.fields).padStart(6)}  (${v.n})`);
if (failures.length) console.log(`\nFirst misses:\n${failures.slice(0, 12).map((x) => `  [${x.lang}] ${x.field}: got ${JSON.stringify(x.got)} want ${JSON.stringify(x.want)}  <- ${x.text}`).join('\n')}`);
if (process.argv.includes('--strict') && (allOk / allFields < 0.9 || heldOk / heldFields < 0.9)) { console.error('Field accuracy below 90% (tuned or held-out set)'); process.exit(1); }
