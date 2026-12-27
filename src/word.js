// Reads a Word file (.docx) without any other program: it is a ZIP folder with XML files inside.
import { inflateRawSync } from 'node:zlib';
import { counted, fromContents } from './pages.js';

const bad = (code, message) => Object.assign(new Error(message), { code: 'file', kind: code });
const BROKEN = 'This Word file is damaged and cannot be read. Open it in Word, save a new copy, and add that one.';
const MOST = 150e6;

export function unzip(b) {
  let end = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65600); i--) if (b.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw bad('broken', BROKEN); const files = new Map(); let at = b.readUInt32LE(end + 16);
  for (let i = 0, n = b.readUInt16LE(end + 10); i < n; i++) {
    if (at + 46 > b.length || b.readUInt32LE(at) !== 0x02014b50) throw bad('broken', BROKEN);
    const flags = b.readUInt16LE(at + 8), way = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), full = b.readUInt32LE(at + 24), nl = b.readUInt16LE(at + 28), el = b.readUInt16LE(at + 30), cl = b.readUInt16LE(at + 32), head = b.readUInt32LE(at + 42);
    files.set(b.toString('utf8', at + 46, at + 46 + nl).replaceAll('\\', '/').replace(/^\//, ''), { flags, way, size, full, head }); at += 46 + nl + el + cl;
  }
  let sum = 0;
  return { names: [...files.keys()], text(name) {
    const f = files.get(name); if (!f) return undefined; if (f.flags & 1) throw bad('locked', 'This file is locked with a password. Save a copy without the password, and add that one.');
    if ((sum += f.full) > MOST) throw bad('big', 'This file is too big to read.'); if (f.head + 30 > b.length || b.readUInt32LE(f.head) !== 0x04034b50) throw bad('broken', BROKEN);
    const from = f.head + 30 + b.readUInt16LE(f.head + 26) + b.readUInt16LE(f.head + 28), raw = b.subarray(from, from + f.size);
    try { const v = f.way === 0 ? raw : f.way === 8 ? inflateRawSync(raw, { maxOutputLength: MOST }) : undefined; if (v) return v[0] === 0xff && v[1] === 0xfe ? new TextDecoder('utf-16le').decode(v) : new TextDecoder().decode(v); } catch (e) { if (e.code === 'ERR_BUFFER_TOO_LARGE') throw bad('big', 'This file is too big to read.'); }
    throw bad('broken', BROKEN);
  } };
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const chr = n => { try { return String.fromCodePoint(n); } catch { return ''; } };
const plain = s => s.includes('&') ? s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, x, d, e) => x ? chr(parseInt(x, 16)) : d ? chr(+d) : ENT[e] ?? m) : s;
// Names without their prefix: <w:p> is { n: 'p', a: {…}, c: [children and texts] }.
export function xml(text) {
  const root = { n: '', a: {}, c: [] }, stack = [root], re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<(\/?)([^\s/>]+)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>|([^<]+)/g; let m;
  while ((m = re.exec(text))) {
    const top = stack.at(-1); if (m[6] !== undefined) { top.c.push(plain(m[6])); continue; } if (m[1] !== undefined) { top.c.push(m[1]); continue; } if (!m[3]) continue;
    const n = m[3].slice(m[3].indexOf(':') + 1); if (m[2]) { if (stack.length > 1) stack.pop(); continue; }
    const a = {}; if (m[4]) for (const x of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[x[1].slice(x[1].indexOf(':') + 1)] = plain(x[2] ?? x[3]);
    const e = { n, a, c: [] }; top.c.push(e); if (!m[5]) { if (stack.length > 2000) throw bad('broken', BROKEN); stack.push(e); }
  }
  return root;
}
const kid = (e, n) => e?.c?.find(c => c.n === n), kids = (e, n) => e?.c ? e.c.filter(c => c.n === n) : [], val = (e, n) => kid(e, n)?.a.val;
const on = (e, n) => { const k = kid(e, n); return k ? !/^(0|false|off|none)$/i.test(k.a.val ?? '1') : undefined; };
const find = (e, n) => { for (const c of e?.c ?? []) { if (c.n === n) return c; if (c.c) { const f = find(c, n); if (f) return f; } } return undefined; };

const roman = n => { let s = ''; for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; };
const letter = n => String.fromCharCode(64 + ((n - 1) % 26 + 1)).repeat(Math.ceil(n / 26));
const count = (n, f) => f === 'lowerRoman' ? roman(n).toLowerCase() : f === 'upperRoman' ? roman(n) : f === 'lowerLetter' ? letter(n).toLowerCase() : f === 'upperLetter' ? letter(n) : f === 'decimalZero' ? String(n).padStart(2, '0') : f === 'none' ? '' : String(n);

export function readWord(buffer) {
  if (buffer.length > 8 && buffer.readUInt32BE(0) === 0xd0cf11e0) throw bad('old', 'This is an old Word file (.doc), or one with a password. Open it in Word, save it as .docx without a password, and add that one.');
  const zip = unzip(buffer), rels = t => new Map(kids(kid(xml(t ?? ''), 'Relationships'), 'Relationship').map(r => [r.a.Id, r.a])), main = [...rels(zip.text('_rels/.rels')).values()].find(r => /\/officeDocument$/.test(r.Type))?.Target.replace(/^\//, '') ?? 'word/document.xml';
  if (/^xl\//.test(main) || /^ppt\//.test(main)) throw bad('other', `This is ${/^xl/.test(main) ? 'an Excel' : 'a PowerPoint'} file. TideMind reads PDF files, Word files and web pages.`);
  const raw = zip.text(main); if (raw === undefined) throw bad('other', zip.names.includes('mimetype') || zip.names.includes('content.xml') ? 'This is not a Word file. Save it as .docx, and add that one.' : BROKEN);
  const dir = main.includes('/') ? main.slice(0, main.lastIndexOf('/') + 1) : '', link = rels(zip.text(`${dir}_rels/${main.slice(dir.length)}.rels`)), part = kind => [...link.values()].filter(r => r.Type?.endsWith('/' + kind)).map(r => { const t = r.Target.startsWith('/') ? r.Target.slice(1) : dir + r.Target; return zip.text(t); }).filter(Boolean).map(xml);
  const body = find(xml(raw), 'body'); if (!body) throw bad('broken', BROKEN);

  // Styles: a heading keeps its level through the styles it is based on.
  const styles = new Map(), sheet = kid(part('styles')[0], 'styles'); let base = Number(val(kid(kid(kid(sheet, 'docDefaults'), 'rPrDefault'), 'rPr'), 'sz')) || 20, usual;
  for (const s of kids(sheet, 'style')) { styles.set(s.a.styleId, { name: val(s, 'name') ?? '', on: val(s, 'basedOn'), p: kid(s, 'pPr'), r: kid(s, 'rPr') }); if (s.a.type === 'paragraph' && /^(1|true|on)$/.test(s.a.default ?? '')) usual = s.a.styleId; }
  const chain = id => { const out = []; for (let s = styles.get(id ?? usual); s && out.length < 12 && !out.includes(s); s = styles.get(s.on)) out.push(s); return out; };
  const known = new Map(), style = id => { if (known.has(id)) return known.get(id); const c = chain(id), out = { toc: c.some(s => /^toc \d/i.test(s.name)), code: c.some(s => /^(html preformatted|code)/i.test(s.name)) }; for (const s of c) { const h = /^heading (\d)/i.exec(s.name), o = Number(val(s.p, 'outlineLvl')); out.level ??= h ? +h[1] : /^title$/i.test(s.name) ? 1 : /^subtitle$/i.test(s.name) ? 2 : kid(s.p, 'outlineLvl') && o < 9 ? o + 1 : undefined; out.num ??= kid(s.p, 'numPr'); out.size ??= Number(val(s.r, 'sz')) || undefined; out.bold ??= on(s.r, 'b'); } known.set(id, out); return out; };

  // Lists: bullets and numbers, counted as Word shows them.
  const book = kid(part('numbering')[0], 'numbering'), abs = new Map(kids(book, 'abstractNum').map(a => [a.a.abstractNumId, a])), nums = new Map(kids(book, 'num').map(n => [n.a.numId, n])), counts = new Map();
  const mark = (id, lvl) => {
    const num = nums.get(id), key = val(num, 'abstractNumId'), a = abs.get(key); if (!a) return undefined; const level = l => kids(num, 'lvlOverride').map(o => o.a.ilvl === String(l) && kid(o, 'lvl')).find(Boolean) || kids(a, 'lvl').find(x => x.a.ilvl === String(l)), here = level(lvl), f = val(here, 'numFmt') ?? 'decimal'; if (f === 'bullet') return { m: '-' };
    const start = l => { const o = kids(num, 'lvlOverride').find(o => o.a.ilvl === String(l)), v = Number(val(o, 'startOverride') ?? val(level(l), 'start') ?? 1); return Number.isFinite(v) ? v : 1; }, own = kids(num, 'lvlOverride').some(o => kid(o, 'startOverride')) ? `n${id}` : `a${key}`, c = counts.get(own) ?? []; counts.set(own, c);
    c[lvl] = c[lvl] === undefined ? start(lvl) : c[lvl] + 1; c.length = lvl + 1; for (let i = 0; i < lvl; i++) c[i] ??= start(i);
    const text = (val(here, 'lvlText') ?? '%1.').replace(/%(\d)/g, (_, d) => count(c[d - 1] ?? 1, on(here, 'isLgl') ? 'decimal' : val(level(d - 1), 'numFmt') ?? 'decimal')).trim(); return { m: /^\d+[.)]$/.test(text) ? text : '-', label: /^\d+[.)]$/.test(text) ? undefined : text };
  };

  const notes = new Map(); for (const kind of ['footnotes', 'endnotes']) for (const n of kids(kid(part(kind)[0], kind), kind.slice(0, -1))) if (!n.a.type || n.a.type === 'normal') notes.set(kind[0] + n.a.id, n);
  const cited = [], seen = { pictures: 0, page: 0, hints: /<w:lastRenderedPageBreak\b/.test(raw), section: 0 };
  // A section says itself how it starts, mostly on a new page. Word does not always write a mark there.
  const sects = [...raw.matchAll(/<w:sectPr\b(?:[^>]*\/>|[\s\S]*?<\/w:sectPr>)/g)].map(m => m[0]), turns = sects.map(s => !/<w:type\b[^>]*w:val="(?:continuous|nextColumn)"/.test(s));
  // It can also start its page numbers again, or use Roman ones.
  const numbers = sects.map(s => { const n = /<w:pgNumType\b[^>]*>/.exec(s)?.[0] ?? '', a = /w:start="(\d+)"/.exec(n)?.[1]; return { start: a && +a, odd: /w:fmt="(?!decimal")/.test(n) }; }), contents = [];
  const paged = () => { const s = seen.section, now = numbers[s]; seen.said = now?.start !== undefined && seen.last !== s ? now.start : (seen.said ?? 0) + 1; seen.last = s; return { k: 'page', n: ++seen.page, p: now?.odd || !seen.said ? undefined : seen.said }; };
  // The text of a paragraph. Text boxes come after it, because they float over the page.
  function text(p, extra) {
    let out = '', big = 0, bold = 0, all = 0, page = 0, cross = 0; const field = [];
    const go = (e, r) => { for (const c of e.c) {
      if (typeof c === 'string') continue;
      switch (c.n) {
        case 'pPr': case 'rPr': case 'del': case 'moveFrom': case 'instrText': case 'delText': case 'sdtPr': case 'commentReference': case 'annotationRef': case 'rt': case 'Fallback': break;
        case 'r': { const pr = kid(c, 'rPr'); if (on(pr, 'vanish')) break; go(c, pr ?? {}); break; }
        case 't': { const t = c.c.join(''); if (!t) break; const s = Number(val(r, 'sz')) || 0, own = r?.c ? on(r, 'b') : undefined, by = r?.c && val(r, 'rStyle') ? style(val(r, 'rStyle')) : {}; const n = t.trim().length; all += n; if (own ?? by.bold) bold += n; else if (own === false) bold -= n; big += (s || by.size || 0) * n; out += r?.c && (on(r, 'strike') || on(r, 'dstrike')) && t.trim() ? `\u0001${t}\u0002` : t; break; }
        case 'tab': case 'ptab': out += '\t'; break; case 'noBreakHyphen': out += '-'; break; case 'softHyphen': break;
        case 'br': case 'cr': if (c.a.type === 'page') cross++; else out += '\n'; break;
        case 'lastRenderedPageBreak': if (!out.trim()) page++; else { page++; if (seen.split) out += `\u0003`; } break;
        case 'sym': { const v = parseInt(c.a.char ?? '', 16); out += /wingdings|symbol/i.test(c.a.font ?? '') ? { 0xf0fc: '✓', 0xf0fb: '✗', 0xf0a8: '☐', 0xf0fe: '☒', 0xf0b7: '•', 0xf0e0: '→', 0xf0b0: '°', 0xf0b1: '±', 0xf0b4: '×', 0xf06d: 'µ' }[v] ?? '' : v ? chr(v) : ''; break; }
        case 'footnoteReference': case 'endnoteReference': { const k = c.n[0] + c.a.id; if (notes.has(k)) { if (!cited.includes(k)) cited.push(k); out += ` (note ${cited.indexOf(k) + 1})`; } break; }
        case 'docPr': seen.pictures++; if (c.a.descr && !/generated/i.test(c.a.descr)) extra.push({ k: 'note', t: `Picture: ${c.a.descr.replace(/\s+/g, ' ').slice(0, 300)}` }); break;
        case 'txbxContent': extra.push(...read(c)); break;
        case 'hyperlink': { const was = out; go(c, r); const to = link.get(c.a.id)?.Target, said = out.slice(was.length); if (/^https?:/i.test(to ?? '') && said.trim() && !said.includes(to.replace(/^https?:\/\/|\/$/g, ''))) out += ` (${to})`; break; }
        default: go(c, r);
      }
    } };
    go(p, undefined); return { out: out.replace(/\u0002\u0001/g, ''), size: all ? big / all : 0, bold: all > 0 && bold >= all * .95, plainBold: bold <= -all * .5, page, cross };
  }
  function read(box, inTable) {
    const out = [];
    for (const e of box.c) {
      if (e.n === 'p') {
        const pr = kid(e, 'pPr'), st = style(val(pr, 'pStyle')), extra = []; seen.split = !inTable; const owed = !inTable && seen.owed; if (owed) seen.owed = false; const t = text(e, extra), num = kid(pr, 'numPr') ?? st.num; if (on(kid(pr, 'rPr'), 'del')) t.gone = true;
        const lvl = Number(val(num, 'ilvl') ?? 0), id = val(num, 'numId') ?? val(st.num, 'numId'), has = !!t.out.replace(/[\u0001-\u0003\s]/g, ''), at = has && num && id && id !== '0' ? mark(id, lvl) : undefined;
        const parts = t.out.split('\u0003'); let rest = t.page - (parts.length - 1); if (inTable) seen.row = Math.max(seen.row ?? 0, t.page); else {
          if (owed && !(rest > 0)) { if (has || extra.length) rest = 1; else seen.owed = true; }
          for (; rest > 0; rest--) out.push(paged());
        }
        if (!inTable && kid(pr, 'sectPr')) seen.owe = turns[++seen.section] ?? true;
        if (st.toc) { const c = /^(.*[^\s.…])\s*(?:\t|\.{2,}|…)[\s.…]*(\d{1,4})$/s.exec(t.out.replace(/[\u0001-\u0003]/g, '').trim()); if (c && contents.length < 3000) contents.push({ t: c[1], n: +c[2] }); continue; }
        let begun = false; parts.forEach((s, i) => {
          if (i) out.push(paged());
          const clean = s.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\t+/g, inTable ? ' ' : '  ').replace(/ {3,}/g, '  ').trim(), bare = clean.replace(/[\u0001\u0002]/g, ''); if (!bare.trim()) return;
          // The rest of a list item on the next page does not get the number again.
          const later = begun; begun = true; const show = (at?.label && !later ? at.label + ' ' : '') + clean, size = t.size || st.size || base, own = Number(val(pr, 'outlineLvl')), level = kid(pr, 'outlineLvl') && own < 9 ? own + 1 : st.level;
          // Many people never use heading styles. They make a short line bold or bigger.
          const looks = !inTable && !at && parts.length === 1 && bare.length <= 100 && !/[.,;:!?]$/.test(bare) && !bare.includes('\n') && /\p{L}/u.test(bare), strong = t.bold || st.bold && !t.plainBold;
          if (level && !inTable && !i) out.push({ k: 'h', n: level, t: (at && !at.label && at.m !== '-' ? at.m + ' ' : '') + show });
          else if (at && !later) out.push({ k: 'li', d: Math.min(lvl, 5), m: at.m, t: show });
          else if (looks && (size >= base * 1.25 || strong)) out.push({ k: 'h', n: size >= base * 1.7 ? 1 : size >= base * 1.25 ? 2 : 3, t: show, guess: true });
          else out.push({ k: 'p', t: show });
        });
        out.push(...extra); if (seen.owe) { seen.owed = true; seen.owe = false; }
      } else if (e.n === 'tbl') { if (!inTable && seen.owed) { seen.owed = false; if (!marked(rowsOf(e)[0])) out.push(paged()); } out.push(...grid(e, inTable)); }
      else if (['sdt', 'sdtContent', 'ins', 'moveTo', 'customXml', 'smartTag', 'AlternateContent', 'Choice'].includes(e.n)) out.push(...read(e, inTable));
    }
    return out;
  }
  const marked = e => !!e && (e.n === 'lastRenderedPageBreak' || !!e.c?.some(marked));
  const rowsOf = t => t.c.flatMap(c => c.n === 'tr' ? [c] : ['sdt', 'sdtContent', 'ins', 'customXml'].includes(c.n) ? rowsOf(c) : []), cellsOf = r => r.c.flatMap(c => c.n === 'tc' ? [c] : ['sdt', 'sdtContent', 'ins', 'customXml'].includes(c.n) ? cellsOf(c) : []);
  const flat = list => list.filter(b => b.k !== 'page').map(b => b.k === 'table' ? b.rows.map(r => r.filter(Boolean).join(', ')).join('\n') : b.k === 'li' ? `${/^\d/.test(b.m) ? b.m : '•'} ${b.t}` : b.t).filter(Boolean).join('\n');
  function grid(t, inTable) {
    const out = []; let rows = [], above = []; const push = () => { if (rows.length) out.push(rows.length === 1 && rows[0].filter(Boolean).length === 1 ? { k: 'p', t: rows[0].find(Boolean) } : { k: 'table', rows }); };
    for (const r of rowsOf(t)) {
      if (kid(kid(r, 'trPr'), 'del')) continue; const row = [], now = [], was = seen.row; seen.row = 0; for (let i = Number(val(kid(r, 'trPr'), 'gridBefore')) || 0; i > 0 && i < 60; i--) row.push('');
      for (const c of cellsOf(r)) {
        const pr = kid(c, 'tcPr'), wide = Math.min(60, Math.max(1, Number(val(pr, 'gridSpan')) || 1)), m = kid(pr, 'vMerge'), s = flat(read(c, true)), i = row.length;
        // A cell over several rows repeats its text, so that every row can be understood alone.
        const v = m && m.a.val !== 'restart' ? above[i] ?? s : s; if (m) now[i] = v; row.push(v); for (let k = 1; k < wide; k++) row.push('');
      }
      const cross = seen.row; seen.row = was; if (cross && inTable) seen.row = Math.max(seen.row ?? 0, cross);
      if (cross && !inTable) { const head = rows[0]; push(); for (let i = 0; i < cross; i++) out.push(paged()); rows = head && kid(kid(rowsOf(t)[0], 'trPr'), 'tblHeader') ? [head] : []; }
      above = now; rows.push(row);
    }
    push(); return out;
  }
  const first = paged(); let blocks = read(body); const more = [];
  for (const [i, k] of cited.entries()) more.push({ k: 'li', d: 0, m: '-', t: `(note ${i + 1}) ${flat(read(notes.get(k), true)).replace(/\n/g, ' ')}` });
  const edge = new Set(); for (const kind of ['header', 'footer']) for (const p of part(kind)) { const s = flat(read(kid(p, kind === 'header' ? 'hdr' : 'ftr') ?? { c: [] }, true)).replace(/\s*\n\s*/g, ', ').trim(); if (/\p{L}{3}/u.test(s) && !/^(page|seite)?\s*\d*\s*(of|von|\/)?\s*\d*$/i.test(s)) edge.add(s); }
  if (more.length) blocks.push({ k: 'h', n: 2, t: 'Notes' }, ...more); if (edge.size) blocks.push({ k: 'p', t: `At the top or bottom of the pages: ${[...edge].join('; ')}` });
  // Struck-out text stays visible as struck out.
  const strike = s => s.replace(/\u0001/g, '~~').replace(/\u0002/g, '~~'); blocks = blocks.map(b => b.k === 'table' ? { ...b, rows: b.rows.map(r => r.map(strike)) } : b.t === undefined ? b : { ...b, t: strike(b.t) });
  // Guessed headings only help when they are few.
  const guess = blocks.filter(b => b.guess).length; if (guess > 3 && guess > blocks.filter(b => b.k === 'p').length * 1.5) blocks = blocks.map(b => b.guess && b.n === 3 ? { k: 'p', t: b.t } : b);
  // Word remembers where its pages started when it last saved the file. Other programs do not write that down.
  // The table of contents knows better, also in a file from another program.
  if (seen.hints) blocks.unshift(first); else blocks = blocks.filter(b => b.k !== 'page'); const said = Number(/<Pages>(\d+)<\/Pages>/.exec(zip.text('docProps/app.xml') ?? '')?.[1]); const listed = fromContents(blocks, contents), pages = seen.hints ? Math.max(seen.page, listed && said || 0) : listed && said || undefined;
  return { kind: 'Word', blocks: listed ?? (seen.hints ? counted(blocks).blocks : blocks), pages, by: listed ? 'contents' : undefined, off: !listed && seen.hints && said > seen.page ? said - seen.page : undefined, pictures: seen.pictures };
}
