// Knowledge packs: one folder of notes as one file for other people, and the safe way back in.
import { shieldOf } from './shield.js';
import { createHash, randomUUID } from 'node:crypto';
import { build, cleanName, parse } from './notes.js';
import { KINDS, clean, idOf, look, visible } from './private.js';
import { orders } from './words.js';
import { unzip, zip } from './zip.js';

export const MOST = 500, BIGGEST = 25e6;
const no = (message, code = 'input') => Object.assign(new Error(message), { code }), low = s => s.normalize('NFC').toLowerCase(), one = (s, n) => visible(String(s ?? '')).replace(/\s+/g, ' ').trim().slice(0, n);
// Only these facts of a note travel. Who wrote it, when and in which chat stays here.
const HEAD = ['state', 'reason', 'tags', 'source', 'pages', 'part', 'parts', 'document', 'pages-off', 'pages-by', 'trouble', 'shield'];
const LINK = /(!?)\[\[([^[\]|#\n]{1,300})(#[^[\]|\n]{0,300})?(?:\|([^[\]\n]{0,300}))?\]\]|(!?)\[([^[\]\n]{0,300})\]\(<?((?!\w+:)[^()<>\n]{1,500})>?\)/g, INSIDE = /!\[([^[\]\n]{0,300})\]\(<?data:[^)\s]*>?\)/g;
// Code may hold [[ ]] too, so links are only changed outside of it.
export const outside = (body, work) => body.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((p, i) => i % 2 ? p : work(p)).join('');

// Which notes, what is private in them, and exactly what the file would hold.
// It takes small breaks, so that the app stays quick while a big folder is read.
export async function plan({ all, target, folder, name, about = '', names = [], words = [], leave = [], keep = [] }) {
  let since = performance.now(); const rest = async () => { if (performance.now() - since > 12) { await new Promise(setImmediate); since = performance.now(); } };
  const called = one(name, 80) || String(folder ?? '').split('/').at(-1), base = low(String(folder ?? '')), away = new Set(leave), kept = new Set(keep), left = []; if (!base || /^(?:inbox|packs)(?:\/|$)/.test(base)) throw no('Choose a folder to share.');
  const inside = all.filter(n => low(n.folder) === base || low(n.folder).startsWith(base + '/')), list = inside.filter(n => { const why = away.has(n.path) ? 'you' : n.cut ? 'big' : !n.body.trim() ? 'empty' : ''; if (why) left.push({ path: n.path, title: n.title, why }); return !why; });
  if (!inside.length) throw no('There are no notes in this folder.'); if (list.length > MOST) throw no(`A pack holds up to ${MOST} notes, and this folder has ${list.length}. Choose a smaller folder.`);
  const chosen = new Map(list.map((n, i) => [n.path, i])), rel = n => n.path.slice(folder.length + 1).replace(/\.md$/i, ''), found = new Map(); let pictures = 0;
  // Links become marks first, so that hiding a word cannot break them.
  const work = []; for (const n of list) { await rest(); work.push(prepare(n)); }
  function prepare(n) {
    const links = [], outs = []; const body = outside(visible(n.body), t => t.replace(INSIDE, (_w, a) => { pictures++; return a ? `(picture: ${a})` : '(picture)'; }).replace(LINK, (whole, bang, to, _h, alias, bang2, text, file) => {
      if (bang || bang2) { if (!/\.md$/i.test(to ?? file) && /\.\w{2,5}$/.test(to ?? file)) { pictures++; return text ? `(picture: ${text})` : '(picture)'; } }
      if (file !== undefined && !/\.md(?:#|$)/i.test(file)) return text || '(file)';
      let t2 = to ?? file; try { if (file) t2 = decodeURIComponent(file); } catch {} const p = target(t2.trim().replace(/^(?:\.\.?\/)+/, '').replace(/#.*$/, '').replace(/\.md$/i, ''), n), i = chosen.get(p);
      if (i !== undefined) { links.push({ i, text: alias ?? text }); return `\ue0f0${links.length - 1}\ue0f1`; } const shown = (alias || text || t2.split(/[\\/]/).at(-1).replace(/\.md$/i, '')).trim(); outs.push({ value: t2.split(/[\\/]/).at(-1).replace(/\.md$/i, '').trim(), shown }); return `\ue0f2${outs.length - 1}\ue0f1`;
    }));
    return { n, rel: rel(n), body, links, outs, head: Object.fromEntries(HEAD.filter(k => n.head[k] !== undefined && n.head[k] !== '').map(k => [k, one(n.head[k], 300)])) };
  }
  const see = (kind, value, where, at) => { const id = idOf(kind, value), f = found.get(id) ?? { id, kind, name: KINDS[kind].name, value, count: 0, notes: [], always: KINDS[kind].always }; f.count++; if (!f.notes.some(x => x.path === where.path) && f.notes.length < 5) f.notes.push({ path: where.path, title: where.title, line: at }); found.set(id, f); };
  const around = (t, at, size) => { const l = t.lastIndexOf('\n', at - 1) + 1, r = ((t.indexOf('\n', at + size) + 1) || t.length + 1) - 1; let a = Math.max(l, at - 60), b = Math.min(r, at + size + 60); if (a > l) { const g = t.indexOf(' ', a); if (g >= 0 && g < at) a = g; } if (b < r) { const g = t.lastIndexOf(' ', b); if (g >= at + size) b = g; } return `${a > l ? '…' : ''}${t.slice(a, b).replace(/[\ue0f0\ue0f2]\d+\ue0f1/g, '…').trim().slice(0, 400)}${b < r ? '…' : ''}`; };
  const texts = w => [w.rel, ...['reason', 'tags', 'source'].map(k => w.head[k]).filter(Boolean), w.body, ...w.links.map(l => l.text).filter(Boolean)];
  // A name found once is looked for everywhere, also its parts alone.
  const also = new Set(names), keys = new Set(), scan = async () => { const out = []; for (const w of work) { await rest(); for (const t of texts(w)) out.push([w, t, look(t, { names: [...also], words, keys: [...keys] })]); } return out; }; let hits = await scan(); const before = also.size;
  // The same password may stand somewhere else without the word "password" in front.
  for (const [, , l] of hits) for (const f of l) { const v = f.kind === 'key' && /(?:\b(?:is|are)\s+|[=:]\s*)["'`]?(\S{6,200})$/i.exec(f.value)?.[1]; if (v) keys.add(v); }
  for (const [, , l] of hits) for (const f of l) if (f.kind === 'person') { also.add(f.value); const p = f.value.split(/\s+/); if (p.length > 1) p.filter(x => x.length > 2 && /^\p{Lu}/u.test(x)).forEach(x => also.add(x)); } if (also.size > before || keys.size) hits = await scan();
  for (const [w, t, l] of hits) for (const f of l) see(f.kind, f.value, w.n, around(t, f.at, f.value.length)); for (const w of work) for (const o of w.outs) see('out', o.value, w.n, o.shown);
  for (const f of look(`${called}\n${about}`, { names: [...also], words, keys: [...keys] })) see(f.kind, f.value, { path: '', title: 'Name and description of the pack' }, f.value);
  // One person is one decision: "Bilal" goes the same way as "Bilal Ahmed". When two people share a name, hiding wins.
  const people = [...found.values()].filter(f => f.kind === 'person'), split = v => v.split(/\s+/).filter(x => x.length > 2), parts = new Map(); for (const f of people) if (/\s/.test(f.value)) for (const x of split(f.value)) parts.set(low(x), [...parts.get(low(x)) ?? [], f]);
  for (const f of people) { const of = /\s/.test(f.value) ? undefined : parts.get(low(f.value)); if (!of) continue; found.delete(f.id); of[0].count += f.count; of[0].also = [...of[0].also ?? [], f.value]; for (const n of f.notes) if (of[0].notes.length < 5 && !of[0].notes.some(x => x.path === n.path)) of[0].notes.push(n); }
  const list2 = [...found.values()].map(f => ({ ...f, hide: !!f.always || !kept.has(f.id) })), hidden = list2.filter(f => f.hide && f.kind !== 'out');
  // Sentences that may be too personal are only shown. They leave when the user says so, with "+" in front of the id.
  for (const f of list2) if (KINDS[f.kind].keep) { f.hide = kept.has('+' + f.id); if (!f.hide) hidden.splice(hidden.indexOf(f), 1); }
  const stay = list2.filter(f => !f.hide), shut = new Set(hidden.filter(f => f.kind === 'person').flatMap(f => split(f.value)).map(low));
  for (const f of list2) if (f.kind === 'person' && /\s/.test(f.value)) for (const x of split(f.value)) if (/^\p{Lu}|^\P{ASCII}/u.test(x)) { if (f.hide) hidden.push({ kind: 'person', value: x }); else if (!shut.has(low(x))) stay.push({ kind: 'person', value: x }); }
  const render = async () => {
    const titles = new Map(), seen = new Set(), path = work.map(w => { const p = clean(w.rel, hidden).split('/').map(s => cleanName(s) || 'Note').join('/'); let q = p, i = 2; while (seen.has(low(q))) q = `${p} ${i++}`; seen.add(low(q)); const t = low(q.split('/').at(-1)); titles.set(t, (titles.get(t) ?? 0) + 1); return q; });
    const out = []; for (const [k, w] of work.entries()) { await rest(); out.push(finish(w, k)); } return out.filter(n => n.body);
    function finish(w, k) {
      const link = i => { const l = w.links[i], p = path[l.i], t = p.split('/').at(-1), a = l.text && clean(l.text, hidden).replace(/[[\]|]/g, ' ').trim(); return titles.get(low(t)) === 1 ? `[[${t}${a && a !== t ? `|${a}` : ''}]]` : `[[${p}|${a || t}]]`; }, out = i => { const o = w.outs[i], f = found.get(idOf('out', o.value)); return kept.has(f.id) ? clean(o.shown, hidden) : KINDS.out.put; };
      const body = clean(w.body, hidden).replace(/\ue0f0(\d+)\ue0f1/g, (_m, i) => link(+i)).replace(/\ue0f2(\d+)\ue0f1/g, (_m, i) => out(+i)).trim(), head = Object.fromEntries(Object.entries(w.head).map(([key, v]) => [key, ['reason', 'tags', 'source'].includes(key) ? clean(v, hidden) : v]));
      return { from: w.n.path, path: path[k], title: path[k].split('/').at(-1), body, head };
    }
  };
  // The finished text is checked again. What still looks private and was not allowed is taken out too, and otherwise no file is made.
  let notes = await render(); for (let i = 0; ; i++) {
    const again = []; for (const n of notes) { await rest(); again.push(...look(`${n.path}\n${Object.values(n.head).join('\n')}\n${n.body}`, { names: [...also], words, keys: [...keys] })); }
    const ok = new Set(stay.flatMap(f => [f.value, clean(f.value, hidden)]).map(low)), more = again.filter(f => !KINDS[f.kind].keep && !ok.has(low(f.value)) && !/removed\)|another note\)/.test(f.value) && !hidden.some(h => h.kind === f.kind && h.value === f.value)); if (!more.length) break;
    if (i > 3) throw no('TideMind could not take out every private detail, so no file was made. Leave out the note that holds it.'); hidden.push(...more); notes = await render();
  }
  const title = cleanName(clean(called, hidden)) || 'Notes', text = clean(one(about, 400), hidden), order = Object.keys(KINDS);
  return { name: title, about: text, notes, left, pictures, findings: list2.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.count - a.count), sign: createHash('sha256').update(JSON.stringify([title, text, notes])).digest('hex').slice(0, 24) };
}
export const newId = () => randomUUID();
export function makePack(p, { id, from = '', made }) {
  const info = { tidemind: 1, id, name: p.name, from: one(from, 80), about: p.about, made, notes: p.notes.length };
  const read = `${p.name}\n${'='.repeat(Math.min(60, p.name.length))}\n\n${p.about ? p.about + '\n\n' : ''}${p.notes.length} notes${info.from ? ` from ${info.from}` : ''}, ${made}.\n\nThe notes are plain text files in the folder Notes. You can read them with any text editor or with Obsidian.\nWith TideMind for DeepSeek Harness: open TideMind, click Add files and choose this ZIP file.\n`;
  return { info, data: zip([['READ ME.txt', read.replace(/\n/g, '\r\n')], ['pack.json', JSON.stringify(info, null, 2)], ...p.notes.map(n => [`Notes/${n.path}.md`, build(n.body, n.head)])]) };
}

const WHY = { broken: 'This ZIP file is damaged. Ask for it again.', big: 'This pack is too big. TideMind adds packs with up to 500 notes.', locked: 'This ZIP file has a password. Ask for one without a password.' };
export function readPack(data) {
  let files; try { files = unzip(data, { files: MOST * 2 + 200 }); } catch (e) { throw no(WHY[e.code] ?? WHY.broken); }
  // Some programs put everything into one more folder.
  const names = [...files.keys()], key = names.filter(n => /(?:^|\/)pack\.json$/.test(n)).sort((a, b) => a.length - b.length)[0]; let info; try { info = JSON.parse(files.get(key)); } catch {} if (!info || !Number.isInteger(info.tidemind)) throw no('This ZIP file is not a TideMind pack.');
  if (info.tidemind > 1) throw no('This pack was made with a newer TideMind. Update TideMind first.'); const at = key.slice(0, -'pack.json'.length) + 'Notes/', notes = [], seen = new Set(), warn = []; let hidden = 0, other = 0;
  for (const [file, raw] of files) {
    if (file === key || /(?:^|\/)READ ME\.txt$/.test(file)) continue; if (raw === undefined || !file.startsWith(at) || !/\.md$/i.test(file)) { other++; continue; } if (notes.length >= MOST) throw no(WHY.big);
    const parts = file.slice(at.length).replace(/\.md$/i, '').split('/').map(p => cleanName(visible(p))).filter(Boolean), { head, body: b } = parse(raw), body = outside(visible(b), t => t.replace(/<!--[\s\S]*?(?:-->|$)|%%[\s\S]*?%%/g, '')).trim(); if (!parts.length || !body) continue; if (body.length < b.replace(/\r/g, '').trim().length) hidden++;
    const folder = parts.slice(0, -1).slice(0, 5).map(p => p.slice(0, 60).trim()), title = parts.at(-1); let path = [...folder, title].join('/'), i = 2; while (seen.has(low(path))) path = [...folder, `${title} ${i++}`].join('/'); seen.add(low(path));
    const facts = Object.fromEntries(HEAD.filter(k => ['string', 'number'].includes(typeof head[k])).map(k => [k, one(head[k], 200)]).filter(([k, v]) => v && (k !== 'state' || ['new', 'chosen', 'dropped'].includes(v)) && (k !== 'document' || /^[0-9a-f]{32}$/.test(v)) && (k !== 'trouble' || /^[0-9a-f]{10}(?: [0-9a-f]{10}){0,7}$/.test(v)) && (k !== 'shield' || shieldOf(v)))); notes.push({ path, title, body, head: facts, was: parts.join('/') });
    for (const l of [title, ...Object.values(facts), ...body.split('\n')]) if (warn.length < 30 && orders(l)) warn.push({ path, title, line: l.trim().slice(0, 240) });
  }
  if (!notes.length) throw no('This pack holds no notes.');
  return { id: /^[0-9a-f-]{36}$/.test(info.id) ? info.id : createHash('sha256').update(data).digest('hex').slice(0, 36), sum: createHash('sha256').update(data).digest('hex').slice(0, 24), name: cleanName(one(info.name, 60)).slice(0, 60).trim() || 'Pack', from: one(info.from, 80), about: one(info.about, 400), made: /^\d{4}-\d\d-\d\d$/.test(info.made) ? info.made : '', notes, warn, hidden, other };
}
// Links with a folder in them point into the pack, wherever the pack lies now.
export const settle = (body, root, paths) => outside(body, t => t.replace(/\[\[([^[\]|#\n]{1,300})((?:#[^[\]|\n]{0,300})?(?:\|[^[\]\n]{0,300})?)\]\]/g, (w, to, rest) => { const p = paths.get(low(to.trim())); return p && to.includes('/') ? `[[${root}/${p}${rest.includes('|') ? rest : `${rest}|${p.split('/').at(-1)}`}]]` : w; }));
