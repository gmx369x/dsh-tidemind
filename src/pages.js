// The page numbers people see are not always the ones a program counts: a cover, a preface or a setting moves them.

// One number per page, null for a page without a normal number. Each number may stand only once,
// so only pages in front may stay without one. Otherwise the pages are simply counted.
export function settle(list) {
  let from = list.length; while (from > 0 && list[from - 1] !== null && (from === list.length || list[from - 1] < list[from])) from--;
  if (from >= list.length || from > list.length / 2) return undefined; return list.map((n, i) => i < from ? null : n);
}
// Most pages of a file must agree on where the counting starts. `found` holds, per page, the numbers printed at its top or bottom.
export function printed(found) {
  const votes = new Map(); found.forEach((l, i) => { for (const d of new Set(l.map(n => n - i - 1))) votes.set(d, (votes.get(d) ?? 0) + 1); });
  const [off, n] = [...votes].sort((a, b) => b[1] - a[1] || Math.abs(a[0]) - Math.abs(b[0]))[0] ?? [0, 0]; if (n < 3 || n < found.length / 2) return undefined;
  return settle(found.map((_, i) => i + 1 + off > 0 ? i + 1 + off : null));
}
export const front = n => n ? [{ k: 'note', t: n === 1 ? 'The first page has no page number.' : `The first ${n} pages have no page number.` }] : [];

const bare = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ''), free = s => bare(s.replace(/^\s*(?:(?:chapter|section|part|kapitel|appendix|anhang)\s+)?(?:\d+(?:\.\d+)*|[A-Z](?:\.\d+)+)[.:)]?\s+/i, ''));
// The longest row of pairs that goes on in both lists.
function chain(pairs) {
  const ends = [], back = []; pairs.forEach(([, j], k) => { let a = 0, b = ends.length; while (a < b) { const m = a + b >> 1; if (pairs[ends[m]][1] < j) a = m + 1; else b = m; } back[k] = a ? ends[a - 1] : -1; ends[a] = k; });
  const out = []; for (let k = ends.at(-1) ?? -1; k >= 0; k = back[k]) out.push(pairs[k]); return out.reverse();
}
// A Word file remembers old page breaks, but its table of contents holds the numbers its author printed.
// The headings get those numbers. Between two headings the page breaks are counted, never past the next heading.
export function fromContents(blocks, contents) {
  if (contents.length < 3) return undefined; const at = new Map(), put = (k, i) => { if (k) at.set(k, [...(at.get(k) ?? []), i]); };
  blocks.forEach((b, i) => { if (b.k === 'h' || (b.k === 'p' || b.k === 'li') && b.t.length <= 160) for (const k of new Set([bare(b.t), free(b.t)])) put(k, i); });
  const pairs = []; contents.forEach((c, i) => { const all = [...new Set([...(at.get(bare(c.t)) ?? []), ...(at.get(free(c.t)) ?? [])])], heads = all.filter(j => blocks[j].k === 'h'); for (const j of (heads.length ? heads : all).sort((a, b) => b - a).slice(0, 40)) pairs.push([i, j]); });
  const good = chain(pairs), fix = new Map(good.map(([i, j]) => [j, contents[i].n])), nums = [...fix.values()]; if (good.length < 3 || good.length < contents.length * .6 || nums.some((n, i) => i && n < nums[i - 1])) return undefined;
  const next = new Array(blocks.length); let n = Infinity; for (let i = blocks.length - 1; i >= 0; i--) { next[i] = n; if (fix.has(i)) n = fix.get(i); }
  const out = []; let now = 0, begun = false, before = 0, some = false; const turn = v => { if (v <= now) return; if (out.at(-1)?.k === 'page') out.pop(); out.push({ k: 'page', n: now = v }); };
  blocks.forEach((b, i) => {
    if (b.k === 'page') { if (begun) turn(Math.min(now + 1, next[i])); else if (b.p) turn(Math.min(b.p, next[i])); else if (!now) before++; return; }
    if (fix.has(i)) { begun = true; turn(fix.get(i)); } if (!now) some = true; out.push(b);
  });
  return [...some ? front(before) : [], ...out];
}
// Pages that were only counted: the numbers of the sections are used if each one stands only once.
export function counted(blocks) {
  const marks = blocks.filter(b => b.k === 'page'), nums = settle(marks.map(b => b.p ?? null)); if (!nums) return { blocks: blocks.map(b => b.k === 'page' ? { k: 'page', n: b.n } : b), plain: true };
  const at = new Map(marks.map((b, i) => [b, nums[i]])); return { blocks: [...front(nums.filter(n => n === null).length), ...blocks.flatMap(b => b.k !== 'page' ? [b] : at.get(b) === null ? [] : [{ k: 'page', n: at.get(b) }])], plain: marks.every((b, i) => nums[i] === b.n) };
}
