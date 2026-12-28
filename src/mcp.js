#!/usr/bin/env node
// Claude's door to the notes: the Model Context Protocol over standard input and output. It opens no network port.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { openChats } from './chats.js';
import { openLearner } from './learn.js';
import { openNotes } from './notes.js';
import { home, readPlace } from './place.js';
import { openPlace } from './where.js';
import { openShield, shieldOf } from './shield.js';
import { GUIDE, SPECS, makeTools, startText } from './tools.js';

const flag = process.argv.indexOf('--folder'), fixed = flag > 0 ? process.argv[flag + 1] : undefined, WHO = 'Claude', chat = `claude-${Date.now().toString(36)}`;
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version, known = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const chats = openChats({ dir: home(), set: () => readPlace(), log: t => console.error(t) });
// Claude sees where a skill worked, on the same computer. It writes no proof: it does not tell TideMind what stopped it.
const here = openPlace(home(), { keep: false }), learner = openLearner({ dir: home(), notes: () => now.notes, here, on: () => false }), shield = openShield(), learn = {
  view: () => learner.view(here.quick({ commands: ['python', 'node'] })),
  // Permissions and packages look different from inside another app, so only what is the same for all is looked at.
  now: v => ['program', 'port'].includes(shieldOf(v)?.kind) ? shield.test(v) : undefined };
let now; const notes = () => { const folder = fixed ?? readPlace().folder; if (!folder) return undefined; if (now?.folder !== folder) { const n = openNotes(folder, { log: t => console.error(t) }); now = { folder, notes: n, tools: makeTools(n, { who: WHO, self: () => readPlace().self !== false, chats, learn }) }; } return now; };
const NONE = 'TideMind has no notes folder yet. The user can choose one on the TideMind page in DeepSeek Harness.';
const send = m => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');

async function answer(method, params) {
  if (method === 'initialize') {
    let about; try { about = notes() && await startText(notes().notes, WHO); if (about) await notes().notes.used({ who: WHO, how: 'start', chat, paths: about.paths }); } catch {}
    return { protocolVersion: known.includes(params?.protocolVersion) ? params.protocolVersion : known[0], capabilities: { tools: {} }, serverInfo: { name: 'tidemind', title: 'TideMind', version }, instructions: `${about ? about.text + '\n\n' : ''}${GUIDE.replace(/\n- For this, use tidemind_save and not deja_remember\./, '')}` };
  }
  if (method === 'ping') return {};
  if (method === 'tools/list') return { tools: SPECS.map(s => ({ name: s.name, description: s.description, inputSchema: s.parameters, annotations: s.name === 'tidemind_save' ? { readOnlyHint: false, destructiveHint: false, openWorldHint: false } : { readOnlyHint: true, openWorldHint: false } })) };
  if (method === 'tools/call') {
    const spec = SPECS.find(s => s.name === params?.name); if (!spec) throw Object.assign(new Error('Unknown tool'), { rpc: -32602 });
    const n = notes(); if (!n) return { content: [{ type: 'text', text: NONE }], isError: true };
    try { return { content: [{ type: 'text', text: await n.tools[spec.name](params.arguments ?? {}, { chat }) }] }; } catch (e) { return { content: [{ type: 'text', text: e.code === 'gone' || e.code === 'busy' ? e.message : 'TideMind had a problem with this note.' }], isError: true }; }
  }
  throw Object.assign(new Error('Method not found'), { rpc: -32601 });
}
let open = 0, closed = false; const done = () => { if (closed && !open) process.exit(0); };
createInterface({ input: process.stdin }).on('line', async l => {
  if (!l.trim()) return; let m; try { m = JSON.parse(l); } catch { return send({ id: null, error: { code: -32700, message: 'Parse error' } }); }
  if (!m || typeof m !== 'object' || typeof m.method !== 'string' || m.id === undefined) return;
  open++; try { send({ id: m.id, result: await answer(m.method, m.params) }); } catch (e) { send({ id: m.id, error: { code: e.rpc ?? -32603, message: e.rpc ? e.message : 'Internal error' } }); } open--; done();
}).on('close', () => { closed = true; done(); });
