// Knowledge health: finds double notes, old facts, contradictions, links to nowhere and empty notes. It runs on this PC and costs nothing.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { access } from 'node:fs/promises';
import { tokens } from './words.js';

const id = (...parts) => createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 16);
// Urdu, Arabic and Hindi digits count as numbers too.
const digits = s => s.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]/g, c => String((c.charCodeAt(0) - (c < '\u06f0' ? 0x660 : c < '\u0966' ? 0x6f0 : 0x966))));
const flat = s => digits(s).replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/[*_`~]+/g, '').replace(/\s+/g, ' ').trim();
const project = n => { const p = n.folder.toLowerCase().split('/'); return p[0] === 'projects' && p[1] ? p[1] : undefined; };
// Two projects may say different things. A note outside of all projects is compared with everything.
const together = (a, b) => { const x = project(a), y = project(b); return !x || !y || x === y; };
const alone = n => n.head.document || n.top === 'Inbox' || n.top === 'Conversations' || n.top === 'Packs' || n.top === 'Ideas' && n.head.state === 'dropped';

// ---------- the sentences of a note ----------
const NEG = /(?<![\p{L}\p{N}])(?:not|never|no|without|don['’]?t|doesn['’]?t|isn['’]?t|aren['’]?t|won['’]?t|can['’]?t|cannot|avoid|stop|nahi|nahin|mat|نہیں|مت|نہ)(?![\p{L}\p{N}])/iu, NEGS = new RegExp(NEG.source, 'giu');
const PAIRS = [['always', 'never'], ['short', 'long'], ['dark', 'light'], ['before', 'after'], ['with', 'without'], ['more', 'less'], ['on', 'off'], ['enabled', 'disabled'], ['allowed', 'forbidden'], ['open', 'closed'], ['likes', 'dislikes'], ['likes', 'hates'], ['include', 'exclude'], ['include', 'leave out'], ['yes', 'no'], ['up', 'down'], ['first', 'last'], ['formal', 'informal'], ['simple', 'detailed'], ['public', 'private'], ['free', 'paid'], ['minimum', 'maximum'], ['morning', 'evening'], ['monday', 'friday'], ['weekdays', 'weekends'], ['required', 'optional'], ['true', 'false'], ['online', 'offline']];
const NUMBER = /(?<![\p{L}\p{N}])\d+(?:[.,:/-]\d+)*(?![\p{L}\p{N}]*[\p{L}])/gu;
// "Phase 1" and "Phase 2" are two things, not two answers about one thing.
const LABEL = /(?:\b(?:step|phase|part|page|room|version|v|day|week|month|year|chapter|table|figure|level|grade|class|line|row|no|nr|number|question|task|item|test|round|season|episode|unit|block|house|street|road|flat|floor|sector|option|plan|stage|milestone|sprint|case|example|point|rule|section|lesson|invoice|order|ticket|issue|node|python|windows)\.?|#)\s*$/i;
const counted = t => [...t.matchAll(NUMBER)].map(m => ({ v: m[0], label: LABEL.test(t.slice(0, m.index)) }));
function statements(n) {
  const out = []; let code = false, heads = [], head = '';
  for (const raw of n.body.slice(0, 60000).split('\n')) {
    if (/^\s*```/.test(raw)) { code = !code; continue; } if (code || !raw.trim() || /^\s*<[a-z!\/]/i.test(raw)) { if (!raw.trim()) heads = []; continue; } const h = /^#{1,6}\s+(.*)/.exec(raw); if (h) { head = flat(h[1]); continue; }
    if (/^\s*\|.*\|\s*$/.test(raw)) { const c = raw.trim().slice(1, -1).split(/(?<!\\)\|/).map(flat); if (c.every(v => /^:?-*:?$/.test(v))) continue; if (!heads.length) { heads = c; continue; } c.slice(1).forEach((v, i) => { if (v && c[0]) out.push({ raw, text: `${c[0]}, ${heads[i + 1] || 'value'}: ${v}`, key: [...tokens(c[0]), ...tokens(heads[i + 1] ?? '')], value: v, head, table: true }); }); continue; }
    // One line can hold several sentences.
    for (const s of flat(raw.replace(/^\s*(?:[-*+]|\d+[.)]|>)\s+/, '')).split(/(?<=[.!?。！？])\s+(?=\p{Lu}|\p{Lo})/u)) {
      if (s.length < 6 || s.length > 400) continue; const kv = /^([^:]{2,50}):\s+(\S.{0,80})$/.exec(s); out.push({ raw, text: s, key: kv && kv[1].split(' ').length <= 6 ? tokens(kv[1]) : undefined, value: kv?.[2], head });
    }
  }
  return out;
}
const VAGUE = new Set(['note', 'source', 'exampl', 'link', 'fil', 'date', 'updat', 'added', 'todo', 'next', 'why', 'reason', 'check', 'messag', 'result', 'step', 'day', 'ask', 'then', 'project', 'chang', 'chang fil', 'open', 'page', 'test', 'titl', 'nam', 'typ', 'summary', 'stat']);
const same = (a, b) => { const A = new Set(a), B = new Set(b); let n = 0; for (const t of A) if (B.has(t)) n++; return n / Math.max(1, A.size + B.size - n); };

// ---------- old facts ----------
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?', NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = new RegExp(`\\b(\\d{4})-(\\d\\d)-(\\d\\d)\\b|\\b(\\d{1,2})\\.? (${MONTH})\\.?,? (\\d{4})\\b|\\b(${MONTH})\\.? (\\d{1,2}),? (\\d{4})\\b`, 'gi');
const AHEAD = /\b(?:until|till|by|before|due|deadline|expires?|expiry|valid|ends?|renew(?:al|s)?|next|will|planned|plan to|starts?|launch(?:es)?|release on|appointment|meeting|remind|bis|hasta|jusqu)\b/i, NOWISH = /\b(?:currently|at the moment|right now|for now|as of now|temporar(?:y|ily)|this (?:week|month)|today|tomorrow|yesterday|latest version|newest version)\b/i;
export function dates(text) { return [...text.matchAll(DATE)].map(m => ({ at: m.index, end: m[1] ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : m[4] ? Date.UTC(+m[6], NAMES.indexOf(m[5].slice(0, 3).toLowerCase()), +m[4]) : Date.UTC(+m[9], NAMES.indexOf(m[7].slice(0, 3).toLowerCase()), +m[8]), said: m[0] })).filter(d => Number.isFinite(d.end)); }
// Only full paths on a disk of this PC. A network path could make Windows sign in somewhere.
const PATHS = /(?<![\w:/\\])([A-Za-z]:[\\/](?:[^\s\\/:*?"<>|`]+(?: [^\s\\/:*?"<>|`]+)*[\\/])*[^\s\\/:*?"<>|`,;)]+)/g, QUOTED = /[`"]([A-Za-z]:[\\/][^`"\n*?<>|]+)[`"]/g;
export function pathsIn(text) { const out = new Set(); for (const m of text.matchAll(QUOTED)) out.add(m[1].trim()); for (const m of text.replace(QUOTED, ' ').matchAll(PATHS)) if (!/ /.test(m[1])) out.add(m[1].replace(/[.'’]+$/, '')); return [...out].filter(p => p.length > 4 && !/[<>{}%$…]|\.\.\.|\\\\|:[\\/].*:|path[\\/]to[\\/]/i.test(p)); }
// On a disk that is not connected, nobody can tell.
const there = async p => { let t; if (!existsSync(p.slice(0, 3))) return true; const r = await Promise.race([access(p).then(() => true, e => e.code !== 'ENOENT' && e.code !== 'ENOTDIR'), new Promise(ok => { t = setTimeout(() => ok(true), 800); })]); clearTimeout(t); return r; };

const DAY = 864e5, KIND = { conflict: 0, double: 1, old: 2, link: 3, empty: 4 };
// `only` looks at what one note has to do with the others. Every finding has an id made from its text, so a hidden one comes back after a change.
export async function check(all, { now = Date.now(), only, exists = there, missing = () => [], extra = [] } = {}) {
  // Thousands of notes take a while, so the app gets its turn in between.
  let t0 = Date.now(); const breathe = async () => { if (Date.now() - t0 > 25) { await new Promise(ok => setImmediate(ok)); t0 = Date.now(); } };
  const out = [], notes = all.filter(n => !alone(n)), mine = n => !only || n.path === only, say = (kind, notes, why, rows = [], more = {}) => out.push({ id: id(kind, ...notes.map(n => n.path), ...rows.map(r => r.text)), kind, notes: notes.map(n => ({ path: n.path, title: n.title, top: n.top, changed: n.changed, version: n.version })), why, rows, ...more });

  // Double notes: nearly the same words. Compared only when they share rare words, so thousands of notes stay fast.
  const words = new Map(), full = notes.filter(n => n.body.trim()), doubles = new Set(); for (const n of full) { const t = tokens(n.body), set = new Set(t.length < 8 ? t : t.slice(0, 3000).slice(0, -2).map((w, i) => `${w} ${t[i + 1]} ${t[i + 2]}`)); words.set(n, set); }
  const by = new Map(); for (const [n, set] of words) for (const w of set) { const l = by.get(w); if (!l) by.set(w, [n]); else if (l.length < 40) l.push(n); }
  for (const n of full) {
    await breathe(); const count = new Map(); if (only && !mine(n)) continue; for (const w of words.get(n)) for (const o of by.get(w)) if (o !== n) count.set(o, (count.get(o) ?? 0) + 1);
    for (const [o, c] of count) {
      const key = [n.path, o.path].sort().join('|'); if (doubles.has(key) || !together(n, o)) continue; const a = words.get(n).size, b = words.get(o).size, all = c / (a + b - c), part = c / Math.min(a, b); if (Math.min(a, b) < 3 || !(all >= .7 || part >= .9 && Math.min(a, b) >= 8)) continue;
      doubles.add(key); const [older, newer] = [n, o].sort((x, y) => x.changed - y.changed || x.added - y.added), exact = flat(n.body) === flat(o.body); say('double', [older, newer], exact ? 'These two notes say the same.' : part >= .9 && all < .7 ? `Almost everything in "${(a < b ? n : o).title}" also stands in "${(a < b ? o : n).title}".` : 'These two notes are almost the same.', [], { exact, drop: exact || all >= .7 ? older.path : (a < b ? n : o).path });
    }
  }

  // Contradictions: the same sentence with another number, with "not", with the opposite word, or the same name with another value.
  const lines = []; for (const n of notes) { await breathe(); for (const s of statements(n)) lines.push({ n, ...s }); }
  const pairs = new Set(), clash = (a, b, why) => { const key = [a.n.path + a.text, b.n.path + b.text].sort().join('|'); if (pairs.has(key) || a.n === b.n && (a.raw === b.raw || a.text === b.text || a.table || b.table || a.n.body.length > 3000) || !together(a.n, b.n) || only && !mine(a.n) && !mine(b.n) || doubles.has([a.n.path, b.n.path].sort().join('|')) && a.text === b.text) return; pairs.add(key); const [x, y] = a.n.changed <= b.n.changed ? [a, b] : [b, a]; say('conflict', [x.n, y.n], why, [x, y].map(r => ({ text: r.text, raw: r.raw, table: r.table }))); };
  const groups = make => { const g = new Map(); for (const l of lines) for (const k of make(l)) { const v = g.get(k); if (!v) g.set(k, [l]); else if (v.length < 60) v.push(l); } return [...g.values()].filter(v => v.length > 1); };
  // Inside one short note only a pair counts. Long texts list many things that sound alike.
  // Three or more alike lines are a list, such as a log.
  const each = (list, work) => { const own = new Map(); for (const l of list) own.set(l.n, (own.get(l.n) ?? 0) + 1); for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (list[i].n !== list[j].n || own.get(list[i].n) === 2) work(list[i], list[j]); };
  // 1. One number differs, everything else is the same. The other numbers and the dates belong to the subject.
  const strip = (t, skip) => { let i = 0; return tokens(t.replace(NUMBER, m => i++ === skip ? ' ' : ` ${m} `)).join(' '); };
  for (const g of groups(l => { if (l.table) return []; const k = counted(l.text); return k.length > 6 ? [] : k.map(({ v, label }, i) => { const s = strip(l.text, i); return !label && s.split(' ').length >= 2 && !/^\d{4}-\d\d-\d\d$/.test(v) ? `${i}|${s}` : ''; }).filter(Boolean); })) each(g, (a, b) => { const x = a.text.match(NUMBER), y = b.text.match(NUMBER); if (x.length === y.length && x.filter((v, i) => v.replace(/,/g, '') !== y[i].replace(/,/g, '')).length === 1) clash(a, b, 'The same thing with two different numbers.'); });
  // 2. The same name with another short value: "Database: SQLite" and "Database: PostgreSQL".
  for (const g of groups(l => l.key?.length && l.value.length <= 60 && !(l.key.length === 1 && VAGUE.has(l.key[0])) ? [l.key.slice().sort().join(' ')] : [])) each(g, (a, b) => {
    if (a.n === b.n) return;
    const x = tokens(a.value, { all: true }), y = tokens(b.value, { all: true }), px = project(a.n), py = project(b.n); if (!x.length || !y.length || x.length > 6 || y.length > 6 || x.some(t => y.includes(t)) && !/\d/.test(a.value + b.value)) return; if (x.join() === y.join()) return;
    // Outside of a project the same name often means two things, so the titles must be about the same.
    if (!(px && px === py) && same(tokens(a.n.title), tokens(b.n.title)) < .5 && a.key.length < 2) return; clash(a, b, `"${flat(a.text.split(':')[0])}" has two different values.`);
  });
  // 3. "Use tabs" and "Do not use tabs".
  for (const g of groups(l => { const t = tokens(l.text.replace(NEGS, ' ').replace(/\b(?:do|does|always|should|must|please|only|user|wants?|prefers?|likes?)\b/gi, ' ')); return t.length >= 2 && t.length <= 14 ? [[...new Set(t)].sort().join(' ')] : []; })) each(g, (a, b) => { const x = (a.text.match(NEGS) ?? []).length % 2, y = (b.text.match(NEGS) ?? []).length % 2; if (x !== y) clash(a, b, 'One says yes and the other says no.'); });
  // 4. The opposite word: "short answers" and "long answers".
  for (const [p, q] of PAIRS) { await breathe(); const has = w => new RegExp(`(?<![\\p{L}-])${w}(?:er)?(?![\\p{L}-])`, 'iu'), P = has(p), Q = has(q), rest = (t, r) => tokens(t.replace(r, ' ').replace(/\b(?:always|never|should|must|please|only|user|wants?|prefers?|likes?)\b/gi, ' ')), x = lines.filter(l => P.test(l.text) && !Q.test(l.text)), y = lines.filter(l => Q.test(l.text) && !P.test(l.text)); if (!x.length || !y.length) continue;
    const index = new Map(); for (const b of y) { b.rest = rest(b.text, Q); for (const t of new Set(b.rest)) index.set(t, [...(index.get(t) ?? []), b]); }
    for (const a of x) { const r = rest(a.text, P); if (!r.length || r.length > 14) continue; for (const b of new Set(r.flatMap(t => index.get(t) ?? []))) if (Math.min(r.length, b.rest.length) >= ([a, b].every(l => ['Preferences', 'Me'].includes(l.n.top)) ? 1 : 2) && same(r, b.rest) >= .75 && NEG.test(a.text.replace(P, '')) === NEG.test(b.text.replace(Q, ''))) clash(a, b, `One says "${p}" and the other says "${q}".`); } }

  // Pairs that the AI found. They count as long as both sentences still stand there.
  for (const p of extra) { const a = notes.find(n => n.path === p.a.path), b = notes.find(n => n.path === p.b.path), raw = (n, t) => n?.body.split('\n').find(l => l.replace(/\s+/g, ' ').includes(t)), x = raw(a, p.a.text), y = raw(b, p.b.text); if (x && y && a !== b) clash({ n: a, text: flat(p.a.text), raw: x }, { n: b, text: flat(p.b.text), raw: y }, `${p.why.replace(/[.\s]*$/, '')} (found by AI).`); }

  // Old facts.
  const seen = new Map(); for (const n of notes) {
    if (!mine(n)) continue; await breathe(); const rows = [];
    for (const s of statements(n)) {
      const late = dates(s.text).filter(d => AHEAD.test(s.text.slice(Math.max(0, d.at - 40), d.at)) && d.end + 2 * DAY < now && d.end + DAY > n.added); if (late.length) { rows.push({ text: s.text, raw: s.raw, why: `${late[0].said} has passed.` }); continue; }
      const old = NOWISH.exec(s.text); if (old && now - n.changed > 45 * DAY && !dates(s.text).length) rows.push({ text: s.text, raw: s.raw, why: `It says "${old[0].toLowerCase()}", but the note is ${Math.round((now - n.changed) / DAY)} days old.` });
    }
    if (!only) for (const p of pathsIn(n.body).slice(0, 20)) { if (!seen.has(p)) seen.set(p, await exists(p)); if (!seen.get(p)) rows.push({ text: p, raw: n.body.split('\n').find(l => l.includes(p)) ?? '', why: 'This file or folder is no longer there.' }); }
    if (rows.length) say('old', [n], rows.length === 1 ? rows[0].why : `${rows.length} things may be old.`, rows.slice(0, 6));
    if (!n.body.trim()) say('empty', [n], 'This note is empty.'); const lost = missing(n); if (lost.length) say('link', [n], lost.length === 1 ? `It links to "${lost[0]}", but there is no such note.` : `It links to ${lost.length} notes that do not exist: ${lost.slice(0, 6).join(', ')}.`, lost.map(text => ({ text })));
  }
  // Two nearly equal notes that contradict each other: the contradiction says more.
  const both = f => f.notes.map(n => n.path).sort().join('|'), fights = new Set(out.filter(f => f.kind === 'conflict').map(both));
  return out.filter(f => f.kind !== 'double' || f.exact || !fights.has(both(f))).sort((a, b) => KIND[a.kind] - KIND[b.kind] || Math.max(...b.notes.map(n => n.changed)) - Math.max(...a.notes.map(n => n.changed)));
}
