// Combine field-test downloads from several phones into docs/FIELD_TEST.md.
//   node scripts/fieldtest-report.js results/*.json
import fs from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) { console.error('Usage: node scripts/fieldtest-report.js <results.json> [...]'); process.exit(1); }
const rows = files.flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).results || []);
if (!rows.length) { console.error('No results in those files.'); process.exit(1); }

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—');
const group = (key) => rows.reduce((m, r) => ((m[r[key]] = m[r[key]] || []).push(r), m), {});
const line = (name, rs) => {
  let fOk = 0, fN = 0, rOk = 0, rN = 0;
  for (const r of rs) for (const [f, x] of Object.entries(r.fields)) { fN++; if (x.ok) fOk++; if (f === 'rate_per_quintal') { rN++; if (x.ok) rOk++; } }
  const wr = rs.map((r) => r.words_right_pct).filter((x) => x != null);
  return `| ${name} | ${rs.length} | ${pct(rs.filter((r) => r.all_right).length, rs.length)} | ${pct(fOk, fN)} | ${pct(rOk, rN)} | ${wr.length ? `${(wr.reduce((s, x) => s + x, 0) / wr.length).toFixed(1)}%` : '—'} |`;
};
const head = '| Group | Bolis | Every field right | Fields right | Rate right | Words heard right |\n|---|---|---|---|---|---|';
let md = `# Field test\n\nReal people speaking into a phone's speech recogniser; BoliSaathi's understanding scored against what they meant. Generated ${new Date().toISOString().slice(0, 10)} from ${files.length} file(s).\n\n`;
md += `${head}\n${line('**All**', rows)}\n\n## By conditions\n\n${head}\n${Object.entries(group('noise')).map(([k, v]) => line(k, v)).join('\n')}\n\n`;
md += `## Browser mic vs Wispr Flow\n\n${head}\n${Object.entries(group('input')).map(([k, v]) => line(k === 'flow' ? 'Wispr Flow' : 'Browser mic', v)).join('\n')}\n\n`;
md += `## By language\n\n${head}\n${Object.entries(group('lang')).map(([k, v]) => line(k, v)).join('\n')}\n\n`;
md += `Speakers: ${new Set(rows.map((r) => r.speaker)).size}. These are first-hearing numbers: in the app every rate and weight is read back aloud and can be corrected before the parchi is sealed.\n\n`;
md += `## Misheard (up to 30)\n\n| Said | Heard | Wrong fields |\n|---|---|---|\n${rows.filter((r) => !r.all_right).slice(0, 30).map((r) => `| ${(r.prompt || '(free boli)').replace(/\|/g, '/')} | ${String(r.heard).replace(/\|/g, '/')} | ${Object.entries(r.fields).filter(([, x]) => !x.ok).map(([f, x]) => `${f}: ${x.got ?? '—'}`).join(', ')} |`).join('\n')}\n`;
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/FIELD_TEST.md', md);
console.log(`Wrote docs/FIELD_TEST.md from ${rows.length} bolis.`);
