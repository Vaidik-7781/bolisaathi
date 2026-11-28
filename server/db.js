// Storage. SQLite through Node's built-in node:sqlite (Node 22+, no package to install), one row
// per lot, written as it happens. Falls back to JSON files where SQLite isn't available, or when
// STORE=json. Both expose the same small interface, so store.js doesn't care which one runs.
import fs from 'node:fs';
import path from 'node:path';

function writeAtomic(file, data) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}
function readJSON(file, fallback) {
  try { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback; }
  catch { console.warn(`[db] ${path.basename(file)} unreadable, starting fresh`); return fallback; }
}

/* ---------------- SQLite ---------------- */

function sqliteStore(DatabaseSync, dir) {
  const db = new DatabaseSync(path.join(dir, 'bolisaathi.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS lots (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS disputes (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS anchors (date TEXT PRIMARY KEY, data TEXT NOT NULL);
  `);
  const q = {
    lots: db.prepare('SELECT data FROM lots ORDER BY seq'),
    insertLot: db.prepare('INSERT INTO lots (id, data) VALUES (?, ?)'),
    updateLot: db.prepare('UPDATE lots SET data = ? WHERE id = ?'),
    disputes: db.prepare('SELECT data FROM disputes'),
    putDispute: db.prepare('INSERT OR REPLACE INTO disputes (id, data) VALUES (?, ?)'),
    anchors: db.prepare('SELECT data FROM anchors ORDER BY date'),
    putAnchor: db.prepare('INSERT OR REPLACE INTO anchors (date, data) VALUES (?, ?)'),
    countLots: db.prepare('SELECT COUNT(*) AS n FROM lots'),
  };
  const tx = (fn) => { db.exec('BEGIN'); try { fn(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const api = {
    kind: 'sqlite',
    loadLots: () => q.lots.all().map((r) => JSON.parse(r.data)),
    insertLot: (lot) => { q.insertLot.run(lot.id, JSON.stringify(lot)); },
    updateLot: (lot) => { q.updateLot.run(JSON.stringify(lot), lot.id); },
    replaceLots: (list) => tx(() => {
      db.exec("DELETE FROM lots; DELETE FROM sqlite_sequence WHERE name = 'lots';");
      for (const l of list) q.insertLot.run(l.id, JSON.stringify(l));
    }),
    loadDisputes: () => q.disputes.all().map((r) => JSON.parse(r.data)),
    putDispute: (d) => { q.putDispute.run(d.id, JSON.stringify(d)); },
    clearDisputes: () => db.exec('DELETE FROM disputes'),
    loadAnchors: () => q.anchors.all().map((r) => JSON.parse(r.data)),
    putAnchor: (a) => { q.putAnchor.run(a.date, JSON.stringify(a)); },
    clearAnchors: () => db.exec('DELETE FROM anchors'),
    close: () => db.close(),
  };
  // One-time move from the earlier JSON files.
  const oldLots = path.join(dir, 'lots.json');
  if (q.countLots.get().n === 0 && fs.existsSync(oldLots)) {
    const lots = readJSON(oldLots, []), disputes = readJSON(path.join(dir, 'disputes.json'), []);
    if (Array.isArray(lots) && lots.length) {
      tx(() => {
        for (const l of lots) q.insertLot.run(l.id, JSON.stringify(l));
        for (const d of Array.isArray(disputes) ? disputes : []) q.putDispute.run(d.id, JSON.stringify(d));
      });
      fs.renameSync(oldLots, `${oldLots}.migrated`);
      console.log(`[db] moved ${lots.length} lots from lots.json into SQLite`);
    }
  }
  return api;
}

/* ---------------- JSON files ---------------- */

function jsonStore(dir) {
  const F = { lots: path.join(dir, 'lots.json'), disputes: path.join(dir, 'disputes.json'), anchors: path.join(dir, 'anchors.json') };
  let lots = readJSON(F.lots, []), disputes = readJSON(F.disputes, []), anchors = readJSON(F.anchors, []);
  if (!Array.isArray(lots)) lots = [];
  if (!Array.isArray(disputes)) disputes = [];
  if (!Array.isArray(anchors)) anchors = [];
  const save = (k, v) => writeAtomic(F[k], JSON.stringify(v));
  return {
    kind: 'json',
    loadLots: () => lots.map((l) => structuredClone(l)),
    insertLot: (lot) => { lots.push(structuredClone(lot)); save('lots', lots); },
    updateLot: (lot) => { const i = lots.findIndex((l) => l.id === lot.id); if (i >= 0) { lots[i] = structuredClone(lot); save('lots', lots); } },
    replaceLots: (list) => { lots = list.map((l) => structuredClone(l)); save('lots', lots); },
    loadDisputes: () => disputes.map((d) => structuredClone(d)),
    putDispute: (d) => { const i = disputes.findIndex((x) => x.id === d.id); if (i >= 0) disputes[i] = structuredClone(d); else disputes.push(structuredClone(d)); save('disputes', disputes); },
    clearDisputes: () => { disputes = []; save('disputes', disputes); },
    loadAnchors: () => anchors.map((a) => structuredClone(a)),
    putAnchor: (a) => { const i = anchors.findIndex((x) => x.date === a.date); if (i >= 0) anchors[i] = structuredClone(a); else anchors.push(structuredClone(a)); save('anchors', anchors); },
    clearAnchors: () => { anchors = []; save('anchors', anchors); },
    close: () => {},
  };
}

export async function open(dir) {
  fs.mkdirSync(dir, { recursive: true });
  if (process.env.STORE !== 'json') {
    // node:sqlite prints an "experimental" warning on import; keep the logs clean of that one line.
    const emit = process.emitWarning;
    process.emitWarning = (w, ...rest) => (String(w?.message || w).includes('SQLite') ? undefined : emit.call(process, w, ...rest));
    try {
      const { DatabaseSync } = await import('node:sqlite');
      return sqliteStore(DatabaseSync, dir);
    } catch (e) {
      console.warn(`[db] SQLite not available (${e.message}); using JSON files`);
    } finally {
      process.emitWarning = emit;
    }
  }
  return jsonStore(dir);
}
