// Voice commands beyond the boli itself. The same talk button answers:
//   "Aaj pyaz ka bhav kya hai?"              -> price      (today's modal price here and nearby)
//   "Ramesh Yadav ka payment ho gaya, UPI"   -> payment    (marks his pending lots paid)
//   "Kiska payment baaki hai?"               -> dues       (who is still unpaid)
//   "Aaj ka hisaab" / "Balaji ne kitna liya" -> summary    (totals, optionally per buyer or farmer)
//   "40 quintal soyabean kahan bechun?"      -> advise     (best mandi after transport and charges)
//   "Aaj ka hisaab band karo"                -> closeDay   (day seal)
//   "Ramesh ka J-form chhapo"                -> jform      (sale bill for his latest lot)
//   "Ramesh ki shikayat suljha di"           -> resolve    (the whole sentence is kept as the note)
//   "Bhasha Tamil karo" / "language Tamil"   -> language   (switch read-back and screen language)
import { tokenize, keyOf, findCrop, nameKey, similarity, extractFields } from './parser.js';
import { MANDIS } from './data.js';
import { LANGS } from './lang.js';

const set = (words) => new Set(words.map(keyOf));

const QUESTION = set(['kya', 'kitna', 'kitni', 'kitne', 'kaun', 'kaunsa', 'batao', 'bataiye', 'bataye', 'what', 'how', 'which', 'much', 'kiska', 'kiske', 'kab', 'kahan',
  'क्या', 'कितना', 'कितनी', 'कितने', 'कौन', 'बताओ', 'बताइए', 'बताएं', 'किसका', 'किसके', 'कब', 'कहाँ', 'किती', 'काय', 'कोणाचे',
  'কত', 'কী', 'কার', 'ఎంత', 'ఏమిటి', 'ఎవరి', 'எவ்வளவு', 'என்ன', 'யாருடைய', 'કેટલો', 'કેટલું', 'શું', 'કોનું', 'ಎಷ್ಟು', 'ಏನು', 'ಯಾರ', 'എത്ര', 'എന്ത്', 'ആരുടെ',
  'କେତେ', 'କାହାର', 'کیا', 'کتنا', 'کتنی', 'کس', 'কিমান', 'কাৰ', 'ਕਿੰਨਾ', 'ਕੀ', 'ਕਿਸਦਾ']);
const PRICE = set(['bhav', 'bhaav', 'bhao', 'rate', 'daam', 'price', 'prices', 'भाव', 'दाम', 'रेट', 'दर', 'দর', 'দাম', 'দৰ', 'ధర', 'விலை', 'ભાવ', 'ದರ', 'ಬೆಲೆ', 'വില', 'ଦର', 'بھاؤ', 'ریٹ', 'ਭਾਅ', 'ਰੇਟ']);
const PAY = set(['payment', 'pement', 'bhugtan', 'paid', 'upi', 'cash', 'nakad', 'cheque', 'check', 'neft', 'rtgs', 'gpay', 'phonepe', 'paytm',
  'भुगतान', 'पेमेंट', 'नकद', 'कैश', 'चेक', 'यूपीआई', 'পেমেন্ট', 'পরিশোধ', 'পৰিশোধ', 'చెల్లింపు', 'பணம்', 'ચુકવણી', 'ಪಾವತಿ', 'പണം', 'ପେମେଣ୍ଟ', 'ادائیگی', 'ਭੁਗਤਾਨ']);
const PAID_VERB = set(['diya', 'de', 'diye', 'chuka', 'chukaya', 'bheja', 'bhej', 'gaya', 'done', 'ho', 'दिया', 'दे', 'चुका', 'चुकाया', 'भेजा', 'गया', 'झाले', 'केले']);
const MONEY = set(['paisa', 'paise', 'paisay', 'पैसा', 'पैसे', 'ਪੈਸੇ', 'টাকা', 'డబ్బు', 'பணம்', 'પૈસા', 'ಹಣ', 'ଟଙ୍କା', 'پیسے']);
const DUES = set(['baaki', 'baki', 'pending', 'due', 'dues', 'udhaar', 'udhar', 'bakaya', 'बाकी', 'बकाया', 'उधार', 'पेंडिंग', 'বাকি', 'বাকী', 'బాకీ', 'நிலுவை', 'બાકી', 'ಬಾಕಿ', 'ബാക്കി', 'ବାକି', 'باقی', 'ਬਾਕੀ']);
const SUMMARY = set(['hisaab', 'hisab', 'total', 'kul', 'summary', 'report', 'हिसाब', 'कुल', 'टोटल', 'एकूण', 'মোট', 'মুঠ', 'మొత్తం', 'மொத்தம்', 'કુલ', 'ಒಟ್ಟು', 'ആകെ', 'ମୋଟ', 'کل', 'حساب', 'ਕੁੱਲ', 'ਹਿਸਾਬ']);

const WHERE = set(['kahan', 'kahaan', 'kaha', 'kidhar', 'where', 'kuthe', 'कहाँ', 'कहां', 'किधर', 'कुठे', 'ਕਿੱਥੇ', 'কোথায়', "ক'ত", 'ఎక్కడ', 'எங்கே', 'எங்கு', 'ક્યાં', 'ಎಲ್ಲಿ', 'എവിടെ', 'କେଉଁଠି', 'کہاں']);
const SELL = set(['bechun', 'bechu', 'bechoon', 'beche', 'bechein', 'bechen', 'bechna', 'bechni', 'becho', 'sell', 'selling', 'viku', 'vikaycha', 'बेचूं', 'बेचूँ', 'बेचू', 'बेचें', 'बेचना', 'बेचे', 'विकू', 'विकायचा', 'विकायचे', 'ਵੇਚਾਂ', 'ਵੇਚੀਏ', 'ਵੇਚਣਾ',
  'বিক্রি', 'বেচব', 'అమ్మాలి', 'అమ్మను', 'விற்க', 'விற்கலாம்', 'વેચું', 'વેચવું', 'ಮಾರಾಟ', 'ಮಾರಲಿ', 'വിൽക്കണം', 'വിൽക്കാൻ', 'ବିକିବି', 'ବିକିବେ', 'بیچوں', 'بیچیں', 'বিক্ৰী']);

const CLOSE = set(['band', 'bandh', 'close', 'closed', 'closing', 'khatam', 'बंद', 'खत्म', 'ख़त्म', 'ਬੰਦ', 'বন্ধ', 'బంద్', 'ముగించు', 'மூடு', 'முடி', 'બંધ', 'ಮುಚ್ಚು', 'ಮುಕ್ತಾಯ', 'അടയ്ക്കുക', 'ବନ୍ଦ', 'بند']);
const DAY = set(['din', 'day', 'aaj', 'today', 'hisaab', 'hisab', 'दिन', 'आज', 'हिसाब', 'दिवस', 'ਦਿਨ', 'ਅੱਜ', 'দিন', 'আজ', 'রোজు', 'ఈరోజు', 'நாள்', 'இன்று', 'દિવસ', 'આજે', 'ದಿನ', 'ಇಂದು', 'ദിവസം', 'ഇന്ന്', 'ଦିନ', 'ଆଜି', 'دن', 'آج', 'আজি']);
const JFORM = /\bj[\s-]?(form|farm|faram|fom)\b|जे[\s-]?(फ़ॉर्म|फॉर्म|फार्म|फ़ार्म)|ਜੇ[\s-]?ਫਾਰਮ|sale bill|बिक्री बिल/i;
const COMPLAINT = set(['shikayat', 'shikaayat', 'shikayet', 'complaint', 'complain', 'dispute', 'शिकायत', 'तक्रार', 'ਸ਼ਿਕਾਇਤ', 'অভিযোগ', 'ఫిర్యాదు', 'புகார்', 'ફરિયાદ', 'ದೂರು', 'പരാതി', 'ଅଭିଯୋଗ', 'شکایت']);
const RESOLVE = set(['suljha', 'suljhi', 'suljhaya', 'suljh', 'sulajh', 'resolve', 'resolved', 'settled', 'nipta', 'niptaya', 'khatam', 'सुलझा', 'सुलझी', 'सुलझ', 'सुलझाई', 'निपटा', 'निपटाई', 'मिटली', 'ਸੁਲਝੀ', 'ਸੁਲਝਾਈ', 'মিটেছে', 'మిటింది', 'పరిష్కరించాం', 'தீர்ந்தது', 'ઉકેલાઈ', 'ಬಗೆಹರಿಯಿತು', 'പരിഹരിച്ചു', 'ସମାଧାନ', 'سلجھ']);
const LANGWORD = set(['bhasha', 'bhaasha', 'basha', 'language', 'zabaan', 'zuban', 'भाषा', 'ਭਾਸ਼ਾ', 'ভাষা', 'భాష', 'மொழி', 'ભાષા', 'ಭಾಷೆ', 'ഭാഷ', 'ଭାଷା', 'زبان']);
// Spoken names of the 13 languages, in Roman and Devanagari, plus each language's own name.
const LANG_NAMES = {
  hi: ['hindi', 'हिंदी', 'हिन्दी'], en: ['english', 'angrezi', 'अंग्रेज़ी', 'अंग्रेजी', 'इंग्लिश'], bn: ['bengali', 'bangla', 'बंगाली', 'बांग्ला'],
  mr: ['marathi', 'मराठी'], te: ['telugu', 'तेलुगु', 'तेलगु'], ta: ['tamil', 'तमिल'], gu: ['gujarati', 'गुजराती'], kn: ['kannada', 'कन्नड़', 'कन्नड'],
  ml: ['malayalam', 'मलयालम'], pa: ['punjabi', 'panjabi', 'पंजाबी'], or: ['odia', 'oriya', 'उड़िया', 'ओड़िया', 'ओडिया'], ur: ['urdu', 'उर्दू'], as: ['assamese', 'asamiya', 'असमिया', 'असमी'],
};

const MODES = [
  ['upi', /\b(upi|gpay|google pay|phone ?pe|paytm|bhim)\b|यूपीआई|ইউপিআই/i],
  ['cash', /\b(cash|nakad|nagad|naqad)\b|नकद|नगद|कैश|ਨਕਦ|রোখা|నగదు|ரொக்கம்|રોકડ|ನಗದು|പണമായി|ନଗଦ|نقد/i],
  ['cheque', /\b(cheque|check|chek)\b|चेक|ਚੈੱਕ|চেক/i],
  ['bank', /\b(neft|rtgs|imps|bank|account)\b|बैंक|খাতে|ব্যাংক/i],
];

const has = (tokens, s) => tokens.some((t) => {
  const k = keyOf(t);
  if (s.has(k)) return true;
  // allow short case endings on Indic words
  return /[\u0080-\uFFFF]/.test(k) && [...s].some((w) => w.length >= 2 && /[\u0080-\uFFFF]/.test(w) && k.startsWith(w) && k.length - w.length <= 4);
});

// Best known name mentioned anywhere in the sentence (full name, or first name alone).
export function findNameIn(tokens, known) {
  let best = null;
  for (const cand of known) {
    const ck = nameKey(cand);
    const words = ck.split(' ');
    for (let len = Math.min(words.length, 3); len >= 1; len--) {
      for (let i = 0; i + len <= tokens.length; i++) {
        const window = nameKey(tokens.slice(i, i + len).join(' '));
        if (!window) continue;
        const target = len === words.length ? ck : words.slice(0, len).join(' ');
        let score = similarity(window, target);
        if (len < words.length) score *= 0.93;
        if (score >= 0.8 && (!best || score > best.score)) best = { name: cand, score };
      }
    }
  }
  return best;
}

function findMandiIn(text) {
  const t = text.toLowerCase();
  return MANDIS.find((m) => [m.name, m.local, ...m.agmark].some((n) => n && t.includes(n.toLowerCase().split(' (')[0]))) || null;
}

function findLanguage(tokens) {
  const keys = new Set(tokens.map(keyOf));
  for (const [code, names] of Object.entries(LANG_NAMES)) {
    if ([...names, LANGS[code].name, LANGS[code].label].some((n) => keys.has(keyOf(n)))) return code;
  }
  return null;
}

export function detectIntent(text, ctx = {}) {
  const tokens = tokenize(text);
  if (!tokens.length) return null;

  // Ledger chores by voice. Checked first: they share words with payments and the day summary.
  if (has(tokens, COMPLAINT) && has(tokens, RESOLVE)) {
    return { type: 'resolve', farmer: findNameIn(tokens, ctx.knownFarmers || [])?.name || null, note: text.trim().slice(0, 300) };
  }
  if (has(tokens, LANGWORD)) {
    const lang = findLanguage(tokens);
    if (lang) return { type: 'language', lang };
  }
  if (JFORM.test(text)) {
    return { type: 'jform', farmer: findNameIn(tokens, ctx.knownFarmers || [])?.name || null };
  }
  if (has(tokens, CLOSE) && has(tokens, DAY) && tokens.length <= 8) return { type: 'closeDay' };

  const question = has(tokens, QUESTION) || /[?؟]/.test(text);
  const boli = extractFields(text, ctx);
  const boliFields = ['quantity_qtl', 'rate_per_quintal', 'buyer_name', 'lot_no'].filter((f) => boli.fields[f] != null).length;

  const payWord = has(tokens, PAY) || (has(tokens, MONEY) && has(tokens, PAID_VERB));
  if (payWord && !has(tokens, DUES) && !question) {
    const who = findNameIn(tokens, ctx.knownFarmers || []);
    const mode = (MODES.find(([, re]) => re.test(text)) || ['cash'])[0];
    // "UPI se, ref 4521" / "UTR 8899" / "cheque number 112233": keep the reference with the payment.
    const ref = (text.match(/(?:\bref(?:erence)?|\butr|\btxn|\bcheque (?:no|number)|रेफ़?|यूटीआर|चेक नंबर)\s*(?:no\.?|number|नंबर)?\s*[:#-]?\s*([A-Za-z0-9]{3,22})/i) || [])[1] || '';
    return { type: 'payment', farmer: who?.name || null, mode, ref };
  }
  if (has(tokens, DUES) && (question || payWord || tokens.length <= 6)) {
    const who = findNameIn(tokens, ctx.knownFarmers || []);
    return { type: 'dues', farmer: who?.name || null };
  }
  const crop = findCrop(tokens);
  if (has(tokens, WHERE) && (has(tokens, SELL) || crop)) {
    return { type: 'advise', crop: crop?.crop || null, qty: boli.fields.quantity_qtl || null };
  }
  if (crop && has(tokens, PRICE) && (question || boliFields < 2)) {
    return { type: 'price', crop: crop.crop, mandi: findMandiIn(text)?.id || null };
  }
  if (has(tokens, SUMMARY) && (question || boliFields < 2)) {
    return {
      type: 'summary',
      buyer: findNameIn(tokens, ctx.knownBuyers || [])?.name || null,
      farmer: findNameIn(tokens, ctx.knownFarmers || [])?.name || null,
    };
  }
  return null;
}
