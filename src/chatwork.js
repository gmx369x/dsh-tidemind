// Runs beside the app: brings the search list of old chats up to date. The list is a copy. It can always be made again from the chats themselves.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { readClaude, readDeepSeek } from './chatread.js';
import { openList } from './chatlist.js';
import { tokens } from './words.js';

const files = (root, deep, want) => { const out = [], walk = (d, n) => { let all; try { all = readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of all) { const p = join(d, e.name); if (e.isDirectory()) { if (n > 0 && e.name !== 'subagents') walk(p, n - 1); } else if (e.isFile() && want(e.name)) out.push(p); } }; if (root && existsSync(root)) walk(root, deep); return out; };

export function refresh({ list, deepseek, claude, now = Date.now(), step = () => {} }) {
  const db = openList(list, { write: true }); let changed = 0, bad = 0;
  try {
    const all = [...files(deepseek, 3, n => /^session\.v\d+\.jsonl\.zstd$/.test(n)).map(file => ({ app: 'DeepSeek', file })), ...files(claude, 1, n => /\.jsonl$/.test(n) && !n.startsWith('agent-')).map(file => ({ app: 'Claude', file }))];
    // Chats that an older TideMind read have no first words of the replies yet, and may have requests beside the wrong answer. They are read once more.
    const thin = 'SELECT DISTINCT chat FROM turns WHERE leads IS NULL OR look IS NULL'; if (db.prepare(`${thin} LIMIT 1`).get()) db.exec(`UPDATE chats SET size = -1, mtime = -1, next = 0 WHERE key IN (${thin})`);
    const known = new Map(db.prepare('SELECT file, key, size, mtime, next, turns FROM chats').all().map(r => [r.file, r])), here = new Set(all.map(a => a.file));
    // The search table numbers its own parts with values that are too big for a normal number, and every later change reports the last one.
    const made = new Map(), run = (sql, ...v) => { let q = made.get(sql); if (!q) { made.set(sql, q = db.prepare(sql)); q.setReadBigInts(true); } return q.run(...v); };
    const drop = key => { for (const r of db.prepare('SELECT id FROM turns WHERE chat = ?').all(key)) run('DELETE FROM words WHERE rowid = ?', r.id); run('DELETE FROM turns WHERE chat = ?', key); run('DELETE FROM chats WHERE key = ?', key); };
    const once = work => { db.exec('BEGIN IMMEDIATE'); try { work(); db.exec('COMMIT'); } catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; } };
    // A chat the user deleted, or an app that is switched off, leaves the list too.
    const gone = [...known.values()].filter(r => !here.has(r.file)); if (gone.length) { once(() => gone.forEach(r => drop(r.key))); changed += gone.length; }
    const addTurn = (key, n, t, title) => { const { lastInsertRowid } = run('INSERT INTO turns(chat, n, at, ask, answer, files, leads, look) VALUES(?,?,?,?,?,?,?,?)', key, n, t.at, t.ask, t.answer, JSON.stringify(t.files), JSON.stringify(t.leads ?? []), t.look ?? 0); run('INSERT INTO words(rowid, title, ask, answer) VALUES(?,?,?,?)', lastInsertRowid, tokens(title).join(' '), tokens(t.ask).join(' '), tokens(`${t.answer}\n${t.files.map(f => f.split(/[\\/]/).at(-1)).join(' ')}`).join(' ')); };
    for (const [i, { app, file }] of all.entries()) {
      step(i, all.length); let info; try { info = statSync(file); } catch { continue; } const old = known.get(file); if (old && old.size === info.size && old.mtime === info.mtimeMs) continue;
      try {
        const grown = app === 'Claude' && old && (info.size > old.size || info.size === old.size && old.mtime === 0) && old.next > 0, c = app === 'Claude' ? readClaude(file, { from: grown ? old.next : 0, now }) : readDeepSeek(file, now);
        const key = c ? `${app === 'Claude' ? 'c' : 'd'}-${String(c.id).replace(/^session-/, '')}` : `x-${file}`;
        once(() => {
          if (!c || !grown) { if (old) drop(old.key); drop(key); }
          // A running task is not in the list yet, so the file is looked at again next time.
          const mtime = c?.popped ? 0 : info.mtimeMs; if (!c) { run('INSERT INTO chats(key, app, file, size, mtime, turns) VALUES(?,?,?,?,?,0)', key, app, file, info.size, mtime); return; }
          // A Claude chat that grew: only its last task is read again, unless that one was still running and is not in the list.
          const was = grown ? db.prepare('SELECT title, first, folder, open FROM chats WHERE key = ?').get(key) : undefined, end = grown ? db.prepare('SELECT id, n FROM turns WHERE chat = ? ORDER BY n DESC LIMIT 1').get(key) : undefined; let from = end?.n ?? 0, title = c.title || was?.title || '';
          if (end && !was.open) { run('DELETE FROM words WHERE rowid = ?', end.id); run('DELETE FROM turns WHERE id = ?', end.id); from--; }
          title ||= (c.turns[0]?.ask ?? '').split('\n')[0].slice(0, 80); c.turns.forEach((t, k) => addTurn(key, from + k + 1, t, title));
          const n = from + c.turns.length;
          run('INSERT OR REPLACE INTO chats(key, app, file, size, mtime, next, open, title, folder, first, last, turns) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', key, app, file, app === 'Claude' ? c.size : info.size, mtime, c.next ?? 0, c.popped ? 1 : 0, title, was?.folder || c.folder, was?.first || c.first, c.last, n);
        }); changed++;
      } catch (e) { if (e?.errcode) throw e; bad++; }
    }
    const { n } = db.prepare('SELECT count(*) n FROM chats WHERE turns > 0').get(); return { chats: n, changed, bad };
  } finally { db.close(); }
}
if (parentPort && workerData?.tidemind === 'chats') { try { parentPort.postMessage({ done: refresh({ ...workerData, step: (n, total) => parentPort.postMessage({ n, total }) }) }); } catch (e) { parentPort.postMessage({ error: String(e?.message ?? e) }); } }
