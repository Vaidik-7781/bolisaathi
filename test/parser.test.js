// Run with: npm test   (uses Node's built-in test runner, no dependencies)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, extractFields, parseReply, checkRate, fuzzyMatch, translitDeva } from '../public/js/parser.js';
import { KNOWN_BUYERS, KNOWN_FARMERS } from '../public/js/data.js';

const ctx = { knownBuyers: KNOWN_BUYERS, knownFarmers: KNOWN_FARMERS };

test('Hindi number words in Roman script', () => {
  assert.equal(parseNumber('chaubees sau bees'), 2420);
  assert.equal(parseNumber('do hazaar chaar sau bees'), 2420);
  assert.equal(parseNumber('saadhe atharah'), 18.5);
  assert.equal(parseNumber('saadhe chaubees sau'), 2450);
  assert.equal(parseNumber('sava sau'), 125);
  assert.equal(parseNumber('paune do hazaar'), 1750);
  assert.equal(parseNumber('dhai hazaar'), 2500);
  assert.equal(parseNumber('dedh sau'), 150);
  assert.equal(parseNumber('unchaas'), 49);
  assert.equal(parseNumber('saath'), 60);
  assert.equal(parseNumber('saat'), 7);
  assert.equal(parseNumber('chhiyalis sau'), 4600);
});

test('Devanagari, digits and English', () => {
  assert.equal(parseNumber('चौबीस सौ बीस'), 2420);
  assert.equal(parseNumber('दो हज़ार चार सौ'), 2400);
  assert.equal(parseNumber('साढ़े अठारह'), 18.5);
  assert.equal(parseNumber('२४२०'), 2420);
  assert.equal(parseNumber('2,420'), 2420);
  assert.equal(parseNumber('two thousand four hundred and twenty'), 2420);
  assert.equal(parseNumber('24 sau 20'), 2420);
  assert.equal(parseNumber('atharah point paanch'), 18.5);
});

test('Full boli in Hinglish (the demo sentence)', () => {
  const r = extractFields('Dheri chaudah, Ramesh Yadav, atharah quintal gehu, chaubees sau bees final, Balaji Traders.', ctx);
  assert.equal(r.fields.lot_no, 14);
  assert.equal(r.fields.farmer_name, 'Ramesh Yadav');
  assert.equal(r.fields.crop, 'Wheat');
  assert.equal(r.fields.quantity_qtl, 18);
  assert.equal(r.fields.rate_per_quintal, 2420);
  assert.equal(r.fields.buyer_name, 'Balaji Traders');
  assert.deepEqual(r.missing, []);
});

test('Full boli as Chrome hi-IN outputs it (Devanagari + digits)', () => {
  const r = extractFields('ढेरी 14 रमेश यादव 18 क्विंटल गेहूं 2420 फाइनल बालाजी ट्रेडर्स', ctx);
  assert.equal(r.fields.lot_no, 14);
  assert.equal(r.fields.crop, 'Wheat');
  assert.equal(r.fields.quantity_qtl, 18);
  assert.equal(r.fields.rate_per_quintal, 2420);
  assert.equal(r.fields.buyer_name, 'Balaji Traders');
  assert.equal(r.fields.farmer_name, 'Ramesh Yadav');
});

test('Word order changes and kilos', () => {
  const r = extractFields('Sunita Patidar ka 950 kilo soyabean, rate 4310 rupaye, Agrawal and Sons ko', ctx);
  assert.equal(r.fields.quantity_qtl, 9.5);
  assert.equal(r.fields.crop, 'Soybean');
  assert.equal(r.fields.rate_per_quintal, 4310);
  assert.equal(r.fields.farmer_name, 'Sunita Patidar');
  assert.equal(r.fields.buyer_name, 'Agrawal & Sons');
});

test('Missing buyer is reported, never guessed', () => {
  const r = extractFields('dheri 15 mohan lal meena 12 quintal chana 5200 final', ctx);
  assert.ok(r.missing.includes('buyer_name'));
  assert.equal(r.fields.rate_per_quintal, 5200);
});

test('Fuzzy buyer match', () => {
  assert.equal(fuzzyMatch('Balaji Tredars', KNOWN_BUYERS).name, 'Balaji Traders');
  assert.equal(fuzzyMatch('बालाजी ट्रेडर्स', KNOWN_BUYERS).name, 'Balaji Traders');
  assert.equal(fuzzyMatch('Xyz Abc', KNOWN_BUYERS), null);
  assert.equal(translitDeva('रमेश'), 'ramesh');
});

test('Confusable Hindi numbers lower confidence', () => {
  const r = extractFields('dheri 3 harpreet singh unchaas quintal gehu 2440 final balaji traders', ctx);
  assert.equal(r.fields.quantity_qtl, 49);
  assert.ok(r.conf.quantity_qtl < 0.7);
  assert.deepEqual(r.alts.quantity_qtl, [59]);
});

test('Replies during read-back', () => {
  assert.equal(parseReply('haan sahi hai', { awaiting: 'confirm' }).type, 'yes');
  assert.equal(parseReply('हाँ', { awaiting: 'confirm' }).type, 'yes');
  assert.equal(parseReply('dobara', { awaiting: 'confirm' }).type, 'restart');
  const c = parseReply('nahi, rate 2460', { awaiting: 'confirm' });
  assert.deepEqual([c.type, c.field, c.value], ['correction', 'rate_per_quintal', 2460]);
  const b = parseReply('Buyer Shree Ganesh hai', { awaiting: 'confirm', knownBuyers: KNOWN_BUYERS });
  assert.deepEqual([b.type, b.field, b.value], ['correction', 'buyer_name', 'Shree Ganesh Trading Co']);
  const q = parseReply('nahi 19 quintal', { awaiting: 'confirm' });
  assert.deepEqual([q.field, q.value], ['quantity_qtl', 19]);
  const a = parseReply('Shree Ganesh', { awaiting: 'buyer_name', knownBuyers: KNOWN_BUYERS });
  assert.deepEqual([a.type, a.value], ['answer', 'Shree Ganesh Trading Co']);
  assert.equal(parseReply('nahi', { awaiting: 'confirm' }).type, 'no');
  assert.equal(parseReply('pehla', { awaiting: 'choice' }).index, 0);
});

test('Rate plausibility', () => {
  assert.deepEqual(checkRate(242, 'Wheat', 2450), { ok: false, modal: 2450, suggestion: 2420 });
  const low = checkRate(2150, 'Wheat', 2450);
  assert.equal(low.below, true);
  assert.equal(low.pctBelow, 12);
  assert.equal(checkRate(2420, 'Wheat', 2450).below, false);
  assert.equal(checkRate(3600, 'Wheat', 3675).below, false); // Indore APMC, 25 Nov 2026
});

test('13-language extraction: native scripts and digits', () => {
  const cases = [
    ['লট ১২ রহিম শেখ ২০ কুইন্টাল ধান ২২৫০ টাকা বালাজি ট্রেডার্স', 'Paddy', 20, 2250],
    ['லாட் 7 முருகன் 15 குவிண்டால் வெங்காயம் 1800 ரூபாய் ஸ்ரீ கணேஷ் டிரேடர்ஸ்', 'Onion', 15, 1800],
    ['ఉల్లిపాయ లాట్ 9 రామారావు 40 క్వింటాల్ 1750 రూపాయలు బాలాజీ ట్రేడర్స్', 'Onion', 40, 1750],
    ['ڈھیری ۱۴ رمیش یادو ۱۸ کوئنٹل گندم ۲۴۲۰ روپے بالاجی ٹریڈرز', 'Wheat', 18, 2420],
    ['ઢગલો 3 રમેશભાઈ 25 ક્વિન્ટલ મગફળી 5800 રૂપિયા અગ્રવાલ એન્ડ સન્સ', 'Groundnut', 25, 5800],
    ['ಲಾಟ್ 4 ಬಸವರಾಜ 30 ಕ್ವಿಂಟಾಲ್ ಮೆಕ್ಕೆಜೋಳ 2100 ರೂಪಾಯಿ ಶ್ರೀ ಟ್ರೇಡರ್ಸ್', 'Maize', 30, 2100],
    ['ଲଟ୍ ୫ ରମେଶ ସାହୁ ୩୦ କ୍ୱିଣ୍ଟାଲ ଧାନ ୨୩୦୦ ଟଙ୍କା ମା ତାରିଣୀ ଟ୍ରେଡର୍ସ', 'Paddy', 30, 2300],
    ['ലോട്ട് 2 ജോസഫ് 12 ക്വിന്റൽ ഉള്ളി 1900 രൂപ മാതാ ട്രേഡേഴ്സ്', 'Onion', 12, 1900],
  ];
  for (const [text, crop, qty, rate] of cases) {
    const r = extractFields(text, ctx);
    assert.equal(r.fields.crop, crop, text);
    assert.equal(r.fields.quantity_qtl, qty, text);
    assert.equal(r.fields.rate_per_quintal, rate, text);
    assert.ok(r.fields.buyer_name && r.fields.farmer_name, text);
  }
});

test('A crop word inside a name stays in the name', () => {
  const r = extractFields('Dheri 20, Dhan Singh, 20 quintal gehu, 2400 final, Balaji Traders', ctx);
  assert.equal(r.fields.crop, 'Wheat');
  assert.equal(r.fields.farmer_name, 'Dhan Singh');
});
