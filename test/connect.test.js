import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONNECTOR, byHand, claudeFile, connect, disconnect, linkState, runners, works } from '../src/connect.js';
import { sendOnce } from '../src/ask.js';

const temp = () => mkdtempSync(join(tmpdir(), 'tidemind-c-')), node = { command: process.execPath, env: {} }, tries = [node];
const claude = v => { const d = temp(), file = join(d, '.claude.json'); if (v !== undefined) writeFileSync(file, typeof v === 'string' ? v : JSON.stringify(v)); return file; }, get = f => JSON.parse(readFileSync(f, 'utf8'));

test('one click adds one entry, a second click takes it away, and nothing else changes', async () => {
  const old = { numStartups: 7, name: 'Zoë 🎉', mcpServers: { other: { type: 'http', url: 'https://example.com' } }, projects: { 'C:/work': { mcpServers: {} } } }, file = claude(old);
  assert.equal(linkState({ file }), 'off'); assert.deepEqual(await connect({ file, tries }), { link: 'on' });
  assert.deepEqual(get(file), { ...old, mcpServers: { ...old.mcpServers, tidemind: { type: 'stdio', command: process.execPath, args: [CONNECTOR], env: {} } } });
  await connect({ file, tries }); assert.equal(Object.keys(get(file).mcpServers).length, 2); assert.deepEqual(await disconnect({ file }), { link: 'off' }); assert.deepEqual(get(file), old); assert.deepEqual(readdirSync(join(file, '..')), ['.claude.json'], 'no lock or half file stays');
  const plain = claude({ a: 1 }); await connect({ file: plain, tries }); assert.equal(linkState({ file: plain }), 'on');
});
test('it never makes, repairs or overwrites what is not its own', async () => {
  const none = claude(); assert.equal(linkState({ file: none }), 'no-claude'); await assert.rejects(connect({ file: none, tries }), /not found on this PC/); assert.equal(existsSync(none), false);
  for (const bad of ['{"a":', '[]', '{"mcpServers":[]}', '']) { const file = claude(bad); assert.equal(linkState({ file }), 'broken'); await assert.rejects(connect({ file, tries }), /cannot be read/); await disconnect({ file }); assert.equal(readFileSync(file, 'utf8'), bad); }
  const other = { mcpServers: { tidemind: { command: 'somebody-else', args: [] } } }, file = claude(other); assert.equal(linkState({ file }), 'other'); await assert.rejects(connect({ file, tries }), /another connection/); await disconnect({ file }); assert.deepEqual(get(file), other);
});
test('a moved TideMind or a removed Node.js is noticed and repaired', async () => {
  const at = join(temp(), 'dsh-tidemind', 'src', 'mcp.js'), file = claude({ mcpServers: { tidemind: { type: 'stdio', command: 'node', args: [at] } } }); assert.equal(linkState({ file }), 'old'); await connect({ file, tries }); assert.equal(linkState({ file }), 'on');
  const v = get(file); v.mcpServers.tidemind.command = join(temp(), 'gone', 'node.exe'); writeFileSync(file, JSON.stringify(v)); assert.equal(linkState({ file }), 'old');
});
test('the connector is tried first, and a program that cannot start it is passed over', async () => {
  assert.equal(await works(node), true); const bad = join(temp(), 'bad.js'); writeFileSync(bad, 'process.exit(1)'); assert.equal(await works(node, bad), false); assert.equal(await works({ command: join(temp(), 'no.exe'), env: {} }), false);
  const mute = join(temp(), 'mute.js'); writeFileSync(mute, 'setInterval(() => {}, 1000)'); assert.equal(await works(node, mute, 400), false);
  const file = claude({ a: 1 }); await assert.rejects(connect({ file, tries: [{ command: join(temp(), 'no.exe'), env: {} }] }), /did not start/); assert.deepEqual(get(file), { a: 1 });
  await connect({ file, tries: [{ command: join(temp(), 'no.exe'), env: {} }, node] }); assert.equal(get(file).mcpServers.tidemind.command, process.execPath);
});
test('it waits while Claude writes, gives up politely, and passes a lock that was left behind', async () => {
  const file = claude({ a: 1 }), lock = file + '.lock'; mkdirSync(lock); setTimeout(() => { writeFileSync(file, '{"a":2}'); rmdirSync(lock); }, 1500); await connect({ file, tries }); assert.equal(get(file).a, 2, 'the change of Claude is kept'); assert.equal(linkState({ file }), 'on');
  mkdirSync(lock); await assert.rejects(disconnect({ file }), /Try again in a moment/); assert.equal(linkState({ file }), 'on'); assert.ok(existsSync(lock)); const long = new Date(Date.now() - 60e3); utimesSync(lock, long, long); await disconnect({ file }); assert.equal(linkState({ file }), 'off');
});
test('it finds the file and the programs, and other programs get the same entry', () => {
  assert.equal(claudeFile({ CLAUDE_CONFIG_DIR: join('x', 'y') }), join('x', 'y', '.claude.json')); const list = runners({ PATH: '' }); assert.deepEqual(list, [{ command: process.execPath, env: {} }]); assert.equal(runners({ PATH: '', DSH_HOME: 'D:/dsh' })[0].env.DSH_HOME, 'D:/dsh');
  assert.deepEqual(JSON.parse(byHand()).mcpServers.tidemind.args, [CONNECTOR]);
});
test('a model that allows only short answers is asked again without our limit, other faults are not repeated', async () => {
  const llm = (...ends) => { const sent = []; return { sent, stream: async function* (o) { sent.push(o); const end = ends[sent.length - 1]; if (end.kind === 'stop') { yield { type: 'text-delta', text: 'yes' }; yield { type: 'usage', usage: { outputTokens: 1 } }; } else yield { type: 'usage', usage: { inputTokens: 0, outputTokens: 0 } }; yield { type: 'finish', reason: end }; } }; }, ask = l => sendOnce(l, { provider: 'openai', model: 'gpt', system: 's', text: 't', most: 5000 }), fail = code => ({ kind: 'error', failure: { code } });
  const a = llm(fail('INVALID_REQUEST'), { kind: 'stop' }); assert.equal((await ask(a)).text, 'yes'); assert.equal(a.sent[0].maxTokens, 5000); assert.equal('maxTokens' in a.sent[1], false);
  const b = llm(fail('UNSUPPORTED_REASONING_EFFORT'), fail('INVALID_REQUEST'), { kind: 'stop' }); assert.equal((await ask(b)).text, 'yes'); assert.equal('reasoningEffort' in b.sent[2], false);
  for (const code of ['AUTH', 'QUOTA', 'TRANSPORT', 'CONTENT_REFUSED']) { const c = llm(fail(code)); assert.equal((await ask(c)).failed, true); assert.equal(c.sent.length, 1); } const d = llm(fail('INVALID_REQUEST'), fail('INVALID_REQUEST')); assert.equal((await ask(d)).failed, true); assert.equal(d.sent.length, 2);
});
