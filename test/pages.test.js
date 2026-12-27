import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { counted, fromContents, printed, settle } from '../src/pages.js';
import { markdown, pieces } from '../src/blocks.js';
import { readWord } from '../src/word.js';
import { readPdf } from '../src/pdf.js';
import { openNotes } from '../src/notes.js';
import { makeTools } from '../src/tools.js';

function zip(files) {
  const parts = [], dir = []; let at = 0; for (const [name, text] of Object.entries(files)) { const n = Buffer.from(name), raw = Buffer.from(text), z = deflateRawSync(raw), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42); dir.push(c, n); parts.push(h, n, z); at += 30 + n.length + z.length; }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, d, e]);
}
const styles = '<w:styles xmlns:w="w"><w:style w:type="paragraph" w:styleId="H1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="T1"><w:name w:val="toc 1"/></w:style></w:styles>', rels = '<Relationships><Relationship Id="r1" Type="x/styles" Target="styles.xml"/></Relationships>';
const word = (body, more = {}) => readWord(zip({ 'word/document.xml': `<w:document xmlns:w="w"><w:body>${body}</w:body></w:document>`, 'word/styles.xml': styles, 'word/_rels/document.xml.rels': rels, ...more }));
const p = (t, style) => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}</w:pPr><w:r><w:t>${t}</w:t></w:r></w:p>`, brk = '<w:p><w:r><w:lastRenderedPageBreak/></w:r></w:p>', toc = (t, n) => `<w:p><w:pPr><w:pStyle w:val="T1"/></w:pPr><w:r><w:t>${t}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>${n}</w:t></w:r></w:p>`, sect = n => `<w:p><w:pPr><w:sectPr>${n}</w:sectPr></w:pPr></w:p>`;
const marks = r => { const out = {}; let n; for (const b of r.blocks) if (b.k === 'page') n = b.n; else if (b.k !== 'note') out[b.t] = n; return out; };

test('numbers per page: each may stand once, and only the front may have none', () => {
  assert.deepEqual(settle([null, null, 1, 2, 3]), [null, null, 1, 2, 3]); assert.deepEqual(settle([7, 8, 9]), [7, 8, 9]); assert.deepEqual(settle([1, 2, 1, 2, 3, 4]), [null, null, 1, 2, 3, 4]); for (const l of [[], [null], [1, 2, 3, null], [1, 2, 3, 4, 5, 1, 2], [1, null, null, 2]]) assert.equal(settle(l), undefined, JSON.stringify(l));
  assert.deepEqual(printed([[], [], [1], [2], [3], [4, 2026]]), [null, null, 1, 2, 3, 4]); assert.equal(printed([[], [], [], [], [], [], [1], [2], [3]]), undefined, 'too few pages agree'); assert.equal(printed([[2026], [2026], [2026]]), undefined, 'a year is no page number'); assert.equal(printed([[5]]), undefined);
});
test('Word: the headings get the numbers of the table of contents, and old page breaks never go past the next one', () => {
  const list = toc('One', 7) + toc('Two', 9) + toc('Three', 15), r = word(list + p('One', 'H1') + p('a') + brk + p('b') + brk + p('c') + brk + brk + p('d') + p('Two', 'H1') + p('e') + brk + p('f') + p('Three', 'H1') + p('g') + brk + p('h'));
  assert.equal(r.by, 'contents'); assert.deepEqual(marks(r), { One: 7, a: 7, b: 8, c: 9, d: 9, Two: 9, e: 9, f: 10, Three: 15, g: 15, h: 16 }); const nums = r.blocks.filter(b => b.k === 'page').map(b => b.n); assert.deepEqual(nums, [...new Set(nums)]); assert.doesNotMatch(markdown(r.blocks), /^One\s+7$/m);
  const none = word(list + p('One', 'H1') + p('Two', 'H1') + p('Three', 'H1')); assert.deepEqual(marks(none), { One: 7, Two: 9, Three: 15 }, 'also without any page break'); assert.equal(none.by, 'contents');
});
test('Word: a table of contents that does not fit is not used', () => {
  for (const list of [toc('One', 7) + toc('Two', 9), toc('One', 9) + toc('Two', 7) + toc('Three', 15), toc('X', 1) + toc('Y', 2) + toc('Z', 3) + toc('One', 4)]) assert.equal(word(list + brk + p('One', 'H1') + p('Two', 'H1') + p('Three', 'H1')).by, undefined);
  const b = t => ({ k: 'h', n: 1, t }); assert.equal(fromContents([b('1 Pumps'), b('2 Pipes'), b('3 Tanks'), b('Same'), b('4 End')], [{ t: 'Pumps', n: 3 }, { t: '2. Pipes', n: 4 }, { t: '3 Tanks', n: 5 }, { t: 'End', n: 9 }]).filter(x => x.k === 'page').length, 4, 'numbers before a heading do not matter');
});
test('Word: sections can start their numbers again, and the front has none', () => {
  const r = word(p('cover') + brk + p('preface') + sect('<w:pgNumType w:fmt="lowerRoman"/>') + brk + p('a') + brk + p('b') + brk + p('c') + '<w:sectPr><w:pgNumType w:start="1"/></w:sectPr>'); assert.deepEqual(marks(r), { cover: undefined, preface: undefined, a: 1, b: 2, c: 3 }); assert.match(markdown(r.blocks), /^\*The first 2 pages have no page number\.\*/); assert.equal(r.pages, 5);
  const seven = word(p('a') + brk + p('b') + '<w:sectPr><w:pgNumType w:start="7"/></w:sectPr>'); assert.deepEqual(marks(seven), { a: 7, b: 8 }); const twice = word(p('a') + brk + p('b') + brk + p('c') + sect('') + brk + p('d') + '<w:sectPr><w:pgNumType w:start="1"/></w:sectPr>'); assert.deepEqual(marks(twice), { a: 1, b: 2, c: 3, d: 4 }, 'a number that would come twice is not used');
  assert.deepEqual(counted([{ k: 'page', n: 1 }, { k: 'p', t: 'x' }]).blocks, [{ k: 'page', n: 1 }, { k: 'p', t: 'x' }]);
});
// A small PDF with a line of text and a number at the bottom of each page.
function pdf(pages, labels = '') {
  const o = [`<< /Type /Catalog /Pages 2 0 R ${labels && `/PageLabels << /Nums [${labels}] >>`} >>`, `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  pages.forEach(([text, foot], i) => { const s = `BT /F1 12 Tf 72 700 Td (${text}) Tj ET BT /F1 10 Tf 300 30 Td (${foot}) Tj ET`; o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); });
  let s = '%PDF-1.4\n'; const at = o.map((x, i) => { const n = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return n; }), x = s.length; s += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return Buffer.from(s, 'latin1');
}
test('PDF: the names in the file, then the printed numbers, then counting', async () => {
  const text = i => `The pump of house ${'abcdefgh'[i]} works well and gives clean water.`, on = async (feet, labels) => { const r = await readPdf(pdf(feet.map((f, i) => [text(i), f]), labels)), out = []; let n; for (const b of r.blocks) if (b.k === 'page') n = b.n; else if (/pump/.test(b.t)) out.push(n); return [r.by, ...out, r.pages]; };
  assert.deepEqual(await on(['', 'ii', '1', '2', '3', '4']), ['printed', undefined, undefined, 1, 2, 3, 4, 6]); assert.deepEqual(await on(['Page 11 of 14', 'Page 12 of 14', 'Page 13 of 14', 'Page 14 of 14']), ['printed', 11, 12, 13, 14, 4]); assert.deepEqual(await on(['', '', '', '']), [undefined, 1, 2, 3, 4, 4]);
  assert.deepEqual(await on(['', '', '', '', ''], '0 << /S /r >> 2 << /S /D >>'), ['printed', undefined, undefined, 1, 2, 3, 5]); assert.deepEqual(await on(['', '', ''], '0 << /S /D /St 40 >>'), ['printed', 40, 41, 42, 3]);
});
test('parts of a long file: text in front has no page, and an AI gets the nearest page that is marked', async () => {
  const long = t => ({ k: 'p', t: t + ' ' + 'word '.repeat(3500) }), list = pieces([long('front'), long('more'), { k: 'page', n: 7 }, long('seven'), { k: 'page', n: 9 }, long('nine'), { k: 'page', n: 12 }, long('twelve')]); assert.equal(list[0].from, undefined); assert.doesNotMatch(list[0].text, /\*Page/); assert.deepEqual([list.find(x => x.from).from, list.at(-1).to], [7, 12]);
  const n = openNotes(mkdtempSync(join(tmpdir(), 'tidemind-'))); await n.create(); await n.document({ file: 'Pumps.docx', folder: 'Documents', title: 'Pumps', sum: 'e'.repeat(32), pages: 12, by: 'contents', pieces: list.map(x => ({ ...x, heads: [] })) }); const t = makeTools(n, { who: 'DeepSeek' }), at = async page => await t.tidemind_open({ note: 'Documents/Pumps.md', page });
  assert.match(await at(9), /page 9[\s\S]*nine/); assert.match(await at(11), /nine/, 'page 11 has no mark, so the one before it'); assert.match(await at(9), /table of contents and are exact at a heading/); assert.match(await at(3), /has no page 3\. It has the pages 7 to 12/); assert.match(await at(13), /has no page 13/);
});
