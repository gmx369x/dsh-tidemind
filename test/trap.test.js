import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTraps, blockIn, commandsIn } from '../src/trap.js';

const BLOCKED = "ERROR: test_saves\r\nTraceback (most recent call last):\r\n  File \"C:\\Users\\Some One\\bill\\test_bill.py\", line 9, in test_saves\r\n    with tempfile.TemporaryDirectory() as d:\r\nPermissionError: [Errno 13] Permission denied: 'C:\\\\Users\\\\Some One\\\\tmp1\\\\bill.csv'\r\n";
const call = (id, command, name = 'pwsh') => ({ type: 'tool/call', data: { callId: id, name, arguments: JSON.stringify({ command }) } });
const result = (id, text) => ({ type: 'tool/result', data: { message: { toolCallId: id, content: [{ type: 'text', text }], isError: false } } });
const run = (traps, ...steps) => { let i = 0; return steps.map(([command, text, name]) => { const id = `c${++i}-${Math.random()}`; traps.event('s', call(id, command, name)); traps.event('s', result(id, text)); return traps.take('s'); }); };
const TEST = 'python -m unittest test_bill -v';

test('the same block twice, then the same command works: once', () => {
  const t = makeTraps(); t.event('s', { type: 'turn/start', data: {} });
  const r = run(t, [TEST, BLOCKED], [TEST, BLOCKED], ['python -c "print(1)"', 'ok'], ['Remove-Item x; python -m unittest test_bill', 'Ran 15 tests\r\nOK'], [TEST, 'OK']);
  assert.deepEqual(r.map(x => x?.kind), ['met', undefined, undefined, 'free', undefined]); assert.equal(r[3].times, 2); assert.match(r[0].words, /TemporaryDirectory/); assert.doesNotMatch(r[0].words, /Some One|Users/, 'no paths');
});
test('one block, a block that stays, and other failures ask for nothing', () => {
  const free = list => list.filter(x => x?.kind === 'free').length;
  assert.equal(free(run(makeTraps(), [TEST, BLOCKED], [TEST, 'OK'])), 0); assert.equal(free(run(makeTraps(), [TEST, BLOCKED], [TEST, BLOCKED], [TEST, BLOCKED])), 0); assert.equal(free(run(makeTraps(), [TEST, BLOCKED], [TEST, BLOCKED], ['npm test', 'OK'])), 0);
  assert.equal(free(run(makeTraps(), [TEST, 'AssertionError: 1 != 2'], [TEST, 'AssertionError: 1 != 2'], [TEST, 'OK'])), 0, 'a normal mistake in code');
  const t = makeTraps(); run(t, [TEST, BLOCKED], [TEST, BLOCKED]); t.event('s', { type: 'turn/start', data: {} }); assert.equal(free(run(t, [TEST, 'OK'])), 0, 'a new task starts at zero');
});
test('a lesson DeepSeek saved itself is not asked for again', () => {
  const t = makeTraps(); run(t, [TEST, BLOCKED], [TEST, BLOCKED]); t.event('s', { type: 'tool/ptc-dispatch-start', data: { name: 'tidemind_save', arguments: { folder: 'Lessons', title: 'x' } } }); assert.equal(run(t, [TEST, 'OK'])[0], undefined);
});
test('it works inside run_code, and text in files is no block', () => {
  const code = s => `const r = await tools.pwsh({ command: "${s}" }); inspect(r);`; assert.deepEqual(run(makeTraps(), [code('python -m unittest -v'), BLOCKED, 'run_code'], [code('python -m unittest -v'), BLOCKED, 'run_code'], [code('python -m unittest'), 'OK', 'run_code']).map(x => x?.kind), ['met', undefined, 'free']);
  assert.equal(blockIn('12:     raise PermissionError: no\nexcept PermissionError as e:'), undefined); assert.equal(run(makeTraps(), ['x', BLOCKED, 'read'])[0], undefined, 'only commands count');
  assert.equal(blockIn("Error: EACCES: permission denied, open 'C:\\x'")?.name, 'Permission denied'); assert.equal(blockIn("Remove-Item : Access to the path 'C:\\x y' is denied.")?.name, 'Permission denied'); assert.equal(blockIn("UnicodeEncodeError: 'charmap' codec can't encode")?.name, 'UnicodeEncodeError'); assert.equal(blockIn("jq : The term 'jq' is not recognized as the name of a cmdlet")?.name, 'a missing program');
  assert.deepEqual(commandsIn(JSON.stringify({ command: 'cd x; python -m unittest a -v; npm run build -- --x; python -c "1"' })), ['python -m unittest', 'npm run build']);
});
test('odd events never throw', () => { const t = makeTraps(); for (const e of [undefined, {}, { type: 'tool/result' }, { type: 'tool/result', data: {} }, { type: 'tool/call', data: { callId: 1, name: 'pwsh', arguments: 5 } }, { type: 'tool/call', data: { name: 'pwsh', arguments: '{' } }]) t.event('s', e); assert.equal(t.take('s'), undefined); t.close('s'); });
