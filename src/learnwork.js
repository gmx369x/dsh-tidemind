// Runs beside the app, once: which troubles stand in the DeepSeek chats of the last 60 days. It only reads.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { zstdDecompressSync } from 'node:zlib';
import { makeTraps } from './trap.js';
import { chatPlace, system } from './where.js';

export const whereOf = folder => folder ? createHash('sha256').update(String(folder).replaceAll('\\', '/').toLowerCase()).digest('hex').slice(0, 10) : undefined;
const files = root => { const out = [], walk = (d, n) => { let all; try { all = readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of all) { const p = join(d, e.name); if (e.isDirectory()) { if (n) walk(p, n - 1); } else if (/^session\.v\d+\.jsonl\.zstd$/.test(e.name)) out.push(p); } }; walk(root, 3); return out; };
export function readPast(root, { now = Date.now(), days = 60 } = {}) {
  const out = [], chats = new Set(), sys = system();
  for (const f of files(root)) {
    try {
      if (now - statSync(f).mtimeMs > days * 86400e3) continue; const text = zstdDecompressSync(readFileSync(f), { maxOutputLength: 5e8 }).toString('utf8'), head = {}, seen = []; let id;
      const say = ok => (_id, t) => { const chat = chatPlace(seen, head); out.push({ chat: id, ok, t, facts: { os: sys.os, ...(chat.mode ? { mode: chat.mode } : {}), ...(t.tool ? { tool: t.tool } : {}) }, where: whereOf(head.cwd) }); }, traps = makeTraps({ trouble: say(false), ok: say(true) });
      for (const l of text.split('\n')) { if (!/^\{"type":"(?:session|sandbox\/mode|agent-preset\/selected|model\/selection|turn\/start|assistant\/message|tool\/\S+?)"/.test(l.slice(0, 50))) continue; let e; try { e = JSON.parse(l); } catch { continue; } if (e.type === 'session') { id = e.id; Object.assign(head, { cwd: e.cwd, agentPreset: e.agentPreset }); continue; } if (/^(?:sandbox|agent-preset|model)\//.test(e.type)) seen.push(e); else traps.event(id, e); }
      if (id) chats.add(id);
    } catch {}
  }
  return { events: out.sort((a, b) => a.t.at - b.t.at), chats: [...chats] };
}
if (parentPort && workerData?.tidemind === 'past') parentPort.postMessage({ done: readPast(workerData.root) });
