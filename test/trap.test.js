import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTraps, blockIn, commandsIn } from '../src/trap.js';
import { shieldFor } from '../src/shield.js';

const BLOCKED = "[stderr]\r\nERROR: test_saves\r\nTraceback (most recent call last):\r\n  File \"C:\\Users\\Some One\\bill\\test_bill.py\", line 9, in test_saves\r\n    with tempfile.TemporaryDirectory() as d:\r\nPermissionError: [Errno 13] Permission denied: 'C:\\\\Users\\\\Some One\\\\tmp1\\\\bill.csv'\r\n[exit code: 1]";
const call = (id, command, name = 'pwsh') => ({ type: 'tool/call', data: { callId: id, name, arguments: JSON.stringify({ command }) } });
const result = (id, text) => ({ type: 'tool/result', data: { message: { toolCallId: id, content: [{ type: 'text', text }], isError: false } } });
const run = (traps, ...steps) => { let i = 0; return steps.map(([command, text, name]) => { const id = `c${++i}-${Math.random()}`; traps.event('s', call(id, command, name)); traps.event('s', result(id, text)); return traps.take('s'); }); };
const TEST = 'python -m unittest test_bill -v';
// run_code with the tools it called: [name, arguments, text, isError]. The way the app writes it down.
let n = 0; const inside = (t, inner, text, { error = false, args } = {}) => {
  const id = `r${++n}`; t.event('s', { type: 'tool/call', data: { callId: id, name: 'run_code', arguments: JSON.stringify(args ?? { code: inner.map(([name, a]) => `print(await tools.${name}(${JSON.stringify(a)}))`).join('\n') || 'print(1)' }) } });
  inner.forEach(([name, a, out, bad], i) => { const d = { rootCallId: id, subCallId: `${id}:${i}`, name, arguments: a }; t.event('s', { type: 'tool/ptc-dispatch-start', data: d }); t.event('s', { type: 'tool/ptc-dispatch', data: { ...d, isError: !!bad, content: [{ type: 'text', text: out }] } }); });
  t.event('s', { type: 'tool/result', data: { message: { toolCallId: id, isError: error, content: [{ type: 'text', text }] } } }); return t.take('s');
};
const watch = () => { const seen = [], good = [], t = makeTraps({ trouble: (_id, x) => seen.push(x), ok: (_id, x) => good.push(x) }); return { t, seen, good }; };
const EPERM = "Error: EPERM: operation not permitted, lstat 'C:\\Users\\Someone\\AppData'", NOTE = `- Permission denied at AppData stops run_code [Skills/Permission denied at AppData stops run_code.md]: **What stops you:** \`${EPERM}\`\n\n**What stops you:** \`${EPERM}\`. It stops run_code before it starts.\n${EPERM}`;

test('the same block twice, then the same command works: once', () => {
  const t = makeTraps(); t.event('s', { type: 'turn/start', data: {} });
  const r = run(t, [TEST, BLOCKED], [TEST, BLOCKED], ['python -c "print(1)"', 'ok'], ['Remove-Item x; python -m unittest test_bill', 'Ran 15 tests\r\nOK'], [TEST, 'OK']);
  assert.deepEqual(r.map(x => x?.kind), ['met', undefined, undefined, 'free', undefined]); assert.equal(r[3].times, 2); assert.match(r[0].words, /TemporaryDirectory/); assert.doesNotMatch(r[0].words, /Some One|Users/, 'no paths');
});
test('one block, a block that stays, and other failures ask for nothing', () => {
  const free = list => list.filter(x => x?.kind === 'free').length;
  assert.equal(free(run(makeTraps(), [TEST, BLOCKED], [TEST, 'OK'])), 0); assert.equal(free(run(makeTraps(), [TEST, BLOCKED], [TEST, BLOCKED], [TEST, BLOCKED])), 0); assert.equal(free(run(makeTraps(), [TEST, BLOCKED], [TEST, BLOCKED], ['npm test', 'OK'])), 0);
  assert.equal(free(run(makeTraps(), [TEST, '[stderr]\nAssertionError: 1 != 2\n[exit code: 1]'], [TEST, '[stderr]\nAssertionError: 1 != 2\n[exit code: 1]'], [TEST, 'OK'])), 0, 'a normal mistake in code');
  const t = makeTraps(); run(t, [TEST, BLOCKED], [TEST, BLOCKED]); t.event('s', { type: 'turn/start', data: {} }); assert.equal(free(run(t, [TEST, 'OK'])), 0, 'a new task starts at zero');
});
test('a lesson DeepSeek saved itself is not asked for again', () => {
  const t = makeTraps(); run(t, [TEST, BLOCKED], [TEST, BLOCKED]); t.event('s', { type: 'tool/ptc-dispatch-start', data: { name: 'tidemind_save', arguments: { folder: 'Lessons', title: 'x' } } }); assert.equal(run(t, [TEST, 'OK'])[0], undefined);
});
test('it works inside run_code, and text in files is no block', () => {
  const t = makeTraps(); assert.deepEqual([['python -m unittest -v', BLOCKED], ['python -m unittest -v', BLOCKED], ['python -m unittest', 'OK']].map(([c, text]) => inside(t, [['pwsh', { command: c }, text]], text)?.kind), ['met', undefined, 'free']);
  assert.equal(blockIn('12:     raise PermissionError: no\nexcept PermissionError as e:'), undefined); assert.equal(run(makeTraps(), ['x', BLOCKED, 'read'])[0], undefined, 'only commands count');
  assert.equal(blockIn("Error: EACCES: permission denied, open 'C:\\x'")?.name, 'Permission denied'); assert.equal(blockIn("Remove-Item : Access to the path 'C:\\x y' is denied.")?.name, 'Permission denied'); assert.equal(blockIn("UnicodeEncodeError: 'charmap' codec can't encode")?.name, 'UnicodeEncodeError'); assert.equal(blockIn("jq : The term 'jq' is not recognized as the name of a cmdlet")?.name, 'a missing program');
  assert.deepEqual(commandsIn(JSON.stringify({ command: 'cd x; python -m unittest a -v; npm run build -- --x; python -c "1"' })), ['python -m unittest', 'npm run build']);
});
test('odd events never throw', () => { const t = makeTraps(); for (const e of [undefined, {}, { type: 'tool/result' }, { type: 'tool/result', data: {} }, { type: 'tool/call', data: { callId: 1, name: 'pwsh', arguments: 5 } }, { type: 'tool/call', data: { name: 'pwsh', arguments: '{' } }]) t.event('s', e); assert.equal(t.take('s'), undefined); t.close('s'); });

test('reading about an error is no error: notes, files, pages, logs, and what run_code prints of them', () => {
  const { t, seen, good } = watch();
  // This is the chat in which TideMind 1.0 took its own note for a new trouble.
  assert.equal(inside(t, [['tidemind_find', { words: 'permission error' }, NOTE], ['tidemind_open', { note: 'x' }, NOTE]], NOTE), undefined);
  for (const [name, args] of [['read', { file_path: 'C:\\x\\log.txt' }], ['grep', { pattern: 'EPERM' }], ['web_fetch', { url: 'https://help.example' }], ['web_search', { query: 'EPERM' }], ['mcp__docs__search', { q: 'EPERM' }], ['deja_search', { q: 'x' }], ['tidecheck_points', {}], ['skill', { name: 'tide-x' }], ['agent', { prompt: 'x' }]]) {
    assert.equal(inside(t, [[name, args, NOTE]], NOTE), undefined, name); for (const f of [e => e]) { const id = 'd' + ++n; t.event('s', f({ type: 'tool/call', data: { callId: id, name, arguments: JSON.stringify(args) } })); t.event('s', result(id, NOTE)); }
  }
  assert.equal(inside(t, [], NOTE), undefined, 'a file that the code itself read'); assert.equal(inside(t, [['tidemind_open', { note: 'gone' }, NOTE, true]], NOTE), undefined, 'even when a TideMind tool says no');
  for (const c of ["Get-Content 'C:\\x\\old log.txt'", 'cat app.log | Select-String EPERM -Context 2', 'type error.txt', 'rg -n "Permission denied" .', 'git log -3', 'git -C C:\\x diff HEAD~1', 'git --no-pager show HEAD', '$x = Get-Content a.log; $x | Select-Object -Last 20', 'cd C:\\x; Get-ChildItem -Recurse | Select-String "EACCES"', 'curl https://help.example/eperm', 'tail -n 50 build.log && echo done', 'Get-Content @"\na; rm b\n"@']) assert.equal(run(t, [c, NOTE])[0], undefined, c);
  assert.deepEqual(seen.map(x => x.line), []); assert.ok(good.length, 'and these tools worked');
});
test('a command that ended well was not stopped, whatever it printed', () => {
  const { t, seen } = watch();
  for (const [c, text] of [['node server.js --check', 'retry 1: Error: connect ECONNREFUSED 127.0.0.1:5432\nconnected'], ['python -m unittest -v', '[stderr]\ntest_locked_file ... PermissionError: [Errno 13] Permission denied: \'x\'\nok\nRan 12 tests in 0.1s\n\nOK'], ['npm install', '[stderr]\nnpm warn EBADENGINE Unsupported engine { package: \'x\' }\nnpm warn deprecated y@1'], ['npm test', '[stderr]\n(node:123) Warning: EACCES: something small'], ['node import.js', 'could not read 1 of 20 files\nError: EBUSY: resource busy or locked, open \'C:\\x\\a.tmp\'\n19 files done'], ['git commit -m x', '[stderr]\nwarning: Filename too long in an old commit, ignored']]) assert.equal(run(t, [c, text])[0], undefined, c);
  assert.equal(run(t, ['node check.js', '[stderr]\nconst BAD = /command not found|EPERM: x/;\nda8b | Permission denied | Error: EPERM: x\n  if (/ECONNRESET/.test(m)) return;\n[exit code: 1]'])[0], undefined, 'program code and tables'); assert.equal(run(t, ['git diff && npm test', '+Error: EPERM: operation not permitted, open a\n-Error: EPERM: b\n[stderr]\nAssertionError: 1 != 2\n[exit code: 1]'])[0], undefined, 'a difference between two texts'); assert.equal(run(t, ['python check.py', 'app.py:12: PermissionError: not handled\n3 | Error: EPERM: x\n[stderr]\nfound 2 problems\n[exit code: 1]'])[0], undefined, 'lines of code'); assert.deepEqual(seen, []);
});
test('real stops still count, wherever they come from', () => {
  const hit = (name, f) => { const w = watch(); f(w.t); assert.equal(w.seen[0]?.name, name, name + ' | ' + JSON.stringify(w.seen)); return w; };
  const sh = (c, text) => t => run(t, [c, text]);
  assert.equal(hit('Permission denied', t => inside(t, [], 'Error: code run failed (worker-exit): Node process exited (1, signal null): node:fs:2872\n  const stats = binding.lstat(base);\n        ^\n\n' + EPERM + '\n    at x', { error: true })).seen[0].wide, true);
  assert.equal(hit('Permission denied', t => inside(t, [['pwsh', { command: 'node a.js' }, '[stderr]\n' + EPERM + '\n[exit code: 1]'], ['tidemind_find', { words: 'x' }, NOTE]], NOTE)).seen.length, 1, 'once, with a note beside it');
  hit('Permission denied', t => inside(t, [['write', { file_path: 'C:\\x\\a.md' }, "Error: EACCES: permission denied, open 'C:\\x\\a.md'", true]], 'x')); hit('Permission denied', sh('python make.py; echo done', "done\n[stderr]\nTraceback (most recent call last):\n  File \"C:\\x\\make.py\", line 1\nPermissionError: [Errno 13] Permission denied: 'x'")); hit('Permission denied', sh('python -m pytest 2>&1 | Select-Object -Last 5', "Traceback (most recent call last):\nE   PermissionError: [Errno 13] Permission denied: 'x'\nFAILED test_a.py::test_x"));
  hit('Permission denied', sh('./deploy.sh', '[stderr]\nbash: ./deploy.sh: Permission denied\n[exit code: 126]')); hit('Permission denied', sh('node build.js', '[stderr]\nError: spawn EPERM\n    at ChildProcess.spawn\n[exit code: 1]')); hit('Permission denied', sh('Get-Content secret.txt', "[stderr]\nGet-Content : Access to the path 'C:\\x\\secret.txt' is denied.\n    + CategoryInfo          : PermissionDenied: (C:\\x\\secret.txt:String) [Get-Content], UnauthorizedAccessException\n[exit code: 1]"));
  hit('Permission denied', sh('Remove-Item x', "[stderr]\nRemove-Item: \nLine |\n   1 |  Remove-Item x\n     |  ~~~~~~~~~~~~~\n     | Access to the path 'C:\\x' is denied.\n[exit code: 1]"));
  hit('a missing program', sh('ffmpeg -i a.mp4', "[stderr]\nffmpeg : The term 'ffmpeg' is not recognized as the name of a cmdlet, function\n[exit code: 1]")); hit('a missing program', sh('node a.js', '[stderr]\nError: spawn ffmpeg ENOENT\n[exit code: 1]')); hit('a missing program', sh('make', '[stderr]\n/usr/bin/bash: line 1: make: command not found\n[exit code: 127]'));
  hit('a port in use', sh('npm run dev', '[stderr]\nError: listen EADDRINUSE: address already in use :::3000\n[timed out after 5000ms]')); hit('no connection', sh('pip install x', '[stderr]\nCould not resolve host: pypi.org\n[exit code: 1]')); hit('a missing package', sh('python app.py', "[stderr]\nModuleNotFoundError: No module named 'flask'\n[exit code: 1]"));
  hit('a tool that broke', t => inside(t, [], 'Error: code run failed (exception): ToolCallError: binding arguments must be lossless JSON\nCaptured output:\n' + NOTE, { error: true })); const w = watch(); inside(w.t, [['tidemind_open', { note: 'x' }, NOTE]], 'Error: code run failed (exception): TypeError: x is not a function\nCaptured output:\n' + NOTE, { error: true }); assert.deepEqual(w.seen, [], 'what was printed before the code broke is no cause');
});
test('a command that runs on in the background is judged by its end', () => {
  const w = watch(), ask = (text, job = 'j1') => { const id = 'o' + ++n; w.t.event('s', { type: 'tool/call', data: { callId: id, name: 'job_output', arguments: JSON.stringify({ job_id: job }) } }); w.t.event('s', result(id, text)); };
  run(w.t, ['npm run dev', 'started background job j1']); assert.equal(w.good.length + w.seen.length, 0, 'nothing is known yet'); ask('(no new output)\n[status: running]'); assert.equal(w.good.length, 0); w.t.event('s', { type: 'turn/start', data: {} }); ask('[stderr]\nError: listen EADDRINUSE: address already in use :::3000\n[status: completed, exit code: 1]'); assert.equal(w.seen[0].name, 'a port in use', 'also after a new message'); assert.ok(w.seen[0].ran.includes('npm run dev'));
  run(w.t, ['npm run dev', 'waiting\n[still running after 5000ms; moved to background job j2]']); inside(w.t, [['job_output', { job_id: 'j2' }, 'ready\n[status: completed, exit code: 0]']], 'ready'); assert.ok(w.good.some(g => g.ran.includes('npm run dev'))); ask(NOTE, 'other'); assert.equal(w.seen.length, 1, 'a job nobody knows');
});
test('a file the AI had not written yet is no missing package', () => {
  const MISS = "[stderr]\nModuleNotFoundError: No module named 'shop'\n[exit code: 1]", free = l => l.filter(x => x?.kind === 'free').length; assert.equal(free(run(makeTraps(), [TEST, MISS], [TEST, MISS], [TEST, 'OK'])), 0); assert.equal(free(run(makeTraps(), [TEST, MISS], [TEST, MISS], ['pip install shop', 'ok'], [TEST, 'OK'])), 1);
});

test('a computer in another language says it differently, the marks of PowerShell stay the same', () => {
  const de = "[stderr]\nDie Benennung \"ffmpeg\" wurde nicht als Name eines Cmdlet erkannt.\n    + CategoryInfo          : ObjectNotFound: (ffmpeg:String) [], CommandNotFoundException\n    + FullyQualifiedErrorId : CommandNotFoundException\n[exit code: 1]", w = watch(); run(w.t, ['ffmpeg -version', de], ['Remove-Item x', "[stderr]\nDer Zugriff auf den Pfad wurde verweigert.\n    + CategoryInfo          : PermissionDenied: (C:\\x\\a:String) [Remove-Item], IOException\n[exit code: 1]"]); assert.deepEqual(w.seen.map(x => x.name), ['a missing program', 'Permission denied']); assert.equal(shieldFor(w.seen[0]), 'program:ffmpeg'); assert.equal(shieldFor({ name: 'a missing program', line: 'Error: spawn ffmpeg ENOENT' }), 'program:ffmpeg');
});
