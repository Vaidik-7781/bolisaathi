// Restore a ledger from a backup downloaded in the app (Ledger → "Download full backup").
//
//   node scripts/restore.js backup.json            refuses if the ledger already has real lots
//   node scripts/restore.js backup.json --replace  replaces whatever is there
//
// Stop the server first. Uses the same DATA_DIR, STORE and SEAL_SECRET as the server: the backup's
// seals must verify with this server's sealing key, or nothing is written.
import fs from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/restore.js <backup.json> [--replace]'); process.exit(1); }
const bundle = JSON.parse(fs.readFileSync(file, 'utf8'));
const store = await import('../server/store.js');
await store.load();

const current = store.all().filter((l) => !l.sample);
if (current.length && !process.argv.includes('--replace')) {
  console.error(`The ledger already has ${current.length} real lots. Add --replace to overwrite them.`);
  process.exit(1);
}
const out = store.restoreBundle(bundle);
if (out.error) {
  console.error(`Not restored: ${out.error}`);
  if (out.problems) console.error(out.problems);
  process.exit(1);
}
console.log(`Restored ${out.lots} lots, ${out.disputes} complaints and ${out.anchors} day seals. Chain verified.`);
store.close();
