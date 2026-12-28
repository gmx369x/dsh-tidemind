// The notes folder: plain Markdown files are the truth, everything else can be rebuilt from them.
import { mkdir, open, readFile, readdir, realpath, rename, rm, stat, utimes, writeFile, appendFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { hide, labels, PARTWORD, sections, seek, tokens } from './words.js';
import { connect, key as wordKey, wordsOf } from './keywords.js';
import { finder, relink, retag, telling } from './links.js';

export const FOLDERS = ['Me', 'Preferences', 'Ideas', 'Projects', 'Decisions', 'Documents', 'Lessons', 'Skills', 'Tools', 'Conversations'];
// Notes that other people made. They are read, never changed by an AI, and never sent at the start of a chat.
export const PACKS = 'Packs';
export const INBOX = 'Inbox', RULES = ['both', 'deepseek', 'claude', 'private'], IDEA = ['new', 'chosen', 'dropped'];
const OWN = '.tidemind', MOST = 20000, LONG = 1024 * 1024, SAVE = 20000, KEEP = 2000;
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const hash = text => createHash('sha256').update(text).digest('hex').slice(0, 16);
const oops = (code, message) => Object.assign(new Error(message), { code });
const low = s => s.normalize('NFC').toLowerCase();
export const day = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

// The head of a note, as Obsidian writes it. Lines TideMind does not know stay as they are.
export function parse(raw) {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), m = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text), head = {};
  if (m) for (const l of m[1].split('\n')) { const v = /^([\w-]+):\s*(.*)$/.exec(l); if (v) head[v[1]] = /^"(?:[^"\\]|\\.)*"$/.test(v[2]) ? safeJson(v[2]) : v[2].replace(/^'(.*)'$/, '$1').trim(); }
  return { head, lines: m ? m[1].split('\n') : [], body: (m ? text.slice(m[0].length) : text).replace(/^\n+/, '').trimEnd() };
}
const safeJson = s => { try { return JSON.parse(s); } catch { return s; } };
const value = v => { const s = String(v).replace(/\s+/g, ' ').trim(); return /^[\w][\w .,/()+-]*$/.test(s) && !/^(true|false|null|yes|no|\d.*)$/i.test(s) || /^\d{4}-\d\d-\d\d$/.test(s) ? s : JSON.stringify(s); };
export function build(body, head = {}, lines = []) {
  const left = { ...head }, out = [];
  for (const l of lines) { const k = /^([\w-]+):/.exec(l)?.[1]; if (k && Object.hasOwn(left, k)) { if (String(left[k] ?? '') === String(parse(`---\n${l}\n---`).head[k])) out.push(l); else if (left[k] !== undefined && left[k] !== '') out.push(`${k}: ${value(left[k])}`); delete left[k]; } else out.push(l); }
  for (const [k, v] of Object.entries(left)) if (v !== undefined && v !== '') out.push(`${k}: ${value(v)}`);
  return `${out.length ? `---\n${out.join('\n')}\n---\n\n` : ''}${body.trim()}\n`;
}
const decode = b => b[0] === 0xff && b[1] === 0xfe ? new TextDecoder('utf-16le').decode(b) : b[0] === 0xfe && b[1] === 0xff ? new TextDecoder('utf-16be').decode(b) : b.toString('utf8');
export function linksIn(body) {
  const plain = body.replace(/```[\s\S]*?(?:```|$)/g, '').replace(/`[^`\n]*`/g, ''), out = new Set();
  for (const m of plain.matchAll(/\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g)) out.add(m[1].trim().replace(/\.md$/i, ''));
  for (const m of plain.matchAll(/\]\(<?([^)<>\n]+?\.md)(?:#[^)>]*)?>?\)/gi)) if (!/^\w+:/.test(m[1])) { let p = m[1]; try { p = decodeURIComponent(p); } catch {} out.add(p.replace(/^(?:\.\.?\/)+/, '').replace(/\.md$/i, '')); }
  return [...out].filter(Boolean);
}
// A name that Windows, macOS and Obsidian all accept.
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|[. ]+$/g, '').slice(0, 100).trim().replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '$1 note');
export const cleanFolder = s => String(s ?? '').split(/[\\/]+/).map(cleanName).filter(Boolean).slice(0, 6).map((p, i) => i ? p : [...FOLDERS, INBOX].find(f => low(f) === low(p)) ?? p).join('/');

export function openNotes(root, { now = Date.now, log = () => {} } = {}) {
  root = resolve(root);
  const own = join(root, OWN), cache = new Map(), spoken = new WeakMap(); let seenNames = {}, notes = [], names = new Map(), talks = new Map(), at = 0, busy, more = false, stats;
  const full = async path => {
    if (typeof path !== 'string' || !/\.md$/i.test(path) || isAbsolute(path) || path.split(/[\\/]/).some(p => !p || p.startsWith('.') || /[:*?"<>|\u0000-\u001f]/.test(p))) throw oops('path', 'This is not a note in the folder.');
    const file = resolve(root, path), inside = f => { const r = relative(root, f); return r && !r.startsWith('..') && !isAbsolute(r); };
    if (!inside(file)) throw oops('path', 'This is not a note in the folder.');
    // A linked folder may lead out of the notes folder.
    for (let up = dirname(file); up.length >= root.length; up = dirname(up)) { let real; try { real = await realpath(up); } catch { continue; } const base = await realpath(root), r = relative(base, real); if (r.startsWith('..') || isAbsolute(r)) throw oops('path', 'This is not a note in the folder.'); break; }
    return file;
  };
  async function read(path, info) {
    const old = cache.get(path); if (old && old.mtime === info.mtimeMs && old.size === info.size) return old.note;
    const h = await open(join(root, path)); let raw;
    try { const b = Buffer.alloc(Math.min(info.size, LONG)); let n = 0; while (n < b.length) { const r = await h.read(b, n, b.length - n, n); if (!r.bytesRead) break; n += r.bytesRead; } raw = decode(b.subarray(0, n)); } finally { await h.close(); }
    const { head, body } = parse(raw), parts = path.split('/'), title = parts.at(-1).replace(/\.md$/i, ''), folder = parts.slice(0, -1).join('/');
    const added = Date.parse(/^\d{4}-\d\d-\d\d$/.test(head.added) ? `${head.added}T12:00` : head.added) || Math.min(info.birthtimeMs || info.mtimeMs, info.mtimeMs);
    const note = { path, title, folder, top: parts.length > 1 ? parts[0] : '', head, body, version: hash(raw), added, changed: info.mtimeMs, cut: info.size > LONG, names: linksIn(body) };
    note.terms = new Map(); const count = (list, w) => { for (const t of list) note.terms.set(t, (note.terms.get(t) ?? 0) + w); };
    count(seek(title), 5); count(tokens(folder), 1); count(tokens(String(head.tags ?? '')), 2); const words = seek(body); count(words, 1); note.length = words.length + 5; note.titled = new Set(seek(title));
    // Headings say what a note is about, and their numbers are what people ask for.
    note.heads = new Map(); for (const l of body.split('\n')) { const h = headOf(l); if (!h) continue; if (h.real) count(seek(h.text), 2); for (const k of labels(h.text)) if ((note.heads.get(k) ?? 0) < h.real + .7) note.heads.set(k, h.real ? 1 : .7); }
    cache.set(path, { mtime: info.mtimeMs, size: info.size, note }); return note;
  }
  async function scan() {
    const list = []; more = false;
    const walk = async dir => {
      let items; try { items = await readdir(join(root, dir), { withFileTypes: true }); } catch (e) { if (!dir) throw oops('gone', `The notes folder cannot be opened: ${root}`); return; }
      const deeper = [];
      for (const e of items) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const p = dir ? `${dir}/${e.name}` : e.name; if (e.isDirectory()) deeper.push(p); else if (e.isFile() && /\.md$/i.test(e.name)) { if (list.length < MOST) list.push(p); else more = true; } }
      for (const d of deeper) await walk(d);
    };
    await walk('');
    const found = []; let i = 0;
    await Promise.all(Array.from({ length: 16 }, async () => { while (i < list.length) { const p = list[i++]; try { found.push(await read(p, await stat(join(root, p)))); } catch (e) { if (e.code !== 'ENOENT') log(`TideMind could not read a note: ${e.code ?? e.message}`); } } }));
    const here = new Set(list); for (const p of cache.keys()) if (!here.has(p)) cache.delete(p);
    notes = found.sort((a, b) => a.path < b.path ? -1 : 1); names = new Map(); talks = new Map(); for (const n of notes) { const k = plain(n); if (k !== n.title) talks.set(low(k), (talks.get(low(k)) ?? 0) + 1); }
    for (const n of notes) for (const k of [low(n.path.replace(/\.md$/i, '')), low(n.title)]) names.set(k, [...(names.get(k) ?? []), n]);
    for (const n of notes) n.links = [...new Set(n.names.map(l => goes(l, n)?.path).filter(p => p && p !== n.path))];
    const seen = new Map(); let sum = 0; for (const n of notes) { sum += n.length; for (const t of n.terms.keys()) seen.set(t, (seen.get(t) ?? 0) + 1); } stats = { seen, mean: sum / (notes.length || 1) };
    at = now();
  }
  // Projects/Shop and everything inside it is one project. Two projects may both have a note called "Decisions".
  const project = folder => { const p = low(folder ?? '').split('/'); return p.length > 1 ? `${p[0]}/${p[1]}` : undefined; };
  const apart = (folder, other) => !!project(folder) && low(folder).split('/')[0] === low(other).split('/')[0] && project(folder) !== project(other);
  // A chat keeps its day in the file name. As a heading the day only takes space, so it is shown just when two chats have the same name.
  const plain = n => n.top === 'Conversations' ? n.title.replace(/^\d{4}-\d\d-\d\d[ _-]+(?=\S)/, '') : n.title, dated = n => new Date(`${n.title.slice(0, 10)}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  // The title, with the project behind it when another note has the same one.
  const called = n => plain(n) !== n.title ? talks.get(low(plain(n))) > 1 ? `${plain(n)} (${dated(n)})` : plain(n) : (names.get(low(n.title)) ?? []).filter(o => o.top !== INBOX && low(o.title) === low(n.title)).length > 1 && n.folder ? `${n.title} (${n.folder.split('/').at(-1)})` : n.title;
  const goes = (name, from) => { const c = names.get(low(name.replaceAll('\\', '/'))) ?? names.get(low(name.split(/[\\/]/).at(-1))); const near = from && project(from.folder), far = n => n.top === INBOX ? 2 : n.top === PACKS ? 1 : 0; return c?.find(n => n.folder === from?.folder) ?? c?.find(n => near && project(n.folder) === near) ?? c?.toSorted((a, b) => far(a) - far(b) || a.path.length - b.path.length)[0]; };
  async function fresh(force) { if (busy) { await busy; if (!force) return; } if (force || now() - at > 200 || now() < at) { busy = scan().finally(() => { busy = undefined; }); await busy; } }

  // A missing folder (an unplugged drive) must never be replaced by a new empty one. Only create() makes it.
  const present = async () => { try { if ((await stat(root)).isDirectory()) return; } catch {} throw oops('gone', `The notes folder cannot be opened: ${root}`); };
  // Only one program changes the folder at a time. A lock that a crash left behind counts for ten seconds.
  async function locked(work) {
    const file = join(own, 'lock'); await present(); await mkdir(own, { recursive: true });
    for (let i = 0; ; i++) {
      try { await (await open(file, 'wx')).close(); break; } catch (e) {
        if (!['EEXIST', 'EPERM', 'EBUSY', 'EACCES'].includes(e.code) || i > 200) throw e.code === 'EEXIST' ? oops('busy', 'Another program is saving a note. Try again.') : e;
        try { if (Date.now() - (await stat(file)).mtimeMs > 10e3) await rm(file, { force: true }); } catch {}
        await wait(20 + Math.random() * 30);
      }
    }
    // Long work, such as a big pack, keeps its lock fresh.
    const hold = setInterval(() => { const t = new Date(); utimes(file, t, t).catch(() => {}); }, 3000); hold.unref?.();
    try { return await work(); } finally { clearInterval(hold); await rm(file, { force: true }).catch(() => {}); at = 0; }
  }
  async function put(file, text) {
    await present(); await mkdir(dirname(file), { recursive: true }); await mkdir(own, { recursive: true });
    const temp = join(own, `new-${randomUUID()}`); await writeFile(temp, text);
    for (let i = 0; ; i++) try { await rename(temp, file); return; } catch (e) { if (i > 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { await rm(temp, { force: true }); throw e; } await wait(40 * (i + 1)); }
  }
  const text = async file => { try { return decode(await readFile(file)); } catch (e) { if (e.code === 'ENOENT') return undefined; throw e; } };
  const json = async (name, empty) => { try { return JSON.parse(await readFile(join(own, name), 'utf8')) ?? empty; } catch { return empty; } };
  let last = 0;
  // Every change keeps the text from before, so it can be undone. A removed note lives on only here.
  async function change(path, next, who, what, extra = {}) {
    const file = await full(path), before = await text(file), stamp = last = Math.max(now(), last + 1), id = `${stamp}-${randomUUID().slice(0, 8)}${extra.quiet ? 'p' : ''}`;
    if (before === next) return undefined;
    await mkdir(join(own, 'history'), { recursive: true }); await writeFile(join(own, 'history', `${id}.json`), JSON.stringify({ id, at: stamp, path, who, what, before: before ?? null, after: next === undefined ? null : hash(next), ...extra }));
    if (next === undefined) await rm(file, { force: true }); else await put(file, next);
    if (!extra.quiet) await prune(); return id;
  }
  // The last 2,000 changes are kept. A pack or a long file with all its parts counts as one, and leaves as one.
  async function prune() { const all = (await readdir(join(own, 'history'))).sort(), main = all.filter(f => !f.endsWith('p.json')), end = main[main.length - KEEP - 1]; if (end) for (const f of all) { if (f > end) break; await rm(join(own, 'history', f), { force: true }); } }
  // When one part of a bigger change fails, the parts before it are taken back.
  async function back(ids) { for (const c of [...ids].reverse()) { const v = await json(`history/${c}.json`); if (!v) continue; try { const f = await full(v.path); if (v.from) await rename(f, await full(v.from)); else if (v.before === null) await rm(f, { force: true }); else await put(f, v.before); await rm(join(own, 'history', `${c}.json`), { force: true }); } catch (x) { log(`TideMind could not take back a note: ${x?.code}`); } } }
  // A file gets another name or folder. The change is written down first.
  async function shift(from, to, who, what, extra = {}) {
    const a = await full(from), b = await full(to), raw = await text(a); if (raw === undefined) throw oops('none', 'This note is no longer there.'); if (low(from) !== low(to) && await text(b) !== undefined) throw oops('exists', 'A note with this title is already in that folder.');
    const stamp = last = Math.max(now(), last + 1), id = `${stamp}-${randomUUID().slice(0, 8)}${extra.quiet ? 'p' : ''}`; await mkdir(join(own, 'history'), { recursive: true }); await writeFile(join(own, 'history', `${id}.json`), JSON.stringify({ id, at: stamp, path: to, from, who, what, before: null, after: hash(raw), ...extra }));
    await mkdir(dirname(b), { recursive: true }); for (let i = 0; ; i++) try { await rename(a, b); return id; } catch (e) { if (i > 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { await rm(join(own, 'history', `${id}.json`), { force: true }); throw e; } await wait(40 * (i + 1)); }
  }
  const follow = async maps => { for (const f of ['kept.json', 'claude.json']) { const v = await json(f, undefined); if (!v) continue; let hit = false; const walk = x => { if (!x || typeof x !== 'object') return; if (typeof x.path === 'string') { const m = maps.find(m => m[0] === x.path); if (m) { if (x.version === m[2]) x.version = m[3]; x.path = m[1]; hit = true; } } for (const y of Object.values(x)) walk(y); }; walk(v); if (hit) await put(join(own, f), JSON.stringify(v)); } };
  // A note and its parts get a new place, and every link to them follows. All of it is one change. Called with the lock held.
  async function place(n, to, who, what) {
    const bare = p => p.replace(/\.md$/i, ''), end = p => bare(p).split('/').at(-1), title = end(to), old = n.title, moves = new Map([[n, to], ...partsOf(n).map(p => [p, `${bare(to)}/${p.title.startsWith(old) ? title + p.title.slice(old.length) : p.title}.md`])]), plans = [], done = [], maps = [];
    const shown = [old, plain(n)].map(low), fresh2 = plain({ ...n, title, top: to.split('/')[0] });
    for (const o of notes) { if (o.top === PACKS) continue; const hit = new Map(); for (const name of o.names) { const g = goes(name, o); if (g && moves.has(g)) hit.set(low(name), g); } if (hit.size || o.top === INBOX && low(String(o.head.for ?? '')) === low(n.path)) plans.push([o, hit]); }
    try {
      const ids = []; for (const [g, p] of moves) ids.push(await shift(g.path, p, who, what, { quiet: true })); done.push(...ids); await fresh(true); const links = [];
      for (const [o, hit] of plans) {
        const path = moves.get(o) ?? o.path, here = notes.find(x => x.path === path), p = parse(await text(await full(path)) ?? ''); if (!here) continue;
        const body = relink(p.body, (name, form) => { const g = hit.get(low(name)); if (!g) return undefined; const t = moves.get(g), short = end(t), fits = goes(short, here)?.path === t, same = low(dirname(g.path)) === low(dirname(t)) && form === 'path' && low(name) !== low(bare(g.path)), next = form === 'title' && fits ? short : same ? `${name.split('/').slice(0, -1).join('/')}/${short}` : bare(t); return next === name ? undefined : { name: next, root: form === 'path' && !same, text: form === 'title' && !fits ? short : undefined }; }, a => shown.includes(low(a)) ? fresh2 : a), next = build(body, o.top === INBOX && low(String(o.head.for ?? '')) === low(n.path) ? { ...p.head, for: to } : p.head, p.lines);
        const id = await change(path, next, who, 'relinked', { quiet: true }); if (id) { links.push(id); done.push(id); } maps.push([o.path, path, o.version, id ? hash(next) : o.version]);
      }
      for (const [g, p] of moves) if (!maps.some(m => m[0] === g.path)) maps.push([g.path, p, g.version, g.version]);
      // TideMind's own notes count as unchanged after this, so they are still kept up to date.
      await follow(maps);
      await api.bundle([...links, ...ids.slice(1), ids[0]], { links: links.length }); return { path: to, links: links.length };
    } catch (e) { await back(done); throw e; }
  }
  // Notes whose text belongs to the user or to an AI. Files, packs and what TideMind writes itself are left as they are.
  const mine = (n, chats) => ![INBOX, PACKS].includes(n.top) && !n.head.document && !n.head.claude && (n.head.by !== 'TideMind' || chats && !!n.head.chat) && !n.cut;
  // A project is named by its folder. Its first note stands for it: the one with its name, the one from Claude, or what it does.
  const fronts = () => { const by = new Map(); for (const n of notes) { const p = n.top === 'Projects' && !n.head.part && n.folder.split('/')[1]; if (p) by.set(p, [...by.get(p) ?? [], n]); } return [...by].flatMap(([p, l]) => { if (!telling(p) || l.some(n => low(n.title) === low(p))) return []; const n = l.find(n => n.head.claude) ?? l.find(n => /^(?:what it does|overview|readme|about|plan)$/i.test(n.title)) ?? (l.length === 1 ? l[0] : undefined); return n ? [{ name: p, id: n.path, note: n }] : []; }); };
  // Which notes a note names without a link. What was found in a note is kept until the note or the names change.
  async function named() {
    const goals = notes.filter(n => ![INBOX, PACKS].includes(n.top) && !n.head.part && telling(plain(n)) && !(plain(n) !== n.title && talks.get(low(plain(n))) > 1)), own = new Set(goals.map(n => low(plain(n)))), heads = fronts().filter(f => !own.has(low(f.name))), sign = hash([...goals.map(n => n.path), ...heads.map(f => f.name + f.id)].join('|')); if (seenNames.sign !== sign) seenNames = { sign, in: new WeakMap(), look: finder([...goals.map(n => ({ name: plain(n), id: n.path })), ...heads]) };
    const { in: known, look } = seenNames, at = new Map([...goals, ...heads.map(f => f.note)].map(n => [n.path, n])), front = new Set(heads.map(f => f.id)), out = []; let t = performance.now();
    for (const n of notes) {
      if (!mine(n, true)) continue; let f = known.get(n); if (!f) { if (performance.now() - t > 25) { await new Promise(ok => setImmediate(ok)); t = performance.now(); } known.set(n, f = look(n.body)); }
      for (const [id, m] of f) { const o = at.get(id); if (!o || o === n || n.links.some(l => l === id || l.startsWith(`${id.replace(/\.md$/i, '')}/`)) || o.links.includes(n.path) || (front.has(id) ? n.folder === o.folder || n.folder.startsWith(`${o.folder}/`) : plain(o) === o.title && goes(o.title, n) !== o)) continue; out.push({ from: n, to: o, from2: m.from, end: m.to, said: m.said, line: m.line }); }
    }
    return out;
  }
  const rules = async () => { const v = await json('settings.json', {}); return v.rules && typeof v.rules === 'object' ? v.rules : {}; };
  const may = (map, note, who) => { if (who === 'You') return true; if (note.head?.readers === 'you') return false; const top = note.top ?? note, r = Object.hasOwn(map, top) ? map[top] : 'both'; return top !== INBOX && (r === 'both' || r === low(who)); };
  const free = (folder, title) => { let name = title, i = 2; while (notes.some(n => low(n.path) === low(`${folder}/${name}.md`))) name = `${title} ${i++}`; return `${folder}/${name}.md`; };
  const need = path => { const n = notes.find(n => n.path === path) ?? notes.find(n => low(n.path) === low(path)); if (!n) throw oops('none', 'This note is no longer there.'); return n; };
  // The parts of a long document, seen from its main note.
  const partsOf = n => n.head.document && !n.head.part ? notes.filter(o => o.head.part && o.head.document === n.head.document && low(o.folder) === low(n.path.replace(/\.md$/i, ''))) : [];
  const wantFor = n => { const f = cleanFolder(dirname(String(n.head.for ?? '')).replace(/^\.$/, '')), t = cleanName(String(n.head.for ?? '').split('/').at(-1).replace(/\.md$/i, '')); return { folder: f && f.split('/')[0] !== INBOX ? f : 'Ideas', title: t || n.title }; };

  const api = {
    root,
    async create() { await mkdir(root, { recursive: true }); for (const f of [...FOLDERS, INBOX]) await mkdir(join(root, f), { recursive: true }); await fresh(true); },
    async all(who = 'You') { await fresh(); const r = await rules(); return notes.filter(n => may(r, n, who)); },
    async graph() {
      await fresh(); const r = await rules(), live = notes.filter(n => n.top !== INBOX), index = new Map(live.map((n, i) => [n.path, i])), tops = new Set([...FOLDERS, ...live.map(n => n.top)]);
      // A part of a long document belongs to its main note, whatever kind of file it came from. Without the main note it stands alone.
      const said = new Map(live.map((n, i) => [n, i]).filter(([n]) => n.top === 'Conversations' && n.head.chat).map(([n, i]) => [String(n.head.chat).slice(2), i])), from = n => ['Lessons', 'Skills'].includes(n.top) && n.head.chat ? said.get(String(n.head.chat).replace(/^session-/, '')) : undefined;
      const mains = new Map(); for (const n of live) if (n.head.document && !n.head.part) { const k = `${n.head.document}|${n.head.pack ?? ''}`; mains.set(k, [...mains.get(k) ?? [], n]); }
      const mainOf = n => { if (!n.head.part || !n.head.document) return undefined; const l = mains.get(`${n.head.document}|${n.head.pack ?? ''}`) ?? [], m = l.find(o => low(o.path.replace(/\.md$/i, '')) === low(n.folder)) ?? (l.length === 1 ? l[0] : undefined); return m && index.get(m.path); };
      return { root, more, folders: [...tops].filter(Boolean).map(name => ({ name, rule: r[name] ?? 'both' })), waiting: notes.length - live.length,
        notes: live.map(n => ({ path: n.path, title: n.title, name: called(n), top: n.top, added: n.added, by: n.head.by, state: n.head.state, of: mainOf(n), part: n.head.part ? parseInt(n.head.part, 10) || undefined : undefined, pages: n.head.document && !n.head.part && +n.head.pages || undefined, asleep: n.head.state === 'asleep' || undefined, links: [...new Set([...n.links.map(l => index.get(l)), from(n)])].filter(i => i !== undefined) })) };
    },
    // The words that connect notes on the map. The words of a note are kept until it changes, so this is quick.
    async keywords() {
      await fresh(); const { notes: g } = await api.graph(), own = new Map(notes.map(n => [n.path, n])), v = await json('keywords.json', {}), hidden = Array.isArray(v?.hidden) ? v.hidden.filter(h => h && typeof h.key === 'string').map(h => ({ key: h.key, name: String(h.name ?? h.key) })) : [];
      const lights = []; let t = performance.now(); for (const [i, x] of g.entries()) if (x.of === undefined) lights.push([i]); const at = new Map(lights.map((l, k) => [l[0], k])); for (const [i, x] of g.entries()) if (x.of !== undefined) lights[at.get(x.of)]?.push(i); if (lights.length > 5000) return { list: [], hidden, many: true };
      const input = []; for (const l of lights) { const words = []; for (const i of l) { const n = own.get(g[i].path); if (!n) continue; let w = spoken.get(n); if (!w) { if (performance.now() - t > 25) { await new Promise(ok => setImmediate(ok)); t = performance.now(); } spoken.set(n, w = wordsOf(n)); } words.push(w); } input.push({ words }); }
      const names = new Map(Object.entries(v?.names && typeof v.names === 'object' ? v.names : {}).filter(([, n]) => typeof n?.key === 'string' && typeof n.name === 'string')), from = k => [...names].filter(([was, n]) => n.key === k && was !== k).map(([, n]) => n.was).filter(Boolean);
      return { hidden, list: connect(input, { hidden: hidden.map(h => h.key), names }).map(k => ({ key: k.key, name: k.name, ...(k.own ? { own: true } : {}), ...(from(k.key).length ? { joined: from(k.key) } : {}), on: k.on.map(o => { const l = lights[o.i]; return { path: g[l[0]].path, ...(l.length > 1 ? { parts: o.in.filter(([p]) => p > 0).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([p]) => g[l[p]].path) } : {}) }; }) })) };
    },
    async keyword({ key, name, hide: off, all }) {
      if (!all && (typeof key !== 'string' || !key || key.length > 120)) throw oops('input', 'Unknown keyword.');
      return locked(async () => { const v = await json('keywords.json', {}), list = (Array.isArray(v?.hidden) ? v.hidden : []).filter(h => h && h.key !== key); await put(join(own, 'keywords.json'), JSON.stringify({ ...v, hidden: all ? [] : off ? [...list, { key, name: String(name ?? key).slice(0, 120) }].slice(-500) : list })); });
    },
    // Another name for a keyword. When a keyword with that name is there, the two become one. #keywords in the user's notes change too.
    async word({ key, name, was, split }) {
      if (typeof key !== 'string' || !key || key.length > 120) throw oops('input', 'Unknown keyword.');
      return locked(async () => {
        await fresh(true); const v = await json('keywords.json', {}), names = v?.names && typeof v.names === 'object' ? { ...v.names } : {}, save = more => put(join(own, 'keywords.json'), JSON.stringify({ ...v, hidden: Array.isArray(v?.hidden) ? v.hidden : [], ...more }));
        if (split) { for (const [k, n] of Object.entries(names)) if (n?.key === key) delete names[k]; await save({ names }); return { key, changed: 0 }; }
        name = String(name ?? '').replace(/[^\p{L}\p{M}\p{N}\s'’/_-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim(); const say = s => wordKey(s.replace(/[-_/]+/g, ' ')), to = say(name); if (!to || hide(name).found) throw oops('input', 'Give the keyword a name with letters.');
        const keys = new Set([key]); for (const [k, n] of Object.entries(names)) if (n?.key === key) { keys.add(k); names[k] = { ...n, key: to, name }; } names[key] = { key: to, name, was: String(was ?? key).slice(0, 120) }; if (to !== key && names[to]?.key !== to) delete names[to];
        const done = []; try {
          for (const n of notes) { if (!mine(n) || !(n.head.tags || n.body.includes('#'))) continue; const now = retag(n.body, n.head.tags, t => keys.has(say(t)), name); if (now.body === n.body && now.tags === n.head.tags) continue; const p = parse(await text(await full(n.path))), r = retag(p.body, p.head.tags, t => keys.has(say(t)), name), next = build(r.body, { ...p.head, tags: r.tags }, p.lines); if (r.body === p.body && r.tags === p.head.tags) continue; const id = await change(n.path, next, 'You', 'changed', { quiet: true }); if (id) done.push(id); }
          await save({ names, hidden: (Array.isArray(v?.hidden) ? v.hidden : []).filter(h => h?.key !== to) }); if (done.length) await api.bundle(done, { word: { from: key, to, name, was: String(was ?? key).slice(0, 120) } });
        } catch (e) { await back(done); throw e; }
        return { key: to, changed: done.length };
      });
    },
    // Notes that name each other but are not linked, for one note or for all.
    async suggest(path) {
      await fresh(); const no = new Set((await json('links.json', {})).no ?? []), s = n => ({ path: n.path, name: called(n), top: n.top });
      return (await named()).filter(m => (!path || m.from.path === path || m.to.path === path) && !no.has(`${m.from.path}|${m.to.path}`)).slice(0, 500).map(m => ({ from: s(m.from), to: s(m.to), said: m.said, line: m.line }));
    },
    async noLink({ path, to }) { return locked(async () => { const v = await json('links.json', {}), no = Array.isArray(v?.no) ? v.no : []; await put(join(own, 'links.json'), JSON.stringify({ no: [...new Set([...no, `${path}|${to}`])].slice(-5000) })); }); },
    // The first place where a note names the other one becomes a link.
    async link(list) {
      if (!Array.isArray(list) || !list.length) throw oops('input', 'Choose a note.');
      return locked(async () => {
        await fresh(true); const by = new Map(); for (const m of await named()) if (list.some(l => l?.path === m.from.path && l.to === m.to.path)) by.set(m.from, [...by.get(m.from) ?? [], m]); if (!by.size) throw oops('changed', 'This note has changed. The other name is no longer in it.'); const done = [], maps = []; let links = 0;
        try {
          for (const [n, all] of by) { const p = parse(await text(await full(n.path))); if (p.body !== n.body) continue; let body = p.body; for (const m of all.sort((a, b) => b.from2 - a.from2)) { const short = goes(m.to.title, n) === m.to ? m.to.title : m.to.path.replace(/\.md$/i, ''); body = `${body.slice(0, m.from2)}[[${short === m.said ? '' : `${short}|`}${m.said}]]${body.slice(m.end)}`; links++; } const next = build(body, { ...p.head, changed: n.head.by === 'TideMind' ? p.head.changed : day(now()) }, p.lines), id = await change(n.path, next, 'You', 'changed', { quiet: true }); if (id) { done.push(id); maps.push([n.path, n.path, n.version, hash(next)]); } }
          await follow(maps); if (done.length) await api.bundle(done, { linked: links });
        } catch (e) { await back(done); throw e; }
        return { links, notes: done.length };
      });
    },
    async get(path, who = 'You') {
      await fresh(); const r = await rules(), n = need(path); if (!may(r, n, who)) throw oops('none', 'This note is no longer there.');
      const short = o => ({ path: o.path, title: o.title, name: called(o), top: o.top });
      return { ...short(n), body: n.body, head: n.head, version: n.version, added: n.added, changed: n.changed, cut: n.cut, links: n.links.map(p => notes.find(o => o.path === p)).filter(o => o && may(r, o, who)).map(short), back: notes.filter(o => o.links.includes(n.path) && o.top !== INBOX && may(r, o, who)).map(short), missing: n.names.filter(l => !goes(l, n)) };
    },
    // A note by its path or title, as an AI would name it.
    async named(name, who) { await fresh(); const r = await rules(), k = low(String(name).replaceAll('\\', '/').replace(/^\[\[|\]\]$/g, '').replace(/\.md$/i, '')); const exact = names.get(k), found = (exact ?? names.get(k.split('/').at(-1)) ?? []).filter(n => may(r, n, who)), ends = exact ? [] : found.filter(n => low(n.path).endsWith(`/${k}.md`)); return ends.length ? ends : found; },
    called,
    async search(words, { who = 'You', limit = 8, folder } = {}) {
      await fresh(); const r = await rules(), ask = [...new Set(seek(words))], N = notes.length || 1, out = [], want = sections(words); if (!ask.length) return out;
      const rare = t => Math.log(1 + (N - (stats.seen.get(t) ?? 0) + .5) / ((stats.seen.get(t) ?? 0) + .5));
      // The start of a longer word counts too, but less.
      const like = new Map(ask.map(t => [t, t.length < 4 || /^\d+\./.test(t) ? [] : [...stats.seen.keys()].filter(k => k !== t && k.startsWith(t)).slice(0, 40)]));
      for (const n of notes) {
        if (!may(r, n, who) || n.top === INBOX || folder && low(n.folder) !== low(folder) && !low(n.folder).startsWith(low(folder) + '/')) continue;
        let score = 0; const hit = [];
        for (const t of ask) { let f = n.terms.get(t) ?? 0, w = rare(t); if (!f) for (const k of like.get(t)) { const v = n.terms.get(k); if (v) { f = Math.max(f, v * .5); w = Math.max(rare(k) * .7, .1); } } if (f) { hit.push(t); score += w * f * 2.2 / (f + 1.2 * (.25 + .75 * n.length / stats.mean)); } }
        if (hit.length) out.push({ note: n, score: score * (.5 + .5 * hit.length / ask.length), hit, titled: hit.filter(t => n.titled.has(t)).length });
      }
      // A note that has the section the user names comes first, if the rest of the question fits too.
      if (want.length) { const top = Math.max(0, ...out.map(o => o.score)), rest = ask.filter(t => !/^[\d.]+$/.test(t) && !PARTWORD.test(t)); for (const o of out) { let k = 0; for (const w of want) { const s = o.note.heads.get(w) ?? (w.startsWith('chapter ') ? (o.note.heads.get(w.slice(8)) ?? 0) * .6 : 0); if (s > k) { k = s; o.section = o.note.heads.has(w) ? w : w.slice(8); } } if (k) o.score += top * k * (rest.length ? .35 + .65 * o.hit.filter(t => rest.includes(t)).length / rest.length : 1); } }
      // The parts of one long document take at most half of the places, as long as other notes fit too.
      const most = Math.ceil(limit / 2), took = new Map(), first = [], rest = []; out.sort((a, b) => b.score - a.score || b.note.changed - a.note.changed); for (const o of out) { const d = o.note.head.document, k = took.get(d) ?? 0; if (d) took.set(d, k + 1); (d && k >= most ? rest : first).push(o); }
      return [...first.slice(0, limit), ...rest.slice(0, Math.max(0, limit - first.length))].sort((a, b) => b.score - a.score || b.note.changed - a.note.changed).map(o => { const b = best(o.note, o.hit, 220, o.section); return { ...o, line: b.text, page: b.page }; });
    },
    // Saving by an AI. `trusted` means: these are the user's own words. Everything else waits in the inbox.
    async save({ who, folder, title, text: body, version, trusted = false, wait = true, chat, source, why, keywords, extra = {} }) {
      const tags = String(keywords ?? '').split(/[,;\n]+/).map(t => t.replace(/[^\p{L}\p{M}\p{N}\s+#'’-]+/gu, ' ').replace(/\s+/g, ' ').trim()).filter(t => t && t.length <= 40).slice(0, 6).join(', ') || undefined;
      folder = cleanFolder(folder); title = cleanName(String(title ?? '').replace(/\.md$/i, '')); body = String(body ?? '').replace(/\r\n?/g, '\n').trim();
      if (!title || !body) return { status: 'refused', why: 'Give a title and a text.' };
      if (body.length > SAVE) return { status: 'refused', why: `The text is too long. A note has at most ${SAVE} letters. Save the main points only.` };
      if (hide(`${title}\n${tags ?? ''}\n${body}`).found) return { status: 'refused', why: 'This looks like a password, key or card number. TideMind never saves those.' };
      const r = await rules(); if (!folder || folder.split('/')[0] === INBOX) return { status: 'refused', why: `Choose a folder: ${FOLDERS.join(', ')}.` };
      if (folder.split('/')[0] === PACKS) return { status: 'refused', why: 'Notes in Packs were made by other people and stay as they are. Save a note of your own in another folder and link to it.' };
      if (!may(r, folder.split('/')[0], who)) return { status: 'refused', why: `The user does not share the folder ${folder.split('/')[0]} with you.` };
      return locked(async () => {
        await fresh(true); const path = `${folder}/${title}.md`, old = notes.find(n => low(n.path) === low(path)), same = old ?? notes.find(n => n.top !== INBOX && n.top !== PACKS && low(n.title) === low(title) && may(r, n, who) && !apart(folder, n.folder));
        if (same && !version) return { status: 'exists', path: same.path };
        if (old && old.body === body) return { status: 'saved', path: old.path, same: true };
        if (old?.head.document) return { status: 'refused', why: `"${old.path}" is the text of the user's file and stays as it is. Write a note of your own and link to it.` };
        const conflict = old && version !== old.version, head = { by: who, added: day(now()), chat, source, tags, ...extra };
        if (conflict && !wait) return { status: 'changed', path: old.path };
        if (!trusted || conflict) {
          const again = notes.find(n => n.top === INBOX && low(String(n.head.for ?? '')) === low(path)); if (again && again.body === body) return { status: 'inbox', path: again.path, same: true };
          const to = free(INBOX, title); await change(to, build(body, { ...head, for: old?.path ?? path, why: conflict ? 'The note was changed in the meantime, so both versions are kept.' : why, version: old && version }), who, 'suggested'); return { status: 'inbox', path: to, conflict };
        }
        if (old) { const p = parse(await text(await full(old.path))); await change(old.path, build(body, { ...p.head, ...(tags ? { tags } : {}), ...extra, ...(p.head.proof ? { proof: p.head.proof } : {}), changed: day(now()), 'changed-by': who }, p.lines), who, 'changed'); return { status: 'saved', path: old.path, changed: true }; }
        await change(path, build(body, head), who, 'added'); return { status: 'saved', path };
      });
    },
    // Facts in the head of a note, such as "this skill sleeps". With `to` the note also gets another folder. The user sees one change and can undo it.
    async mark(path, facts, { to, who = 'TideMind' } = {}) {
      return locked(async () => {
        await fresh(true); let n = need(path); if (n.top === INBOX || n.head.document) throw oops('input', 'This note cannot be a skill.'); const p = parse(await text(await full(n.path))), head = { ...p.head, ...facts }, next = build(p.body, head, p.lines.filter(l => { const k = /^([\w-]+):/.exec(l)?.[1]; return !k || !Object.hasOwn(facts, k) || facts[k] !== undefined; }));
        await change(n.path, next, who, 'changed', to ? { quiet: true } : {}); if (!to || low(cleanFolder(to)) === low(n.folder)) return n.path;
        await fresh(true); n = need(path); return (await place(n, free(cleanFolder(to), n.title), who, 'moved')).path;
      });
    },
    // Where a skill worked. Each computer writes only its own file, so a folder that two computers share never gets two versions of one file.
    async proof() {
      let files; try { files = (await readdir(join(own, 'proof'))).filter(f => /^[0-9a-f]{12}\.json$/.test(f)).slice(0, 50); } catch { return []; }
      const out = []; for (const f of files) { const v = await json(`proof/${f}`, {}); if (v && typeof v.skills === 'object' && v.skills) out.push({ pc: f.slice(0, 12), name: String(v.name ?? '').slice(0, 40), skills: v.skills }); } return out;
    },
    async prove(pc, work) { if (!/^[0-9a-f]{12}$/.test(pc)) return; return locked(async () => { const f = `proof/${pc}.json`, v = await json(f, {}), next = work({ name: String(v.name ?? ''), skills: v.skills && typeof v.skills === 'object' ? v.skills : {} }); if (next) await put(join(own, f), JSON.stringify(next)); }); },
    // The note TideMind writes about a finished chat. It changes it only while nobody else did, and never brings a removed one back.
    async keep({ path, version, title, folder, text: body, chat, by, force, quiet }) {
      title = cleanName(title) || 'Chat'; folder = cleanFolder(folder); body = hide(String(body)).text.trim(); if (!body) return {};
      return locked(async () => {
        await fresh(true); const old = notes.find(n => n.head.chat === chat && n.head.by === by && n.top !== INBOX); if (path && !old && !force) return {};
        // Two open apps can both want to write it. The second one finds the note of the first.
        if (old && !path && !force) return { path: old.path, version: old.version };
        if (old) { if (old.version !== version && !force || old.body === body) return { path: old.path, version: old.version === version ? version : 'yours' }; const p = parse(await text(await full(old.path))), next = build(body, { ...p.head, changed: day(now()) }, p.lines), id = await change(old.path, next, by, 'changed', { quiet }); return { path: old.path, version: hash(next), id }; }
        const to = free(folder, title), next = build(body, { by, added: day(now()), chat }), id = await change(to, next, by, 'added', { quiet }); return { path: to, version: hash(next), id };
      });
    },
    // Many quiet changes become one that can be undone at once.
    async bundle(ids, more = {}) { const part = ids.at(-1), id = part?.replace(/p$/, ''), v = await json(`history/${part}.json`); if (!v) return; const { quiet: _q, ...rest } = v; await put(join(own, 'history', `${id}.json`), JSON.stringify({ ...rest, id, ...more, with: ids.slice(0, -1) })); if (part !== id) await rm(join(own, 'history', `${part}.json`), { force: true }); await prune(); },
    // A PDF, Word file or web page the user added. A long one becomes a main note with linked parts. All of it is one change, so one undo takes it back.
    async document({ file, folder, title, sum, pages, off, by, pieces, mode, look }) {
      folder = cleanFolder(folder) || 'Documents'; title = cleanName(title).slice(0, 70).trim() || 'Document'; if (folder.split('/')[0] === INBOX) throw oops('input', 'Choose a folder.');
      return locked(async () => {
        await fresh(true); const same = notes.find(n => n.head.document === sum && !n.head.part && n.top !== INBOX && n.top !== PACKS); if (same) return { status: 'same', path: same.path };
        let old = notes.find(n => low(n.path) === low(`${folder}/${title}.md`)); if (old && !mode) return { status: 'exists', path: old.path, yours: !old.head.document }; if (look) return undefined; if (old && mode === 'both') { title = free(folder, title).split('/').at(-1).replace(/\.md$/, ''); old = undefined; }
        const done = [], quiet = async (path, next, what, extra = {}) => { const id = await change(path, next, 'You', what, { quiet: true, ...extra }); if (id) done.push(id); }, base = { by: 'You', added: day(now()), source: file, pages, 'pages-off': off, 'pages-by': by, document: sum }, path = `${folder}/${title}.md`; let body = pieces[0].text;
        if (old) for (const n of partsOf(old)) await quiet(n.path, undefined, 'removed');
        if (pieces.length > 1) {
          const names = pieces.map((p, i) => p.from ? `${title}, ${p.from === p.to ? `page ${p.from}` : `pages ${p.from} to ${p.to}`}${pieces.some((o, k) => k < i && o.from === p.from && o.to === p.to) ? ` (${i + 1})` : ''}` : `${title}, part ${i + 1}`);
          for (const [i, p] of pieces.entries()) await quiet(`${folder}/${title}/${names[i]}.md`, build(`Part of [[${folder}/${title}|${title}]]\n\n${p.text}`, { ...base, pages: p.from && `${p.from}-${p.to}`, part: `${i + 1} of ${pieces.length}` }), 'added');
          body = `This document is long, so its text is in ${pieces.length} parts:\n\n${pieces.map((p, i) => `- [[${folder}/${title}/${names[i]}|${names[i].slice(title.length + 2)}]]${p.heads?.length ? `: ${p.heads.map(h => h.replace(/[[\]|]/g, ' ')).join(', ').slice(0, 300)}` : ''}`).join('\n')}`;
        }
        await change(path, build(body, { ...base, parts: pieces.length > 1 ? pieces.length : undefined }), 'You', old ? 'changed' : 'added', { with: done }); return { status: 'added', path, parts: pieces.length, replaced: !!old, hidden: hide(pieces.map(p => p.text).join('\n')).found };
      });
    },
    // Changes by the user on the page.
    async write({ path, folder, title, body, version, state, reason }) {
      return locked(async () => {
        await fresh(true);
        if (!path) { folder = cleanFolder(folder) || 'Ideas'; title = cleanName(title); if (!title) throw oops('input', 'Give the note a title.'); if (folder.split('/')[0] === INBOX) throw oops('input', 'Choose a folder.'); const to = `${folder}/${title}.md`; if (notes.some(n => low(n.path) === low(to))) throw oops('exists', 'A note with this title is already in that folder.'); await change(to, build(String(body ?? ''), { by: 'You', added: day(now()), ...(folder.split('/')[0] === 'Ideas' ? { state: 'new' } : {}) }), 'You', 'added'); return to; }
        const n = need(path); if (version && version !== n.version) throw oops('changed', 'This note was changed by another program. Your text is still here. Copy it, then open the note again.'); if (n.cut) throw oops('input', 'This note is too long to edit here.');
        const p = parse(await text(await full(n.path))), head = { ...p.head }; if (body !== undefined) head.changed = day(now()); if (state !== undefined) { if (!IDEA.includes(state)) throw oops('input', 'Unknown state.'); head.state = state; head.reason = String(reason ?? '').trim().slice(0, 300); }
        await change(n.path, build(body ?? p.body, head, p.lines), 'You', 'changed'); return n.path;
      });
    },
    // The user said which of two sentences is right: the other note gets it too.
    async correct({ path, version, wrong, said, right }) {
      return locked(async () => {
        await fresh(true); const n = need(path); if (version && version !== n.version) throw oops('changed', 'This note has changed. Look at it again.'); const lines = n.body.split('\n'), at = lines.indexOf(wrong); if (at < 0 || typeof right !== 'string' || !right.trim() || /\n/.test(right)) throw oops('changed', 'This sentence is no longer in the note. Look at it again.');
        const lead = /^\s*(?:[-*+]\s+|\d+[.)]\s+)?/.exec(wrong)[0], rest = wrong.slice(lead.length), bare = s => flat(s).replace(/[*_`~]+/g, '');
        if (rest.includes(said)) lines[at] = lead + rest.replace(said, () => right.trim()); else if (bare(rest) === bare(said ?? '')) lines[at] = lead + right.trim(); else throw oops('input', 'This line holds more than this sentence. Open the note and change it there.'); const p = parse(await text(await full(n.path))); await change(n.path, build(lines.join('\n'), { ...p.head, changed: day(now()) }, p.lines), 'You', 'changed'); return n.path;
      });
    },
    // Which chats already have a note. It belongs to this notes folder, so another folder starts fresh.
    async kept(v) { if (v) return locked(() => put(join(own, 'kept.json'), JSON.stringify(v))); const old = await json('kept.json', {}); return old && typeof old === 'object' && !Array.isArray(old) ? old : {}; },
    async allFine() { return locked(() => put(join(own, 'fine.json'), '{}')); },
    // Findings of the health check that the user looked at and that are fine.
    fine: async () => { const v = await json('fine.json', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; },
    async setFine(id, on = true) { if (!/^[0-9a-f]{16}$/.test(id)) throw oops('input', 'Unknown finding.'); return locked(async () => { const v = await api.fine(); if (on) v[id] = now(); else delete v[id]; await put(join(own, 'fine.json'), JSON.stringify(Object.fromEntries(Object.entries(v).slice(-2000)))); }); },
    // What an AI found when the user asked for a deeper look.
    async pairs(list) { if (list) return locked(() => put(join(own, 'pairs.json'), JSON.stringify({ at: now(), list }))); const v = await json('pairs.json', {}); return Array.isArray(v?.list) ? v : { list: [] }; },
    missing: n => n.names.filter(l => !goes(l, n)),
    target: (name, from) => goes(name, from)?.path,
    // What the user chose the last time a folder was shared, and the words that must never leave.
    async shared(change) { const v = await json('shared.json', {}), old = { words: Array.isArray(v.words) ? v.words.filter(w => typeof w === 'string') : [], from: String(v.from ?? ''), folders: v.folders && typeof v.folders === 'object' ? v.folders : {} }; if (!change) return old; return locked(async () => { const next = { ...old, ...change, folders: { ...old.folders, ...change.folders } }; await put(join(own, 'shared.json'), JSON.stringify(next, null, 2)); return next; }); },
    async packs() {
      await fresh(); const info = await json('packs.json', {}), out = new Map();
      for (const n of notes) if (n.top === PACKS && n.head.pack) { const id = String(n.head.pack), i = info[id] ?? {}, p = out.get(id) ?? { id, name: n.folder.split('/')[1] ?? 'Pack', folder: n.folder.split('/').slice(0, 2).join('/'), from: i.from, made: i.made, at: i.at ?? n.added, notes: 0, mine: 0, open: true }; p.notes++; if (hash(n.body) !== n.head['pack-text']) p.mine++; if (n.head.readers === 'you') p.open = false; out.set(id, p); }
      return [...out.values()].sort((a, b) => b.at - a.at);
    },
    // All notes of a pack are one change. If one cannot be saved, none stays.
    async addPack(pack, { mode, open: readers = true, settle = b => b } = {}) {
      return locked(async () => {
        await fresh(true); const info = await json('packs.json', {}), here = notes.filter(n => n.top === PACKS && String(n.head.pack ?? '').split('#')[0] === pack.id), mine = here.filter(n => hash(n.body) !== n.head['pack-text']);
        if (here.length && !mode) { const i = info[here[0].head.pack] ?? {}; return { status: i.sum === pack.sum ? 'same' : 'exists', path: here[0].path, name: here[0].folder.split('/')[1], made: i.made, mine: mine.length }; }
        const again = mode === 'replace' && here.length ? here[0].head.pack : undefined; let id = again ?? pack.id, k = 2; while (!again && notes.some(n => n.head.pack === id)) id = `${pack.id}#${k++}`;
        let folder = again ? here[0].folder.split('/').slice(0, 2).join('/') : `${PACKS}/${pack.name}`, i = 2; if (!again) while (notes.some(n => low(n.folder) === low(folder) || low(n.folder).startsWith(low(folder) + '/'))) folder = `${PACKS}/${pack.name} ${i++}`;
        const done = [], quiet = async (path, next, what) => { const c = await change(path, next, 'You', what, { quiet: true }); if (c) done.push(c); return c; };
        try {
          const old = new Map(here.filter(n => again && n.head.pack === again && !mine.includes(n)).map(n => [low(n.path), n])), keep = new Set(mine.map(n => low(n.path))), paths = new Map(), used = new Set();
          for (const n of pack.notes) { let p = n.path, j = 2; while (keep.has(low(`${folder}/${p}.md`)) || used.has(low(p))) p = `${n.path} (${j++})`; used.add(low(p)); paths.set(low(n.path), p); if (n.was) paths.set(low(n.was), p); }
          for (const n of pack.notes) { const p = `${folder}/${paths.get(low(n.path))}.md`, body = settle(n.body, folder, paths).trim(); old.delete(low(p)); await quiet(p, build(body, { ...n.head, by: 'Pack', added: day(now()), pack: id, 'pack-text': hash(build(body).trimEnd()), readers: readers ? undefined : 'you' }), 'added'); }
          for (const n of old.values()) await quiet(n.path, undefined, 'removed');
          if (done.length) await api.bundle(done, { pack: pack.name });
          await put(join(own, 'packs.json'), JSON.stringify({ ...info, [id]: { name: pack.name, from: pack.from, about: pack.about, made: pack.made, sum: pack.sum, at: now() } }));
        } catch (e) { await back(done); throw e; }
        await fresh(true); const first = notes.filter(n => n.head.pack === id).sort((a, b) => a.path.split('/').length - b.path.split('/').length || (/readme|overview|index|start/i.test(b.title) - /readme|overview|index|start/i.test(a.title)))[0]; return { status: 'added', path: first?.path, folder, notes: pack.notes.length, replaced: !!again, mine: again ? mine.length : 0 };
      });
    },
    // Projects from Claude Code: what came from which file. A note counts as brought in as long as its overview is there.
    async claude(v) { if (v) return locked(() => put(join(own, 'claude.json'), JSON.stringify(v))); const old = await json('claude.json', {}); return old && typeof old === 'object' && !Array.isArray(old) ? old : {}; },
    async takeBack(ids) { if (ids.length) return locked(() => back(ids)); },
    // Where a new project goes. A project that is there already gets the notes too.
    async place(folder, title) { await fresh(true); folder = cleanFolder(folder); const have = notes.find(n => low(n.folder) === low(folder) || low(n.folder).startsWith(low(folder) + '/')); if (have) folder = have.folder.split('/').slice(0, folder.split('/').length).join('/'); return { folder, path: free(folder, cleanName(title)) }; },
    // Notes made from files that can change later. `was` is the note from last time: when it is not the same any more, the user changed it, and it stays as it is.
    async fromFiles(items, { extra = [], name, save }) {
      return locked(async () => {
        await fresh(true); const paths = new Map(), kept = new Map(), live = new Map(), used = new Set(), done = []; let changed = 0;
        for (const i of items) {
          const was = i.was?.path && (notes.find(n => n.path === i.was.path) ?? notes.find(n => n.version === i.was.version && n.top !== INBOX)); if (i.was?.path && !was) { kept.set(i.key, i.was); continue; }
          if (was) { paths.set(i.key, { path: was.path, title: was.title }); live.set(i.key, was); continue; }
          const folder = cleanFolder(i.folder), title = cleanName(i.title) || 'Note'; let t = title, k = 2; const at = () => `${folder}/${t}.md`; while (used.has(low(at())) || notes.some(n => low(n.path) === low(at()))) t = `${title} ${k++}`; used.add(low(at())); paths.set(i.key, { path: at(), title: t });
        }
        try {
          for (const i of items) {
            const to = paths.get(i.key), old = live.get(i.key); if (!to) continue; const body = i.body(paths); if (old && (old.version !== i.was.version || old.body === body.trim())) { kept.set(i.key, { path: old.path, version: i.was.version }); continue; }
            let next; if (old) { const p = parse(await text(await full(old.path))); next = build(body, { ...p.head, ...i.head, changed: day(now()) }, p.lines); } else next = build(body, { ...i.head, added: day(now()) });
            const id = await change(to.path, next, 'TideMind', old ? 'changed' : 'added', { quiet: true }); if (id) { done.push(id); changed++; } kept.set(i.key, { path: to.path, version: hash(next) });
          }
          if (extra.length + done.length) await api.bundle([...extra, ...done], { project: name });
          const v = JSON.stringify(save(kept)); if (v !== await text(join(own, 'claude.json'))) await put(join(own, 'claude.json'), v);
        } catch (e) { await back(done); throw e; }
        return { paths, changed };
      });
    },
    // Removing a pack, or changing who may read it, touches all of its notes at once.
    async packAll(id, what) {
      return locked(async () => { await fresh(true); const list = notes.filter(n => n.top === PACKS && n.head.pack === id), done = []; if (!list.length) throw oops('none', 'This pack is no longer there.');
        for (const n of list) { let next; if (what !== 'remove') { const p = parse(await text(await full(n.path))); next = build(p.body, { ...p.head, readers: what === 'open' ? undefined : 'you' }, p.lines); } const c = await change(n.path, next, 'You', next === undefined ? 'removed' : 'changed', { quiet: true }); if (c) done.push(c); }
        if (done.length) await api.bundle(done, { pack: list[0].folder.split('/')[1] }); return { notes: list.length }; });
    },
    // TideMind takes away a note of its own, if it is still as TideMind wrote it.
    async drop({ path, version }, who) { return locked(async () => { await fresh(true); return notes.find(n => n.path === path)?.version === version ? change(path, undefined, who, 'removed', { quiet: true }) : undefined; }); },
    async remove(path, who = 'You') { return locked(async () => { await fresh(true); const n = need(path), done = []; for (const p of partsOf(n)) done.push(await change(p.path, undefined, who, 'removed', { quiet: true })); return change(n.path, undefined, who, 'removed', done.length ? { with: done } : {}); }); },
    async move(path, folder) { return locked(async () => { await fresh(true); const n = need(path); folder = cleanFolder(folder); if (!folder || folder.split('/')[0] === INBOX) throw oops('input', 'Choose a folder.'); if (low(folder) === low(n.folder)) return n.path; if (n.top === INBOX) throw oops('input', 'Decide about this note in the inbox first.'); return (await place(n, free(folder, n.title), 'You', 'moved')).path; }); },
    // A new title. All links to the note get it too.
    async rename({ path, title }) {
      return locked(async () => {
        await fresh(true); const n = need(path); if (n.top === INBOX) throw oops('input', 'Decide about this note in the inbox first.'); if (n.top === PACKS) throw oops('input', 'A note from a pack keeps its title, so that a newer pack still fits.'); if (n.head.part) throw oops('input', 'This is a part of a long document. Rename the document itself.');
        title = cleanName(String(title ?? '').replace(/\.md$/i, '')); if (!title) throw oops('input', 'Give the note a title.'); if (hide(title).found) throw oops('input', 'This looks like a password, key or card number.'); if (n.head.document) title = title.slice(0, 70).trim(); const day2 = n.top === 'Conversations' && /^\d{4}-\d\d-\d\d[ _-]+(?=\S)/.exec(n.title)?.[0]; if (day2 && !/^\d{4}-\d\d-\d\d/.test(title)) title = day2 + title;
        if (title === n.title) return { path: n.path, links: 0 }; const to = `${n.folder ? `${n.folder}/` : ''}${title}.md`; if (notes.some(o => o !== n && low(o.path) === low(to))) throw oops('exists', 'A note with this title is already in that folder.'); return place(n, to, 'You', 'renamed');
      });
    },
    async inbox() {
      await fresh(); return notes.filter(n => n.top === INBOX).map(n => { const w = wantFor(n), old = notes.find(o => low(o.path) === low(`${w.folder}/${w.title}.md`)); return { path: n.path, title: w.title, folder: w.folder, body: n.body, by: n.head.by, why: n.head.why, source: n.head.source, added: n.added, version: n.version, old: old?.body, changed: !!old && !!n.head.version && old.version !== n.head.version }; }).sort((a, b) => b.added - a.added);
    },
    async decide(path, yes, { folder, title, body, version, both } = {}) {
      return locked(async () => {
        await fresh(true); const n = need(path); if (n.top !== INBOX) throw oops('none', 'This note is no longer in the inbox.'); if (version && version !== n.version) throw oops('changed', 'This suggestion has changed. Look at it again.');
        if (!yes) { await change(n.path, undefined, 'You', 'declined'); return undefined; }
        const w = wantFor(n), f = cleanFolder(folder) || w.folder, t = cleanName(title) || w.title; if (f.split('/')[0] === INBOX) throw oops('input', 'Choose a folder.');
        const old = both ? undefined : notes.find(o => low(o.path) === low(`${f}/${t}.md`)), p = parse(await text(await full(n.path))), { for: _f, why: _w, version: _v, ...head } = p.head, text2 = body ?? p.body; let to;
        if (old) { const o = parse(await text(await full(old.path))); to = old.path; await change(to, build(text2, { ...o.head, changed: day(now()), 'changed-by': n.head.by }, o.lines), 'You', 'accepted'); }
        else { to = free(f, t); await change(to, build(text2, { added: day(now()), ...head, ...(f.split('/')[0] === 'Ideas' && !head.state ? { state: 'new' } : {}) }, p.lines.filter(l => !/^(for|why|version):/.test(l))), 'You', 'accepted'); }
        await rm(await full(n.path), { force: true }); return to;
      });
    },
    async changes(limit = 60) {
      let files; try { files = (await readdir(join(own, 'history'))).filter(f => f.endsWith('.json') && !f.endsWith('p.json')).sort().reverse(); } catch { return []; }
      const out = []; for (const f of files) { if (out.length >= limit) break; const v = await json(`history/${f}`); if (v && !v.quiet) out.push({ id: v.id, parts: v.with?.length || undefined, pack: v.pack, project: v.project, word: v.word?.name, linked: v.linked, links: v.links || undefined, renamed: v.what === 'renamed' ? v.from : undefined, at: v.at, path: v.path, who: v.who, what: v.what, from: v.from, was: v.before === null ? undefined : parse(v.before).body.slice(0, 400) }); } return out;
    },
    async undo(id) {
      if (!/^\d+-[0-9a-f]{8}$/.test(id)) throw oops('input', 'Unknown change.');
      return locked(async () => {
        const v = await json(`history/${id}.json`); if (!v) throw oops('none', 'This change is no longer kept.'); const done = [];
        // A moved or renamed note goes back, and all links follow again, also those that were made since.
        if (v.from) { await fresh(true); const n = notes.find(n => n.path === v.path); if (!n) throw oops('changed', 'This note has another place by now. Undo the newer change first.'); if (notes.some(o => o !== n && low(o.path) === low(v.from))) throw oops('exists', 'Another note has this title by now. Rename that one first.'); return (await place(n, v.from, 'You', v.what === 'renamed' ? 'renamed' : 'moved')).path; }
        const back = async (v, extra) => { if (v.from) { const now = await text(await full(v.path)); if (now === undefined) return undefined; const made = await change(v.from, now, 'You', 'moved', { from: v.path, ...extra }); await rm(await full(v.path), { force: true }); return made; } return change(v.path, v.before ?? undefined, 'You', v.before === null ? 'removed' : 'restored', extra); };
        const maps = v.linked ? [[v.path, v.path, v.after, hash(v.before ?? '')]] : [];
        for (const p of v.with ?? []) { const q = await json(`history/${p}.json`), made = q && await back(q, { quiet: true }); if (made) done.push(made); if (q && v.linked) maps.push([q.path, q.path, q.after, hash(q.before ?? '')]); }
        await back(v, done.length ? { with: done } : {});
        // Without the links, a summary by TideMind is its own again and is kept up to date.
        if (maps.length) await follow(maps); if (v.word) { const w = await json('keywords.json', {}), names = { ...w?.names }; if (names[v.word.from]?.key === v.word.to) { delete names[v.word.from]; await put(join(own, 'keywords.json'), JSON.stringify({ ...w, names })); } } return v.from ?? (v.before === null ? undefined : v.path);
      });
    },
    rules,
    async setRule(folder, rule) { if (!RULES.includes(rule) || typeof folder !== 'string' || !folder || folder === INBOX || ['__proto__', 'constructor'].includes(folder)) throw oops('input', 'Unknown folder or rule.'); return locked(async () => { const v = await json('settings.json', {}); v.rules = { ...v.rules, [folder]: rule }; await put(join(own, 'settings.json'), JSON.stringify(v, null, 2)); }); },
    // Which notes an AI really got. The page shows it.
    async used(entry) { try { await present(); await mkdir(own, { recursive: true }); const f = join(own, 'used.jsonl'); await appendFile(f, JSON.stringify({ at: now(), ...entry }) + '\n'); if ((await stat(f)).size > 400e3) await put(f, (await readFile(f, 'utf8')).trim().split('\n').slice(-600).join('\n') + '\n'); } catch (e) { log(`TideMind could not record a use: ${e.message}`); } },
    async uses({ chat, limit = 40 } = {}) { const raw = await text(join(own, 'used.jsonl')).catch(() => undefined), out = []; for (const l of (raw ?? '').trim().split('\n').reverse()) { const v = safeJson(l); if (v && typeof v === 'object' && Array.isArray(v.paths) && (!chat || v.chat === chat)) out.push(v); if (out.length >= limit) break; } return out; },
  };
  return api;
}

const flat = s => s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\s+/g, ' ').trim();
const PAGE = /^\*Page (\d+)\*$/;
// A heading, or a short line that begins with the number of a section, because many PDF files have no real headings. A line of a table of contents ends with its page.
const headOf = l => { const m = /^#{1,6}\s+(.+)$/.exec(l); if (m) return { text: m[1], real: 1 }; return l.length < 100 && /^\d+(?:\.\d+)+[.)]?\s+\p{Lu}/u.test(l) && !/[\d.,;]\s*$/.test(l) ? { text: l, real: 0 } : undefined; };
export const pageAt = (body, at) => { let n; for (const m of body.slice(0, at).matchAll(/^\*Page (\d+)\*$/gm)) n = +m[1]; return n; };
// Where a section begins and ends, in the parts of a document. `want` is a number such as "5.2", or the words of a heading. A real heading wins against a line that only looks like one.
const same = s => String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function headsOf(body) { const out = []; let at = 0; for (const l of body.split('\n')) { const h = headOf(l); if (h) { const names = labels(h.text); out.push({ at, text: flat(h.text), names, real: h.real, deep: h.real ? /^#+/.exec(l)[0].length : (names[0] ?? '').split('.').length }); } at += l.length + 1; } return out; }
// In a file with odd levels, 5.3 can stand deeper than 5.2 and still be the next section. A step "1." inside 5.2 is not.
const leaves = (own, h) => { if (!/^\d/.test(own ?? '') || !/^\d/.test(h ?? '')) return false; return h.includes('.') || +h === +own.split('.')[0] + 1; };
export function sectionIn(list, want) {
  const w = String(want ?? '').trim(), ask = new Set([...sections(w), ...labels(w)]), said = same(w); if (!said) return undefined; let good;
  const all = list.flatMap((n, i) => headsOf(n.body).map(h => ({ ...h, i })));
  for (const h of all) {
    const t = same(h.text), bare = same(h.text.replace(/^[\d.]+[.:)]?\s+/, '')), number = h.names.some(k => ask.has(k)) ? 4 : 0, words = t === said || bare === said ? 3 : said.length > 3 && ` ${t} `.includes(` ${said} `) ? 2 : t.length > 3 && !ask.size && ` ${said} `.includes(` ${t} `) ? 1 : 0, k = Math.max(number, words) && Math.max(number, words) + (number && words ? 1 : 0) + h.real * .5;
    if (k > (good?.k ?? 0)) good = { ...h, k };
  }
  if (!good) return undefined;
  // It ends at the next heading that is not inside it.
  const own = good.names[0], inside = h => own && h.names.some(k => k.startsWith(own + '.')) || good.real && h.real && h.deep > good.deep && !leaves(own, h.names[0]) || good.real && !h.real && !h.names.length, next = all.slice(all.findIndex(h => h.i === good.i && h.at === good.at) + 1).find(h => !inside(h));
  return { i: good.i, at: good.at, text: good.text, name: own, end: next && next.i === good.i ? list[good.i].body.slice(0, next.at).replace(/(?:\s*\n\*Page \d+\*)+\s*$/, '').length : undefined, on: !next || next.i !== good.i ? next ? next.at > 40 || next.i > good.i + 1 : good.i < list.length - 1 : false };
}
// The place in a note that fits best, and its page. A row of a table is told with the names of its columns.
// Lines TideMind wrote itself say nothing about the subject.
const FILLER = /^(?:Part of \[\[|\*TideMind keeps this list)/;
export function best(note, hit = [], most = 220, section) {
  const parts = []; let page, head, row = false;
  for (const p of note.body.split(/\n\s*\n|\n(?=[-*#|]|\d+[.)] )/)) {
    const m = PAGE.exec(p.trim()); if (m) { page = +m[1]; row = false; continue; } const bar = /^\s*\|.*\|\s*$/.test(p); if (bar && /^[\s|:-]+$/.test(p)) continue; if (!bar) row = false; else if (!row) { row = true; head = cells(p); }
    const t = bar && head && cells(p).join() !== head.join() ? cells(p).map((c, i) => c && (head[i] ? `${head[i]}: ${c}` : c)).filter(Boolean).join('; ') : p.replace(/^#+\s*/, ''); if (/\p{L}|\p{N}/u.test(t) && !/^\*Read from a picture/.test(t)) parts.push({ t, page, head: /^#/.test(p) });
  }
  let good = parts.find(p => !FILLER.test(p.t)) ?? parts[0] ?? { t: '' }, top = 0;
  const known = new Set(tokens(note.title ?? '')); if (hit.length) for (const p of parts) { if (FILLER.test(p.t)) continue; const have = new Set(seek(p.t)), got = hit.filter(t => have.has(t) || t.length > 3 && [...have].some(k => k.startsWith(t))), s = got.reduce((a, t) => a + (known.has(t) ? .4 : 1), 0) * (p.head ? .8 + .7 * Math.min(1, got.length / (have.size || 1)) : 1); if (s > top) { top = s; good = p; } }
  // The section the user asked for, and a heading together with the words below it.
  if (section) good = parts.find(p => p.head && labels(p.t).includes(section)) ?? parts.find(p => labels(headOf(p.t)?.text ?? '').includes(section)) ?? good; const below = good.head && parts[parts.indexOf(good) + 1]; if (below && !below.head) good = { ...good, t: `${good.t.replace(/[.:]\s*$/, '')}: ${below.t}` };
  const t = flat(good.t).replace(/\\([\\`*<[|])/g, '$1').replace(/<br>/g, ' '); return { text: t.length > most ? t.slice(0, most).replace(/\s+\S*$/, '') + ' …' : t, page: good.page };
}
const cells = r => r.trim().slice(1, -1).split(/(?<!\\)\|/).map(c => c.trim());
export const line = (note, hit, most) => best(note, hit, most).text;
