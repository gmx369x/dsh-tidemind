// The search list of old chats, in one small database file.
import { mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const VERSION = 1; let Base;
// Older versions of Node.js have no database. Then only the search of old chats is missing.
export const canList = () => { try { Base ??= createRequire(import.meta.url)('node:sqlite').DatabaseSync; return true; } catch { return false; } };
// Lists of before 0.6.2 have no first words of the replies, those of before 0.6.3 do not know which tasks only looked into the notes. The version stays the same, because an older TideMind may still run beside this one and would make the list again.
const more = db => { const missing = () => { const have = new Set(db.prepare("SELECT name FROM pragma_table_info('turns')").all().map(r => r.name)); return [['leads', 'TEXT'], ['look', 'INTEGER']].filter(([n]) => !have.has(n)); }; if (!missing().length) return; db.exec('BEGIN IMMEDIATE'); try { for (const [name, type] of missing()) db.exec(`ALTER TABLE turns ADD COLUMN ${name} ${type}`); db.exec('COMMIT'); } catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; } };
export function openList(file, { write = false, again = true } = {}) {
  if (!canList()) throw Object.assign(new Error('Searching old chats needs Node.js 22.13 or newer.'), { code: 'old' });
  if (write) mkdirSync(dirname(file), { recursive: true });
  let db; try {
    db = new Base(file, { readOnly: !write }); db.exec('PRAGMA busy_timeout = 5000'); const v = db.prepare('PRAGMA user_version').get().user_version; if (v === VERSION) { if (write) more(db); return db; } if (!write) { db.close(); return undefined; }
    if (v !== 0) throw new Error('another version');
    db.exec(`PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS chats(key TEXT PRIMARY KEY, app TEXT, file TEXT, size INTEGER, mtime REAL, next INTEGER DEFAULT 0, open INTEGER DEFAULT 0, title TEXT DEFAULT '', folder TEXT DEFAULT '', first INTEGER DEFAULT 0, last INTEGER DEFAULT 0, turns INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS turns(id INTEGER PRIMARY KEY, chat TEXT, n INTEGER, at INTEGER, ask TEXT, answer TEXT, files TEXT, leads TEXT, look INTEGER); CREATE INDEX IF NOT EXISTS turns_chat ON turns(chat, n);
      CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5(title, ask, answer, content='', contentless_delete=1, tokenize='unicode61 remove_diacritics 0');
      PRAGMA user_version = ${VERSION}; COMMIT;`); return db;
  } catch (e) {
    try { db?.close(); } catch {} if (!write) return undefined; const busy = /locked|busy/i.test(e?.message ?? ''); if (!again || busy) throw e;
    // Damaged or from another version: it is only a copy, so it is made again.
    for (const end of ['', '-wal', '-shm']) rmSync(file + end, { force: true }); return openList(file, { write, again: false });
  }
}
