// Turns a file into notes. The reading runs in a thread of its own, one file after another, with limits on time and memory.
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

export const BIGGEST = 100e6;
const oops = (message, code = 'input') => Object.assign(new Error(message), { code });
const SLOW = 90e3, SEE = fileURLToPath(new URL('./see.ps1', import.meta.url));

export function readFile(data, { name = '', step = () => {}, stop, slow = SLOW, script = new URL('./reader.js', import.meta.url), log = () => {} } = {}) {
  return new Promise((ok, no) => {
    let timer, ended = false, eye; const temp = join(tmpdir(), `tidemind-${randomUUID()}.pdf`), worker = new Worker(script, { workerData: { data, name, temp }, stdout: true, stderr: true, resourceLimits: { maxOldGenerationSizeMb: 1500 } }); worker.stdout.resume(); worker.stderr.resume();
    const end = (error, value) => { if (ended) return; ended = true; clearTimeout(timer); stop?.removeEventListener('abort', quit); eye?.kill(); void worker.terminate().catch(() => {}).then(async () => { await rm(temp, { force: true, maxRetries: 8, retryDelay: 150 }).catch(e => log(`TideMind could not remove a temporary file: ${e.code}`)); error ? no(error) : ok(value); }); };
    const quit = () => end(oops('Stopped.', 'stopped')), wait = () => { clearTimeout(timer); timer = setTimeout(() => end(oops('Reading this file took too long, so TideMind stopped.')), slow); };
    // Starts the text reader of Windows. It belongs to this side, so it ends together with the reading, whatever the moment.
    const see = list => {
      let error, told = false; const tell = m => { if (!ended) worker.postMessage(m); }, over = () => { if (told) return; told = true; tell({ ended: true, error }); };
      try { eye = spawn(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SEE, '-File', temp, '-Pages', list.join(',')], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { error = 'failed'; return over(); }
      const p = eye, lines = createInterface({ input: p.stdout }), closed = new Promise(ok => lines.on('close', ok)); lines.on('line', line => tell({ line })); p.on('error', () => { error = 'failed'; over(); }); p.on('close', () => void closed.then(over));
    };
    if (stop?.aborted) return quit(); stop?.addEventListener('abort', quit); wait();
    worker.on('message', m => { if (ended) return; wait(); if (m.see) see(m.see); else if (m.done) end(undefined, m.done); else if (m.fault) { if (m.fault.why) log(`TideMind could not read a file: ${m.fault.why}`); end(oops(m.fault.message)); } else step(m); });
    worker.on('error', e => { log(`TideMind could not read a file: ${e?.code ?? e?.message}`); end(oops(e?.code === 'ERR_WORKER_OUT_OF_MEMORY' ? 'This file needs too much memory. Split it into smaller files.' : 'This file could not be read.')); }); worker.on('exit', () => end(oops('This file could not be read.')));
  });
}

export function makeImport({ log } = {}) {
  let line = Promise.resolve(); const steps = new Map();
  return {
    progress: id => steps.get(id) ?? { what: 'gone' },
    // `file` is the name only. The original stays where it is and is never changed.
    add(notes, { id, data, file, folder, mode, stop }) {
      steps.set(id, { what: 'wait' });
      const work = line.then(async () => {
        const name = String(file ?? '').split(/[\\/]/).at(-1).slice(0, 200) || 'Document', sum = createHash('sha256').update(data).digest('hex').slice(0, 32), title = name.replace(/\.(pdf|docx?|docm|dotx|x?html?|mht|mhtml)$/i, ''); if (stop?.aborted) throw oops('Stopped.', 'stopped');
        // Nothing needs to be read when the answer is known before.
        const early = await notes.document({ file: name, folder, title, sum, mode, look: true }); if (early) return early;
        const r = await readFile(data, { name, stop, log, step: m => steps.set(id, m) }); if (!r.letters) throw oops(r.blind?.length ? r.why === 'none' ? 'This PDF holds only pictures of pages, and this computer has no text reader for your language. In Windows: Settings, Time and language, Language: add the language of the file.' : 'This PDF holds only pictures, and no text could be read in them.' : 'There is no text in this file.');
        if (stop?.aborted) throw oops('Stopped.', 'stopped'); steps.set(id, { what: 'save' }); const { pieces, heads, ...facts } = r; return { ...facts, ...await notes.document({ file: name, folder, title, sum, pages: r.pages, off: r.off, by: r.by, pieces, mode }) };
      });
      line = work.catch(() => {}); return work.finally(() => setTimeout(() => steps.delete(id), 5000).unref?.());
    },
  };
}
