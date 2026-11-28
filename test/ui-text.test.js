// Every clerk-screen string has all 13 languages; every spoken sentence exists in every language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { UI_ROWS, UI_LANGS } from '../public/js/ui-text.js';
import { say, LANGS } from '../public/js/lang.js';

test('clerk screen text: 13 languages per string, none empty', () => {
  assert.deepEqual([...UI_LANGS].sort(), Object.keys(LANGS).sort());
  for (const [k, row] of Object.entries(UI_ROWS)) {
    assert.equal(row.length, 13, `${k} has ${row.length} languages`);
    row.forEach((v, i) => assert.ok(typeof v === 'string' && v.trim(), `${k} empty for ${UI_LANGS[i]}`));
  }
});

test('the bag question is asked in every language', () => {
  for (const l of Object.keys(LANGS)) assert.match(say(l, 'bags', 20), /20/);
});

// The example boli on the empty parchi is in the clerk's own script, so it must be one BoliSaathi reads right.
test('the example boli on the empty parchi parses in every language', async () => {
  const { extractFields } = await import('../public/js/parser.js');
  const { t } = await import('../public/js/ui-text.js');
  for (const l of UI_LANGS) {
    const f = extractFields(t(l, 'slipExample')).fields || extractFields(t(l, 'slipExample'));
    assert.equal(f.lot_no, 14, `${l} lot`);
    assert.equal(f.crop, 'Wheat', `${l} crop`);
    assert.equal(f.quantity_qtl, 18, `${l} weight`);
    assert.equal(f.rate_per_quintal, 2420, `${l} rate`);
    assert.ok(f.farmer_name && f.buyer_name && f.farmer_name !== f.buyer_name, `${l} names`);
  }
});
