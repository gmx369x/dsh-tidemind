// Projects from Claude Code: which ones there are, and their notes in the folder. Everything is read on this PC. Claude's own files are never changed.
import { createHash } from 'node:crypto';
import { open, readFile, readdir, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { nice } from './chats.js';
import { cleanName, parse } from './notes.js';
import { outside } from './pack.js';
import { hide } from './words.js';

const BIG = 200e3, SLOW = 4000, SUBS = 10, LISTED = 80, CHATS = 60, low = s => s.normalize('NFC').toLowerCase();
const SKIP = /^(?:\..*|node_modules|bower_components|vendor|dist|build|out|target|venv|env|__pycache__|site-packages|coverage)$/i;
const list = async dir => { try { return await readdir(dir, { withFileTypes: true }); } catch { return []; } };
const inside = (root, f) => { const r = relative(root, f); return !!r && !r.startsWith('..') && !isAbsolute(r); };
const soon = (work, ms) => new Promise(ok => { const t = setTimeout(() => ok(undefined), ms); work.then(v => { clearTimeout(t); ok(v); }, () => { clearTimeout(t); ok(undefined); }); });

// A copy Claude made for one task belongs to the project it was made from.
export const realOf = folder => resolve(String(folder).replace(/[\\/]\.claude[\\/]worktrees[\\/][^\\/]+(?:[\\/].*)?$/i, ''));
export const idOf = folder => createHash('sha256').update(low(realOf(folder)).replaceAll('\\', '/')).digest('hex').slice(0, 16);
const slug = folder => String(folder).replace(/[^a-zA-Z0-9]/g, '-').slice(0, 200).toLowerCase();

// The folder a chat was started in stands in its first lines.
async function folderIn(dir, names) {
  for (const n of names.slice(0, 8)) {
    let h; try { h = await open(join(dir, n)); const b = Buffer.alloc(256 << 10), { bytesRead } = await h.read(b, 0, b.length, 0), m = /"cwd":("(?:[^"\\]|\\.)*")/.exec(b.toString('utf8', 0, bytesRead)); if (m) return JSON.parse(m[1]); } catch {} finally { await h?.close().catch(() => {}); }
  }
}
// `projects` is Claude's folder with the chats, `file` its settings file. Of that one only the names of the project folders are used.
export async function findProjects({ projects, file }) {
  const found = new Map(), add = (folder, dir) => { const id = folder ? idOf(folder) : createHash('sha256').update(low(dir)).digest('hex').slice(0, 16), p = found.get(id) ?? { id, folder: folder && realOf(folder), memory: [] }; if (dir) p.memory.push(join(dir, 'memory')); found.set(id, p); return p; };
  let known = []; try { known = Object.keys(JSON.parse(await readFile(file, 'utf8')).projects ?? {}).filter(k => isAbsolute(k)); } catch {}
  for (const k of known) add(k);
  for (const e of await list(projects)) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue; const dir = join(projects, e.name), names = (await list(dir)).filter(f => f.isFile() && f.name.endsWith('.jsonl')).map(f => f.name);
    const folder = await folderIn(dir, names) ?? known.find(k => slug(k) === e.name.slice(0, 200).toLowerCase()), p = add(folder, dir); p.tail ??= e.name.split('-').filter(Boolean).slice(-2).join(' ');
  }
  const base = dirname(resolve(projects)); if ((await stat(join(base, 'CLAUDE.md')).catch(() => undefined))?.isFile()) found.set('general', { id: 'general', general: true, folder: base, memory: [] });
  return [...found.values()];
}

const pretty = s => { const t = String(s).replace(/\.md$/i, '').replace(/[-_]+/g, ' ').trim(); return t ? t[0].toUpperCase() + t.slice(1) : 'Note'; };
const NAMED = { 'claude.md': 'Rules for Claude', 'claude.local.md': 'My own rules for Claude', 'agents.md': 'Rules for AI helpers', 'readme.md': 'Readme' };
// The text files of a project. `on` marks those that are taken unless the user leaves them out.
export async function filesOf(p) {
  const out = [], add = async (path, key, title, on, more = {}) => {
    if (out.length >= LISTED) return; let info; try { info = await stat(path); } catch { return; } if (!info.isFile() || !info.size) return;
    // A link that leads out of the project is not one of its files.
    if (!more.memory && p.folder) try { if (!inside(await realpath(p.folder), await realpath(path))) return; } catch { return; }
    out.push({ key, title, path, size: info.size, on: on && info.size <= BIG, ...(info.size > BIG ? { why: 'too long' } : {}), ...more });
  };
  const work = async () => {
    if (p.general) return add(join(p.folder, 'CLAUDE.md'), 'CLAUDE.md', 'My general rules for Claude', true);
    if (p.folder) {
      const top = await list(p.folder), wide = low(p.folder) === low(homedir()) || dirname(p.folder) === p.folder, md = l => l.filter(e => !e.isDirectory() && /\.md$/i.test(e.name));
      const rank = e => { const i = Object.keys(NAMED).indexOf(low(e.name)); return i < 0 ? 9 : i; }; for (const e of md(top).sort((a, b) => rank(a) - rank(b))) { const known = NAMED[low(e.name)]; if (wide && !/^(claude|agents)/i.test(e.name)) continue; await add(join(p.folder, e.name), e.name, known ?? pretty(e.name), !!known && !/local/i.test(e.name)); }
      if (!wide || low(join(p.folder, '.claude')) !== low(join(homedir(), '.claude'))) { await add(join(p.folder, '.claude', 'CLAUDE.md'), '.claude/CLAUDE.md', 'Rules for Claude', true); for (const e of md(await list(join(p.folder, '.claude', 'rules')))) await add(join(p.folder, '.claude', 'rules', e.name), `.claude/rules/${e.name}`, `Rules for Claude, ${pretty(e.name).toLowerCase()}`, true); }
      if (!wide) { const subs = []; for (const d of top.filter(e => e.isDirectory() && !SKIP.test(e.name)).slice(0, 100)) for (const e of md(await list(join(p.folder, d.name)))) if (NAMED[low(e.name)] && !/local/i.test(e.name)) subs.push([d.name, e.name]); for (const [i, [d, f]] of subs.entries()) await add(join(p.folder, d, f), `${d}/${f}`, `${pretty(d)}, ${NAMED[low(f)].replace(/^./, c => c.toLowerCase())}`, i < SUBS); }
    }
    for (const m of new Set(p.memory)) for (const e of await list(m)) if (e.isFile() && /\.md$/i.test(e.name)) {
      const index = low(e.name) === 'memory.md'; let head = {}, body = ''; try { ({ head, body } = parse(await readFile(join(m, e.name), 'utf8'))); } catch { continue; }
      // Claude's list of its notes says nothing by itself. Older versions kept the notes in it.
      if (!body.trim() || index && body.split('\n').every(l => !l.trim() || /^#/.test(l) || /\]\([^)]+\.md\)|\[\[/.test(l))) continue;
      await add(join(m, e.name), `memory/${e.name}`, index ? 'What Claude remembers' : pretty(head.name || e.name), true, { memory: true, slug: low(String(head.name || e.name.replace(/\.md$/i, ''))) });
    }
  };
  const done = await soon(work().then(() => true), p.wait ?? SLOW); return { files: [...out], slow: !done };
}

// A text as a note: no page code, no pictures, and links lead to notes that exist or become plain words.
export function noteText(raw, { key = '', links = new Map() } = {}) {
  const at = key.includes('/') ? key.slice(0, key.lastIndexOf('/') + 1) : '', join2 = f => { const out = []; for (const s of (at + f).split('/')) if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); return low(out.join('/')); };
  const body = outside(parse(String(raw)).body, t => t.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/\[!\[[^\]\n]*\]\([^)\n]*\)\]\([^)\n]*\)/g, '').replace(/!\[([^\]\n]*)\]\([^)\n]*\)/g, (_w, a) => a ? `(picture: ${a})` : '').replace(/<\/?(?:p|div|br|hr|img|picture|source|video|center|details|summary|sub|sup|kbd|span|a|b|i|em|strong|h[1-6]|table|thead|tbody|tr|td|th|ul|ol|li)\b[^<>\n]{0,2000}>/gi, m => /^<(?:br|\/p|\/div|\/tr|\/li)/i.test(m) ? '\n' : ' ')
    .replace(/\[\[([^[\]|#\n]{1,300})(?:#[^[\]|\n]{0,300})?(?:\|([^[\]\n]{0,300}))?\]\]/g, (_w, to, alias) => { const n = links.get(low(to.trim())); return n ? `[[${n.path.replace(/\.md$/i, '')}|${alias || n.title}]]` : alias || to; })
    .replace(/\[([^\]\n]*)\]\(<?([^)<>\s\n]+?\.md)(?:#[^)>\n]*)?>?(?:\s+"[^"\n]*")?\)/gi, (w, text, to) => { if (/^\w+:/.test(to)) return w; let f = to; try { f = decodeURIComponent(f); } catch {} const n = links.get(join2(f)); return n ? `[[${n.path.replace(/\.md$/i, '')}|${(text || n.title).replace(/[[\]|]/g, ' ')}]]` : text === to ? `\`${to}\`` : `${text} (\`${to}\`)`; }));
  const safe = hide(body.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim()); return { text: safe.text, hidden: safe.found };
}

// A name the user will know again. Folders such as "scratch-2026-12-25" say nothing, so the longest chat gives the name.
const EMPTY = /^(?:scratch|temp|tmp|new[ -]?folder|untitled|workspace|session|src|app|web|code|project|projects|repo|test|desktop|documents|downloads)?(?:[-_ ]?[0-9a-f]*\d[0-9a-f]*)*$/i;
export function nameFor(p, chats) {
  if (p.general) return 'Claude Code'; const own = p.folder && low(p.folder) !== low(homedir()) ? basename(p.folder) : '', main = [...chats].sort((a, b) => b.turns - a.turns)[0]?.title;
  const cut = s => { s = cleanName(s); return s.length > 50 ? s.slice(0, 50).replace(/\s+\S*$/, '') : s; }; return cut(own && !EMPTY.test(own) ? own : main && main !== 'Chat without a title' ? main : own || p.tail || 'Project') || 'Project';
}

const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, link = (path, title) => `[[${path.replace(/\.md$/i, '')}|${title.replace(/[[\]|]/g, ' ')}]]`;
export function overview(p, files, chats) {
  const sorted = [...chats].sort((a, b) => b.last - a.last), first = Math.min(...chats.map(c => c.first)), last = Math.max(...chats.map(c => c.last)), when = !chats.length ? '' : nice(first) === nice(last) ? ` from ${nice(first)}` : ` from ${nice(first)} to ${nice(last)}`;
  const part = (head, l) => l.length && `## ${head}\n\n${l.map(f => `- ${link(f.path, f.title)}`).join('\n')}`;
  return [`${p.general ? 'What Claude Code gets in every project' : 'Work with Claude Code'}${p.folder ? `, in the folder \`${p.folder}\`` : ''}.${chats.length ? ` ${many(chats.length, 'chat')}${when}.` : ''}`,
    part('From the project', files.filter(f => !f.memory)), part('What Claude remembers', files.filter(f => f.memory)),
    sorted.length && `## Chats\n\n${sorted.slice(0, CHATS).map(c => `- ${c.note ? link(c.note, c.title) : c.title.replace(/[[\]|]/g, ' ')}, ${nice(c.last)}, ${many(c.turns, 'message')}`).join('\n')}${sorted.length > CHATS ? `\n- and ${sorted.length - CHATS} older chats` : ''}`,
    '*TideMind keeps this list up to date, until you change this note.*'].filter(Boolean).join('\n\n');
}

// Brings a project in, or up to date. A note the user changed, moved away or removed is left alone.
export async function bring(notes, talks, p, { name, leave = [], first = false, chats = [] }) {
  const all = await notes.claude(), old = all[p.id], main = (await notes.all()).find(n => n.head.claude === p.id && n.top !== 'Inbox'); if (!first && (!main || !old || old.stop)) return { status: 'off' };
  const again = main && old ? old : undefined, out = new Set(first ? leave : again?.leave ?? []), { files, slow } = await filesOf(p); if (slow && !first) return { status: 'slow' };
  if (slow && !files.length && !chats.length) throw Object.assign(new Error('The folder of this project does not answer. Is it on another drive?'), { code: 'input' });
  const title = `${cleanName(name) || nameFor(p, chats)}`, place = main ? { folder: main.folder, path: main.path } : await notes.place(`Projects/${title}`, `${title} in Claude Code`);
  const had = again?.files ?? {}, want = files.filter(f => !f.why && !out.has(f.key) && (f.on || first || had[f.key])), texts = new Map(); for (const f of want) try { texts.set(f.key, await readFile(f.path, 'utf8')); } catch {}
  const sums = new Set(), items = []; for (const f of want) { const t = texts.get(f.key); if (!t?.trim()) continue; const sum = createHash('sha256').update(t).digest('hex').slice(0, 32); if (sums.has(sum)) continue; sums.add(sum); items.push({ ...f, sum }); }
  if (!items.length && !chats.length && !main) throw Object.assign(new Error('There is nothing to bring in from this project.'), { code: 'input' });
  const told = await talks.belong(notes, chats, { path: place.path, title: place.path.split('/').at(-1).replace(/\.md$/i, ''), first }), base = p.folder ? basename(p.folder) : title; let hidden = 0;
  // Claude deletes its old chats after some weeks, and files can go too. Their notes stay, so they stay in the list.
  const here = new Map((await notes.all()).map(n => [n.path, n])), seen = new Map(Object.entries(again?.chats ?? {})); for (const c of chats) seen.set(c.key, { title: c.title, first: c.first, last: c.last, turns: c.turns }); const about = [...seen].map(([key, c]) => ({ key, ...c, note: told.paths.get(key) ?? (here.has(c.note) ? c.note : undefined) })).sort((a, b) => b.last - a.last).slice(0, 500);
  const gone = Object.entries(had).filter(([key, v]) => !items.some(i => i.key === key) && here.has(v.path)).map(([key, v]) => ({ key, memory: key.startsWith('memory/'), path: v.path, title: here.get(v.path).title }));
  try {
    const made = await notes.fromFiles([...items.map(f => ({ key: f.key, was: had[f.key], folder: f.memory ? `${place.folder}/Claude memory` : place.folder, title: f.title, head: { by: f.memory ? 'Claude' : 'TideMind', source: `${f.key} of ${base}`, document: f.sum }, body: links => { const names = new Map(); for (const i of items) { const l = links.get(i.key); if (!l) continue; names.set(low(i.key), l); if (i.slug) names.set(i.slug, l); } const t = noteText(texts.get(f.key), { key: f.key, links: names }); hidden += t.hidden; return t.text || '(This file holds only pictures.)'; } })),
      { key: '', was: main && { path: main.path, version: again?.version }, path: place.path, folder: place.folder, title: place.path.split('/').at(-1).replace(/\.md$/i, ''), head: { by: 'TideMind', claude: p.id }, body: links => overview(p, items.map(f => ({ ...f, ...links.get(f.key) })).filter(f => links.has(f.key)).concat(gone), about) }],
      { extra: told.ids, name: title, save: v => ({ ...all, [p.id]: { name: again?.name ?? title, path: v.get('').path, version: v.get('').version, leave: [...out], chats: Object.fromEntries(about.map(({ key, ...c }) => [key, c])), files: { ...had, ...Object.fromEntries(items.map(f => [f.key, v.get(f.key)]).filter(([, v]) => v)) } } }) });
    return { status: 'done', path: made.paths.get('')?.path ?? place.path, name: title, files: items.length, chats: told.paths.size, changed: made.changed, hidden, slow };
  } catch (e) { await notes.takeBack(told.ids); throw e; }
}
