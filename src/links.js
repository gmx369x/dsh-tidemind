// Links inside the text of notes: notes that name each other without a link, and links and #keywords that follow a new name.
import { tokens } from './words.js';

const low = s => s.normalize('NFC').toLowerCase();
// Code, links, addresses and #keywords keep their length but are blank, so nothing is changed inside them.
const blank = m => m.replace(/[^\n]/g, '\u0000');
export const CODE = /^(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^\1[^\n]*$|$(?![\s\S]))|`[^`\n]*`/gm;
const cover = body => body.replace(CODE, blank).replace(/!?\[\[[^\]\n]*\]\]/g, blank).replace(/!?\[[^\]\n]*\]\([^)\n]*\)/g, blank).replace(/\b\w+:\/\/\S+|\S+@\S+\.\S+/g, blank).replace(/^#{1,6}\s.*$|^\s*\|.*\|\s*$/gm, blank).replace(/#[\p{L}][\p{L}\p{N}_/-]*/gu, blank).replace(/<[^>\n]{1,300}>/g, blank);
// Names that stand in many texts without meaning the note.
const COMMON = new Set('decisions ideas notes plan readme overview todo tasks summary project projects lessons tools documents preferences problem problems question questions history changes settings chat chats untitled document index start home test tests result results introduction conclusion contents about'.split(' ')), PHRASES = new Set(['open problems', 'next steps', 'to do', 'read me', 'open questions', 'user guide', 'release notes']);
export const telling = name => { const t = tokens(name), n = low(name).trim(); return n.length <= 80 && n.length >= 4 && !PHRASES.has(n) && (t.length >= 2 || t.length === 1 && n.length >= 5 && !COMMON.has(n) && !/^\d+$/.test(n)); };

const WORD = /[\p{L}\p{M}\p{N}]+/gu, wordsIn = s => [...s.matchAll(WORD)];
// The words around a place, without half words and without the marks for bold text.
const around = (s, a, from, to, b, start) => { let l = s.slice(a, from), r = s.slice(to, b); if (a > start) l = `…${l.replace(/^\S*\s/, '')}`; if (b < s.length && s[b] !== '\n') r = `${r.replace(/\s\S*$/, '')}…`; const plain = t => t.replace(/\*\*|__|^\s*(?:[-*+]|\d+[.)])\s+/g, '').replace(/\s+/g, ' '); return (plain(l) + s.slice(from, to) + plain(r)).trim(); };
// `names`: [{ name, id }]. Gives a finder: for a text, the first place where each of them stands without a link.
export function finder(names) {
  const by = new Map(); for (const v of names) { const w = wordsIn(low(v.name)).map(m => m[0]); if (!w.length || w.length > 14) continue; const l = by.get(w[0]) ?? []; l.push({ ...v, w }); by.set(w[0], l); } for (const l of by.values()) l.sort((a, b) => b.w.length - a.w.length);
  return body => {
    const text = cover(body.slice(0, 200e3)), all = wordsIn(text), words = all.map(m => low(m[0])), out = new Map(); let free = 0;
    for (let i = 0; i < all.length; i++) {
      if (i < free) continue;
      for (const v of by.get(words[i]) ?? []) {
        if (v.w.some((w, k) => words[i + k] !== w)) continue; const last = all[i + v.w.length - 1], from = all[i].index, to = last.index + last[0].length, said = body.slice(from, to);
        // Only what a name may hold can stand between its words, and a name of one word must look like a name.
        if (/[\n\u0000[\]|]/.test(text.slice(from, to)) || said.length > v.name.length + 4 || v.w.length === 1 && !/^\p{Lu}|\p{Lu}|\d/u.test(said) || /[-\w]/.test(text[from - 1] ?? '') || /^-\p{L}/u.test(text.slice(to, to + 2))) continue;
        free = i + v.w.length; if (!out.has(v.id)) { const start = body.lastIndexOf('\n', from) + 1, end = body.indexOf('\n', to); out.set(v.id, { from, to, said, line: around(body, Math.max(start, from - 60), from, to, Math.min(end < 0 ? body.length : end, to + 60), start) }); } break;
      }
    }
    return out;
  };
}

// Changes the links of a text. `next(name, form)` gives the new name for a link, or undefined when it stays.
export function relink(body, next, alias = a => a) {
  let at = 0, out = ''; const rest = s => s.replace(/\[\[([^\]|#\n]+)(#[^\]|\n]*)?(\|[^\]\n]*)?\]\]/g, (m, name, head = '', text = '') => { const to = next(name.trim().replace(/\.md$/i, ''), name.includes('/') ? 'path' : 'title'); return to === undefined ? m : `[[${to.name}${head}${text ? `|${alias(text.slice(1))}` : to.text ? `|${to.text}` : ''}]]`; })
    .replace(/(\]\(<?)([^)<>\n]+?\.md)((?:#[^)>]*)?>?\))/gi, (m, a, p, z) => { if (/^\w+:/.test(p)) return m; let plain = p; try { plain = decodeURIComponent(p); } catch {} const lead = /^(?:\.\.?\/)*/.exec(plain)[0], name = plain.slice(lead.length).replace(/\.md$/i, ''), to = next(name, name.includes('/') ? 'path' : 'title'); if (to === undefined) return m; const made = `${to.root ? '' : lead}${to.name}.md`; return `${a}${plain === p && !/\s/.test(made) || a.endsWith('<') ? made : encodeURI(made)}${z}`; });
  for (const c of body.matchAll(CODE)) { out += rest(body.slice(at, c.index)) + c[0]; at = c.index + c[0].length; } return out + rest(body.slice(at));
}

// #keywords in the text and in the head of a note get another name. `same` tells whether a keyword is the one.
const asTag = s => s.trim().replace(/[^\p{L}\p{M}\p{N}/_-]+/gu, '-').replace(/^[-/]+|[-/]+$/g, '');
export function retag(body, tags, same, name) {
  const tag = asTag(name); let at = 0, out = ''; const rest = s => s.replace(/(^|[\s(])#([\p{L}][\p{L}\p{N}_/-]{1,40})/gmu, (m, a, t) => same(t) && tag ? `${a}#${tag}` : m);
  for (const c of body.matchAll(CODE)) { out += rest(body.slice(at, c.index)) + c[0]; at = c.index + c[0].length; } out += rest(body.slice(at));
  const list = String(tags ?? ''), open = /^\s*\[/.test(list), parts = list.replace(/^\s*\[|\]\s*$/g, '').split(/[,;]+/).map(t => t.trim()).filter(Boolean), next = [...new Map(parts.map(t => same(t.replace(/^[#"']+|["']+$/g, '')) ? name : t).map(t => [low(t), t])).values()].join(', ');
  return { body: out, tags: parts.some(t => same(t.replace(/^[#"']+|["']+$/g, ''))) ? open ? `[${next}]` : next : tags };
}
