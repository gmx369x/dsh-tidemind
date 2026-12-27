// Reads a PDF with Mozilla's PDF.js. Pages that are only pictures go to `see`, which reads the letters in them.
import { RTL, blocksOf, linesOf } from './layout.js';
import { front, printed, settle } from './pages.js';

const bad = (kind, message) => Object.assign(new Error(message), { code: 'file', kind });
const FORMS = /[\ufb00-\ufb06\ufb1d-\ufdff\ufe70-\ufefc]/g, MOST = 2000, ODD = /[\ufffd\ue000-\uf8ff\u0000-\u0008\u000e-\u001f]/g;
let lib; const load = async () => { if (!lib) { lib = await import('../lib/pdfjs/pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = new URL('../lib/pdfjs/pdf.worker.min.mjs', import.meta.url).href; } return lib; };
const times = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const spot = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const len = t => t.replace(/\s/g, '').length;

// Drawn lines, and how much of the page is a picture.
function drawing(ops, OPS, base, area) {
  const h = [], v = [], stack = []; let m = base, seen = 0, count = 0;
  const seg = (x0, y0, x1, y1) => { [x0, y0] = spot(m, x0, y0); [x1, y1] = spot(m, x1, y1); if (Math.abs(y1 - y0) < 1.5 && Math.abs(x1 - x0) > 3) h.push({ y: (y0 + y1) / 2, x0: Math.min(x0, x1), x1: Math.max(x0, x1) }); else if (Math.abs(x1 - x0) < 1.5 && Math.abs(y1 - y0) > 3) v.push({ x: (x0 + x1) / 2, y0: Math.min(y0, y1), y1: Math.max(y0, y1) }); };
  const line = [OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke], fill = [OPS.fill, OPS.eoFill, ...line.slice(2)], pics = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat, OPS.paintImageMaskXObjectGroup, OPS.paintInlineImageXObjectGroup];
  ops.fnArray.forEach((f, i) => {
    const a = ops.argsArray[i];
    if (f === OPS.save) stack.push(m); else if (f === OPS.restore) m = stack.pop() ?? base; else if (f === OPS.transform) m = times(m, a);
    else if (f === OPS.paintFormXObjectBegin) { stack.push(m); if (a?.[0]) m = times(m, a[0]); } else if (f === OPS.paintFormXObjectEnd) m = stack.pop() ?? base;
    else if (pics.includes(f)) { const p = [spot(m, 0, 0), spot(m, 1, 0), spot(m, 0, 1), spot(m, 1, 1)], w = Math.max(...p.map(q => q[0])) - Math.min(...p.map(q => q[0])), t = Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1])); seen += Math.min(1, w * t / area); }
    else if (f === OPS.constructPath) {
      count++; const d = a?.[1]?.[0]; if (!d || h.length + v.length > 20000) return; const n = Array.isArray(d) ? d : d.length === undefined ? Object.values(d) : d, stroke = line.includes(a[0]), filled = fill.includes(a[0]); let x = 0, y = 0, sx = 0, sy = 0, box = [], curved = false;
      const shape = () => { if (!curved && box.length > 2 && box.length < 7 && !stroke && filled) { const [ax, ay] = [Math.min(...box.map(p => p[0])), Math.min(...box.map(p => p[1]))], [bx, by] = [Math.max(...box.map(p => p[0])), Math.max(...box.map(p => p[1]))], k = Math.hypot(m[0], m[1]) || 1; if ((by - ay) * k < 2.5 && (bx - ax) * k > 5) seg(ax, (ay + by) / 2, bx, (ay + by) / 2); else if ((bx - ax) * k < 2.5 && (by - ay) * k > 3) seg((ax + bx) / 2, ay, (ax + bx) / 2, by); } box = []; curved = false; };
      for (let k = 0; k < n.length;) { const o = n[k++]; if (o === 0) { shape(); [x, y] = [sx, sy] = [n[k], n[k + 1]]; box.push([x, y]); k += 2; } else if (o === 1) { const p = [n[k], n[k + 1]]; k += 2; if (stroke) seg(x, y, ...p); [x, y] = p; box.push(p); } else if (o === 2) { k += 4; [x, y] = [n[k], n[k + 1]]; k += 2; curved = true; } else if (o === 3) { k += 2; [x, y] = [n[k], n[k + 1]]; k += 2; curved = true; } else if (o === 4) { if (stroke) seg(x, y, sx, sy); [x, y] = [sx, sy]; } else break; }
      shape();
    }
  });
  return { rules: { h, v }, seen, count };
}

async function pageOf(doc, n, OPS) {
  const page = await doc.getPage(n), view = page.getViewport({ scale: 1 }), T = view.transform, text = await page.getTextContent({ includeMarkedContent: true });
  let ops; try { ops = await page.getOperatorList(); } catch { ops = { fnArray: [], argsArray: [] }; } const d = drawing(ops, OPS, T, view.width * view.height), bold = new Map(), items = [], aside = [], byId = new Map(), open = [];
  const strong = f => { if (!bold.has(f)) { let name = ''; try { name = page.commonObjs.get(f)?.name ?? ''; } catch {} bold.set(f, /bold|black|heavy|semibold|demi/i.test(name) && !/^\w+\+?symbol/i.test(name)); } return bold.get(f); };
  for (const i of text.items) {
    if (i.type) { if (i.type.startsWith('begin')) open.push({ id: i.id, off: i.tag === 'Artifact' }); else if (i.type === 'endMarkedContent') open.pop(); continue; }
    const id = open.findLast(o => o.id)?.id, off = open.some(o => o.off); if (id) { const b = byId.get(id) ?? { s: '', h: 0 }; b.s += i.str + (i.hasEOL ? '\n' : ''); byId.set(id, b); }
    if (!i.str.trim() || /^[\s.\u2026·_]*(?:\.\s?){3}[\s.\u2026·_]*$/.test(i.str)) continue; const m = times(T, i.transform), h = Math.hypot(m[2], m[3]) || i.height, k = Math.hypot(i.transform[0], i.transform[1]) || 1, w = i.width * Math.hypot(T[0], T[1]), o = { s: i.str.replace(FORMS, c => c.normalize('NFKC')).replace(/(?:\s?\.){5,}\s*$/, ''), x: m[4], y: m[5], w, h: Math.round(h * 10) / 10, bold: strong(i.fontName), off, id };
    if (id) { const b = byId.get(id); b.h = Math.max(b.h, o.h); b.bold = (b.bold ?? true) && o.bold; } if (Math.abs(m[1]) > Math.abs(m[0]) * .15 || m[0] < 0 || !k) { aside.push(i.str.trim()); continue; }
    // Some programs make bold letters by printing them twice.
    if (items.slice(-40).some(q => q.s === o.s && Math.abs(q.x - o.x) < 1.2 && Math.abs(q.y - o.y) < 1.2)) continue; items.push(o);
  }
  let tree; try { tree = await page.getStructTree(); } catch {} const all = items.map(i => i.s).join('') + aside.join(''), size = len(all), odd = (all.match(ODD) ?? []).length;
  const poor = odd > size * .3 && size > 0 || size < 25 && (d.seen > .15 || d.count > 150) || size < 120 && d.seen > .6; page.cleanup();
  return { n, w: view.width, h: view.height, items, aside, rules: d.rules, tree, byId, size, poor, pics: d.seen > .02 };
}

// A page lies a little crooked in the scanner. The lines of text tell how much, and everything is turned back.
function straight(p, r, k) {
  const tilt = r.lines.filter(l => l.words.length > 3).map(({ words }) => { const x = words.map(w => w.x + w.w / 2), y = words.map(w => w.y + w.h / 2), mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length; return x.reduce((n, v, i) => n + (v - mx) * (y[i] - my), 0) / x.reduce((n, v) => n + (v - mx) ** 2, 0); }).filter(Number.isFinite), s = tilt.length > 2 ? middleOf(tilt) : 0, X = (x, y) => (x + y * s) * k, Y = (x, y) => (y - x * s) * k, cut = f => (r.rules ?? []).filter(l => l[0] === f);
  p.rules = { h: cut(0).map(([, y, a, b]) => ({ y: Y((a + b) / 2, y), x0: X(a, y), x1: X(b, y) })), v: cut(1).map(([, x, a, b]) => ({ x: X(x, (a + b) / 2), y0: Y(x, a), y1: Y(x, b) })) };
  p.items = r.lines.flatMap(l => { const h = Math.max(...l.words.map(w => w.h)) * k * .95, y = middleOf(l.words.map(w => Y(w.x + w.w / 2, w.y + w.h))); return l.words.map(w => ({ s: w.s, x: X(w.x, w.y), y, w: w.w * k, h: Math.round(h * 2) / 2 })); });
}

// PDFs made by Word or a browser often say themselves what is a heading, a table or a list.
const tidy = s => s.replace(/(\p{L})[-\u00ad]\n(?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ').trim();
function tagged(p, body, shape) {
  const used = new Set(), text = e => e.type === 'content' ? (used.add(e.id), p.byId.get(e.id)?.s ?? '') : (e.children ?? []).map(text).reduce((a, b) => a + (a && b && !/\s$/.test(a) && !/^\s/.test(b) && ['P', 'Div', 'LI', 'LBody', 'TR'].includes(e.children?.[0]?.role) ? ' ' : '') + b, ''), ids = e => e.type === 'content' ? [e.id] : (e.children ?? []).flatMap(ids), out = [], role = e => String(e.role ?? '').replace(/^\//, '');
  const block = /^(H\d?|P|Table|L|LI|Div|Sect|Part|Art|Document|BlockQuote|TOC|TOCI|Index|Figure|Caption|Note|Aside|Title|DocumentFragment)$/, holds = e => (e.children ?? []).some(c => block.test(role(c)) || holds(c));
  const rows = e => (e.children ?? []).flatMap(c => role(c) === 'TR' ? [c] : ['THead', 'TBody', 'TFoot', 'NonStruct', 'Div', 'Sect'].includes(role(c)) ? rows(c) : []), cells = e => (e.children ?? []).flatMap(c => /^T[HD]$/.test(role(c)) ? [c] : c.children ? cells(c) : []);
  const plain = e => { const t = tidy(text(e)); if (!t) return; const b = ids(e).map(i => p.byId.get(i)).filter(b => b?.h), h = Math.max(0, ...b.map(x => x.h)); out.push(h >= body * 1.25 && t.length < 120 ? { k: 'h', n: h >= body * 1.7 ? 1 : 2, t } : { k: 'p', t }); };
  const list = (e, d) => { for (const c of e.children ?? []) { const r = role(c); if (r === 'L') list(c, d + 1); else if (r === 'LI') { let m = '-', s = ''; const inner = [], go = x => { for (const y of x.children ?? []) { const q = role(y); if (q === 'Lbl') { const l = tidy(text(y)); if (/^\d+[.)]$/.test(l)) m = l; else if (/[\p{L}\p{N}]/u.test(l) && !/^o$/.test(l)) s += l + ' '; } else if (q === 'L') inner.push(y); else if (y.type === 'content') s += ' ' + text(y); else if (holds(y) || q === 'LBody') go(y); else s += ' ' + text(y); } }; go(c); s = tidy(s); const own = m === '-' && /^(?:([•▪◦●○■·\uf0b7-])|(\d{1,2}[.)]))\s+/.exec(s); if (own) { if (own[2]) m = own[2]; s = s.slice(own[0].length); } if (s) out.push({ k: 'li', d, m, t: s }); inner.forEach(x => list(x, d + 1)); } else if (r !== 'Caption') list(c, d); else plain(c); } };
  const walk = e => {
    const r = role(e), h = /^H(\d)?$/.exec(r); if (e.type === 'content') return plain(e); if (r === 'TOC' || r === 'Artifact') { text(e); return; }
    if (h || r === 'Title') { const t = tidy(text(e)); if (t) out.push({ k: 'h', n: h ? +(h[1] ?? 2) : 1, t }); return; }
    if (r === 'Table') { const t = rows(e).map(x => cells(x).map(c => tidy(text(c)))).filter(x => x.length); text(e); const wide = Math.max(0, ...t.map(x => x.length));
      // The marks leave out empty cells and do not tell of merged ones. Then the place on the page decides, or a number would slip into the wrong column.
      if (t.length > 1 && wide > 1 && t.some(x => x.length !== wide)) { const mine = new Set(ids(e)), seen = shape(p.items.filter(i => mine.has(i.id))); if (seen.length === 1 && seen[0].k === 'table' && seen[0].rows[0].length >= wide) { out.push(seen[0]); return; } out.push({ k: 'table', rows: placed(p, rows(e).map(cells).filter(x => x.length), wide, ids, c => tidy(text(c))) }); return; }
      if (t.length > 1 && wide > 1) out.push({ k: 'table', rows: t }); else for (const x of t) if (x.some(Boolean)) out.push({ k: 'p', t: x.filter(Boolean).join('  ') }); return; }
    if (r === 'L') return list(e, 0); if (r === 'Figure') { const t = tidy(text(e)); if (t) out.push({ k: 'p', t }); if (e.alt && !/^(picture|image|figure|graphic)?\s*\d*$/i.test(e.alt.trim()) && !/generated/i.test(e.alt)) out.push({ k: 'note', t: `Picture: ${e.alt.slice(0, 300)}` }); return; }
    if (holds(e)) { let run = []; const flush = () => { if (run.length) plain({ children: run }); run = []; }; for (const c of e.children) if (c.type === 'content' || !block.test(role(c)) && !holds(c)) run.push(c); else { flush(); walk(c); } flush(); } else plain(e);
  };
  walk(p.tree); let have = 0; for (const id of used) have += len(p.byId.get(id)?.s ?? ''); const all = p.items.reduce((n, i) => n + (i.off ? 0 : len(i.s)), 0) + len(p.aside.join('')); return { out, good: have >= all * .93 };
}
// Each cell goes to the column it stands under.
function placed(p, rows, wide, ids, say) {
  const at = c => { const mine = new Set(ids(c)), l = p.items.filter(i => mine.has(i.id)); return l.length ? [Math.min(...l.map(i => i.x)), Math.max(...l.map(i => i.x + i.w))] : undefined; }, full = rows.filter(r => r.length === wide).map(r => r.map(at)), cols = Array.from({ length: wide }, (_, c) => { const l = full.map(r => r[c]).filter(Boolean); return l.length ? [Math.min(...l.map(v => v[0])), Math.max(...l.map(v => v[1]))] : undefined; });
  return rows.map(r => { if (r.length === wide) return r.map(say); const out = new Array(wide).fill(''); let from = 0; for (const c of r) { const s = say(c), v = at(c); if (!v) continue; let best = from, top = -Infinity; cols.forEach((k, i) => { if (!k || i < from) return; const both = Math.min(k[1], v[1]) - Math.max(k[0], v[0]); if (both > top) { top = both; best = i; } }); best = Math.min(best, wide - 1); out[best] = out[best] ? `${out[best]} ${s}` : s; from = Math.min(best + 1, wide - 1); } return out; });
}
const structured = t => t && (t.children ?? []).some(c => /^(H\d?|Table|L)$/.test(c.role ?? '') || structured(c));

// The same line at the top or bottom of several pages stays only once. Page numbers go.
function edges(pages) {
  const seen = new Map(), gone = new Set(); const of = p => { const l = linesOf(p.items, 99); return [...l.slice(0, 3).filter(x => x.y < p.h * .12), ...l.slice(-3).filter(x => x.y > p.h * .88)].map(x => ({ y: x.y, s: x.parts[0].s, items: p.items.filter(i => Math.abs(i.y - x.y) < x.h * .5) })); };
  const list = pages.filter(p => !p.poor).map(p => [p, of(p)]); for (const [p, l] of list) for (const e of l) { e.key = `${e.s.replace(/\d+/g, '#')}|${e.y < p.h / 2}`; seen.set(e.key, [...(seen.get(e.key) ?? []), { ...e, p: p.n }]); }
  const number = /^\W*(?:(?:page|seite|p\.?)\s*)?\d{1,4}\W*(?:(?:of|von|\/|\|)\s*\d{1,4})?\W*$/i; for (const [, l] of list) for (const e of l) { const same = seen.get(e.key).filter(o => Math.abs(o.y - e.y) < 4); if (number.test(e.s) || same.length > 1 && same.length >= pages.length * .3 && same[0].items[0] !== e.items[0]) e.items.forEach(i => gone.add(i)); }
  for (const p of pages) p.items = p.items.filter(i => !gone.has(i));
}

// The numbers that stand alone at the top or bottom of a page.
const ALONE = /^\W*(?:(?:page|seite|p\.?)\s*)?(\d{1,4})\W*(?:(?:of|von|\/|\|)\s*\d{1,4})?\W*$/i;
const standing = p => { const l = linesOf(p.items, 99); return [...l.slice(0, 3).filter(x => x.y < p.h * .12), ...l.slice(-3).filter(x => x.y > p.h * .88)].flatMap(x => x.parts.map(q => ALONE.exec(q.s.trim())?.[1])).filter(Boolean).map(Number); };

export async function readPdf(data, { see, step = () => {}, marks = true } = {}) {
  const { getDocument, OPS } = await load(), at = new URL('../lib/pdfjs/cmaps/', import.meta.url); let doc;
  try { doc = await getDocument({ data: new Uint8Array(data), cMapUrl: at.protocol === 'file:' ? decodeURIComponent(at.pathname).replace(/^\/(?=\w:)/, '') : at.href, cMapPacked: true, fontExtraProperties: true, useSystemFonts: false, disableFontFace: true, verbosity: 0 }).promise; } catch (e) { if (e?.name === 'PasswordException') throw bad('locked', 'This PDF is locked with a password. Save a copy without the password, and add that one.'); throw bad('broken', 'This PDF is damaged and cannot be read. Open it in your PDF program, save or print it as a new PDF, and add that one.'); }
  try {
    const total = doc.numPages, pages = [], lost = []; if (total > MOST) throw bad('big', `This PDF has ${total} pages. TideMind reads up to ${MOST}. Split it into smaller files first.`);
    for (let n = 1; n <= total; n++) { step(n, total, 'read'); try { pages.push(await pageOf(doc, n, OPS)); } catch { lost.push(n); pages.push({ n, w: 1, h: 1, items: [], aside: [], rules: { h: [], v: [] }, byId: new Map(), size: 0, lost: true }); } }
    const pictures = pages.filter(p => p.poor), result = pictures.length && see ? await see(pictures.map(p => p.n), (i, all) => step(i, all, 'see')) : undefined, read = [], blind = [], why = result?.error;
    for (const p of pictures) { const r = result?.pages?.get(p.n), sum = (r?.lines ?? []).map(l => l.words.map(w => w.s).join('')).join(''); if (sum.length > 3) { read.push(p.n); p.scan = true; const k = p.w / r.w; p.part = r.part; straight(p, r, k); p.aside = []; p.tree = undefined; } else if (p.size < 25 || (p.items.map(i => i.s).join('').match(ODD) ?? []).length > p.size * .3) { blind.push(p.n); p.items = []; p.aside = []; p.tree = undefined; } }
    const sizes = new Map(); for (const p of pages) for (const i of p.items) { const s = Math.round(i.h * 2) / 2; sizes.set(s, (sizes.get(s) ?? 0) + i.s.length); } const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
    // The file can name its pages itself. If not, the printed numbers decide, and else the pages are counted.
    const named = await doc.getPageLabels().catch(() => null), own = named && settle(named.map(l => /^\d{1,5}$/.test(l) ? +l : null)), nums = own ?? printed(pages.map(standing)), call = n => !nums ? n : nums[n - 1] ?? `${n} at the front`, without = nums ? nums.filter(n => n === null).length : 0;
    edges(pages); const scan = read.length > pages.length / 2, big = new Map(); for (const p of pages) for (const l of linesOf(p.items)) { const s = Math.round(l.h * 2) / 2, t = l.parts.map(q => q.s).join(' '); if (s >= body * (p.scan ? 1.25 : 1.15) && t.length <= 150) big.set(s, (big.get(s) ?? 0) + 1); }
    const levels = []; for (const s of [...big.keys()].sort((a, b) => b - a)) if (!levels.length || levels.at(-1) - s > (scan ? body * .4 : .6)) levels.push(s); if (levels.length > 4) levels.length = 4;
    const tags = marks && pages.some(p => structured(p.tree)), blocks = [], right = [];
    for (const p of pages) {
      const shape = items => blocksOf(items, p.rules, { body, levels, scan: p.scan }), back = (p.items.map(i => i.s).join('').match(RTL) ?? []).length; if (back >= 20) right.push(p.n);
      let list; if (tags && p.tree && !p.scan && !back) { const t = tagged(p, body, shape); if (t.good) list = t.out; } list ??= [...shape(p.items), ...(p.aside.length ? [{ k: 'p', t: p.aside.join(' ') }] : [])];
      // A table that goes on from the page before gets its first row again.
      const before = blocks.at(-1); if (before?.k === 'table' && list[0]?.k === 'table' && before.rows[0].length === list[0].rows[0].length && before.rows[0].join('|') !== list[0].rows[0].join('|') && before.rows[0].every(c => c && !/^[\d.,\s%-]+$/.test(c))) list[0] = { k: 'table', rows: [before.rows[0], ...list[0].rows] };
      const n = nums ? nums[p.n - 1] : p.n; if (n !== null) blocks.push({ k: 'page', n }); else if (p.n === 1) blocks.push(...front(without)); if (p.scan) blocks.push({ k: 'note', t: `Read from a picture. Check numbers in the original.${p.part ? ' Some parts of this page could not be read.' : ''}` }); else if (blind.includes(p.n)) blocks.push({ k: 'note', t: 'This page is a picture. Its text could not be read.' }); else if (p.lost) blocks.push({ k: 'note', t: 'This page is damaged and could not be read.' }); blocks.push(...list);
    }
    return { kind: 'PDF', blocks, pages: total, by: nums ? 'printed' : undefined, right: right.map(call), read: read.map(call), blind: blind.map(call), part: pages.filter(p => p.part).map(p => call(p.n)), lost: lost.map(call), why, pictures: pages.filter(p => p.pics && !p.poor).length };
  } finally { await doc.loadingTask?.destroy?.().catch(() => {}); }
}
const middleOf = l => [...l].sort((a, b) => a - b)[l.length >> 1];
