// Old chats: search them, open them, and keep a short note of each finished one. Everything stays on this PC.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { canList, openList } from './chatlist.js';
import { best, day } from './notes.js';
import { makeArchive, workspaceFile } from './archive.js';
import { seek, tokens } from './words.js';

export const stores = () => ({ deepseek: join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'sessions'), claude: join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects') });
const IDLE = 30 * 60e3, one = s => String(s ?? '').replace(/\s+/g, ' ').trim(), short = (s, n) => { s = one(s); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + ' …' : s; };
const oops = (code, message) => Object.assign(new Error(message), { code });
export const nice = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// `set` gives the user's switches: which app's chats may be read, and whether notes are kept.
export function openChats({ dir, set, roots = stores(), archive = makeArchive({ deepseek: roots.deepseek && workspaceFile(roots.deepseek), ...roots.apps ? { claude: roots.apps } : {} }), log = () => {}, now = Date.now, script = new URL('./chatwork.js', import.meta.url) }) {
  const list = join(dir, 'chats.db'); let db, busy, step, result, at = 0;
  const on = () => { const s = set(); return { deepseek: s.chats !== false, claude: s.claudeChats === true }; };
  const base = () => { if (db) return db; if (!canList() || !existsSync(list)) return undefined; try { return db = openList(list); } catch (e) { log(`TideMind could not open the list of old chats: ${e.message}`); return undefined; } };
  const close = () => { try { db?.close(); } catch {} db = undefined; };
  // Asks the database. When the list was made again in the meantime, it is opened once more.
  const get = (sql, ...v) => { for (let i = 0; i < 2; i++) { const b = base(); if (!b) return []; try { return b.prepare(sql).all(...v); } catch (e) { close(); if (i) log(`TideMind could not search old chats: ${e.message}`); } } return []; };
  // At most one update at a time, and a new one after ten seconds at the earliest.
  function update({ force = false } = {}) {
    if (busy) return busy; if (!canList() || !force && now() - at < 10e3 && now() >= at) return Promise.resolve(result);
    const use = on(); busy = new Promise(ok => {
      const w = new Worker(script, { workerData: { tidemind: 'chats', list, deepseek: use.deepseek ? roots.deepseek : '', claude: use.claude ? roots.claude : '', now: now() }, execArgv: ['--no-warnings'] }); let over = false; const end = v => { if (over) return; over = true; clearTimeout(limit); void w.terminate(); ok(v); }, limit = setTimeout(() => { log('TideMind stopped reading old chats after 10 minutes.'); end(result); }, 600e3); limit.unref?.();
      w.on('message', m => { if (m.done) { result = m.done; if (result.bad) log(`TideMind could not read ${result.bad} old chat${result.bad === 1 ? '' : 's'}.`); end(result); } else if (m.error) { log(`TideMind could not read old chats: ${m.error}`); end(result); } else step = m; }); w.on('error', e => { log(`TideMind could not read old chats: ${e.message}`); end(result); }); w.on('exit', () => end(result)); w.unref?.();
    }).finally(() => { busy = undefined; step = undefined; at = now(); }); return busy;
  }
  // What the user put into the archive is old, wrong or done. It is never offered unasked, and it stands behind everything else.
  const away = () => { try { return archive(on()); } catch (e) { log(`TideMind could not read which chats are archived: ${e.message}`); return new Set(); } };
  const row = r => ({ key: r.key, id: r.app === 'DeepSeek' ? `session-${r.key.slice(2)}` : r.key.slice(2), app: r.app, title: r.title || 'Chat without a title', project: basename(String(r.folder ?? '').replaceAll('\\', '/')), folder: r.folder, first: r.first, last: r.last, turns: r.turns });
  const turnOf = r => ({ n: r.n, at: r.at, ask: r.ask, answer: r.answer, files: JSON.parse(r.files || '[]'), leads: r.leads ? JSON.parse(r.leads) : undefined, look: r.look ?? undefined });

  const api = {
    can: canList, update, close, on,
    async state(notes) { const u = on(), n = get('SELECT app, count(*) n FROM chats WHERE turns > 0 GROUP BY app'), k = await notes.kept(); return { can: canList(), ...u, count: Object.fromEntries(n.map(r => [r.app, r.n])), busy: busy ? step ?? {} : undefined, older: (gone => get('SELECT key FROM chats WHERE turns > 0').filter(r => !k[r.key] && !gone.has(r.key)).length)(away()) }; },
    archived: away,
    recent(limit = 40) { return get('SELECT * FROM chats WHERE turns > 0 ORDER BY last DESC LIMIT ?', limit).map(row).map((gone => c => gone.has(c.key) ? { ...c, away: true } : c)(away())); },
    // A chat by its key, or by the start of its id as an AI names it.
    find(name) { const k = String(name ?? '').trim().replace(/^chat:/i, '').replace(/^session-/, '').toLowerCase(); if (!/^[a-z0-9-]{6,60}$/.test(k)) return undefined; const all = get('SELECT * FROM chats WHERE turns > 0 AND (key = ? OR substr(key, 3, ?) = ?) LIMIT 2', k, k.length, k); return all.length === 1 ? row(all[0]) : undefined; },
    turns: key => get('SELECT * FROM turns WHERE chat = ? ORDER BY n', key).map(turnOf),
    // `ai`: for an AI. Then archived chats come last, and those that only looked into the notes are left out.
    search(words, { limit = 20, skip, ai = false } = {}) {
      const gone = away(), ask = [...new Set(seek(words))].slice(0, 24); if (!ask.length) return [];
      const rows = get('SELECT t.*, c.key, c.app, c.title, c.folder, c.first, c.last, c.turns, bm25(words, 4, 2, 1) AS s FROM words JOIN turns t ON t.id = words.rowid JOIN chats c ON c.key = t.chat WHERE words MATCH ? ORDER BY s LIMIT 300', ask.map(t => `"${t}"${t.length > 3 ? '*' : ''}`).join(' OR ')), chats = new Map();
      for (const r of rows) {
        if (skip && r.key === skip || ai && r.look === 1 && gone.has(r.key)) continue; const have = new Set(seek(`${r.title}\n${r.ask}\n${r.answer}\n${r.files}`)), hit = ask.filter(t => have.has(t) || t.length > 3 && [...have].some(k => k.startsWith(t))); if (!hit.length) continue;
        const score = -r.s * (.25 + .75 * (hit.length / ask.length) ** 2), c = chats.get(r.key); if (!c) chats.set(r.key, { ...row(r), score, hit, r, more: 0 }); else { c.more++; if (score > c.score) Object.assign(c, { score, hit, r }); }
      }
      // An answer that only repeats the notes stands behind every chat that fits at least as well.
      const real = [...chats.values()].filter(c => c.r.look !== 1); for (const c of chats.values()) if (c.r.look === 1) for (const o of real) if (o.hit.length >= c.hit.length) c.score = Math.min(c.score, o.score - 1e-9);
      // A chat that was copied into a new one shows up once.
      const seen = new Set(), out = []; for (const c of [...chats.values()].sort((a, b) => ai && gone.has(a.key) - gone.has(b.key) || b.score - a.score || b.last - a.last)) { const same = `${c.r.at}|${c.r.ask.slice(0, 200)}`; if (seen.has(same)) continue; seen.add(same); const { r, ...v } = c; out.push({ ...v, ...gone.has(c.key) ? { away: true } : {}, asked: short(r.ask.replace(PASTED, ' '), 160), look: r.look === 1, turn: r.n, at: r.at, of: ask.length, line: best({ title: c.title, body: `${r.ask}\n\n${r.answer}` }, c.hit, 240).text }); if (out.length >= limit) break; }
      return out;
    },
    // Everything that was answered between two moments, for the question what made something work again.
    between(from, to) { const gone = away(); return get('SELECT t.*, c.key, c.app, c.title FROM turns t JOIN chats c ON c.key = t.chat WHERE t.at BETWEEN ? AND ? ORDER BY t.at LIMIT 2000', from, to).filter(r => !gone.has(r.key) && r.look !== 1 && r.answer).map(r => ({ key: r.key, app: r.app, title: r.title, n: r.n, at: r.at, answer: r.answer })); },
    // Old chats that clearly belong to a new message. Words that stand in many chats, such as "folder" or "module", say little.
    fits(text, skip = new Set()) {
      const found = api.search(text, { limit: 6, ai: true }).filter(c => !c.look && !c.away && c.hit.length >= 3 && !skip.has(label(c))); if (!found.length) return []; const { n } = get("SELECT count(*) n FROM chats WHERE turns > 0")[0] ?? { n: 1 };
      const heavy = new Map([...new Set(tokens(text))].slice(0, 24).map(t => [t, Math.log(1 + n / (.5 + (get('SELECT count(DISTINCT t.chat) n FROM words JOIN turns t ON t.id = words.rowid WHERE words MATCH ?', `"${t}"${t.length > 3 ? '*' : ''}`)[0]?.n ?? 0)))])), sum = [...heavy.values()].reduce((a, b) => a + b, 0);
      return found.filter(c => c.hit.reduce((a, t) => a + heavy.get(t), 0) >= sum * .6).slice(0, 2);
    },
    // One short note for each finished chat, made from the chat's own words. A note the user changed or removed is left alone.
    async note(notes, { all = false, key, text, home } = {}) {
      const s = set(), k = await notes.kept(), from = s.keptFrom ?? now(), thin = c => k[c.key]?.path && k[c.key].form !== FORM, list = get('SELECT * FROM chats WHERE turns > 0 ORDER BY last').map(row).filter((gone => c => key ? c.key === key : !(gone.has(c.key) && !k[c.key]?.path) && now() - c.last > IDLE && (all ? !k[c.key] : c.last > from && k[c.key]?.last !== c.last || thin(c)))(away())).slice(-300); let made = 0; const done = [], renewed = [], dropped = [];
      for (const c of list) {
        const turns = api.turns(c.key), old = k[c.key];
        // Such a note was made by an older version. It goes, and one undo in Changes brings it back.
        if (!key && old?.path && !old.asked && echo(turns)) { const n = await mine(notes, c), id = n && n.version === old.version && OWN.test(n.body) ? await notes.drop(n, 'TideMind') : undefined; if (id) { dropped.push(id); k[c.key] = { last: c.last }; continue; } }
        if (!key && !old?.path && !worth(turns)) { k[c.key] = { last: c.last }; continue; } if (old && !old.path && !key && old.gone) { k[c.key] = { ...old, last: c.last }; continue; }
        // A summary from before 0.6.2 is written once more in the new form, if it is still TideMind's own.
        const renew = !key && !all && old?.last === c.last; if (renew) { const n = await mine(notes, c); if (!n || n.version !== old.version || !OWN.test(n.body)) { k[c.key] = { ...old, form: FORM }; continue; } if (!known(turns)) continue; }
        const project = home?.(c) ?? (await notes.all()).filter(n => c.project && n.folder.toLowerCase() === `projects/${c.project}`.toLowerCase()).sort((a, b) => a.title.length - b.title.length)[0];
        const r = await notes.keep({ path: old?.path, version: old?.version, title: `${day(c.first)} ${c.title}`, folder: `Conversations/${day(c.first).slice(0, 7)}`, text: text ?? summary(c, turns, project), chat: c.key, by: 'TideMind', force: !!key, quiet: all || renew });
        k[c.key] = r.path ? { path: r.path, version: r.version, last: c.last, ...text || known(turns) ? { form: FORM } : {}, ...key ? { asked: true } : {} } : { last: c.last, gone: true }; if (r.id) { if (renew) renewed.push(r.id); else { made++; done.push(r.id); } }
      }
      if (list.length) await notes.kept(k); if (all && done.length) await notes.bundle(done); if (renewed.length) await notes.bundle(renewed); if (dropped.length) await notes.bundle(dropped); return { made, path: key && k[key]?.path };
    },
    // Which kept summaries are behind, because the chat went on after them, and the version TideMind wrote.
    async behind(notes) { const k = await notes.kept(), last = new Map(get('SELECT key, last FROM chats WHERE turns > 0').map(r => [r.key, r.last])); return new Map(Object.entries(k).filter(([key, v]) => v.path && last.has(key) && last.get(key) !== v.last).map(([key, v]) => [key, v.version])); },
    // The summary of a chat that still goes on, made from the chat as it is now. Nothing is written. Not for a note that the user or an AI wrote.
    async live(notes, n) {
      const k = (await notes.kept())[n.head.chat], c = api.find(n.head.chat); if (!c || !k || k.version !== n.version || !OWN.test(n.body) || k.last === c.last && k.form === FORM) return undefined; const turns = api.turns(c.key); if (!known(turns)) return undefined;
      const home = / Project: \[\[(.+?)\|(.+?)\]\]$/.exec(n.body.split('\n')[0]); return summary(c, turns, home ? { path: home[1], title: home[2] } : undefined);
    },
    of: app => get('SELECT * FROM chats WHERE turns > 0 AND app = ? ORDER BY last DESC', app).map(row),
    // The notes of chats that belong to a project. When the project is new, each chat gets a note that leads to it. A note with other words than TideMind's stays as it is.
    async belong(notes, chats, { path, title, first }) {
      const paths = new Map(), ids = [], k = first ? await notes.kept() : {}, have = new Map((await notes.all()).filter(n => n.head.by === 'TideMind' && n.head.chat && n.top !== 'Inbox').map(n => [n.head.chat, n]));
      try {
        for (const c of chats.slice(0, 300)) {
          const old = have.get(c.key); if (old) paths.set(c.key, old.path); if (!first) continue; const turns = api.turns(c.key); if (old ? old.body !== summary(c, turns) && !(k[c.key]?.version === old.version && k[c.key].form !== FORM && OWN.test(old.body) && !/^.* Project: \[\[/.test(old.body)) : !worth(turns)) continue;
          const r = await notes.keep({ path: old?.path, version: old?.version, title: `${day(c.first)} ${c.title}`, folder: `Conversations/${day(c.first).slice(0, 7)}`, text: summary(c, turns, { path, title }), chat: c.key, by: 'TideMind', force: true, quiet: true }); if (!r.path) continue; paths.set(c.key, r.path); k[c.key] = { path: r.path, version: r.version, last: c.last, ...known(turns) ? { form: FORM } : {} }; if (r.id) ids.push(r.id);
        }
      } catch (e) { await notes.takeBack(ids); throw e; }
      if (ids.length) await notes.kept(k); return { paths, ids };
    },
  };
  return api;
}

// An AI may read old chats when the user shares the folder Conversations with it.
export const shares = async (notes, who) => ['both', String(who).toLowerCase()].includes((await notes.rules()).Conversations ?? 'both');
export const label = c => `chat:${c.key.slice(2, 10)}`;

// Every task only looked something up, apart from short words such as "thanks".
const echo = turns => turns.some(t => t.look === 1) && turns.every(t => t.look === 1 || t.look === 0 && t.ask.length <= 40 && t.answer.length <= 400), mine = async (notes, c) => (await notes.all()).find(n => n.head.chat === c.key && n.head.by === 'TideMind' && n.top !== 'Inbox');
const worth = turns => !echo(turns) && turns.some(t => t.answer) && (turns.length > 1 || turns[0].ask.length >= 40 || turns[0].files.length > 0 || turns[0].answer.length > 600);
// The form of these summaries. Older ones are written again once.
const FORM = 3, OWN = /^(?:DeepSeek|Claude) chat of .+\n\n\*\*You asked:\*\* /, known = turns => turns.every(t => t.leads && t.look !== undefined);
// What the user pasted is not their own word, and never a result of the chat.
const PASTED = /<pasted_content\b[^>]*>([\s\S]*?)(?:<\/pasted_content>|$)/g, own = s => s.replace(PASTED, ' '), pasted = s => [...s.matchAll(PASTED)].map(m => m[1].trim()).filter(Boolean).join('\n');
// What stands in the note: the request, what was answered to each message, how it ended, and the files. The numbers lead to the message in the chat.
export function summary(c, turns, project) {
  const plain = s => s.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\[\[|\]\]/g, ''), quote = (s, n) => short(plain(s), n), end = [...turns].reverse().find(t => t.answer), last = end?.answer.split(/\n\n+/) ?? [], files = [...new Set(turns.flatMap(t => t.files).map(f => f.split(/[\\/]/).at(-1)))];
  // The closing words of an answer say most. Short ones get what stands before them.
  let close = ''; for (const p of last.toReversed()) { if (/^```|^\|/.test(p)) continue; if (close && close.length + p.length > 700) break; close = close ? `${p}\n\n${close}` : p; }
  const ask = (t, n) => { const words = quote(own(t.ask), n), more = pasted(t.ask); return words ? `${words}${more ? ' (with pasted text)' : ''}` : more ? '(only pasted text)' : '(no words)'; };
  // What already stands at the end is not said twice.
  const flat = one(close.replace(/\*\*|`/g, '')), said = t => { const l = (t.leads ?? []).filter(l => t !== end || !flat.startsWith(l.slice(0, 60))).map(l => plain(l)); return l.length > 1 ? `${l[0]} **Later:** ${l[1]}` : l[0] ?? ''; };
  const first = turns[0], paste = pasted(first.ask), later = turns.slice(1).filter(t => t.ask.length > 12 || t.leads?.length);
  // In a long chat the messages in the middle get one short line each, so that none of up to 30 is missing.
  const row = t => `- **(${t.n})** "${ask(t, 160)}"${said(t) ? ` **Answer:** ${said(t)}` : ''}`, brief = t => `- **(${t.n})** "${ask(t, 100)}"${t.leads?.[0] ? ` **Answer:** ${quote(t.leads[0], 140)}` : ''}`, mid = later.slice(5, -7);
  const rows = later.length > 13 ? [...later.slice(0, 5).map(row), ...mid.slice(0, 9).map(brief), ...mid.length > 18 ? [`- … ${mid.length - 18} more messages …`] : [], ...mid.slice(Math.max(9, mid.length - 9)).map(brief), ...later.slice(-7).map(row)] : later.map(row);
  return [`${c.app} chat of ${nice(c.first)}, ${c.turns} ${c.turns === 1 ? 'message' : 'messages'}${c.project ? `, in the folder ${c.project}` : ''}.${project ? ` Project: [[${project.path.replace(/\.md$/, '')}|${project.title}]]` : ''}`,
    `**You asked:** ${ask(first, 500)}`, paste && `**Pasted text, not a result of this chat** (${paste.length.toLocaleString('en-US')} letters), it starts with: ${quote(paste, 160)}`, said(first) && `**Answer:** ${said(first)}`, rows.length && `**Then:**\n${rows.join('\n')}`, close && `**It ended with:** ${close.length > 900 ? short(close, 900) : close}`.replace(/\[\[|\]\]/g, ''), files.length && `**Changed files:** ${files.slice(0, 12).map(f => `\`${f}\``).join(', ')}${files.length > 12 ? ` and ${files.length - 12} more` : ''}`].filter(Boolean).join('\n\n');
}
