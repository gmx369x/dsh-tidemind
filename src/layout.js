// Finds headings, tables, lists and paragraphs from where the letters stand on a page.
// A piece of text is { s, x, y, w, h, bold, rtl }: x and w across, y the line it stands on (from the top), h the size of the letters.
const BULLET = /^(?:[•▪▫◦‣●○■□➢➤✓✔·*\uf0b7\uf0a7\uf0d8\u2013\u2014-])(?=\s|$)/, NUMBER = /^(?:\d{1,2}(?:\.\d{1,2}){0,3}[.)]|\(?(?:\d{1,2}|[a-z]|[ivx]{1,4})\))(?=\s|$)/i, ONLY = /^(?:[•▪▫◦‣●○■□➢➤✓✔·*\uf0b7\uf0a7\uf0d8\u2013\u2014-]|\(?(?:\d{1,2}|[a-z]|[ivx]{1,4})[.)])$/i;
const middle = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };
export const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g;

// Pieces of one line, put together. A wide gap starts a new part: a cell of a table, or another column.
function parts(items, gap) {
  const back = items.reduce((n, i) => n + (i.s.match(RTL)?.length ?? 0), 0) > items.reduce((n, i) => n + i.s.length, 0) / 2; items.sort((a, b) => a.x - b.x); const out = [];
  for (const i of items) { const p = out.at(-1), d = p ? i.x - p.x1 : 0; if (p && d < Math.max(i.h, p.h) * gap) { p.list.push([i, d > Math.min(i.h, p.h) * .16]); p.x1 = Math.max(p.x1, i.x + i.w); p.h = Math.max(p.h, i.h); } else out.push({ x: i.x, x1: i.x + i.w, h: i.h, list: [[i, false]] }); }
  for (const p of out) { const l = back ? p.list.toReversed().map(([i], k, a) => [i, k > 0 && a[k - 1][1]]) : p.list; p.s = l.reduce((t, [i, space]) => t + (space && !/\s$/.test(t) && !/^\s/.test(i.s) ? ' ' : '') + i.s, '').replace(/\s+/g, ' ').trim(); const n = l.reduce((t, [i]) => t + i.s.trim().length, 0); p.bold = n > 0 && l.reduce((t, [i]) => t + (i.bold ? i.s.trim().length : 0), 0) > n * .9; const sizes = new Map(); for (const [i] of l) sizes.set(i.h, (sizes.get(i.h) ?? 0) + i.s.length); p.h = [...sizes].sort((a, b) => b[1] - a[1])[0][0]; delete p.list; }
  return back ? out.reverse() : out;
}
export function linesOf(items, gap = 1.2) {
  const out = []; for (const i of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) { let l; for (let k = out.length - 1; k >= 0 && k > out.length - 6; k--) { const o = out[k], small = Math.min(o.h, i.h); if (Math.abs(o.y - i.y) <= Math.max(o.h, i.h) * (small < Math.max(o.h, i.h) * .8 ? .5 : .3)) { l = o; break; } } if (l) { l.items.push(i); if (i.h > l.h) { l.h = i.h; l.y = i.y; } } else out.push({ y: i.y, h: i.h, items: [i] }); }
  return out.sort((a, b) => a.y - b.y).map(l => { const p = parts(l.items, gap).filter(p => p.s); return { y: l.y, h: p.length ? Math.max(...p.map(q => q.h)) : l.h, parts: p, x: Math.min(...p.map(q => q.x)), x1: Math.max(...p.map(q => q.x1)) }; }).filter(l => l.parts.length);
}
const join = (a, b) => /\p{L}[-\u00ad\u2010]$/u.test(a) && /^\p{Ll}/u.test(b) ? a.slice(0, -1) + b : `${a} ${b}`;

// Tables with drawn lines: the lines give the cells.
export function grids(items, rules) {
  const near = 3, h = rules.h.filter(l => l.x1 - l.x0 > 8), v = rules.v.filter(l => l.y1 - l.y0 > 4); if (h.length + v.length > 6000 || !h.length || !v.length) return { tables: [], left: items };
  const all = [...h.map(l => ({ ...l, y0: l.y, y1: l.y })), ...v.map(l => ({ ...l, x0: l.x, x1: l.x }))], group = all.map((_, i) => i), top = i => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const order = all.map((_, i) => i).sort((a, b) => all[a].y0 - all[b].y0); for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length; b++) { const p = all[order[a]], q = all[order[b]]; if (q.y0 > p.y1 + near) break; if (p.x0 <= q.x1 + near && q.x0 <= p.x1 + near) group[top(order[a])] = top(order[b]); }
  const sets = new Map(); all.forEach((l, i) => { const t = top(i); sets.set(t, [...(sets.get(t) ?? []), l]); }); const tables = [], used = new Set();
  const marks = (list, k) => { const out = []; for (const n of list.map(l => l[k]).sort((a, b) => a - b)) if (!out.length || n - out.at(-1) > near) out.push(n); return out; };
  for (const set of sets.values()) {
    const H = set.filter(l => l.y !== undefined), V = set.filter(l => l.x !== undefined), xs = marks(V, 'x'), ys = marks(H, 'y'); if (xs.length < 3 && ys.length < 3 || xs.length < 2 || ys.length < 2 || xs.length > 60 || ys.length > 400) continue;
    const inside = items.filter(i => !used.has(i) && i.x + i.w / 2 > xs[0] - near && i.x + i.w / 2 < xs.at(-1) + near && i.y - i.h * .3 > ys[0] - near && i.y - i.h * .3 < ys.at(-1) + near); if (!inside.length) continue;
    const C = xs.length - 1, R = ys.length - 1; if (C < 2 || R < 2) continue; const wall = (x, y) => V.some(l => Math.abs(l.x - x) <= near && l.y0 <= y && l.y1 >= y), floor = (y, x) => H.some(l => Math.abs(l.y - y) <= near && l.x0 <= x && l.x1 >= x);
    // Two cells without a line between them are one cell.
    const home = Array.from({ length: R * C }, (_, i) => i), up = i => { while (home[i] !== i) i = home[i]; return i; }, tie = (a, b) => { a = up(a); b = up(b); if (a !== b) home[Math.max(a, b)] = Math.min(a, b); };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const mx = (xs[c] + xs[c + 1]) / 2, my = (ys[r] + ys[r + 1]) / 2; if (c + 1 < C && !wall(xs[c + 1], my)) tie(r * C + c, r * C + c + 1); if (r + 1 < R && !floor(ys[r + 1], mx)) tie(r * C + c, (r + 1) * C + c); }
    if (new Set(home.map((_, i) => up(i))).size < 3) continue; const bags = new Map();
    for (const i of inside) { const mx = i.x + i.w / 2, my = i.y - i.h * .3, c = Math.max(0, Math.min(C - 1, xs.findLastIndex(x => x <= mx))), r = Math.max(0, Math.min(R - 1, ys.findLastIndex(y => y <= my))), k = up(r * C + c); bags.set(k, [...(bags.get(k) ?? []), i]); used.add(i); }
    const said = new Map([...bags].map(([k, l]) => [k, linesOf(l, 99).map(o => o.parts.map(p => p.s).join(' ')).reduce((a, b) => a ? join(a, b) : b, '')])), rows = [];
    // Text of a cell over several rows is repeated in each of them, over several columns it stands in the first.
    for (let r = 0; r < R; r++) {
      const keys = Array.from({ length: C }, (_, c) => up(r * C + c)), row = keys.map((k, c) => c && keys[c - 1] === k ? '' : said.get(k) ?? ''), single = keys.every((k, c) => (r === 0 || up((r - 1) * C + c) !== k) && (r + 1 === R || up((r + 1) * C + c) !== k));
      rows.push(...single && apart(keys.map((k, c) => c && keys[c - 1] === k ? [] : linesOf(bags.get(k) ?? [], 99))) || [row]);
    }
    // A frame around normal text is no table.
    const full = rows.filter(r => r.some(Boolean)); if (full.filter(r => r.filter(Boolean).length > 1).length < 1 || full.length < 2) { inside.forEach(i => used.delete(i)); continue; }
    tables.push({ k: 'table', rows: full, y: ys[0], y1: ys.at(-1), x: xs[0], x1: xs.at(-1) });
  }
  return { tables, left: items.filter(i => !used.has(i)) };
}

// Many tables have a line only under the heading and at the end, so one drawn cell holds all rows. They are apart when a name stands on every height and a column has one number on each.
const VALUE = /^[+\-–−<>~≈$€£₨]?\s?(?:Rs\.?\s?|PKR\s?)?\d[\d.,:/ ]*\s?(?:%|[\p{L}²³]{1,4})?$/u;
function apart(cells) {
  const names = cells.find(l => l.length); if (!names || names.length < 2) return undefined; const at = l => names.findIndex(n => Math.abs(n.y - l.y) <= Math.max(2, n.h * .45)), text = l => l.parts.map(p => p.s).join(' ');
  const rest = cells.filter(l => l.length && l !== names); if (!rest.length || rest.some(l => new Set(l.map(at)).size !== l.length || l.some(x => at(x) < 0)) || !rest.some(l => l.length === names.length && l.every(x => VALUE.test(text(x).trim())))) return undefined;
  return names.map((_, i) => cells.map(l => { const x = l.find(x => at(x) === i); return x ? text(x) : ''; }));
}

// Columns of a newspaper or a paper: a long empty strip with full lines on both sides. In a table the cells are short.
function strip(lines, x0, x1) {
  if (lines.length < 6) return undefined; const size = middle(lines.map(l => l.h));
  // A big heading alone on its height ends the columns above it.
  const ends = i => i > 0 && lines[i].parts.length === 1 && (lines[i].h >= size * 1.15 && lines[i].y - lines[i - 1].y > lines[i].h * 1.3 || lines[i].y - lines[i - 1].y > size * 2.5) && !(lines[i + 1] && lines[i + 1].y - lines[i].y < size * 1.2); const wide = x1 - x0, spots = new Set(); for (const l of lines) for (let i = 0; i + 1 < l.parts.length; i++) { const [a, b] = [l.parts[i], l.parts[i + 1]].sort((p, q) => p.x - q.x); spots.add(Math.round((a.x1 + b.x) / 2)); } let best;
  for (const x of spots) {
    if (x < x0 + wide * .2 || x > x0 + wide * .8) continue; let from = 0;
    for (let i = 0; i <= lines.length; i++) if (i === lines.length || ends(i) || lines[i].parts.some(p => p.x < x - 1 && p.x1 > x + 1)) { if (i - from >= 6 && (!best || i - from > best.to - best.from)) { const run = lines.slice(from, i), L = run.flatMap(l => l.parts.filter(p => p.x1 <= x + 1)), R = run.flatMap(l => l.parts.filter(p => p.x >= x - 1)), full = (s, a, b) => s.length >= 5 && middle(s.map(p => p.x1 - p.x)) > (b - a) * .6 && middle(s.map(p => p.s.length)) >= 18; if (full(L, x0, Math.max(...L.map(p => p.x1), x0)) && full(R, Math.min(...R.map(p => p.x), x1), x1)) best = { x, from, to: i }; } from = i + 1; }
  }
  return best;
}
function areas(lines) {
  if (!lines.length) return []; const x0 = Math.min(...lines.map(l => l.x)), x1 = Math.max(...lines.map(l => l.x1)), g = strip(lines, x0, x1); if (!g) return [lines];
  const side = f => lines.slice(g.from, g.to).map(l => { const p = l.parts.filter(f); return p.length ? { ...l, parts: p, h: Math.max(...p.map(q => q.h)), x: Math.min(...p.map(q => q.x)), x1: Math.max(...p.map(q => q.x1)) } : undefined; }).filter(Boolean), a = side(p => p.x1 <= g.x + 1), b = side(p => p.x1 > g.x + 1);
  const back = lines.slice(g.from, g.to).map(l => l.parts.map(p => p.s).join('')).join('').match(RTL)?.length > 200; return [...areas(lines.slice(0, g.from)), ...(back ? [...areas(b), ...areas(a)] : [...areas(a), ...areas(b)]), ...areas(lines.slice(g.to))];
}

// Tables without lines: several rows whose cells stand under each other.
function looseTable(lines, from) {
  let to = from; const tall = middle(lines.slice(from, from + 12).map(l => l.h)), gap = i => lines[i].y - lines[i - 1].y, alone = i => { const b = lines[i - 1]?.parts[1]; return !!b && lines[i].x1 < b.x - 2 && gap(i) < Math.max(tall, lines[i].h) * 1.45; }; while (to < lines.length) { const l = lines[to]; if (l.parts.length > 1 || to > from && to + 1 < lines.length && lines[to + 1].parts.length > 1 && gap(to) < Math.max(tall, l.h) * 1.6 && l.parts[0].s.length < 60 && (l.x > lines[from].x + 2 || alone(to))) { if (to > from && gap(to) > Math.max(l.h, lines[to - 1].h) * 3.2) break; to++; } else break; }
  // The rest of a cell may stand alone in the last line.
  while (to > from && to < lines.length && lines[to].parts.length === 1 && gap(to) < Math.max(tall, lines[to].h) * 1.35 && (lines[to].x > lines[from].x + 2 || alone(to))) to++;
  const run = lines.slice(from, to), many = run.filter(l => l.parts.length > 1); if (many.length < 2) return undefined;
  const x0 = Math.floor(Math.min(...run.map(l => l.x))), x1 = Math.ceil(Math.max(...run.map(l => l.x1))), cover = new Array(x1 - x0 + 1).fill(0); for (const l of many) for (const p of l.parts) for (let x = Math.floor(p.x); x < p.x1; x++) cover[x - x0]++;
  const few = many.length >= 8 ? many.length * .1 : 0, size = middle(run.map(l => l.h)), cuts = []; let s = -1; for (let i = 0; i < cover.length; i++) { if (cover[i] <= few) { if (s < 0) s = i; } else { if (s > 0 && i - s >= size * .5) cuts.push(x0 + (s + i) / 2); s = -1; } }
  const wide = cuts.length + 1; if (wide < 2) return undefined; const col = p => { const c = cuts.findIndex(x => (p.x + Math.min(p.x1, p.x + size * 4)) / 2 < x); return c < 0 ? wide - 1 : c; };
  const cells = run.map(l => { const r = new Array(wide).fill(''); for (const p of l.parts) { const c = col(p); r[c] = r[c] ? `${r[c]} ${p.s}` : p.s; } return r; }), step = middle(run.slice(1).map((_, i) => gap(from + i + 1)).filter((_, i) => cells[i + 1][0])), rows = [];
  cells.forEach((r, i) => { const last = rows.at(-1); if (last && i && (!r[0] || !r.slice(1).some(Boolean)) && r.filter(Boolean).length < wide && gap(from + i) <= Math.max(tall, run[i].h) * 1.6 && gap(from + i) < step * .87) r.forEach((t, c) => { if (t) last[c] = last[c] ? join(last[c], t) : t; }); else rows.push(r); });
  const good = rows.filter(r => r.filter(Boolean).length > 1).length; if (good < (wide === 2 ? 3 : 2) || good < rows.length * .5) return undefined;
  // A formula has its brackets on other heights. That is no table.
  const all = rows.flat(); if (all.some(t => t && /^[\s()[\]⌊⌋⌈⌉∑∏=]+$/.test(t)) && all.some(t => /[∈≥≤⌊⌋⊕−·∑∏∗]|\w\(\w+\)/.test(t))) return undefined;
  // Long text on both sides is not a table.
  if (wide === 2 && middle(rows.map(r => Math.min(r[0].length, r[1].length))) > 60) return undefined; return { block: { k: 'table', rows, y: run[0].y - run[0].h, y1: run.at(-1).y, x: x0, x1 }, to };
}

export function blocksOf(items, rules, { body, levels, scan }) {
  const { tables, left } = grids(items, rules), out = [], size = l => Math.round(l.h * 2) / 2, big = l => size(l) >= body * (scan ? 1.25 : 1.15), rank = l => { const i = levels.findIndex(s => size(l) >= s - .25); return i < 0 ? levels.length + 1 : i + 1; };
  const lines = linesOf(left).map(l => l.parts.length === 2 && ONLY.test(l.parts[0].s) ? { ...l, parts: [{ ...l.parts[1], x: l.parts[0].x, s: `${l.parts[0].s} ${l.parts[1].s}` }] } : l);
  // Text above a drawn table comes before it, text below after it.
  const bands = []; let rest = lines; for (const t of [...tables].sort((a, b) => a.y - b.y)) { const before = rest.filter(l => l.y <= t.y + 2 || l.y < t.y1 && l.y > t.y && (l.x1 < t.x || l.x > t.x1)); bands.push(...areas(before), t); rest = rest.filter(l => !before.includes(l)); } bands.push(...areas(rest));
  for (const area of bands) {
    if (!Array.isArray(area)) { out.push(area); continue; }
    const x0 = Math.min(...area.map(l => l.x)), x1 = Math.max(...area.map(l => l.x1)), steps = area.slice(1).map((l, i) => l.y - area[i].y).filter((d, i) => d < area[i].h * 2.2), usual = middle(steps) || body * 1.3; let p, prev, last = 0;
    for (let i = 0; i < area.length; i++) {
      const l = area[i]; if (l.parts.length > 1) { const t = looseTable(area, i); if (t) { out.push(t.block); i = t.to - 1; p = prev = undefined; continue; } }
      const s = l.parts.map(q => q.s).join('  '), gap = prev ? l.y - prev.y : Infinity, bold = l.parts.every(q => q.bold), mark = BULLET.exec(s) ?? NUMBER.exec(s), next = area[i + 1];
      if (big(l) && s.length <= 150 && /[\p{L}\p{N}]/u.test(s)) { if (p?.k === 'h' && p.size === size(l) && gap < l.h * 1.7 && p.t.length < 120) p.t = join(p.t, s); else out.push(p = { k: 'h', n: Math.min(5, rank(l)), t: s, size: size(l) }); last = p.n; prev = l; continue; }
      if (!scan && bold && s.length <= 100 && l.parts.length === 1 && !/[.,;]$/.test(s) && /\p{L}/u.test(s) && (!BULLET.test(s)) && gap > usual * 1.05 && !(next && next.y - l.y < usual * 1.25 && next.parts.every(q => q.bold)) && (next || p?.k !== 'p')) { out.push(p = { k: 'h', n: Math.min(5, levels.length + 1), t: s, size: 0, guess: true }); prev = l; continue; }
      if (mark && (gap > usual * .5) && s.length > mark[0].length && (BULLET.test(s) || p?.k === 'li' || !p || p.k === 'h' || gap > usual * 1.15 || l.x > x0 + 4 || next && NUMBER.test(next.parts[0].s))) { const m = mark[0], num = /^\d+[.)]$/.test(m); out.push(p = { k: 'li', m: num ? m : '-', x: l.x, d: 0, t: (num || BULLET.test(s) ? '' : m + ' ') + s.slice(m.length).trim() }); prev = l; continue; }
      const same = p && prev && gap <= Math.max(usual, l.h * 1.2) * 1.3 && Math.abs(l.h - prev.h) <= Math.max(l.h, prev.h) * .15;
      if (p?.k === 'li' && same && l.x > p.x + 2) p.t = join(p.t, s);
      else if (p?.k === 'p' && same && prev.x1 > x0 + (x1 - x0) * .6 && !(prev.x1 < x0 + (x1 - x0) * .85 && Math.abs(l.x - prev.x) > 4) && !(prev.x1 < x0 + (x1 - x0) * .75 && /[.!?:]$/.test(p.t)) && !(l.x > x0 + l.h * .9 && prev.x < x0 + 2 && /[.!?:]$/.test(p.t))) p.t = join(p.t, s);
      else out.push(p = { k: 'p', t: s });
      prev = l;
    }
  }
  // How far a list item stands to the right tells its level.
  for (let i = 0; i < out.length; i++) if (out[i].k === 'li') { let j = i; while (out[j + 1]?.k === 'li') j++; const xs = []; for (const x of out.slice(i, j + 1).map(b => b.x).sort((a, b) => a - b)) if (!xs.length || x - xs.at(-1) > 6) xs.push(x); for (let k = i; k <= j; k++) out[k].d = Math.max(0, xs.findLastIndex(x => out[k].x >= x - 1)); i = j; }
  return out.map(({ k, n, t, d, m, rows, guess }) => k === 'h' ? { k, n, t, ...(guess ? { guess } : {}) } : k === 'li' ? { k, t, d, m } : k === 'table' ? { k, rows } : { k, t });
}
