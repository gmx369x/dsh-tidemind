import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { markdown } from '../src/blocks.js';
import { isWeb, readWeb } from '../src/web.js';
import { makeImport, readFile } from '../src/import.js';
import { openNotes } from '../src/notes.js';

const read = s => readWeb(Buffer.from(s)), md = s => markdown(read(s).blocks), temp = () => mkdtempSync(join(tmpdir(), 'tidemind-test-'));

test('headings, lists, tables, quotes and code', () => {
  assert.equal(md('<!doctype html><title>Pump report</title><h1>Pump &amp; pipes</h1><p>First\n line<br>second</p><h2>Steps <a href="#s">#</a></h2><ol start=3><li>Open<ul><li>Slowly</ul><li value=7><p>Close</p><p>Tight</p></ol><pre>if (a &lt; b):\n    go()</pre>'),
    '# Pump & pipes\n\nFirst line  \nsecond\n\n## Steps\n\n3. Open\n  - Slowly\n7. Close\n\nTight\n\n```\nif (a < b):\n    go()\n```');
  assert.equal(md('<dl><dt>Bar<dd>Pressure<dt>Litre<dd>Volume</dl>'), 'Bar\n\n- Pressure\n\nLitre\n\n- Volume');
  assert.equal(md('<ul><li><input type=checkbox checked> Done</li><li><input type="checkbox">Open</li></ul>'), '- ☑ Done\n- ☐ Open');
});
test('tables: merged cells, a title, missing end tags, and tables that only place things', () => {
  assert.equal(md('<table><caption>Pressure</caption><tr><th>House<th colspan=2>Bar<tr><td rowspan=2>North<td>1<td>2|3<tr><td>4<td>5</table>'), 'Pressure\n\n| House | Bar |  |\n| --- | --- | --- |\n| North | 1 | 2\\|3 |\n| North | 4 | 5 |');
  assert.equal(md('<table><tr><td><h2>Hello</h2><p>Your order</p><table><tr><td>Pump<td>500</tr><tr><td>Filter<td>20</tr></table></td></tr></table>'), '## Hello\n\nYour order\n\n| Pump | 500 |\n| --- | --- |\n| Filter | 20 |');
  assert.equal(md('<table><tr><td colspan=99999999>a<td rowspan=99999999>b</table>').includes('| a |'), true);
  assert.match(md('<table>Lost words<tr><td>a<td>b</table>'), /^Lost words\n\n\| a \| b \|/);
});
test('numbers keep their meaning', () => {
  assert.equal(md('<p>10<sup>6</sup> m<sup>2</sup>, 21<sup>st</sup>, H<sub>2</sub>O, note<sup><a href="#1">[1]</a></sup>, <s>500</s> <del>40</del> 450</p>'), '10^6 m^2, 21st, H2O, note[1], ~~500~~ ~~40~~ 450');
  assert.equal(md('<p>&euro;5 &#8364;6 &#x20AC;7 &#128;8 &Uuml;ber &nbsp;x&frac12; AT&T &copy 2026 a&ltb ?a=1&copy=2 &unknown; &#0;&#xD800;</p>'), '€5 €6 €7 €8 Über x½ AT&T © 2026 a&ltb ?a=1&copy=2 &unknown;');
});
test('scripts, menus and hidden text stay out, tabs and folded parts stay in', () => {
  const r = read(`<!doctype html><style>/* .main{display:none} */ .trap{color:red;display:none} .tab{display:none} .tab.on{display:block} @media print{.main{display:none}} @media screen{.gone{visibility:hidden}} #x.y{opacity:0} .shown{opacity:.5}</style>
  <nav><a href="/">Home</a> Menu</nav><header><h1>Bill</h1><p>Total 5,000 rupees</p></header><script>var a = "<p>script words</p>"</script><noscript>Turn scripts on</noscript><template><p>template words</p></template>
  <div class=main>Seen</div><div class="a trap">TRAP1</div><p style="display:none">TRAP2</p><p hidden>TRAP3</p><p style="font-size:0px">TRAP4</p><p style="position:absolute;left:-9999px">TRAP5</p><p class=gone>TRAP6</p><p id=x class=y>TRAP7</p><p style="opacity:0">TRAP8</p><i aria-hidden=true>TRAP9</i><!-- TRAP10 --><dialog>TRAP11</dialog>
  <div class="tab on">First tab</div><div class=tab>Second tab</div><p class=shown>Pale</p><p style="opacity:0.9;font-size:10px;left:-10px">Normal</p><details><summary>More</summary>Folded</details><footer><a href=/a>About</a> <a href=/b>Terms</a></footer><footer>Paid on 5 May</footer>`), t = markdown(r.blocks);
  assert.doesNotMatch(t, /TRAP|script words|template words|Turn scripts|Home|Menu|About|Terms/); assert.equal(t, '# Bill\n\nTotal 5,000 rupees\n\nSeen\n\nFirst tab\n\nSecond tab\n\nPale\n\nNormal\n\nMore\n\nFolded\n\nPaid on 5 May'); assert.ok(r.covered > 0 && r.around > 0);
  // Small text is not hidden text.
  for (const v of ['1em', '.9em', '0.85rem', '1rem', '100%', '10px', '1.0em']) assert.match(md(`<style>code{font-size:${v}}</style><p>Use <code>git add</code></p>`), /git add/, v); for (const v of ['0', '0px', '0.0em', '1px', '.5pt', '0%']) assert.doesNotMatch(md(`<style>.a{font-size:${v} !important}</style><p>Fine <i class=a>TRAP</i></p>`), /TRAP/, v);
  // Broken tags cannot bring hidden text back.
  assert.doesNotMatch(md('<b><div hidden></b>TRAP</div><p>Fine</p>'), /TRAP/); assert.doesNotMatch(md('<div hidden><table><tr><td></div>TRAP</table></div>Fine'), /TRAP/); assert.doesNotMatch(md('<p>Fine</p><!-- TRAP'), /TRAP/); assert.doesNotMatch(md('<p title="a > TRAP">Fine</p><p data-x=\'>TRAP\'>Too</p>'), /TRAP/);
});
test('a page cannot make a note link, a page mark or HTML of its own', () => {
  const t = md('<p>[[Me/About me]] *Page 9* &lt;script&gt;x&lt;/script&gt;</p><pre>```\n*Page 9*\n# Not a heading</pre><p>---</p>'); assert.doesNotMatch(t, /\[\[Me/); assert.doesNotMatch(t, /^\*Page 9\*$/m); assert.doesNotMatch(t, /(^|[^\\])<script/); assert.equal(t.match(/^```/gm).length, 2); assert.match(t, /^\\---$/m);
});
test('links and pictures', () => {
  assert.equal(md('<p>See <a href="https://example.com/a">the rules</a>, <a href="https://example.com">example.com</a>, <a href="javascript:x()">this</a>.</p><img src=a.png alt="Pump room"><img src=b.png alt=""><img src=c.png alt="IMG_1.jpg">'), 'See the rules (https://example.com/a), example.com, this.\n\n*Picture: Pump room*');
  const many = md('<p>' + '<a href="https://example.com/a">x</a> '.repeat(60) + '</p>'); assert.doesNotMatch(many, /example/); assert.equal(read('<img alt=""><img src=x><svg><text>twenty letters of a chart</text></svg>words').pictures, 2);
});
test('letters: UTF-8, old Windows, a wrong name for the letters, UTF-16, Urdu', () => {
  assert.equal(markdown(readWeb(Buffer.from('<p>caf\u00e9 \u0093x\u0094 \u0080', 'latin1')).blocks), 'café “x” €'); assert.equal(md('<meta charset="windows-1252"><p>é کرایہ</p>'), 'é کرایہ');
  assert.equal(markdown(readWeb(Buffer.concat([Buffer.from('<meta http-equiv=Content-Type content="text/html; charset=windows-1256"><p>'), Buffer.from([0xe3, 0xd1])])).blocks), 'مر');
  assert.equal(markdown(readWeb(Buffer.from('\ufeff<p>Größe</p>', 'utf16le')).blocks), 'Größe'); assert.equal(md('<meta charset=utf-16><p>plain</p>'), 'plain'); assert.equal(md('<meta charset=nonsense><p>plain</p>'), 'plain');
});
test('a page saved as one file', () => {
  const m = (how, body) => Buffer.from(`From: <Saved by Blink>\r\nSubject: x\r\nMIME-Version: 1.0\r\nContent-Type: multipart/related;\r\n\ttype="text/html";\r\n\tboundary="--B1"\r\n\r\n\r\n----B1\r\nContent-Type: text/css\r\n\r\n.a{display:none}\r\n----B1\r\nContent-Type: text/html\r\nContent-Transfer-Encoding: ${how}\r\n\r\n${body}\r\n----B1--\r\n`);
  for (const b of [m('quoted-printable', '<h1>Miete =E2=82=AC5</h1><p>lon=\r\ng =\r\nday</p><p class=3Da>TRAP</p>'), m('base64', Buffer.from('<h1>Miete €5</h1><p>long day</p>').toString('base64'))]) { assert.ok(isWeb(b.subarray(0, 4000).toString('latin1'))); assert.equal(markdown(readWeb(b).blocks), '# Miete €5\n\nlong day'); }
});
test('what counts as a web page', () => { for (const s of ['<!DOCTYPE html>', '\n<!-- saved from url=(0014)about:internet -->\n<html lang=en>', '\u00ef\u00bb\u00bf<html>', '<?xml version="1.0"?><html xmlns="x">']) assert.ok(isWeb(s), s); for (const s of ['%PDF-1.4', 'PK\u0003\u0004', '<svg>', '<?xml version="1.0"?><rss>', 'Hello <html>', 'From: a\r\nContent-Type: multipart/alternative; x']) assert.ok(!isWeb(s), s); });
test('XHTML closes its own tags', () => assert.equal(md('<?xml version="1.0"?><html><head><title/></head><body><div hidden="hidden"/><p>Seen</p><script src="a"/><p>Too</p></body></html>'), 'Seen\n\nToo'));
test('a page that a script fills gets a clear answer', () => { assert.throws(() => read(`<!doctype html><div id=root></div><script>${'x();'.repeat(900)}</script>`), /Ctrl\+P/); assert.throws(() => read('<div id=root>Loading</div><script src=app.js></script>'), /Ctrl\+P/); assert.equal(read('<p></p>').blocks.length, 0); });
test('strange and huge pages stay quick', () => {
  const quick = (name, s) => { const t = Date.now(); try { md(s); } catch (e) { assert.equal(e.code, 'file', `${name}: ${e.stack}`); } assert.ok(Date.now() - t < 4000, `${name}: ${Date.now() - t} ms`); }, N = 200000;
  for (const [n, s] of Object.entries({ open: '<div>'.repeat(N) + 'x', close: '</div>'.repeat(N), mixed: '<b><div></b>'.repeat(N / 2), lt: '<'.repeat(N), quote: '<a b="'.repeat(N), comment: '<!--'.repeat(N), bang: '<!'.repeat(N), script: '<script>'.repeat(N), style: '<style>' + '{'.repeat(N) + '</style>', css: '<style>' + '.a{display:none}'.repeat(N / 4) + '</style>' + '<p class=a>x'.repeat(200), sel: '<style>' + 'a '.repeat(N) + '{display:none}</style>x', tables: '<table><tr><td>'.repeat(3000) + 'x', cells: '<table>' + ('<tr>' + '<td rowspan=9>x'.repeat(50)).repeat(400), wide: '<table><tr>' + '<td>x'.repeat(20000) + '<tr><td>y'.repeat(5000), lists: '<ul><li>'.repeat(5000) + 'x', spaces: '<p' + ' '.repeat(N) + 'x', amps: '&'.repeat(N), text: '<p>' + 'word '.repeat(N), head: 'a: b\r\n'.repeat(N), spaces2: ' '.repeat(N) + '<html>', sups: '<sup>1</sup>'.repeat(20000), brs: '<br>'.repeat(N) + 'x', ends: '<p>' + ' \n'.repeat(N) })) quick(n, s);
});
test('from file to note, and one undo takes it back', async () => {
  const dir = temp(), n = openNotes(dir); await n.list?.(); const files = makeImport(), data = Buffer.from('<!doctype html><title>Rent</title><p>The rent is 45,000 rupees.</p><p hidden>secret trap</p>');
  const r = await files.add(n, { id: '1', data, file: 'rent.html', folder: 'Documents' }); assert.equal(r.status, 'added'); assert.equal(r.path, 'Documents/rent.md'); assert.equal(r.kind, 'Web'); assert.ok(r.covered > 0); const t = readFileSync(join(dir, r.path), 'utf8'); assert.match(t, /source: "?rent\.html/); assert.match(t, /# Rent\n\nThe rent is 45,000 rupees\./); assert.doesNotMatch(t, /trap/);
  assert.equal((await files.add(n, { id: '2', data, file: 'other.htm', folder: 'Documents' })).status, 'same');
  await assert.rejects(readFile(data, { name: 'invoice.pdf' }), /name of a PDF/); assert.equal((await readFile(Buffer.from('just <b>some</b> words'), { name: 'a.HTM' })).kind, 'Web'); await assert.rejects(readFile(Buffer.from('just words'), { name: 'a.txt' }), /not a PDF/);
  await assert.rejects(files.add(n, { id: '3', data: Buffer.from('<html><p></p></html>'), file: 'b.html', folder: 'Documents' }), /no text/); await assert.rejects(files.add(n, { id: '4', data: Buffer.from('<html><div id=root></div><script src=a></script></html>'), file: 'c.html', folder: 'Documents' }), /Ctrl\+P/);
});
