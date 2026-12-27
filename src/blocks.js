// What a document is made of, and how it becomes Markdown. All readers (Word, PDF and web pages) give a list of these:
// { k: 'h', n, t } heading, { k: 'p', t } paragraph, { k: 'li', t, d, m } list item, { k: 'table', rows }, { k: 'code', t } text with its own spaces, { k: 'page', n } start of a page.
const ONE = 40000, PIECE = 30000;

// Letters that Markdown would read as something else. A document can never make a link, HTML or a page mark of its own.
export const esc = s => String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u00ad\ufeff]/g, '').replace(/\\/g, '\\\\').replace(/([*`])/g, '\\$1').replace(/\[(?=\[)/g, '\\[\u200b').replace(/<(?=[a-z/!?])/gi, '\\<').replace(/[^\S\n]+/g, ' ').trim();
const start = s => s.replace(/^(#{1,6}(?=\s)|>|[-+](?=\s|$)|-{3,}|={3,}|~{3,}|\|)/, '\\$1').replace(/^(\d{1,9})([.)])(?=\s)/, '$1\\$2');
export const cell = s => esc(s).replace(/\s*\n\s*/g, '<br>').replace(/\|/g, '\\|');
// Code keeps its spaces. It cannot end its own box or make a page mark.
const code = s => { const t = String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\ufeff]/g, '').replace(/^(?=\s*```|\s*\*Page \d+\*\s*$)/gm, '\u200b'); return t.trim() && `\`\`\`\n${t}\n\`\`\``; };
const lines = s => esc(s).split('\n').map(l => start(l.trim())).filter(Boolean).join('  \n');

export function table(rows) {
  const wide = Math.max(...rows.map(r => r.length)), all = rows.map(r => Array.from({ length: wide }, (_, i) => cell(r[i] ?? '')));
  // An empty column or row says nothing.
  const cols = Array.from({ length: wide }, (_, i) => i).filter(i => all.some(r => r[i])), full = all.map(r => cols.map(i => r[i])).filter(r => r.some(Boolean)); if (!full.length) return '';
  const row = r => `| ${r.join(' | ')} |`; return [row(full[0]), row(cols.map(() => '---')), ...full.slice(1).map(row)].join('\n');
}
export function markdown(blocks) {
  let out = '', last;
  for (const b of blocks) {
    const t = b.k === 'h' ? `${'#'.repeat(Math.min(6, Math.max(1, b.n)))} ${esc(b.t).replace(/\s*\n\s*/g, ' ')}` : b.k === 'p' ? lines(b.t) : b.k === 'li' ? `${'  '.repeat(b.d ?? 0)}${b.m ?? '-'} ${esc(b.t).replace(/\s*\n\s*/g, ' ')}` : b.k === 'page' ? `*Page ${b.n}*` : b.k === 'note' ? `*${esc(b.t)}*` : b.k === 'code' ? code(b.t) : table(b.rows);
    if (!t.trim() || /^#+\s*$/.test(t)) continue; out += (out ? b.k === 'li' && last === 'li' ? '\n' : '\n\n' : '') + t; last = b.k;
  }
  return out;
}
export const words = blocks => blocks.reduce((n, b) => n + (b.k === 'page' || b.k === 'note' ? 0 : b.k === 'table' ? b.rows.flat().join('').length : b.t.length), 0);

// A long document becomes several notes, cut where a page or a chapter starts. Search and the AI then get the right piece, not a whole book.
export function pieces(blocks) {
  const text = markdown(blocks); if (text.length <= ONE) return [{ text, blocks }];
  const size = blocks.map(b => markdown([b]).length + 2), paged = blocks.some(b => b.k === 'page'), out = []; let from = 0, now = 0;
  const good = i => blocks[i].k === 'page' ? 2 : blocks[i].k === 'h' && blocks[i].n <= 2 && blocks[i - 1]?.k !== 'page' ? paged ? 1 : 3 : 0;
  for (let i = 0; i < blocks.length; i++) {
    if (i > from && now + size[i] > PIECE) {
      let cut = i, best = -1, back = 0; for (let j = i; j > from; j--) { if (back > PIECE / 3) break; const g = good(j) * 1000 - back / 10 + (blocks[j].k === 'page' && blocks[j + 1]?.k === 'h' ? 1500 : 0); if (good(j) && g > best) { best = g; cut = j; } back += size[j - 1]; }
      out.push(blocks.slice(from, cut)); from = cut; now = 0; for (let j = from; j < i; j++) now += size[j];
    }
    now += size[i];
  }
  out.push(blocks.slice(from)); let page;
  return out.filter(p => words(p)).map(p => { const nums = p.filter(b => b.k === 'page').map(b => b.n), first = p[0]?.k === 'page' ? p[0].n : page; page = nums.at(-1) ?? page; const list = first && p[0]?.k !== 'page' ? [{ k: 'page', n: first }, ...p] : p; return { text: markdown(list), blocks: list, ...(page ? { from: first ?? nums[0], to: page } : {}) }; });
}
export const heads = blocks => blocks.filter(b => b.k === 'h' && b.n <= 2).map(b => b.t.replace(/\s+/g, ' ').trim());
