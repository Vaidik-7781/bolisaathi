import test from 'node:test';
import assert from 'node:assert/strict';
import { detectIntent } from '../public/js/intents.js';
import { KNOWN_BUYERS, KNOWN_FARMERS } from '../public/js/data.js';

const ctx = { knownBuyers: KNOWN_BUYERS, knownFarmers: KNOWN_FARMERS };

test('price questions in several languages', () => {
  assert.deepEqual(detectIntent('Aaj pyaz ka bhav kya hai?', ctx), { type: 'price', crop: 'Onion', mandi: null });
  assert.equal(detectIntent('गेहूं का भाव बताओ', ctx).crop, 'Wheat');
  assert.equal(detectIntent('Lasalgaon mein kanda ka rate kitna hai', ctx).mandi, 'lasalgaon');
  assert.equal(detectIntent('ধানের দর কত?', ctx).crop, 'Paddy');
  assert.equal(detectIntent('வெங்காயம் விலை என்ன', ctx).crop, 'Onion');
});

test('payment commands', () => {
  assert.deepEqual(detectIntent('Ramesh Yadav ka payment ho gaya, UPI se', ctx), { type: 'payment', farmer: 'Ramesh Yadav', mode: 'upi', ref: '' });
  assert.deepEqual(detectIntent('सुनीता को पैसे दे दिए नकद', { ...ctx, knownFarmers: [...KNOWN_FARMERS, 'सुनीता'] }).mode, 'cash');
  assert.equal(detectIntent('Mohan Lal ka bhugtan cheque se', ctx).farmer, 'Mohan Lal Meena');
});

test('dues and summary', () => {
  assert.equal(detectIntent('Kiska payment baaki hai?', ctx).type, 'dues');
  assert.equal(detectIntent('aaj ka hisaab', ctx).type, 'summary');
  assert.equal(detectIntent('Balaji Traders ka total kitna hua?', ctx).buyer, 'Balaji Traders');
});

test('a normal boli is not mistaken for a command', () => {
  assert.equal(detectIntent('Dheri chaudah, Ramesh Yadav, atharah quintal gehu, chaubees sau bees final, Balaji Traders', ctx), null);
  assert.equal(detectIntent('Dheri 15 Sunita Patidar 12 quintal gehu rate 2150 Shree Ganesh', ctx), null);
});

test('where to sell, in several languages', () => {
  assert.deepEqual(detectIntent('Mere paas 40 quintal soyabean hai, kahan bechun?', ctx), { type: 'advise', crop: 'Soybean', qty: 40 });
  assert.equal(detectIntent('मेरे पास 25 क्विंटल गेहूं है, कहाँ बेचूं?', ctx).crop, 'Wheat');
  assert.equal(detectIntent('ਮੇਰੇ ਕੋਲ 30 ਕੁਇੰਟਲ ਕਣਕ ਹੈ ਕਿੱਥੇ ਵੇਚਾਂ', ctx).qty, 30);
  assert.equal(detectIntent('20 குவிண்டால் வெங்காயம் எங்கே விற்கலாம்', ctx).crop, 'Onion');
  assert.equal(detectIntent('Where should I sell 12 quintal tomato', ctx).type, 'advise');
});

test('ledger chores by voice: close the day, J-form, resolve, language, payment reference', () => {
  const ctx = { knownFarmers: ['Ramesh Yadav', 'Sunita Patidar'], knownBuyers: ['Balaji Traders'] };
  assert.equal(detectIntent('aaj ka hisaab band karo', ctx).type, 'closeDay');
  assert.equal(detectIntent('दिन बंद करो', ctx).type, 'closeDay');
  assert.deepEqual(detectIntent('Ramesh ka J-form chhapo', ctx), { type: 'jform', farmer: 'Ramesh Yadav' });
  const r = detectIntent('Sunita ki shikayat suljha di, kaante par dobara tola', ctx);
  assert.equal(r.type, 'resolve');
  assert.equal(r.farmer, 'Sunita Patidar');
  assert.match(r.note, /dobara tola/);
  assert.deepEqual(detectIntent('bhasha Tamil karo', ctx), { type: 'language', lang: 'ta' });
  assert.deepEqual(detectIntent('भाषा मराठी करो', ctx), { type: 'language', lang: 'mr' });
  assert.equal(detectIntent('Ramesh Yadav ka payment ho gaya UPI se ref 4521', ctx).ref, '4521');
  // A boli is never mistaken for a command.
  assert.equal(detectIntent('dheri 5 Ramesh 10 quintal gehu 2400 Balaji Traders', ctx), null);
  assert.equal(detectIntent('aaj ka hisaab', ctx).type, 'summary');
});
