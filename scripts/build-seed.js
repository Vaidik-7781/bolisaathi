// Builds the bundled real-data seed files from the mandi data pack CSVs.
//
//   node scripts/build-seed.js /path/to/mandi_data_pack
//
// Inputs (Government of India data, GODL-India; see DATA_SOURCES.md):
//   latest_prices_*.csv          Agmarknet daily prices via data.gov.in
//   price_history_*.csv          modal prices over the last ~2 weeks
//   msp_rs_qtl.csv               minimum support prices
//   mandi_directory.csv          APMC market directory
// Outputs: server/seed/*.json, keeping only the 15 crops BoliSaathi handles.
import fs from 'node:fs';
import path from 'node:path';
import { cropFromAgmark } from '../public/js/data.js';

const dir = process.argv[2];
if (!dir) { console.error('Usage: node scripts/build-seed.js <mandi_data_pack folder>'); process.exit(1); }
const OUT = path.resolve('server/seed');
fs.mkdirSync(OUT, { recursive: true });

function csv(file) {
  const text = fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i]])));
}
const find = (prefix) => fs.readdirSync(dir).find((f) => f.startsWith(prefix) && f.endsWith('.csv'));
const num = (v) => { const x = Number(v); return Number.isFinite(x) ? x : null; };
// Drop rows that are clearly not rupees per quintal for these crops.
const sane = (min, modal, max) => modal >= 100 && modal <= 100000 && (min == null || min <= modal) && (max == null || modal <= max);

/* Latest prices */
const latestFile = find('latest_prices');
const latest = [];
let skipped = 0;
for (const r of csv(latestFile)) {
  const crop = cropFromAgmark(r.commodity);
  if (!crop) continue;
  const min = num(r.min_rs_qtl), max = num(r.max_rs_qtl), modal = num(r.modal_rs_qtl);
  if (!sane(min, modal, max)) { skipped++; continue; }
  latest.push([r.state, r.district, r.market, crop, r.commodity, r.variety, min, max, modal, r.arrival_date]);
}
const published = (latestFile.match(/(\d{1,2}[A-Za-z]{3}\d{4})/) || [])[1] || null;
fs.writeFileSync(path.join(OUT, 'prices-latest.json'), JSON.stringify({
  meta: {
    source: 'Agmarknet daily mandi prices via data.gov.in (resource 9ef84268-d588-465a-a308-a864a43d0070)',
    file: latestFile, published, rows: latest.length, skipped_outliers: skipped,
    latest_date: latest.map((r) => r[9]).sort().pop(),
    fields: ['state', 'district', 'market', 'crop', 'commodity', 'variety', 'min', 'max', 'modal', 'date'],
  },
  rows: latest,
}));

/* History: key "state|market|crop|variety" -> [[date, modal], ...] */
const hist = {};
for (const r of csv(find('price_history'))) {
  const crop = cropFromAgmark(r.commodity);
  const modal = num(r.modal_rs_qtl);
  if (!crop || !sane(null, modal, null)) continue;
  const k = `${r.state}|${r.market}|${crop}|${r.variety}`;
  (hist[k] = hist[k] || []).push([r.date, modal]);
}
for (const k of Object.keys(hist)) hist[k].sort((a, b) => a[0].localeCompare(b[0]));
fs.writeFileSync(path.join(OUT, 'prices-history.json'), JSON.stringify(hist));

/* MSP: our crop -> rows by marketing year */
const MSP_NAME = {
  Wheat: 'Wheat', Paddy: 'Paddy Common', Chana: 'Gram', Mustard: 'Rapeseed/ mustard', Tur: 'Tur (Arhar)',
  Maize: 'Maize', Soybean: 'Soyabean Yellow', Cotton: 'Medium Staple Cotton', Groundnut: 'Groundnut',
  Bajra: 'Bajra', Moong: 'Moong',
};
const msp = {};
for (const r of csv('msp_rs_qtl.csv')) {
  for (const [crop, name] of Object.entries(MSP_NAME)) {
    if (r.crop.trim() === name) (msp[crop] = msp[crop] || []).push({ year: r.marketing_year, season: r.season, msp: num(r.msp_rs_qtl), source: r.source });
  }
}
// Official kharif 2026-27 MSPs (PIB) replace the incomplete entries in the pack.
const add = JSON.parse(fs.readFileSync(new URL('./msp-additions.json', import.meta.url), 'utf8'));
for (const [crop, value] of Object.entries(add.rows)) {
  msp[crop] = (msp[crop] || []).filter((r) => r.year !== add.year);
  msp[crop].push({ year: add.year, season: add.season, msp: value, source: add.source });
  msp[crop].sort((a, b) => a.year.localeCompare(b.year));
}
fs.writeFileSync(path.join(OUT, 'msp.json'), JSON.stringify(msp, null, 1));

/* Directory: active markets only, no addresses */
const markets = csv('mandi_directory.csv').filter((r) => r.status === '1')
  .map((r) => [r.mkt_name.trim(), r.state_name.trim(), r.district_name.trim(), r.mkt_category.trim()]);
fs.writeFileSync(path.join(OUT, 'markets.json'), JSON.stringify(markets));

console.log(`latest: ${latest.length} rows (${skipped} outliers dropped), history: ${Object.keys(hist).length} series, msp: ${Object.keys(msp).length} crops, markets: ${markets.length}`);
