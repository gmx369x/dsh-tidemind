// Runs beside the app in its own thread, so that a big or damaged file can never stop the app.
import { parentPort, workerData } from 'node:worker_threads';
import { heads, pieces, words } from './blocks.js';

const bytes = Buffer.from(workerData.data);
// The text reader of Windows is started by the app itself (import.js), so that it can always be stopped. Its lines come back here.
async function see(pages, step) {
  const none = error => ({ error, pages: new Map() }); if (process.platform !== 'win32') return none('none');
  // Windows reads only from a file. The app removes this copy as soon as the reading ends.
  const { writeFile } = await import('node:fs/promises'); await writeFile(workerData.temp, bytes); let done = 0;
  const run = list => new Promise(ok => {
    const out = new Map(); let error; const take = m => {
      if (m.ended) { parentPort.off('message', take); return ok({ error: error ?? m.error, pages: out }); }
      let v; try { v = JSON.parse(m.line); } catch { return; } if (v.error && !v.page) error = v.error; if (v.page) { if (v.lines) out.set(v.page, { w: v.w, rules: v.rules ?? [], part: v.ink > 0 && v.left > 6 && v.left > v.ink * .06, lines: v.lines.map(words => ({ words: [words].flat() })).filter(l => l.words.length) }); step(++done, pages.length); }
    }; parentPort.on('message', take); parentPort.postMessage({ see: list });
  });
  // Long command lines are not allowed, so many pages go in groups.
  const all = new Map(); let error; for (let i = 0; i < pages.length; i += 200) { const r = await run(pages.slice(i, i + 200)); error ??= r.error; for (const [k, v] of r.pages) all.set(k, v); if (r.error) break; } return { error, pages: all };
}
try {
  const head = bytes.subarray(0, 1024).toString('latin1'), step = (n, total, what) => parentPort.postMessage({ n, total, what }); let r; const { isWeb, readWeb } = await import('./web.js'), web = isWeb(bytes.subarray(0, 8192).toString('latin1').replaceAll('\u0000', '').replace(/^\u00ff\u00fe|^\u00fe\u00ff/, ''));
  if (web && /\.pdf$/i.test(workerData.name)) throw Object.assign(new Error('This is a web page with the name of a PDF, often a login or error page. Download the PDF again.'), { code: 'file', kind: 'other' });
  if (web || /\.(x?html?|mht|mhtml)$/i.test(workerData.name) && !/^(%PDF-|PK\u0003\u0004|\u00d0\u00cf\u0011\u00e0)/.test(head)) r = readWeb(bytes);
  else if (head.includes('%PDF-')) r = await (await import('./pdf.js')).readPdf(bytes, { see, step });
  else if (/^(PK\u0003\u0004|\u00d0\u00cf\u0011\u00e0)/.test(head)) r = (await import('./word.js')).readWord(bytes);
  else throw Object.assign(new Error('This is not a PDF, a Word file or a web page.'), { code: 'file', kind: 'other' });
  const { blocks, ...facts } = r; parentPort.postMessage({ done: { ...facts, letters: words(blocks), heads: heads(blocks).slice(0, 60), tables: blocks.filter(b => b.k === 'table').length, pieces: pieces(blocks).map(({ text, from, to, blocks }) => ({ text, from, to, heads: heads(blocks).slice(0, 12) })) } });
} catch (e) { parentPort.postMessage({ fault: e.code === 'file' ? { kind: e.kind, message: e.message } : { kind: 'broken', message: 'This file could not be read.', why: String(e?.stack ?? e).slice(0, 600) } }); }
