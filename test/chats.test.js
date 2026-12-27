import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { zstdCompressSync, zstdDecompressSync } from 'node:zlib';
import { lead, readClaude, readDeepSeek } from '../src/chatread.js';
import { refresh } from '../src/chatwork.js';
import { openChats, summary } from '../src/chats.js';
import { DatabaseSync } from 'node:sqlite';
import { openNotes } from '../src/notes.js';

const T = Date.UTC(2026, 10, 3, 9), H = 3600e3, temp = () => mkdtempSync(join(tmpdir(), 'tidemind-chat-')), put = (f, t) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, t); return f; };
const msg = (text, id, kind = 'user') => ({ id, role: 'user', content: [{ type: 'text', text }], source: { kind } });
// A DeepSeek chat: turns are [request, answer, more records].
export function deepseek(root, id, turns, { title, folder = 'C:\\Work\\shop', at = T, end = true, head = {} } = {}) {
  const r = [{ type: 'session', version: 4, id: `session-${id}`, createdAt: at, cwd: folder, delegationDepth: 0, ...head }]; let seq = 0, t = at; const add = (type, data) => r.push({ type, seq: ++seq, time: t += 1000, data });
  turns.forEach(([ask, answer, more = []], i) => { add('turn/start', { turn: i + 1 }); add('user/message', msg(ask, `${id}-${i}`)); add('user/message', msg('hidden rules of the app zebra', undefined, 'runtime-context')); more.forEach(m => add(...m)); add('assistant/message', { message: { content: [{ type: 'thinking', thinking: 'secret thoughts giraffe' }, { type: 'text', text: answer }] } }); if (end || i < turns.length - 1) add('turn/end', { turn: i + 1 }); });
  if (title) add('session/title', { title }); return put(join(root, 'work', `session-${id}`, 'session.v4.jsonl.zstd'), zstdCompressSync(Buffer.from(r.map(v => JSON.stringify(v)).join('\n') + '\n')));
}
const claude = (type, extra) => JSON.stringify({ parentUuid: null, isSidechain: false, type, timestamp: new Date(T).toISOString(), cwd: 'C:\\Work\\garden', ...extra }) + '\n';
const asks = (text, id, more = {}) => claude('user', { uuid: id, message: { role: 'user', content: text }, ...more }), says = (text, id, more = []) => claude('assistant', { uuid: id, message: { role: 'assistant', content: [{ type: 'text', text }, ...more] } });
const app = ({ set = {}, dir = temp(), roots = { deepseek: temp(), claude: temp() }, now } = {}) => { const c = openChats({ dir, set: () => set, roots, log: t => c.log.push(t), now }); c.log = []; c.roots = roots; c.dir = dir; return c; };
const alive = setInterval(() => {}, 1000); test.after(() => clearInterval(alive));

test('DeepSeek: only the words of the user and the answers, with the files that changed', () => {
  const f = deepseek(temp(), 'aaaa1111', [['Make a price list', 'Done.', [['tool/call', { name: 'write', arguments: JSON.stringify({ file_path: 'C:\\Work\\shop\\prices.py', content: 'x' }) }], ['tool/call', { name: 'apply_patch', arguments: JSON.stringify({ input: '*** Begin Patch\n*** Update File: list.md\n' }) }], ['agent/inbox/spliced', { inserted: [msg('Also add tax', 'q1')] }], ['user/message', msg('Also add tax', 'q1')]]]], { title: 'Price list' }), c = readDeepSeek(f);
  assert.equal(c.title, 'Price list'); assert.equal(c.turns.length, 1); assert.equal(c.turns[0].ask, 'Make a price list\n\nAlso add tax'); assert.equal(c.turns[0].answer, 'Done.'); assert.deepEqual(c.turns[0].files, ['C:\\Work\\shop\\prices.py', 'list.md']); assert.doesNotMatch(JSON.stringify(c), /zebra|giraffe/);
});
test('chats of helpers are left out, and a running task waits until it is finished', () => {
  assert.equal(readDeepSeek(deepseek(temp(), 'b1', [['x', 'y']], { head: { delegationDepth: 1 } })), undefined);
  const f = deepseek(temp(), 'b2', [['first', 'one'], ['second', 'half']], { end: false }); assert.equal(readDeepSeek(f, T + 60e3).turns.length, 1); assert.equal(readDeepSeek(f, T + H).turns.length, 2, 'after a crash it counts');
});
test('Claude: no commands, notices, summaries, helpers or tool output', () => {
  const f = put(join(temp(), 'cc.jsonl'), asks('Plan the garden<system-reminder>zebra</system-reminder>', 'u1') + says('Roses first.', 'a1', [{ type: 'tool_use', name: 'Write', input: { file_path: 'plan.md' } }]) + says('Roses first.', 'a1') + asks('giraffe', 'm', { isMeta: true }) + asks('giraffe', 's', { isCompactSummary: true }) + asks([{ type: 'tool_result', content: 'giraffe' }], 'r', { toolUseResult: 'x' }) + asks('<command-name>/giraffe</command-name>', 'c') + claude('user', { isSidechain: true, message: { content: 'giraffe' } }) + claude('attachment', { uuid: 'q', attachment: { type: 'queued_command', prompt: 'And tulips', commandMode: 'prompt', origin: { kind: 'human' } } }) + says('Tulips too.', 'a2') + 'not json "type":"user"\n' + JSON.stringify({ type: 'custom-title', customTitle: 'Garden plan' }) + '\n');
  for (const piece of [1 << 22, 97]) { const c = readClaude(f, { piece }); assert.deepEqual(c.turns.map(t => [t.ask, t.answer, t.files]), [['Plan the garden', 'Roses first.', ['plan.md']], ['And tulips', 'Tulips too.', []]]); assert.equal(c.title, 'Garden plan'); }
});
test('secrets never reach the search list', () => { const c = readDeepSeek(deepseek(temp(), 'c1', [['My password is hunter22!', 'Key sk-abcdefghijklmnop1234567 noted']])); assert.doesNotMatch(JSON.stringify(c), /hunter22|sk-abc/); });

test('search finds the right chat and the right message, and opens it', async () => {
  const c = app(); deepseek(c.roots.deepseek, 'd1d1d1d1', [['Hello there my friend', 'Hi.'], ['How is half a cent rounded in the invoice?', 'Half a cent is rounded up with Decimal.']], { title: 'Invoice module' }); deepseek(c.roots.deepseek, 'd2d2d2d2', [['Write a poem about rain', 'Rain falls.']], { title: 'Poem' });
  assert.deepEqual(await c.update(), { chats: 2, changed: 2, bad: 0 }); const [a, ...rest] = c.search('rounding of half a cent'); assert.equal(rest.length, 0); assert.equal(a.title, 'Invoice module'); assert.equal(a.turn, 2); assert.match(a.line, /[Hh]alf a cent/); assert.equal(a.project, 'shop'); assert.equal(a.id, 'session-d1d1d1d1');
  assert.equal(c.find('chat:d1d1d1').key, a.key); assert.equal(c.find('../x'), undefined); assert.equal(c.turns(a.key).length, 2); assert.equal(c.search('zebra').length, 0); for (const odd of ['"', 'a AND OR NOT', "x' OR 1=1 --", '*', '', '学习']) assert.ok(Array.isArray(c.search(odd))); assert.deepEqual(c.log, []); c.close();
});
test('Claude chats are only read after the user switched them on, and leave when switched off', async () => {
  const set = {}, c = app({ set }); put(join(c.roots.claude, 'p', 'e1e1e1e1.jsonl'), asks('Where do the tulips go?', 'u') + says('Near the gate.', 'a')); put(join(c.roots.claude, 'p', 'e1e1e1e1', 'subagents', 'agent-1.jsonl'), asks('tulips helper', 'u') + says('x', 'a'));
  await c.update(); assert.equal(c.search('tulips').length, 0); set.claudeChats = true; await c.update({ force: true }); assert.equal(c.search('tulips').length, 1); set.claudeChats = false; await c.update({ force: true }); assert.equal(c.search('tulips').length, 0); set.chats = false; c.close();
});
test('a chat that grows, and one that is deleted', async () => {
  const c = app({ set: { claudeChats: true } }), f = put(join(c.roots.claude, 'p', 'f1f1f1f1.jsonl'), asks('First about roses', 'u1') + says('Red roses.', 'a1') + asks('Second about tulips', 'u2') + says('Yellow', 'a2')); await c.update();
  appendFileSync(f, says('and white tulips.', 'a3') + asks('Third about oaks', 'u3') + says('Tall oaks.', 'a4')); await c.update({ force: true }); const [k] = c.search('oaks'); assert.deepEqual(c.turns(k.key).map(t => [t.n, t.answer]), [[1, 'Red roses.'], [2, 'Yellow\n\nand white tulips.'], [3, 'Tall oaks.']]); assert.equal(c.search('white tulips')[0].turn, 2); assert.equal(k.title, 'First about roses');
  assert.equal((await c.update({ force: true })).changed, 0); rmSync(f); await c.update({ force: true }); assert.equal(c.search('oaks').length, 0); assert.deepEqual(c.log, []); c.close();
});
test('a running Claude task is added when it is done, without doubles', () => {
  const dir = temp(), root = temp(), list = join(dir, 'chats.db'), f = put(join(root, 'p', 'g1g1g1g1.jsonl'), asks('First', 'u1') + says('One', 'a1') + asks('Second', 'u2')); const go = now => refresh({ list, claude: root, deepseek: '', now }); go(T + 1000); const c = openChats({ dir, set: () => ({ claudeChats: true }) }); assert.equal(c.turns('c-g1g1g1g1').length, 1);
  appendFileSync(f, says('Two', 'a2')); go(T + 2000); assert.equal(c.turns('c-g1g1g1g1').length, 1); go(T + H); assert.deepEqual(c.turns('c-g1g1g1g1').map(t => t.answer), ['One', 'Two']); c.close();
});
test('damaged files and a damaged list do no harm', async () => {
  const c = app(); deepseek(c.roots.deepseek, 'h1h1h1h1', [['About whales', 'Big.']]); put(join(c.roots.deepseek, 'work', 'session-bad', 'session.v4.jsonl.zstd'), 'no zstd'); put(join(c.dir, 'chats.db'), 'this is not a database '.repeat(300)); assert.deepEqual(c.search('whales'), []);
  const r = await c.update(); assert.equal(r.bad, 1); assert.equal(c.search('whales').length, 1); assert.match(c.log.at(-1), /1 old chat\b/); c.close();
});
test('two programs can update the list at the same moment', async () => { const c = app(), d = openChats({ dir: c.dir, set: () => ({}), roots: c.roots }); for (let i = 0; i < 12; i++) deepseek(c.roots.deepseek, `i${i}i${i}i${i}i${i}`, [[`Number ${i} about lakes`, 'Blue.']]); await Promise.all([c.update(), d.update()]); assert.equal(c.search('lakes').length, 12); assert.equal(c.turns('d-i3i3i3i3').length, 1); c.close(); d.close(); });

test('a finished chat gets one note, which follows the chat but not over the user', async () => {
  const set = { keptFrom: T - H }; let now = T + 10 * 60e3; const c = app({ set, now: () => now }), folder = temp(), notes = openNotes(folder); await notes.create(); await notes.write({ folder: 'Projects/shop', title: 'Plan', body: 'Sell plants.' });
  const make = turns => deepseek(c.roots.deepseek, 'j1j1j1j1', turns, { title: 'Price: list / 2' }); make([['Make a price list for the shop with tax included', 'I read the files.\n\nThe price list is ready in prices.py. [[x]]']]); deepseek(c.roots.deepseek, 'j2j2j2j2', [['hi', 'Hello!']]);
  await c.update(); assert.equal((await c.note(notes)).made, 0, 'not finished yet'); now = T + 2 * H; assert.equal((await c.note(notes)).made, 1); let [n] = await notes.search('price list tax'); assert.equal(n.note.path, 'Conversations/2026-11/2026-11-03 Price list 2.md'); assert.match(n.note.body, /\*\*You asked:\*\* Make a price list/); assert.match(n.note.body, /Projects\/shop\/Plan/); assert.doesNotMatch(n.note.body, /\[\[x/); assert.equal(n.note.head.chat, 'd-j1j1j1j1'); assert.equal((await c.note(notes)).made, 0);
  make([['Make a price list for the shop with tax included', 'Ready.'], ['Now add discounts to the list', 'Discounts work.']]); await c.update({ force: true }); now += H; assert.equal((await c.note(notes)).made, 1); n = (await notes.search('discounts'))[0]; assert.match(n.note.body, /Then:[\s\S]*add discounts/);
  await notes.write({ path: n.note.path, body: 'My own words' }); make([['Make a price list for the shop with tax included', 'Ready.'], ['Now add discounts to the list', 'Discounts work.'], ['And one more thing about delivery', 'Fine.']]); await c.update({ force: true }); now += H; assert.equal((await c.note(notes)).made, 0); assert.equal((await notes.get(n.note.path)).body, 'My own words'); c.close();
});
test('a removed note stays away, and older chats are only noted when asked', async () => {
  const set = { keptFrom: T + H }, c = app({ set, now: () => T + 9 * H }), notes = openNotes(temp()); await notes.create(); const make = more => deepseek(c.roots.deepseek, 'k1k1k1k1', [['Please explain how the tide tables of the harbour work', 'The moon pulls the water.'], ...more], { at: more.length ? T + 4 * H : T }); make([]); await c.update(); assert.equal((await c.note(notes)).made, 0); assert.equal((await c.state(notes)).older, 1);
  assert.equal((await c.note(notes, { all: true })).made, 1); assert.equal((await c.state(notes)).older, 0); const [n] = await notes.search('tide'); await notes.remove(n.note.path); make([['And what about the spring tide in March?', 'Higher.']]); await c.update({ force: true }); assert.equal((await c.note(notes)).made, 0); assert.equal((await notes.search('tide')).length, 0); c.close();
});
test('a chat can be opened right after the start, before the list was read', async () => {
  const { makeTools } = await import('../src/tools.js'), c = app(), notes = openNotes(temp()); await notes.create(); deepseek(c.roots.deepseek, 'e5e5e5e5-1', [['When do we cut the roses?', 'In late January.']], { title: 'Roses' });
  const t = makeTools(notes, { who: 'DeepSeek', chats: c }); assert.match(await t.tidemind_open({ note: 'chat:e5e5e5e5' }), /late January/); assert.match(await t.tidemind_open({ note: 'chat:00000000' }), /no old chat/);
});

test('the first words of a reply say what came out, with the names of a table behind them', () => {
  assert.equal(lead('**Both models work.** I made one picture with each of them, and both came out clean.\n\n| Model | Time |\n|---|---|\n| **Z-Image** | 13 s |\n| RealVis | 33 s |\n\nMore.'), 'Both models work. I made one picture with each of them, and both came out clean. (Z-Image; RealVis)');
  assert.equal(lead('## Result\nYou have [5 models](https://x.example), and all of them are tested and work well here.'), 'You have 5 models, and all of them are tested and work well here.'); assert.equal(lead('Deleted:\n\n- the first one\n- the second one\n\nBye.'), 'Deleted: the first one; the second one Bye.');
  assert.equal(lead('```js\nlet a = 1\n```'), ''); assert.equal(lead('| a | b |\n|---|---|\n| 1 | 2 |'), ''); assert.equal(lead(''), ''); const long = lead('This is a sentence of some length. '.repeat(20)); assert.ok(long.length <= 200 && long.endsWith('.')); assert.match(lead('word '.repeat(100)), /word …$/); assert.match(lead('یہ ایک جواب ہے۔'), /جواب/);
});
test('each request stands beside its own answer, also when the app recorded it before the task began', () => {
  const root = temp(), f = deepseek(root, 'q1q1q1q1', [['First thing', 'One.'], ['Second thing', 'Two.'], ['Third thing', 'Three.']]), lines = zstdDecompressSync(readFileSync(f)).toString().trim().split('\n').map(l => JSON.parse(l)), out = [];
  for (const [i, l] of lines.entries()) { if (l.type === 'turn/start') out.push({ type: 'agent/inbox/spliced', time: l.time, data: { target: 'next-turn', inserted: [lines[i + 1].data] } }); out.push(l); } writeFileSync(f, zstdCompressSync(Buffer.from(out.map(l => JSON.stringify(l)).join('\n') + '\n')));
  assert.deepEqual(readDeepSeek(f, T + 9 * H).turns.map(t => [t.ask, t.answer, t.leads]), [['First thing', 'One.', ['One.']], ['Second thing', 'Two.', ['Two.']], ['Third thing', 'Three.', ['Three.']]]);
});
test('of several replies the first and the last count, and words between tool calls do not', () => {
  const KEY = `sk-${'ant'}-api03-${'aB3x'.repeat(12)}`, say = (text, id, stop, more = []) => claude('assistant', { uuid: id, message: { role: 'assistant', stop_reason: stop, content: [{ type: 'text', text }, ...more] } }), use = [{ type: 'tool_use', name: 'Bash', input: {} }];
  const f = put(join(temp(), 'dd.jsonl'), asks('Download both please', 'u1') + say('I look at the folder.', 'a1', 'tool_use', use) + say('Both are downloading now.', 'a2', 'end_turn') + say('Still going.', 'a3', 'end_turn') + say(`Both work. The key is ${KEY}`, 'a4', 'end_turn') + asks('Thanks', 'u2') + say('I stopped here', 'a5', 'tool_use', use));
  const [a, b] = readClaude(f, { now: T + 9 * H }).turns; assert.equal(a.leads.length, 2); assert.equal(a.leads[0], 'Both are downloading now.'); assert.match(a.leads[1], /^Both work\./); assert.ok(!a.leads[1].includes(KEY.slice(0, 20))); assert.deepEqual(b.leads, []);
});
test('a summary marks pasted text, answers every message and leaves none of up to 30 out', () => {
  const c = { app: 'Claude', first: T, turns: 20 }, turn = (n, ask, ...leads) => ({ n, ask, answer: leads.at(-1) ?? '', leads, files: [] }), many = n => Array.from({ length: n }, (_, i) => turn(i + 1, `Question number ${i + 1} here`, `Reply ${i + 1}.`));
  const s = summary(c, [turn(1, 'Which models fit? <pasted_content id="1">Flux is the gold standard</pasted_content>', 'Skip Flux.'), turn(2, '<pasted_content id="2">only this</pasted_content>', 'Seen.', 'Done.'), turn(3, 'yes', 'It runs.')]);
  assert.match(s, /\*\*You asked:\*\* Which models fit\? \(with pasted text\)/); assert.match(s, /\*\*Pasted text, not a result of this chat\*\* \(25 letters\), it starts with: Flux is/); assert.match(s, /\*\*Answer:\*\* Skip Flux\./); assert.match(s, /\(2\)\*\* "\(only pasted text\)" \*\*Answer:\*\* Seen\. \*\*Later:\*\* Done\./); assert.doesNotMatch(s, /pasted_content/); assert.match(s, /\(3\)\*\* "yes"\n/, 'the end is not said twice');
  const m = summary(c, many(31)); for (let i = 2; i <= 31; i++) assert.ok(m.includes(`**(${i})**`), `message ${i}`); assert.doesNotMatch(m, /more messages/); const big = summary(c, many(200)); assert.match(big, /… 169 more messages …/); assert.ok(big.length < 9000); assert.match(summary(c, [{ n: 1, ask: 'Old list without replies', answer: 'x', files: [] }]), /You asked/);
});
test('a list of an older TideMind is filled up, and the older one can go on beside it', async () => {
  const c = app(); deepseek(c.roots.deepseek, 'r1r1r1r1', [['How high is the tide', 'Two metres.']]); await c.update(); c.close(); const file = join(c.dir, 'chats.db'), old = () => { const db = new DatabaseSync(file); return db; };
  let db = old(); db.exec('ALTER TABLE turns DROP COLUMN leads'); db.close(); assert.equal(c.turns('d-r1r1r1r1')[0].leads, undefined); assert.equal(c.search('tide').length, 1); c.close(); await c.update({ force: true }); assert.deepEqual(c.turns('d-r1r1r1r1')[0].leads, ['Two metres.']); assert.equal(c.search('tide').length, 1);
  db = old(); db.exec("UPDATE turns SET leads = NULL"); db.close(); await c.update({ force: true }); assert.deepEqual(c.turns('d-r1r1r1r1')[0].leads, ['Two metres.']); assert.deepEqual(c.log, []); c.close();
});
test('older summaries are written again once, but never over the user or a note an AI wrote', async () => {
  const set = { keptFrom: T - H }; let now = T + 5 * H; const c = app({ set, now: () => now }), notes = openNotes(temp()); await notes.create(); const ids = ['s1s1s1s1', 's2s2s2s2', 's3s3s3s3', 's4s4s4s4']; for (const id of ids) deepseek(c.roots.deepseek, id, [[`Please explain the harbour of ${id} in detail`, 'It is deep.'], ['And the ships?', 'They are big.']], { title: id }); await c.update(); assert.equal((await c.note(notes)).made, 4);
  const at = async id => (await notes.all()).find(n => n.head.chat === `d-${id}`), k = await notes.kept(), form = body => body.replace(/\s+\*\*Answer:\*\* [^\n]*/g, ''); for (const id of ids) { const n = await at(id), key = `d-${id}`, text = id === 's4s4s4s4' ? 'The user wanted to know the harbour.' : form(n.body), r = await notes.keep({ path: n.path, version: n.version, title: 'x', folder: 'Conversations', text, chat: key, by: 'TideMind' }); k[key] = { path: r.path, version: r.version, last: k[key].last }; } await notes.kept(k);
  await notes.write({ path: (await at('s3s3s3s3')).path, body: 'My own words' }); assert.doesNotMatch((await at('s1s1s1s1')).body, /Answer:/); const before = (await notes.changes()).length; assert.equal((await c.note(notes)).made, 0); for (const id of ids.slice(0, 2)) assert.match((await at(id)).body, /ships\?" \*\*Answer|\*\*Answer:\*\* It is deep/); assert.equal((await at('s3s3s3s3')).body, 'My own words'); assert.match((await at('s4s4s4s4')).body, /^The user wanted/);
  assert.equal((await notes.changes()).length, before + 1, 'one change'); const v = (await at('s1s1s1s1')).version; await c.note(notes); assert.equal((await at('s1s1s1s1')).version, v); c.close();
});
test('an opened summary says how to open the whole chat, if the AI may read it', async () => {
  const { makeTools } = await import('../src/tools.js'), c = app({ set: { keptFrom: T - H }, now: () => T + 5 * H }), notes = openNotes(temp()); await notes.create(); await notes.write({ folder: 'Ideas', title: 'Mine', body: 'Mine.' }); deepseek(c.roots.deepseek, 't1t1t1t1', [['Please explain the lighthouse and its lamp in detail', 'It is bright.'], ['And the lamp?', 'New.']], { title: 'Lighthouse' }); await c.update(); await c.note(notes); const path = (await notes.search('lighthouse'))[0].note.path;
  const t = makeTools(notes, { who: 'DeepSeek', chats: c }), o = await t.tidemind_open({ note: path }); assert.match(o, /It is short\.[\s\S]*chat:t1t1t1t1/); assert.match(await t.tidemind_open({ note: 'chat:t1t1t1t1', page: 2 }), /New\./); assert.doesNotMatch(await t.tidemind_open({ note: 'Ideas/Mine.md' }), /It is short/); assert.doesNotMatch(await makeTools(notes, { who: 'DeepSeek' }).tidemind_open({ note: path }), /It is short/); c.close();
});

const call = (name, args = {}) => ['tool/call', { name, arguments: JSON.stringify(args) }], code = text => call('run_code', { code: text });
test('it is known which tasks only looked into the notes', () => {
  const f = deepseek(temp(), 'v1v1v1v1', [['a', 'x', [call('tidemind_find', { words: 'x' })]], ['b', 'x', [code("const r = await tools.tidemind_find({ words: 'x' }); print(await tools['tidemind_open']({ note: 'y' }))")]], ['c', 'x', [code("await tools.tidemind_open({ note: 'y' }); await tools.pwsh({ command: 'dir' })")]], ['d', 'x', [call('tidemind_open'), call('tidemind_save')]], ['e', 'x'], ['f', 'x', [code("const fs = require('fs'); await tools.tidemind_find({})")]], ['g', 'x', [call('tidemind_open'), call('write', { file_path: 'a.md' })]]]);
  assert.deepEqual(readDeepSeek(f, T + 9 * H).turns.map(t => t.look), [1, 1, 2, 2, 0, 2, 2]);
  const use = name => [{ type: 'tool_use', name, input: {} }], c = put(join(temp(), 'ee.jsonl'), asks('What do my notes say?', 'u1') + says('This.', 'a1', use('mcp__tidemind__tidemind_find')) + asks('Now build it', 'u2') + says('Built.', 'a2', use('Bash')) + asks('Thanks', 'u3') + says('Welcome.', 'a3')); assert.deepEqual(readClaude(c, { now: T + 9 * H }).turns.map(t => t.look), [1, 2, 0]);
});
test('a chat that only asked about the notes gets no note, unless the user asks for it, and stands lower in the search', async () => {
  const c = app({ set: { keptFrom: T - H }, now: () => T + 9 * H }), notes = openNotes(temp()); await notes.create(); const look = [call('tidemind_find')];
  deepseek(c.roots.deepseek, 'w1w1w1w1', [['What do my notes say about the lighthouse lamp?', 'The lighthouse lamp is green.', look], ['Thanks', 'Welcome.']], { title: 'Lighthouse lamp', at: T + H }); deepseek(c.roots.deepseek, 'w2w2w2w2', [['Please paint the lighthouse lamp in the drawing', 'The lighthouse lamp is red now.', [call('write', { file_path: 'a.svg' })]]], { title: 'Drawing' }); deepseek(c.roots.deepseek, 'w3w3w3w3', [['What do my notes say about the lighthouse door?', 'It is blue.', look], ['Then explain to me in detail how such a door is built and why it is so thick', 'Because of the waves. '.repeat(30)]], { title: 'Door' });
  await c.update(); assert.equal((await c.note(notes)).made, 2); assert.deepEqual((await notes.all()).map(n => n.head.chat).filter(Boolean).sort(), ['d-w2w2w2w2', 'd-w3w3w3w3']); const s = c.search('lighthouse lamp'); assert.equal(s[0].key, 'd-w2w2w2w2'); assert.equal(s.find(o => o.key === 'd-w1w1w1w1').look, true);
  const { makeTools } = await import('../src/tools.js'); assert.match(await makeTools(notes, { who: 'DeepSeek', chats: c }).tidemind_find({ words: 'lighthouse lamp' }), /w1w1w1w1[^\n]*only repeats the notes/);
  assert.equal((await c.note(notes, { key: 'd-w1w1w1w1' })).made, 1, 'the user asked for it'); await c.note(notes); assert.ok((await notes.all()).some(n => n.head.chat === 'd-w1w1w1w1'), 'and it stays'); c.close();
});
test('copied answers of an older TideMind go once, one undo brings them back, and changed ones stay', async () => {
  const c = app({ set: { keptFrom: T - H }, now: () => T + 9 * H }), notes = openNotes(temp()); await notes.create(); const ids = ['x1x1x1x1', 'x2x2x2x2', 'x3x3x3x3'], k = {}; for (const id of ids) deepseek(c.roots.deepseek, id, [[`What do my notes say about ${id} and its long story?`, 'Wrong words.', [call('tidemind_find')]]], { title: id }); await c.update();
  for (const id of ids) { const key = `d-${id}`, r = await notes.keep({ title: id, folder: 'Conversations', text: summary(c.find(key), c.turns(key)), chat: key, by: 'TideMind' }); k[key] = { path: r.path, version: r.version, last: c.find(key).last, form: 2 }; } await notes.kept(k); await notes.write({ path: k['d-x3x3x3x3'].path, body: 'My own words' }); const before = (await notes.changes()).length;
  await c.note(notes); const left = async () => (await notes.all()).map(n => n.head.chat).filter(Boolean).sort(); assert.deepEqual(await left(), ['d-x3x3x3x3']); const h = await notes.changes(); assert.equal(h.length, before + 1, 'one change'); await notes.undo(h[0].id); assert.deepEqual(await left(), ids.map(i => `d-${i}`)); await c.note(notes); assert.deepEqual(await left(), ids.map(i => `d-${i}`), 'they stay after the undo'); assert.deepEqual(c.log, []); c.close();
});
test('the summary of a chat that goes on is fresh when an AI opens it, and nothing is written', async () => {
  const { makeTools } = await import('../src/tools.js'); let now = T + 5 * H; const c = app({ set: { keptFrom: T - H }, now: () => now }), notes = openNotes(temp()); await notes.create(); const one = ['Please explain the harbour crane in detail', 'It lifts ten tons.'], two = ['And how do we repair the crane?', 'With a new cable.'], grow = more => deepseek(c.roots.deepseek, 'y1y1y1y1', [one, ...more], { title: 'Crane', at: more.length ? T + 4.9 * H : T });
  grow([]); await c.update(); await c.note(notes); const n = (await notes.all()).find(n => n.head.chat), t = makeTools(notes, { who: 'DeepSeek', chats: c }); assert.doesNotMatch(await t.tidemind_open({ note: n.path }), /made just now/); assert.doesNotMatch(await t.tidemind_find({ words: 'harbour crane' }), /went on after/);
  grow([two]); await c.update({ force: true }); const changes = (await notes.changes()).length, o = await t.tidemind_open({ note: n.path }); assert.match(o, /With a new cable\./); assert.match(o, /made just now/); assert.equal((await notes.changes()).length, changes); assert.doesNotMatch((await notes.all()).find(x => x.path === n.path).body, /new cable/);
  assert.doesNotMatch(await makeTools(notes, { who: 'DeepSeek' }).tidemind_open({ note: n.path }), /new cable/, 'not when chats are not shared'); await notes.write({ path: n.path, body: 'My own words about the crane' }); const mine = await t.tidemind_open({ note: n.path }); assert.match(mine, /My own words/); assert.doesNotMatch(mine, /new cable\./); c.close();
});
