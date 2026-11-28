// BoliSaathi on-device parser.
// Turns a spoken mandi auction call (Hindi, Hinglish, English, some Marathi/Punjabi,
// in Roman or Devanagari script) into structured fields with a confidence per field.
// Runs with no network and no API key. Shared by the browser app and the Node tests.

import { CROPS, MODAL_PRICES } from './data.js';

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

// Zero code points: Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam, Arabic-Indic, Extended Arabic-Indic.
const INDIC_ZEROS = [0x0966, 0x09E6, 0x0A66, 0x0AE6, 0x0B66, 0x0BE6, 0x0C66, 0x0CE6, 0x0D66, 0x0660, 0x06F0];

export function cleanDeva(s) {
  return s.replace(/ँ/g, 'ं').replace(/़/g, '').replace(/‍|‌/g, '');
}

// Loose Roman normalisation so "chaubees", "chaubis" and "chobis" meet in one key.
export function normRoman(w) {
  return w
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ou/g, 'au')
    .replace(/w/g, 'v')
    .replace(/ph/g, 'f')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/([bcdgjklmnprstv])h/g, '$1')
    .replace(/y$/g, 'i');
}

function isDeva(w) {
  return /[ऀ-ॿ]/.test(w);
}
function isGuru(w) {
  return /[਀-੿]/.test(w);
}

const NON_ASCII = /[\u0080-\uFFFF]/;

export function keyOf(w) {
  if (NON_ASCII.test(w)) return cleanDeva(w.normalize('NFC')).toLowerCase();
  return normRoman(w);
}

// Devanagari -> rough Roman, used only for matching names across scripts.
const D_CONS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
};
const D_VOW = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri', 'ऑ': 'o' };
const D_MATRA = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॅ': 'e', 'ॉ': 'o' };

export function translitDeva(str) {
  const s = str.normalize('NFC');
  let out = '';
  let hadVowel = false; // a vowel already sounded earlier in this word
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (/[\s,.!?]/.test(c)) { out += c; hadVowel = false; continue; }
    if (D_CONS[c]) {
      let cons = D_CONS[c];
      let j = i + 1;
      if (s[j] === '़') {
        cons = { 'ड': 'r', 'ढ': 'rh', 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'फ': 'f' }[c] || cons;
        j++;
      }
      out += cons;
      const after = s[j];
      if (after && D_MATRA[after]) { out += D_MATRA[after]; hadVowel = true; i = j; }
      else if (after === '्') { i = j; }
      else {
        const endOfWord = !after || /[\s,.!?]/.test(after);
        // Schwa deletion: "गुरदेव" -> gurdev, not guradev.
        const nextHasMatra = after && D_CONS[after] && (D_MATRA[s[j + 1]] || (s[j + 1] === '़' && D_MATRA[s[j + 2]]));
        const silent = endOfWord || (hadVowel && nextHasMatra);
        if (!silent || after === 'ं') { out += 'a'; hadVowel = true; }
        i = j - 1;
      }
    } else if (D_VOW[c]) { out += D_VOW[c]; hadVowel = true; }
    else if (c === 'ं' || c === 'ँ') out += 'n';
    else if (c === 'ः') out += 'h';
    else if (c === '्' || c === '़') continue;
    else out += c;
  }
  return out;
}

// Gurmukhi -> Devanagari: the two blocks share a layout (offset 0x100), plus tippi/addak.
export function guruToDeva(str) {
  return str
    .replace(/\u0A71/g, '')
    .replace(/\u0A70/g, '\u0902')
    .replace(/[\u0A00-\u0A6F]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x100));
}

export function nameKey(name) {
  const deva = isGuru(name) ? guruToDeva(name) : name;
  const roman = isDeva(deva) ? translitDeva(deva) : deva;
  return roman.split(/\s+/).map(normRoman)
    .filter((w) => w && !['and', 'end', 'aind', 'aend'].includes(w))   // "&", "and", "एंड", "ਐਂਡ"
    .map((w) => (['ko', 'kampani', 'kanpani', 'kampni', 'kanpni', 'company', 'compani'].includes(w) ? 'co' : w))
    .join(' ');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

export function similarity(a, b) {
  if (!a || !b) return 0;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

// Best fuzzy match of a spoken name against a list of known names.
// Company words, in Roman and as Devanagari/Gurmukhi transliterate them ("ट्रेडर्स" -> tredars, "ਟ੍ਰੇਡਰਜ਼" -> tredaraj).
const FIRM_SOURCE = ['traders', 'trader', 'trading', 'enterprises', 'enterprise', 'sons', 'son', 'co', 'brothers', 'bros', 'udyog',
  'mills', 'agro', 'corporation', 'company', 'ट्रेडर्स', 'ट्रेडर', 'ट्रेडिंग', 'एंटरप्राइजेज', 'संस', 'कंपनी', 'एग्रो', 'उद्योग', 'ब्रदर्स', 'मिल्स',
  'ਟ੍ਰੇਡਰਜ਼', 'ਟਰੇਡਰਜ਼', 'ਸੰਨਜ਼', 'ਕੰਪਨੀ'];
let FIRM_WORDS = null;
function isFirmWord(w) {
  if (!FIRM_WORDS) FIRM_WORDS = new Set(FIRM_SOURCE.flatMap((x) => nameKey(x).split(' ')).filter(Boolean));
  if (FIRM_WORDS.has(w)) return true;
  return w.length >= 5 && [...FIRM_WORDS].some((f) => f.length >= 5 && Math.abs(f.length - w.length) <= 1 && levenshtein(f, w) <= 1);
}
const coreOf = (key) => key.split(' ').filter((w) => !isFirmWord(w));

export function fuzzyMatch(spoken, known) {
  const k = nameKey(spoken);
  if (!k) return null;
  const kCore = coreOf(k);
  let best = null;
  const prefixHits = [];
  for (const cand of known) {
    const ck = nameKey(cand);
    const cCore = coreOf(ck);
    let score = similarity(k, ck);
    // "Bhagwati Traders" is not "Balaji Traders": the shared company word must not carry the match.
    if (kCore.length && cCore.length) {
      const coreScore = similarity(kCore.join(' '), cCore.join(' '));
      score = Math.min(score, coreScore + 0.05);
      // "Gurpreet Singh" is not "Harpreet Singh": different first names are different people.
      if (kCore.length >= 2 && cCore.length >= 2 && similarity(kCore[0], cCore[0]) < 0.8) score = Math.min(score, 0.6);
    }
    // A spoken prefix ("Balaji" for "Balaji Traders", "Kailash" for "Kailash Choudhary").
    const firstWords = ck.split(' ').slice(0, k.split(' ').length).join(' ');
    let pre = similarity(k, firstWords) * 0.92;
    if (kCore.length && cCore.length) pre = Math.min(pre, similarity(kCore.join(' '), cCore.slice(0, kCore.length).join(' ')) * 0.92 + 0.05);
    if (pre >= 0.72 && pre > score) prefixHits.push(cand);
    score = Math.max(score, pre);
    if (!best || score > best.score) best = { name: cand, score };
  }
  if (!best || best.score < 0.72) return null;
  // Complete a prefix only when it points to one known name; "Ramesh" with two Rameshes stays "Ramesh".
  if (prefixHits.includes(best.name) && new Set(prefixHits.map((n) => nameKey(n).split(' ')[0])).size === 1 && prefixHits.length > 1) return null;
  return best;
}

export function formatINR(n) {
  if (n == null || Number.isNaN(n)) return '';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n);
}

/* ------------------------------------------------------------------ */
/* Number words                                                        */
/* ------------------------------------------------------------------ */

// Index = value. Roman variants (normalised later) for 0..99.
const HI_ROMAN = [
  ['shunya', 'sunya', 'zero'],
  ['ek', 'ik'], ['do', 'doh'], ['teen', 'tin'], ['char', 'chaar', 'chār'], ['panch', 'paanch', 'paach'],
  ['chhah', 'chhe', 'che', 'chah', 'chhai'], ['saat', 'sat'], ['aath', 'ath'], ['nau', 'nao'], ['das', 'dus'],
  ['gyarah', 'gyara', 'gyaarah'], ['barah', 'baarah', 'bara'], ['terah', 'tera'], ['chaudah', 'chauda', 'chodah', 'choudah'],
  ['pandrah', 'pandra', 'pundrah'], ['solah', 'sola'], ['satrah', 'satra'], ['atharah', 'athara', 'attharah', 'atthara'],
  ['unnis', 'unnees', 'unis'], ['bees', 'bis'], ['ikkis', 'ikkees'], ['bais', 'baees', 'baaees', 'baais'],
  ['teis', 'tees_23', 'teyis'], ['chaubis', 'chaubees', 'chobis', 'chaubbis'], ['pachchis', 'pachis', 'pachees', 'pacchis'],
  ['chhabbis', 'chabbis', 'chhabbees'], ['sattais', 'sattaees', 'sataees'], ['atthais', 'athaais', 'athais', 'atthaees'],
  ['untis', 'unatis'], ['tees', 'tis'], ['ikattis', 'iktis', 'ikatees'], ['battis', 'battees', 'batis'],
  ['taintis', 'tentis', 'taitees'], ['chautis', 'chauntis', 'chontis'], ['paintis', 'pentis', 'paintees'],
  ['chhattis', 'chattis', 'chhattees'], ['saintis', 'sentis'], ['adtis', 'artis', 'adatis'], ['untalis', 'unchalis'],
  ['chalis', 'chaalis', 'chalees'], ['iktalis', 'ikatalis'], ['bayalis', 'biyalis'], ['taitalis', 'tentalis'],
  ['chavalis', 'chawalis', 'chumalis'], ['paintalis', 'pentalis'], ['chhiyalis', 'chiyalis'], ['saintalis', 'sentalis'],
  ['adtalis', 'artalis'], ['unchas', 'unchaas', 'unchaas'], ['pachas', 'pachaas'], ['ikyavan', 'ikyawan', 'ikkyavan'],
  ['bavan', 'baavan', 'bawan'], ['tirpan', 'tirepan'], ['chauvan', 'chauwan', 'chovan'], ['pachpan', 'pachapan'],
  ['chhappan', 'chappan'], ['sattavan', 'sattawan'], ['atthavan', 'athavan', 'atthawan'], ['unsath', 'unsaath'],
  ['saath_60'], ['iksath', 'iksaath'], ['basath', 'baasath'], ['tirsath', 'tiresath'], ['chausath', 'chaunsath'],
  ['painsath', 'pensath'], ['chhiyasath', 'chiyasath'], ['sadsath', 'sarsath'], ['adsath', 'arsath'],
  ['unhattar', 'unhatar'], ['sattar', 'sattaar'], ['ikhattar', 'ikahattar'], ['bahattar', 'bahatar'],
  ['tihattar', 'tihatar'], ['chauhattar', 'chohattar'], ['pachhattar', 'pachattar'], ['chhihattar', 'chihattar', 'chhiyattar', 'chiyattar', 'chhiyahattar'],
  ['satattar', 'sathattar', 'satahattar'], ['athattar', 'athhattar', 'athahattar'], ['unasi', 'unyasi', 'unaasi'],
  ['assi', 'assee', 'asi'], ['ikyasi', 'ikyaasi'], ['bayasi', 'biyasi'], ['tirasi', 'tiraasi'], ['chaurasi', 'chauraasi'],
  ['pachasi', 'pachaasi'], ['chhiyasi', 'chiyasi'], ['sattasi', 'sattaasi'], ['athasi', 'atthasi', 'athaasi'],
  ['navasi', 'nawasi'], ['nabbe', 'nabbey', 'nabe'], ['ikyanve', 'ikyaanve'], ['banve', 'baanve'],
  ['tiranve', 'tiraanve'], ['chauranve', 'chauraanve'], ['pachanve', 'pachaanve'], ['chhiyanve', 'chiyanve'],
  ['sattanve', 'sattaanve'], ['atthanve', 'athanve'], ['ninyanve', 'ninnyanve', 'ninyaanve'],
];

// First spelling of each Hindi number 0–99, used by the evaluation set to write numbers as words.
export const HINDI_ROMAN_WORDS = HI_ROMAN.map((v) => (v.find((w) => !w.includes('_')) || v[0]).split('_')[0]);

const HI_DEVA = [
  ['शून्य'], ['एक'], ['दो'], ['तीन'], ['चार'], ['पांच', 'पाँच'], ['छह', 'छः', 'छे', 'छै'], ['सात'], ['आठ'], ['नौ'], ['दस'],
  ['ग्यारह'], ['बारह'], ['तेरह'], ['चौदह'], ['पंद्रह', 'पन्द्रह'], ['सोलह'], ['सत्रह'], ['अठारह', 'अट्ठारह'], ['उन्नीस'], ['बीस'],
  ['इक्कीस'], ['बाईस'], ['तेईस'], ['चौबीस'], ['पच्चीस'], ['छब्बीस'], ['सत्ताईस'], ['अट्ठाईस', 'अठाईस'], ['उनतीस'], ['तीस'],
  ['इकतीस', 'इकत्तीस'], ['बत्तीस'], ['तैंतीस', 'तेतीस'], ['चौंतीस', 'चौतीस'], ['पैंतीस'], ['छत्तीस'], ['सैंतीस'], ['अड़तीस', 'अडतीस'], ['उनतालीस', 'उनचालीस'], ['चालीस'],
  ['इकतालीस'], ['बयालीस'], ['तैंतालीस'], ['चवालीस', 'चौवालीस'], ['पैंतालीस'], ['छियालीस'], ['सैंतालीस'], ['अड़तालीस', 'अडतालीस'], ['उनचास'], ['पचास'],
  ['इक्यावन'], ['बावन'], ['तिरपन', 'तिरेपन'], ['चौवन', 'चौव्वन'], ['पचपन'], ['छप्पन'], ['सत्तावन'], ['अट्ठावन', 'अठावन'], ['उनसठ'], ['साठ'],
  ['इकसठ'], ['बासठ'], ['तिरसठ', 'तिरेसठ'], ['चौंसठ', 'चौसठ'], ['पैंसठ'], ['छियासठ'], ['सड़सठ', 'सडसठ'], ['अड़सठ', 'अडसठ'], ['उनहत्तर'], ['सत्तर'],
  ['इकहत्तर'], ['बहत्तर'], ['तिहत्तर'], ['चौहत्तर'], ['पचहत्तर'], ['छिहत्तर'], ['सतहत्तर'], ['अठहत्तर'], ['उन्यासी', 'उनासी'], ['अस्सी'],
  ['इक्यासी'], ['बयासी'], ['तिरासी'], ['चौरासी'], ['पचासी'], ['छियासी'], ['सत्तासी'], ['अट्ठासी', 'अठासी'], ['नवासी'], ['नब्बे'],
  ['इक्यानवे'], ['बानवे'], ['तिरानवे'], ['चौरानवे'], ['पचानवे'], ['छियानवे'], ['सत्तानवे'], ['अट्ठानवे', 'अठानवे'], ['निन्यानवे'],
];

const EN_UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// A few Marathi / Punjabi words clerks commonly mix in.
const EXTRA_UNITS = {
  'दोन': 2, 'पाच': 5, 'सहा': 6, 'नऊ': 9, 'वीस': 20, 'तीस': 30, 'पन्नास': 50, 'शंभर': 100,
  'ਇੱਕ': 1, 'ਦੋ': 2, 'ਤਿੰਨ': 3, 'ਚਾਰ': 4, 'ਪੰਜ': 5, 'ਛੇ': 6, 'ਸੱਤ': 7, 'ਅੱਠ': 8, 'ਨੌਂ': 9, 'ਦਸ': 10, 'ਵੀਹ': 20,
  'ਤੀਹ': 30, 'ਚਾਲੀ': 40, 'ਪੰਜਾਹ': 50, 'ਚੌਵੀ': 24, 'ਅਠਾਰਾਂ': 18,
};

const UNIT_MAP = new Map();
function addUnit(word, value) {
  const k = keyOf(word);
  if (k && !UNIT_MAP.has(k)) UNIT_MAP.set(k, value);
}
HI_DEVA.forEach((vs, v) => vs.forEach((w) => addUnit(w, v)));
EN_UNITS.forEach((w, v) => addUnit(w, v));
Object.entries(EN_TENS).forEach(([w, v]) => addUnit(w, v));
HI_ROMAN.forEach((vs, v) => vs.forEach((w) => { if (!w.includes('_')) addUnit(w, v); }));
Object.entries(EXTRA_UNITS).forEach(([w, v]) => addUnit(w, v));
// "saath"/"sath" is 60 in Roman Hindi; "saat"/"sat" stays 7 (handled before normalising).
const RAW_UNITS = { saath: 60, sath: 60, saat: 7, sat: 7, tees: 30, teis: 23, dhai: 2.5, dhaai: 2.5, dhaee: 2.5, dedh: 1.5, derh: 1.5, dedhh: 1.5 };
addUnit('ढाई', 2.5); addUnit('डेढ़', 1.5); addUnit('डेढ', 1.5);

const MULTS = new Map();
[['sau', 100], ['sao', 100], ['hundred', 100], ['सौ', 100], ['ਸੌ', 100], ['शंभर', 100],
 ['hazar', 1000], ['hazaar', 1000], ['hajar', 1000], ['hajaar', 1000], ['hazzar', 1000], ['thousand', 1000], ['हजार', 1000], ['हज़ार', 1000], ['ਹਜ਼ਾਰ', 1000], ['ਹਜਾਰ', 1000],
 ['lakh', 100000], ['lac', 100000], ['lakhs', 100000], ['लाख', 100000], ['ਲੱਖ', 100000],
 // Bengali/Assamese, Gujarati, Telugu, Tamil, Kannada, Malayalam, Odia, Urdu
 ['হাজার', 1000], ['হাজাৰ', 1000], ['শো', 100], ['শ', 100], ['হাজার', 1000], ['લાખ', 100000], ['હજાર', 1000], ['સો', 100],
 ['వెయ్యి', 1000], ['వేలు', 1000], ['వంద', 100], ['వందలు', 100], ['ஆயிரம்', 1000], ['நூறு', 100],
 ['ಸಾವಿರ', 1000], ['ನೂರು', 100], ['ആയിരം', 1000], ['നൂറ്', 100], ['ହଜାର', 1000], ['ଶହେ', 100], ['ہزار', 1000], ['سو', 100], ['لاکھ', 100000]]
  .forEach(([w, v]) => MULTS.set(keyOf(w), v));

const FRACS = new Map();
[['saadhe', 0.5], ['sadhe', 0.5], ['saade', 0.5], ['sade', 0.5], ['साढ़े', 0.5], ['साढे', 0.5], ['ਸਾਢੇ', 0.5],
 ['sava', 0.25], ['savaa', 0.25], ['sawa', 0.25], ['सवा', 0.25], ['ਸਵਾ', 0.25],
 ['paune', -0.25], ['pone', -0.25], ['paune', -0.25], ['पौने', -0.25], ['ਪੌਣੇ', -0.25]]
  .forEach(([w, v]) => FRACS.set(keyOf(w), v));

const GLUE = new Set(['and', 'aur', 'और', 'ਅਤੇ', 'v', 'व']);
const POINT = new Set(['point', 'dashamlav', 'दशमलव', 'प्वाइंट', 'पॉइंट']);

// Pairs that are easy to mishear. Hindi pairs apply to Hindi words, teen/ty pairs to English words.
const CONFUSABLE_HI = {
  49: [59], 59: [49], 39: [49], 29: [39], 69: [79], 79: [69], 89: [79],
  70: [77], 77: [70], 60: [7], 7: [60], 23: [30], 30: [23], 44: [46], 46: [44],
};
const CONFUSABLE_EN = { 13: [30], 30: [13], 14: [40], 40: [14], 15: [50], 50: [15], 16: [60], 60: [16], 17: [70], 70: [17], 18: [80], 80: [18], 19: [90], 90: [19] };
const EN_KEYS = new Set([...EN_UNITS, ...Object.keys(EN_TENS)].map(keyOf));

function classifyToken(raw) {
  if (isBreak(raw)) return null;
  const t = raw.toLowerCase();
  if (/^\d+(\.\d+)?$/.test(t)) return { kind: 'digit', v: parseFloat(t) };
  if (RAW_UNITS[t] != null) return { kind: 'unit', v: RAW_UNITS[t], word: true };
  const k = keyOf(raw);
  if (!k) return null;
  if (MULTS.has(k)) return { kind: 'mult', v: MULTS.get(k) };
  if (FRACS.has(k)) return { kind: 'frac', v: FRACS.get(k) };
  if (UNIT_MAP.has(k)) return { kind: 'unit', v: UNIT_MAP.get(k), word: true, en: EN_KEYS.has(k) };
  if (GLUE.has(t) || GLUE.has(k)) return { kind: 'glue' };
  if (POINT.has(t) || POINT.has(k)) return { kind: 'point' };
  return null;
}

// Evaluate a list of number parts (already grouped into one span).
function evalParts(parts) {
  let total = 0, current = 0, frac = 0, decimal = false, decimalPlace = 0.1;
  for (const p of parts) {
    if (p.kind === 'frac') { frac = p.v; continue; }
    if (p.kind === 'point') { decimal = true; continue; }
    if (p.kind === 'unit' || p.kind === 'digit') {
      if (decimal && p.v < 10) { current += p.v * decimalPlace; decimalPlace /= 10; continue; }
      current += p.v + frac;
      frac = 0;
    } else if (p.kind === 'mult') {
      if (frac) { current = (current || 1) + frac; frac = 0; }
      if (p.v === 100) current = (current || 1) * 100;
      else { total += (current || 1) * p.v; current = 0; }
    }
  }
  return Math.round((total + current + frac) * 100) / 100;
}

// A pause the speaker marked (comma, full stop, danda). Names and numbers never run across it.
export const BREAK = '\u2016';
const isBreak = (t) => t === BREAK;

// Tokenise: split digits from letters, drop thousands separators, convert native digits.
export function tokenize(text) {
  let s = (text || '').normalize('NFC');
  s = s.replace(/[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F\u0660-\u0669\u06F0-\u06F9]/g,
    (d) => String(INDIC_ZEROS.reduce((v, z) => (v >= 0 ? v : (d.charCodeAt(0) - z >= 0 && d.charCodeAt(0) - z <= 9 ? d.charCodeAt(0) - z : -1)), -1)));
  s = s.replace(/٫/g, '.').replace(/٬/g, ',');
  s = s.replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  s = s.replace(/₹/g, ' rupaye ');
  s = s.replace(/(\d)([^\d\s.,])/g, '$1 $2').replace(/([^\d\s.,])(\d)/g, '$1 $2');
  s = s.replace(/(?:[,;।॥۔،]|\.(?!\d))+/g, ` ${BREAK} `);
  s = s.replace(/[|:!?"“”'‘’()[\]{}\-–—/\\؟]+/g, ' ');
  const out = [];
  for (const t of s.split(/\s+/)) {
    if (!t) continue;
    if (isBreak(t) && (!out.length || isBreak(out[out.length - 1]))) continue;
    out.push(t);
  }
  while (out.length && isBreak(out[out.length - 1])) out.pop();
  return out;
}

// Find every number in the token list. Returns spans {value, start, end, words, alts}.
export function findNumbers(tokens, skip = null) {
  const spans = [];
  let parts = [], start = -1, total = 0, current = 0, lastKind = null;

  const close = (endIdx) => {
    const useful = parts.filter((p) => p.kind !== 'glue');
    if (useful.length && useful.some((p) => p.kind !== 'frac' && p.kind !== 'point')) {
      const value = evalParts(useful);
      const wordy = useful.some((p) => p.word || p.kind === 'mult' || p.kind === 'frac');
      // Alternatives for easily-confused words.
      const alts = [];
      useful.forEach((p, i) => {
        const table = p.en ? CONFUSABLE_EN : CONFUSABLE_HI;
        if (p.kind === 'unit' && p.word && table[p.v]) {
          table[p.v].forEach((alt) => {
            const swapped = useful.map((q, j) => (j === i ? { ...q, v: alt } : q));
            const altVal = evalParts(swapped);
            if (altVal !== value && !alts.includes(altVal)) alts.push(altVal);
          });
        }
      });
      spans.push({ value, start, end: endIdx, wordy, alts, text: tokens.slice(start, endIdx + 1).join(' ') });
    }
    parts = []; start = -1; total = 0; current = 0; lastKind = null;
  };

  tokens.forEach((tok, i) => {
    const c = skip && skip.has(i) ? null : classifyToken(tok);
    if (!c) { if (start >= 0) close(i - 1); return; }
    if (c.kind === 'glue') {
      const nxt = tokens[i + 1] && classifyToken(tokens[i + 1]);
      if (start >= 0 && nxt && nxt.kind !== 'glue') { parts.push(c); return; }
      if (start >= 0) close(i - 1);
      return;
    }
    if (c.kind === 'point') {
      if (start >= 0) { parts.push(c); lastKind = 'point'; return; }
      return;
    }
    if (start < 0) start = i;
    if (c.kind === 'unit' || c.kind === 'digit') {
      const canJoin =
        lastKind === null || lastKind === 'frac' || lastKind === 'point' ||
        (current === 0 && total > 0 && c.v < 1000) ||
        (lastKind === 'mult' && current > 0 && current % 100 === 0 && c.v < 100);
      if (!canJoin) { close(i - 1); start = i; }
      parts.push(c);
      current += c.v;
      lastKind = 'num';
    } else if (c.kind === 'mult') {
      parts.push(c);
      if (c.v === 100) current = (current || 1) * 100;
      else { total += (current || 1) * c.v; current = 0; }
      lastKind = 'mult';
    } else if (c.kind === 'frac') {
      if (lastKind === 'num' && current % 100 !== 0) { close(i - 1); start = i; }
      parts.push(c);
      lastKind = 'frac';
    }
  });
  if (start >= 0) close(tokens.length - 1);
  return spans;
}

export function parseNumber(text) {
  const spans = findNumbers(tokenize(text));
  return spans.length ? spans[0].value : null;
}

/* ------------------------------------------------------------------ */
/* Keywords                                                            */
/* ------------------------------------------------------------------ */

function kwSet(words) { return new Set(words.map(keyOf)); }

const KW = {
  lot: kwSet(['dheri', 'dhéri', 'dheree', 'dhairi', 'dher', 'dhair', 'lot', 'lat', 'heap', 'dhig', 'ढेरी', 'ढेर', 'ढ़ेरी', 'लॉट', 'लाट', 'लोट', 'ढीग', 'ਢੇਰੀ', 'ਲਾਟ', 'লট', 'లాట్', 'லாட்', 'ઢગલો', 'લોટ', 'ಲಾಟ್', 'ലോട്ട്', 'ଲଟ୍', 'ڈھیری', 'ढीग']),
  qtl: kwSet(['quintal', 'quintals', 'kwintal', 'kuintal', 'quntal', 'kuntal', 'qtl', 'qtls', 'q', 'क्विंटल', 'कुंटल', 'कुन्तल', 'क्विन्टल', 'क्वींटल', 'ਕੁਇੰਟਲ', 'ਕਵਿੰਟਲ', 'কুইন্টাল', 'কুইণ্টল', 'క్వింటాల్', 'క్వింటాళ్లు', 'குவிண்டால்', 'ક્વિન્ટલ', 'ಕ್ವಿಂಟಾಲ್', 'ക്വിന്റൽ', 'କ୍ୱିଣ୍ଟାଲ', 'କୁଇଣ୍ଟାଲ', 'کوئنٹل', 'کوینٹل']),
  kg: kwSet(['kilo', 'kilos', 'kg', 'kgs', 'kilogram', 'किलो', 'किलोग्राम', 'ਕਿਲੋ', 'কেজি', 'কিলো', 'కిలో', 'கிலோ', 'કિલો', 'ಕಿಲೋ', 'കിലോ', 'କିଲୋ', 'کلو']),
  bag: kwSet(['bori', 'bora', 'bag', 'bags', 'katta', 'katte', 'बोरी', 'बोरा', 'कट्टा', 'कट्टे', 'ਬੋਰੀ', 'বস্তা', 'బస్తా', 'మూట', 'மூட்டை', 'ગુણી', 'ಚೀಲ', 'ചാക്ക്', 'ବସ୍ତା', 'بوری']),
  ton: kwSet(['ton', 'tonne', 'tons', 'टन', 'ਟਨ']),
  rupee: kwSet(['rupaye', 'rupay', 'rupees', 'rupee', 'rupya', 'rupaiya', 'rupiya', 'rs', 'inr', 'रुपये', 'रुपए', 'रुपया', 'रूपये', 'रु', 'ਰੁਪਏ', 'रुपयांना', 'रुपये', 'টাকা', 'টকা', 'রুপি', 'రూపాయలు', 'రూపాయి', 'ரூபாய்', 'રૂપિયા', 'ರೂಪಾಯಿ', 'രൂപ', 'ଟଙ୍କା', 'روپے', 'روپیہ']),
  rate: kwSet(['rate', 'ret', 'bhav', 'bhaav', 'bhao', 'bhau', 'final', 'boli', 'daam', 'dam', 'kimat', 'keemat', 'price', 'भाव', 'रेट', 'फाइनल', 'फ़ाइनल', 'फायनल', 'बोली', 'दाम', 'कीमत', 'ਭਾਅ', 'ਰੇਟ', 'ਫਾਈਨਲ', 'ਬੋਲੀ', 'दर', 'দর', 'দাম', 'দৰ', 'ధర', 'விலை', 'ભાવ', 'ದರ', 'ಬೆಲೆ', 'വില', 'ଦର', 'ریٹ', 'بھاؤ']),
  per: kwSet(['per', 'prati', 'pratee', 'प्रति', 'पर', 'फी', 'ਪ੍ਰਤੀ']),
  buyer: kwSet(['buyer', 'kharidar', 'kharidaar', 'khareedar', 'vyapari', 'vyapaari', 'byapari', 'party', 'खरीदार', 'ख़रीदार', 'व्यापारी', 'बायर', 'पार्टी', 'ਖਰੀਦਦਾਰ', 'ਵਪਾਰੀ', 'ক্রেতা', 'ক্ৰেতা', 'ব্যবসায়ী', 'కొనుగోలుదారు', 'வாங்குபவர்', 'ખરીદનાર', 'ವ್ಯಾಪಾರಿ', 'ಖರೀದಿದಾರ', 'വാങ്ങുന്നയാൾ', 'କ୍ରେତା', 'خریدار']),
  farmer: kwSet(['kisan', 'kisaan', 'farmer', 'seller', 'vikreta', 'kisanbhai', 'shetkari', 'विक्रेता', 'किसान', 'शेतकरी', 'ਕਿਸਾਨ', 'কৃষক', 'খেতিয়ক', 'రైతు', 'விவசாயி', 'ખેડૂત', 'ರೈತ', 'കർഷകൻ', 'ଚାଷୀ', 'کسان']),
  weight: kwSet(['vajan', 'wajan', 'vazan', 'weight', 'quantity', 'maal', 'वजन', 'वज़न', 'मात्रा', 'माल', 'ਵਜ਼ਨ', 'ওজন', 'బరువు', 'எடை', 'વજન', 'ತೂಕ', 'തൂക്കം', 'ଓଜନ', 'وزن']),
  crop: kwSet(['fasal', 'crop', 'jins', 'फसल', 'जिंस', 'ਫ਼ਸਲ']),
  of: kwSet(['ka', 'ki', 'ke', 'का', 'की', 'के', 'चा', 'ची', 'चे', 'ਦਾ', 'ਦੀ', 'ਦੇ']),
  to: kwSet(['ko', 'को', 'ला', 'ਨੂੰ']),
};

const BUYER_SUFFIX = kwSet(['traders', 'trader', 'tredars', 'treders', 'trading', 'enterprises', 'enterprise', 'enterprize',
  'sons', 'co', 'company', 'agro', 'udyog', 'brothers', 'bros', 'corporation', 'mills', 'ट्रेडर्स', 'ट्रेडर', 'ट्रेडिंग',
  'एंटरप्राइजेज', 'इंटरप्राइजेज', 'एंटरप्राइज़ेज़', 'संस', 'कंपनी', 'एग्रो', 'उद्योग', 'ब्रदर्स', 'मिल्स', 'ਟ੍ਰੇਡਰਜ਼', 'ਟਰੇਡਰਜ਼', 'ਐਂਡ', 'ਕੋ', 'ਕੰਪਨੀ', 'ਸੰਨਜ਼',
  'ট্রেডার্স', 'ట్రేడర్స్', 'டிரேடர்ஸ்', 'ટ્રેડર્સ', 'ಟ್ರೇಡರ್ಸ್', 'ട്രേഡേഴ്സ്', 'ଟ୍ରେଡର୍ସ', 'ٹریڈرز', 'ট্ৰেডাৰ্চ', 'এন্টারপ্রাইজ', 'కంపెనీ', 'நிறுவனம்']);

const STOP = kwSet(['suno', 'suniye', 'achha', 'accha', 'acha', 'chalo', 'dekho', 'arey', 'are', 'arre', 'bas', 'theek', 'umm', 'hmm', 'aur', 'next', 'agla',
  'सुनो', 'सुनिए', 'अच्छा', 'चलो', 'देखो', 'अरे', 'बस', 'अगला', 'ਸੁਣੋ', 'ਚੱਲੋ',
  'ji', 'jee', 'hai', 'he', 'tha', 'the', 'se', 'ne', 'me', 'mein', 'par', 'pe', 'wala', 'wale', 'vala', 'vale', 'wali', 'waali', 'vali', 'waala', 'waale',
  'bika', 'becha', 'kharida', 'liya', 'diya', 'kiya', 'bhai', 'saab', 'sahab', 'is', 'of', 'a', 'an', 'to', 'for', 'by', 'from',
  'sold', 'bought', 'at', 'with', 'haan', 'han', 'ok', 'okay', 'sahi', 'theek', 'thik', 'nahi', 'nahin', 'ab', 'abhi', 'toh', 'to',
  'number', 'no', 'num', 'naam', 'name', 'total', 'kul', 'mandi', 'aaj', 'and', 'aur', 'please', 'likho', 'likhiye', 'likh',
  'जी', 'है', 'था', 'से', 'ने', 'में', 'पर', 'वाला', 'वाले', 'वाली', 'वाला', 'वाले', 'बिका', 'बेचा', 'खरीदा', 'लिया', 'दिया', 'किया', 'भाई', 'साहब', 'नंबर',
  'नाम', 'कुल', 'मंडी', 'आज', 'और', 'हां', 'हाँ', 'ठीक', 'सही', 'नहीं', 'अब', 'तो', 'लिखो', 'ਜੀ', 'ਹੈ', 'ਨੇ', 'ਵਿੱਚ', 'आहे', 'ला']);

const CROP_LOOKUP = new Map();
for (const [crop, info] of Object.entries(CROPS)) {
  [...info.syn, ...Object.values(info.names)].forEach((s) => s.split(/[\s()]+/).filter((x) => x.length > 1).forEach((part) => {
    const k = keyOf(part);
    if (k && !CROP_LOOKUP.has(k)) CROP_LOOKUP.set(k, crop);
  }));
  CROP_LOOKUP.set(keyOf(crop), crop);
}

export function findCrop(tokens) {
  const hits = [];
  for (let i = 0; i < tokens.length; i++) {
    const k = keyOf(tokens[i]);
    if (CROP_LOOKUP.has(k)) { hits.push({ crop: CROP_LOOKUP.get(k), index: i, conf: 0.97 }); continue; }
    if (NON_ASCII.test(k) && k.length >= 3) {
      let best = null;
      for (const [syn, crop] of CROP_LOOKUP) {
        if (syn.length >= 2 && NON_ASCII.test(syn) && k.startsWith(syn) && k.length - syn.length <= 4 && (!best || syn.length > best.len)) best = { crop, len: syn.length };
      }
      if (best) hits.push({ crop: best.crop, index: i, conf: 0.9 });
    }
  }
  if (hits.length) {
    // "Dhan Singh, 20 quintal gehu": prefer the crop said right after the weight.
    const afterUnit = hits.find((h) => isIn(KW.qtl, tokens[h.index - 1]) || isIn(KW.kg, tokens[h.index - 1]) || isIn(KW.bag, tokens[h.index - 1]));
    const chosen = afterUnit || hits[hits.length - 1];
    chosen.others = hits.filter((h) => h !== chosen).map((h) => h.index);
    return chosen;
  }
  // Fuzzy fallback for Roman spellings ("gehoon", "soyabin").
  for (let i = 0; i < tokens.length; i++) {
    const k = keyOf(tokens[i]);
    if (k.length < 4 || NON_ASCII.test(tokens[i])) continue;
    for (const [syn, crop] of CROP_LOOKUP) {
      if (syn.length >= 4 && !NON_ASCII.test(syn) && levenshtein(k, syn) <= 1) return { crop, index: i, conf: 0.8 };
    }
  }
  return null;
}

// Indic languages attach case endings ("ধানের", "క్వింటాళ్లకు"): allow a short suffix after a known word.
function stemHit(set, k) {
  if (!NON_ASCII.test(k) || k.length < 3) return false;
  for (const w of set) {
    if (w.length >= 2 && NON_ASCII.test(w) && k.startsWith(w) && k.length - w.length <= 4) return true;
  }
  return false;
}
function isIn(set, tok) {
  if (tok == null || isBreak(tok)) return false;
  const k = keyOf(tok);
  return set.has(k) || stemHit(set, k);
}

// Company words are often misheard ("Tredars", "draders", "suns"): accept one edit for Roman words.
const SUFFIX_ROMAN = ['traders', 'trading', 'enterprises', 'sons', 'company', 'brothers', 'udyog', 'mills', 'agro'].map(normRoman);
function isSuffix(tok) {
  if (isIn(BUYER_SUFFIX, tok)) return true;
  const k = keyOf(tok || '');
  if (!k || NON_ASCII.test(k) || k.length < 4) return false;
  return SUFFIX_ROMAN.some((w) => Math.abs(w.length - k.length) <= 1 && levenshtein(w, k) <= 1);
}

// Crop words that are not the crop of this boli may be part of a name ("Dhan Singh").
let cropWordsAsNames = new Set();

let surnameIdx = new Set();
function isNameLike(tok, idx) {
  if (!tok || isBreak(tok)) return false;
  if (classifyToken(tok) && !(idx != null && surnameIdx.has(idx))) return false;
  const k = keyOf(tok);
  if (!k || k.length < 2) return false;
  if (STOP.has(k)) return false;
  if (CROP_LOOKUP.has(k) && !(idx != null && cropWordsAsNames.has(idx))) return false;
  for (const set of Object.values(KW)) if (set.has(k)) return false;
  return true;
}

function titleCase(words) {
  return words.map((w) => (isDeva(w) || isGuru(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())).join(' ');
}

function collectName(tokens, from, dir, max, used) {
  const out = [];
  for (let i = from; i >= 0 && i < tokens.length && out.length < max; i += dir) {
    if (used.has(i)) break;
    const tok = tokens[i];
    if (isSuffix(tok) && dir === 1) { out.push(tok); used.add(i); continue; }
    if (tok === '&' || keyOf(tok) === 'and' || keyOf(tok) === 'एंड' || tok === 'ਐਂਡ') {
      if (out.length && isSuffix(tokens[i + dir])) { out.push('&'); used.add(i); continue; }
      break;
    }
    if (!isNameLike(tok, i)) break;
    out.push(tok);
    used.add(i);
  }
  if (dir === -1) out.reverse();
  return out;
}

/* ------------------------------------------------------------------ */
/* Field extraction                                                    */
/* ------------------------------------------------------------------ */

export const FIELDS = ['lot_no', 'farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'buyer_name'];
export const REQUIRED = ['farmer_name', 'crop', 'quantity_qtl', 'rate_per_quintal', 'buyer_name'];

/**
 * extractFields(text, ctx)
 * ctx.speechConfidence  0..1 from the recogniser (default 0.9)
 * ctx.knownFarmers / ctx.knownBuyers  lists for fuzzy matching
 */
// Surnames that are also number words ("Bhagwan Das"): a name before, a number after.
const SURNAME_NUMBERS = new Set(['das', 'dass']);
function surnameSkips(tokens) {
  const skip = new Set();
  tokens.forEach((t, i) => {
    if (!SURNAME_NUMBERS.has(normRoman(t)) || NON_ASCII.test(t) || i === 0) return;
    const nxt = tokens[i + 1] && classifyToken(tokens[i + 1]);
    if (isNameLike(tokens[i - 1]) && nxt && (nxt.kind === 'unit' || nxt.kind === 'digit' || nxt.kind === 'frac')) skip.add(i);
  });
  return skip;
}

export function extractFields(text, ctx = {}) {
  const tokens = tokenize(text);
  surnameIdx = new Set();
  const skip = surnameSkips(tokens);
  surnameIdx = skip;
  const spans = findNumbers(tokens, skip);
  const sc = ctx.speechConfidence == null ? 0.9 : ctx.speechConfidence;
  const speechFactor = sc >= 0.85 ? 1 : Math.max(0.5, sc / 0.85);
  const fields = {}, conf = {}, alts = {}, notes = [];
  const used = new Set();
  const markUsed = (s) => { for (let i = s.start; i <= s.end; i++) used.add(i); };
  const set = (f, v, c, span) => {
    fields[f] = v;
    conf[f] = Math.round(c * speechFactor * 100) / 100;
    if (span && span.alts && span.alts.length) {
      alts[f] = span.alts.slice(0, 2);
      conf[f] = Math.min(conf[f], 0.65);
    }
  };

  const assigned = new Set();
  let bags = null;
  const spanAt = (i) => spans.findIndex((x) => x.start === i);
  // "chhattis pachaas" often comes back from the recogniser as "36 50": two adjacent numbers, the
  // first 10-99 and the second 0-99, with no unit after the second. Joined, they make a rate.
  const joinRate = (idx) => {
    const a = spans[idx];
    const j = spanAt(a.end + 1);
    if (a.value < 10 || a.value >= 100 || !Number.isInteger(a.value) || j < 0 || assigned.has(j)) return null;
    const b = spans[j];
    if (b.value >= 100 || !Number.isInteger(b.value)) return null;
    const after = tokens[b.end + 1];
    if (isIn(KW.qtl, after) || isIn(KW.kg, after) || isIn(KW.bag, after) || isIn(KW.ton, after)) return null;
    return { value: a.value * 100 + b.value, j };
  };
  const takeRate = (s, idx, c) => {
    const joined = joinRate(idx);
    if (joined) {
      set('rate_per_quintal', joined.value, Math.min(c, 0.8), null);
      assigned.add(joined.j); markUsed(spans[joined.j]);
      notes.push(`"${s.text} ${spans[joined.j].text}" heard as ${formatINR(joined.value)}`);
    } else set('rate_per_quintal', s.value, c, s);
    assigned.add(idx); markUsed(s);
  };

  // Pass 1: keyword-anchored numbers.
  spans.forEach((s, idx) => {
    const prev = tokens[s.start - 1], prev2 = tokens[s.start - 2];
    const next = tokens[s.end + 1];
    if (fields.lot_no == null && (isIn(KW.lot, prev) || (isIn(KW.lot, prev2) && /^(no|number|नंबर|n)$/i.test(prev || '')))) {
      set('lot_no', Math.round(s.value), 0.97, null); assigned.add(idx); markUsed(s);
      used.add(s.start - 1);
      return;
    }
    if (assigned.has(idx)) return;
    if (fields.rate_per_quintal == null && (isIn(KW.rupee, next) || isIn(KW.per, next) || isIn(KW.rate, prev) || isIn(KW.rate, next) || isIn(KW.rate, prev2))) {
      takeRate(s, idx, 0.95);
      [s.end + 1, s.end + 2, s.start - 1].forEach((j) => { if (isIn(KW.rupee, tokens[j]) || isIn(KW.rate, tokens[j]) || isIn(KW.per, tokens[j]) || isIn(KW.qtl, tokens[j]) && isIn(KW.per, tokens[j - 1])) used.add(j); });
      return;
    }
    if (fields.quantity_qtl == null) {
      let q = null, c = 0.95;
      if (isIn(KW.qtl, next)) q = s.value;
      else if (isIn(KW.kg, next)) { q = s.value / 100; notes.push(`${s.value} kilo = ${q} quintal`); }
      else if (isIn(KW.ton, next)) { q = s.value * 10; notes.push(`${s.value} ton = ${q} quintal`); }
      else if (isIn(KW.bag, next)) {
        // Bag weight differs by crop and mandi (40, 50, 60, 100 kg), so never assume it: ask.
        if (bags == null && Number.isInteger(s.value) && s.value > 0) {
          assigned.add(idx); markUsed(s); used.add(s.end + 1);
          // "bees bori pachaas kilo (wali)": the bag weight is said, so the total is known.
          const k = spanAt(s.end + 2);
          if (k >= 0 && !assigned.has(k) && spans[k].value >= 10 && spans[k].value <= 150 && isIn(KW.kg, tokens[spans[k].end + 1])) {
            const kg = spans[k].value;
            assigned.add(k); markUsed(spans[k]); used.add(spans[k].end + 1);
            set('quantity_qtl', Math.round((s.value * kg) / 100 * 100) / 100, 0.9, null);
            notes.push(`${s.value} bori × ${kg} kilo = ${formatINR((s.value * kg) / 100)} quintal`);
          } else { bags = s.value; notes.push(`${s.value} bori`); }
        }
        return;
      }
      else if (isIn(KW.weight, prev)) q = s.value;
      if (q != null) {
        // "pandrah quintal teen kilo": add the kilos said right after the quintals.
        if (isIn(KW.qtl, next)) {
          const k = spanAt(s.end + 2);
          if (k >= 0 && !assigned.has(k) && spans[k].value < 100 && isIn(KW.kg, tokens[spans[k].end + 1])) {
            q += spans[k].value / 100; assigned.add(k); markUsed(spans[k]); used.add(spans[k].end + 1);
          }
        }
        set('quantity_qtl', Math.round(q * 100) / 100, c, s); assigned.add(idx); markUsed(s); used.add(s.end + 1);
      }
    }
  });

  // Pass 2: unanchored numbers.
  const leftovers = spans.filter((_, i) => !assigned.has(i));
  if (fields.lot_no == null) {
    const first = leftovers[0];
    if (first && first.start <= 1 && Number.isInteger(first.value) && first.value < 1000 && leftovers.length >= 2) {
      set('lot_no', first.value, 0.6, null); markUsed(first); leftovers.shift();
    }
  }
  if (fields.rate_per_quintal == null && leftovers.length) {
    const big = leftovers.filter((s) => s.value >= 100).sort((a, b) => b.value - a.value)[0];
    if (big) { set('rate_per_quintal', big.value, 0.62, big); markUsed(big); leftovers.splice(leftovers.indexOf(big), 1); }
    else {
      for (const s of leftovers) {
        const idx = spans.indexOf(s);
        const joined = joinRate(idx);
        if (!joined) continue;
        takeRate(s, idx, 0.62);
        const other = spans[joined.j];
        leftovers.splice(leftovers.indexOf(s), 1);
        if (leftovers.includes(other)) leftovers.splice(leftovers.indexOf(other), 1);
        break;
      }
    }
  }
  if (fields.quantity_qtl == null && bags == null && leftovers.length) {
    const small = leftovers.find((s) => s.value > 0 && s.value < 1000);
    if (small) { set('quantity_qtl', small.value, 0.55, small); markUsed(small); leftovers.splice(leftovers.indexOf(small), 1); }
  }

  // Crop.
  const crop = findCrop(tokens);
  cropWordsAsNames = new Set(crop?.others || []);
  if (crop) { set('crop', crop.crop, crop.conf, null); used.add(crop.index); }

  // Buyer: company suffix first, then keyword, then "X ko", then words after the rate.
  let buyerWords = null, buyerConf = 0;
  let sufIdx = -1;
  tokens.forEach((t, i) => { if (isSuffix(t) && !used.has(i)) sufIdx = i; });
  if (sufIdx >= 0) {
    let begin = sufIdx;
    while (begin - 1 >= 0 && !used.has(begin - 1) && sufIdx - begin < 4 && (isNameLike(tokens[begin - 1], begin - 1) || tokens[begin - 1] === '&' || keyOf(tokens[begin - 1]) === 'and' || (isIn(KW.farmer, tokens[begin - 1]) && isSuffix(tokens[begin]) && begin < sufIdx))) begin--;
    let end = sufIdx;
    while (end + 1 < tokens.length && isSuffix(tokens[end + 1])) end++;
    if (begin < sufIdx || isSuffix(tokens[sufIdx])) {
      buyerWords = tokens.slice(begin, end + 1);
      for (let i = begin; i <= end; i++) used.add(i);
      buyerConf = begin < sufIdx ? 0.92 : 0.5;
    }
  }
  if (!buyerWords) {
    const kIdx = tokens.findIndex((t, i) => !used.has(i) && isIn(KW.buyer, t));
    if (kIdx >= 0) { used.add(kIdx); buyerWords = collectName(tokens, kIdx + 1, 1, 4, used); buyerConf = 0.9; }
  }
  if (!buyerWords || !buyerWords.length) {
    const toIdx = tokens.findIndex((t, i) => !used.has(i) && isIn(KW.to, t) && i > 0);
    if (toIdx > 0) { used.add(toIdx); buyerWords = collectName(tokens, toIdx - 1, -1, 3, used); buyerConf = 0.8; }
  }
  // Farmer anchored by keyword or "X ka" is settled before guessing the buyer.
  let farmerWords = null, farmerConf = 0;
  const anchorFarmer = () => {
    const fIdx = tokens.findIndex((t, i) => !used.has(i) && isIn(KW.farmer, t));
    if (fIdx >= 0) { used.add(fIdx); farmerWords = collectName(tokens, fIdx + 1, 1, 3, used); farmerConf = 0.9; }
    if (!farmerWords || !farmerWords.length) {
      const ofIdx = tokens.findIndex((t, i) => !used.has(i) && isIn(KW.of, t) && i > 0 && isNameLike(tokens[i - 1]) && !used.has(i - 1));
      if (ofIdx > 0) { used.add(ofIdx); farmerWords = collectName(tokens, ofIdx - 1, -1, 3, used); farmerConf = 0.85; }
    }
  };
  anchorFarmer();

  // Free name groups (not anchored by any keyword). With two or more, clerks say the farmer first
  // and the buyer last: "das quintal Ramesh, Gupta ji".
  const groups = [];
  for (let i = 0; i < tokens.length; i++) {
    if (used.has(i) || !isNameLike(tokens[i], i)) continue;
    const g = [];
    while (i < tokens.length && !used.has(i) && isNameLike(tokens[i], i)) g.push(i++);
    groups.push(g);
  }
  const farmerAnchored = Boolean(farmerWords && farmerWords.length);
  if ((!buyerWords || !buyerWords.length) && (groups.length >= 2 || (farmerAnchored && groups.length >= 1))) {
    const g = groups[groups.length - 1].slice(0, 4);
    buyerWords = g.map((i) => tokens[i]); g.forEach((i) => used.add(i)); buyerConf = 0.6;
  }
  // One unpunctuated group like "Ramesh Balaji": split it where the left part is a known farmer
  // and the right part a known buyer.
  if ((!buyerWords || !buyerWords.length) && !farmerAnchored && groups.length === 1 && groups[0].length >= 2 && ctx.knownFarmers?.length && ctx.knownBuyers?.length) {
    const g = groups[0];
    let best = null;
    for (let cut = 1; cut < g.length; cut++) {
      const left = titleCase(g.slice(0, cut).map((i) => tokens[i])), right = titleCase(g.slice(cut).map((i) => tokens[i]));
      const fm = fuzzyMatch(left, ctx.knownFarmers), bm = fuzzyMatch(right, ctx.knownBuyers);
      if (fm && bm && (!best || fm.score + bm.score > best.score)) best = { cut, score: fm.score + bm.score };
    }
    if (best) {
      buyerWords = g.slice(best.cut).map((i) => tokens[i]); g.slice(best.cut).forEach((i) => used.add(i)); buyerConf = 0.7;
    }
  }
  if ((!buyerWords || !buyerWords.length) && spans.length) {
    const rateSpan = spans.find((s) => s.value === fields.rate_per_quintal);
    if (rateSpan) {
      let j = rateSpan.end + 1;
      while (j < tokens.length && (used.has(j) || !isNameLike(tokens[j]))) j++;
      const w = collectName(tokens, j, 1, 4, used);
      if (w.length) { buyerWords = w; buyerConf = 0.6; }
    }
  }

  // Farmer, if not anchored: words right after the lot, then the first free words.
  if (!farmerWords || !farmerWords.length) {
    let j = 0;
    while (j < tokens.length && (used.has(j) || !isNameLike(tokens[j], j))) j++;
    const w = collectName(tokens, j, 1, 3, used);
    // Right after the lot number is where clerks say the farmer's name.
    const lotSpan = spans.find((s) => fields.lot_no != null && s.value === fields.lot_no);
    const afterLot = lotSpan && j === lotSpan.end + 1;
    if (w.length) { farmerWords = w; farmerConf = afterLot ? 0.82 : 0.68; }
  }

  const applyName = (field, words, c, known) => {
    if (!words || !words.length) return;
    const spoken = titleCase(words);
    const match = known && known.length ? fuzzyMatch(spoken, known) : null;
    if (match) {
      set(field, match.name, Math.max(c, Math.min(0.95, match.score)), null);
      if (nameKey(match.name) !== nameKey(spoken)) notes.push(`"${spoken}" matched to ${match.name}`);
    } else set(field, spoken, c, null);
  };
  applyName('buyer_name', buyerWords, buyerConf, ctx.knownBuyers);
  applyName('farmer_name', farmerWords, farmerConf, ctx.knownFarmers);

  const missing = REQUIRED.filter((f) => fields[f] == null || fields[f] === '');
  return { fields, conf, alts, notes, missing, tokens, bags };
}

/* ------------------------------------------------------------------ */
/* Plausibility                                                        */
/* ------------------------------------------------------------------ */

export function checkRate(rate, crop, modalOverride) {
  const modal = modalOverride || MODAL_PRICES[crop];
  if (!modal || rate == null) return { ok: true };
  const [lo, hi] = CROPS[crop]?.volatile ? [0.25, 4] : [0.5, 2];
  const inRange = (r) => r >= modal * lo && r <= modal * hi;
  if (inRange(rate)) {
    const below = rate < modal * 0.9;
    return { ok: true, modal, below, pctBelow: below ? Math.round((1 - rate / modal) * 100) : 0 };
  }
  const tries = [rate * 10, rate / 10, rate * 100, rate / 100];
  const suggestion = tries.find(inRange);
  return { ok: false, modal, suggestion: suggestion != null ? Math.round(suggestion) : null };
}

/* ------------------------------------------------------------------ */
/* Replies during read-back                                            */
/* ------------------------------------------------------------------ */

const YES = kwSet(['হ্যাঁ', 'ঠিক', 'হয়', 'అవును', 'సరే', 'సరి', 'ஆம்', 'சரி', 'હા', 'બરાબર', 'ಹೌದು', 'ಸರಿ', 'അതെ', 'ശരി', 'ହଁ', 'ଠିକ୍', 'ہاں', 'صحیح', 'ٹھیک', 'ho', 'हो', 'haan', 'han', 'haa', 'ha', 'hanji', 'haanji', 'sahi', 'sahee', 'theek', 'thik', 'thick', 'ok', 'okay', 'okk', 'yes', 'yeah', 'yep',
  'done', 'correct', 'bilkul', 'pakka', 'confirm', 'हां', 'हाँ', 'हा', 'सही', 'ठीक', 'ओके', 'बिलकुल', 'बिल्कुल', 'पक्का', 'होय', 'बरोबर', 'ਹਾਂ', 'ਠੀਕ', 'ਸਹੀ', 'ਹਾਂਜੀ']);
const NO = kwSet(['না', 'ভুল', 'নহয়', 'కాదు', 'లేదు', 'తప్పు', 'இல்லை', 'தவறு', 'ના', 'ખોટું', 'ಇಲ್ಲ', 'ತಪ್ಪು', 'അല്ല', 'ഇല്ല', 'തെറ്റ്', 'ନା', 'ଭୁଲ୍', 'نہیں', 'غلط', 'nahi', 'nahin', 'nai', 'na', 'no', 'nope', 'galat', 'wrong', 'नहीं', 'नही', 'ना', 'गलत', 'ग़लत', 'नाही', 'चूक', 'ਨਹੀਂ', 'ਗਲਤ']);
const RESTART = kwSet(['আবার', 'আকৌ', 'మళ్ళీ', 'மீண்டும்', 'ફરીથી', 'ಮತ್ತೆ', 'വീണ്ടും', 'ପୁଣି', 'دوبارہ', 'dobara', 'dubara', 'dobaara', 'again', 'restart', 'cancel', 'radd', 'reset', 'दोबारा', 'दुबारा', 'रद्द', 'कैंसल', 'पुन्हा', 'ਦੁਬਾਰਾ']);
const FIRST = kwSet(['প্রথম', 'প্ৰথম', 'మొదటిది', 'முதலாவது', 'પહેલું', 'ಮೊದಲನೆಯದು', 'ഒന്നാമത്തേത്', 'ପ୍ରଥମ', 'پہلا', 'pehla', 'pahla', 'pehle', 'first', 'pahila', 'पहला', 'पहले', 'पहिला', 'ਪਹਿਲਾ']);
const SECOND = kwSet(['দ্বিতীয়', 'రెండోది', 'இரண்டாவது', 'બીજું', 'ಎರಡನೆಯದು', 'രണ്ടാമത്തേത്', 'ଦ୍ୱିତୀୟ', 'دوسرا', 'dusra', 'doosra', 'dusre', 'second', 'dusara', 'दूसरा', 'दूसरे', 'दुसरा', 'ਦੂਜਾ']);

function hasAny(tokens, set) { return tokens.some((t) => set.has(keyOf(t))); }

/**
 * parseReply(text, ctx)
 * ctx.awaiting: null | 'confirm' | field name (answer to "X batayein") | 'choice' | 'suggestion'
 * Returns { type: 'yes'|'no'|'restart'|'choice'|'correction'|'answer'|'replace'|'unknown', ... }
 */
export function parseReply(text, ctx = {}) {
  const tokens = tokenize(text);
  if (!tokens.length) return { type: 'empty' };
  if (hasAny(tokens, RESTART) || (tokens.length >= 2 && /^(phir|fir|फिर)$/i.test(tokens[0]) && /^(se|से)$/i.test(tokens[1]))) return { type: 'restart' };

  if (ctx.awaiting === 'choice') {
    if (hasAny(tokens, FIRST)) return { type: 'choice', index: 0 };
    if (hasAny(tokens, SECOND)) return { type: 'choice', index: 1 };
    const n = findNumbers(tokens)[0];
    if (n) return { type: 'answer', field: ctx.choiceField, value: n.value };
  }

  const nums = findNumbers(tokens);
  const isYes = hasAny(tokens, YES);
  const isNo = hasAny(tokens, NO);

  // Answering a specific question: "Buyer ka naam batayein" -> "Shree Ganesh".
  if (ctx.awaiting && REQUIRED.concat(['lot_no']).includes(ctx.awaiting) && !isNo) {
    const f = ctx.awaiting;
    if (f === 'crop') { const c = findCrop(tokens); if (c) return { type: 'answer', field: f, value: c.crop }; }
    else if (f === 'quantity_qtl' || f === 'rate_per_quintal' || f === 'lot_no') {
      if (nums.length) {
        let v = nums[0].value;
        const nxt = tokens[nums[0].end + 1];
        if (f === 'quantity_qtl' && ctx.bags > 0) {
          const q = bagAnswer(v, nxt, ctx.bags);
          if (q != null) return { type: 'answer', field: f, value: q.value, bagKg: q.bagKg };
        }
        if (f === 'quantity_qtl' && isIn(KW.kg, nxt)) v = v / 100;
        return { type: 'answer', field: f, value: f === 'lot_no' ? Math.round(v) : v, alts: nums[0].alts };
      }
    } else {
      const used = new Set();
      let start = 0;
      while (start < tokens.length && !isNameLike(tokens[start])) start++;
      const words = collectName(tokens, start, 1, 5, used);
      if (words.length) {
        const known = f === 'buyer_name' ? ctx.knownBuyers : ctx.knownFarmers;
        const spoken = titleCase(words);
        const m = known ? fuzzyMatch(spoken, known) : null;
        return { type: 'answer', field: f, value: m ? m.name : spoken, matched: m ? spoken : null };
      }
    }
  }

  // Corrections: "nahi, rate 2460", "buyer Shree Ganesh hai", "vajan 19 quintal".
  const corr = parseCorrection(tokens, nums, ctx);
  if (corr) return corr;

  if (ctx.awaiting === 'suggestion' || ctx.awaiting === 'confirm') {
    if (isYes && !isNo) return { type: 'yes' };
  }
  if (isNo) return { type: 'no' };
  if (isYes) return { type: 'yes' };

  // A full new boli spoken during read-back replaces the draft.
  const full = extractFields(text, ctx);
  const found = FIELDS.filter((f) => full.fields[f] != null).length;
  if (found >= 3) return { type: 'replace', result: full };
  if (nums.length === 1 && ctx.lastAskedField) return { type: 'answer', field: ctx.lastAskedField, value: nums[0].value };
  return { type: 'unknown' };
}

// After "20 bori", "pachaas kilo" means kilos per bag and "das quintal" the total.
// A bare number is read as kilos per bag when that gives 20-120 kg a bag, else as quintals.
function bagAnswer(v, unitTok, bags) {
  const fromBagKg = (kg) => ({ value: Math.round((bags * kg) / 100 * 100) / 100, bagKg: kg });
  if (isIn(KW.qtl, unitTok)) return { value: v, bagKg: Math.round((v * 100) / bags) };
  if (isIn(KW.kg, unitTok)) return v <= 150 ? fromBagKg(v) : { value: Math.round(v) / 100, bagKg: Math.round(v / bags) };
  if (v >= 20 && v <= 120) return fromBagKg(v);
  return { value: v, bagKg: Math.round((v * 100) / bags) };
}

function parseCorrection(tokens, nums, ctx) {
  const idxOf = (set) => tokens.findIndex((t) => set.has(keyOf(t)));
  const numAfter = (i) => nums.find((n) => n.start > i) || nums.find((n) => n.end < i);

  const rateI = idxOf(KW.rate);
  if (rateI >= 0 && nums.length) { const n = numAfter(rateI); return { type: 'correction', field: 'rate_per_quintal', value: n.value, alts: n.alts }; }
  const rupI = idxOf(KW.rupee);
  if (rupI >= 0 && nums.length) { const n = nums.filter((x) => x.end < rupI).pop() || nums[0]; return { type: 'correction', field: 'rate_per_quintal', value: n.value, alts: n.alts }; }

  for (const [set, mult] of [[KW.qtl, 1], [KW.kg, 0.01], [KW.ton, 10]]) {
    const i = idxOf(set);
    if (i >= 0 && nums.length) {
      const n = nums.filter((x) => x.end < i).pop() || nums[0];
      return { type: 'correction', field: 'quantity_qtl', value: Math.round(n.value * mult * 100) / 100, alts: n.alts };
    }
  }
  const wI = idxOf(KW.weight);
  if (wI >= 0 && nums.length) { const n = numAfter(wI); return { type: 'correction', field: 'quantity_qtl', value: n.value, alts: n.alts }; }

  const lotI = idxOf(KW.lot);
  if (lotI >= 0 && nums.length) { const n = numAfter(lotI); return { type: 'correction', field: 'lot_no', value: Math.round(n.value) }; }

  const nameAfter = (i, known) => {
    const used = new Set([i]);
    let words = collectName(tokens, i + 1, 1, 5, used);
    if (!words.length) words = collectName(tokens, i - 1, -1, 4, used);
    if (!words.length) return null;
    const spoken = titleCase(words);
    const m = known ? fuzzyMatch(spoken, known) : null;
    return { value: m ? m.name : spoken, matched: m ? spoken : null };
  };
  const bI = idxOf(KW.buyer);
  if (bI >= 0) { const n = nameAfter(bI, ctx.knownBuyers); if (n) return { type: 'correction', field: 'buyer_name', ...n }; }
  const fI = idxOf(KW.farmer);
  if (fI >= 0) { const n = nameAfter(fI, ctx.knownFarmers); if (n) return { type: 'correction', field: 'farmer_name', ...n }; }

  const sufI = tokens.findIndex((t) => isSuffix(t));
  if (sufI > 0) {
    const used = new Set();
    let b = sufI;
    while (b - 1 >= 0 && isNameLike(tokens[b - 1]) && sufI - b < 3) b--;
    const spoken = titleCase(tokens.slice(b, sufI + 1));
    const m = ctx.knownBuyers ? fuzzyMatch(spoken, ctx.knownBuyers) : null;
    if (b < sufI) return { type: 'correction', field: 'buyer_name', value: m ? m.name : spoken, matched: m ? spoken : null };
    void used;
  }

  const crop = findCrop(tokens);
  if (crop && hasAny(tokens, NO)) return { type: 'correction', field: 'crop', value: crop.crop };
  if (crop && idxOf(KW.crop) >= 0) return { type: 'correction', field: 'crop', value: crop.crop };

  // "Nahi, 2460" — a bare number after "no" corrects whatever was in doubt, else the rate.
  if (hasAny(tokens, NO) && nums.length === 1) {
    const f = ctx.doubtField || (nums[0].value >= 100 ? 'rate_per_quintal' : 'quantity_qtl');
    return { type: 'correction', field: f, value: nums[0].value, alts: nums[0].alts };
  }
  return null;
}
