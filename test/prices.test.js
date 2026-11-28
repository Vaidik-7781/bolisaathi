// CSV import must accept both header styles real users will have:
// data.gov.in downloads and Agmarknet's own report export. Values below are test fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-'));
const prices = await import('../server/prices.js');

test('data.gov.in CSV header style', async () => {
  const csv = [
    'State,District,Market,Commodity,Variety,Grade,Arrival_Date,Min_x0020_Price,Max_x0020_Price,Modal_x0020_Price',
    'Maharashtra,Nashik,Lasalgaon,Onion,Red,FAQ,27/11/2026,1500,2000,1800',
    'Maharashtra,Nashik,Pimpalgaon,Onion,Red,FAQ,27/11/2026,1600,2100,1900',
    'Maharashtra,Pune,Pune,Potato,Local,FAQ,27/11/2026,900,1400,1200',
    'Maharashtra,Pune,Pune,Black Gram (Urd Beans)(Whole),Other,FAQ,27/11/2026,7000,8000,7500',
  ].join('\n');
  const meta = prices.importCSV(csv.replace(',Lasalgaon,', ',Lasalgaon(Vinchur),').replace(',Pimpalgaon,', ',APMC Pimpalgaon Baswant,'), 'mandi.csv');
  assert.equal(meta.rows, 3); // urad is not one of the 15 crops
  const out = await prices.pricesFor('Onion', 'lasalgaon');
  assert.equal(out.source.type, 'import');
  assert.equal(out.home.modal, 1800);
  assert.equal(out.home.date, '2026-11-27');
  assert.equal(out.best.market, 'APMC Pimpalgaon Baswant');
  assert.ok(out.best.km > 0);
});

test('Agmarknet export style with title rows and quoted numbers', async () => {
  const csv = [
    '"Price Report"',
    '"Commodity: Wheat"',
    'Sl no.,District Name,Market Name,Commodity,Variety,Grade,Min Price (Rs./Quintal),Max Price (Rs./Quintal),Modal Price (Rs./Quintal),Price Date',
    '1,Indore,Indore APMC,Wheat,Lokwan,FAQ,"2,300","2,600","2,480",27 Nov 2026',
    '2,Ujjain,Ujjain APMC,Wheat,Mill Quality,FAQ,"2,250","2,500","2,420",27 Nov 2026',
  ].join('\r\n');
  prices.importCSV(csv, 'agmarknet.csv', { state: 'Madhya Pradesh' });
  const out = await prices.pricesFor('Wheat', 'indore');
  assert.equal(out.home.modal, 2480);
  assert.equal(out.home.min, 2300);
  assert.equal(out.rows.find((r) => r.market === 'Ujjain APMC').km > 0, true);
});

test('Rejects a file without prices', () => {
  assert.throws(() => prices.importCSV('a,b\n1,2', 'x.csv'), /Modal Price/);
});

test('Bundled Agmarknet snapshot is used and labelled with its date', async () => {
  prices.clearImport();
  prices.load();
  const out = await prices.pricesFor('Soybean', 'indore');
  assert.equal(out.source.type, 'snapshot');
  assert.match(out.source.label, /Agmarknet/);
  assert.equal(out.home.market, 'Indore APMC');
  assert.ok(out.rows.every((r) => r.home || r.km == null || r.km > 0), 'no other yard at 0 km');
});

test('MSP picks the running marketing season', () => {
  prices.load();
  assert.equal(prices.currentMSP('Wheat', new Date('2026-11-27')).year, '2026-27');
  assert.equal(prices.currentMSP('Wheat', new Date('2026-11-27')).msp, 2585);
  assert.equal(prices.currentMSP('Paddy', new Date('2026-11-27')).msp, 2441);
  assert.equal(prices.currentMSP('Wheat', new Date('2027-05-01')).msp, 2610);
  const soy = prices.currentMSP('Soybean', new Date('2026-11-27'));
  assert.equal(soy.msp, 5708); // PIB, 13 May 2026
  assert.equal(soy.stale, false);
  assert.equal(prices.currentMSP('Soybean', new Date('2027-11-01')).stale, true); // 2027-28 not published: say so
  assert.equal(prices.currentMSP('Onion'), null);
});

test('Where to sell ranks by money in hand after transport', async () => {
  const a = await prices.advise({ crop: 'Soybean', qty: 40, from: 'indore', transport: 1 });
  assert.ok(a.best && a.home);
  assert.ok(a.best.net_total >= a.home.net_total);
  assert.equal(a.best.net_per_qtl, a.best.modal - a.best.transport_per_qtl - a.best.deduct_per_qtl);
  assert.equal(a.gain_vs_home, a.best.net_total - a.home.net_total);
});

test('Advisor coerces text query values (hammali is added, not concatenated)', async () => {
  const a = await prices.advise({ crop: 'Soybean', qty: '40', from: 'indore', transport: '1', commission_pct: '1.5', hammali_per_qtl: '10' });
  assert.ok(a.options.length > 1);
  const h = a.home;
  assert.equal(h.deduct_per_qtl, Math.round(h.modal * 0.015 + 10));
  assert.ok(a.options.every((o) => o.net_per_qtl > 0));
});
