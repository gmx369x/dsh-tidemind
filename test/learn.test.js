import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { size } from '../src/ask.js';
import { culprit, explained, fit, FULL, keysOf, LIMIT, openLearner, slugOf } from '../src/learn.js';
import { readPast } from '../src/learnwork.js';
import { openNotes } from '../src/notes.js';
import { keyOf, tidyLine } from '../src/trap.js';
import { appVersion, chatPlace, onPath, openPlace, system } from '../src/where.js';

const temp = () => mkdtempSync(join(tmpdir(), 'tidemind-')), WIN = { os: 'Windows 11', build: '26300' };
const pc = (name, sys = WIN) => { const dir = temp(), h = openPlace(dir, { sys, app: '1.0', find: () => undefined }); h.call({ name }); return Object.assign(h, { dir }); };
const vault = (files = {}) => { const dir = temp(); for (const [f, t] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), t); } return dir; };
const learner = (folder, here, more = {}) => { let t = Date.parse('2026-12-20T10:00'); const n = openNotes(folder), l = openLearner({ dir: here.dir, notes: () => n, here, now: () => t += 1000, ...more }); return Object.assign(l, { n, here, tick: ms => { t += ms; } }); };
const LINE = "PermissionError: [Errno 13] Permission denied: 'C:\\Users\\Someone\\AppData\\Local\\Temp\\tmp81\\bill.csv'", KEY = keyOf('Permission denied', LINE), HIT = { key: KEY, name: 'Permission denied', line: tidyLine(LINE), words: 'with tempfile TemporaryDirectory temporary directory permission denied access blocked sandbox', tool: 'pwsh', ran: ['python -m unittest'] }, MODE = { ...WIN, app: '1.0', mode: 'protected' }, P = { facts: MODE, where: 'shop' };
const LESSON = `---\nproof: aaaa1111\ntrouble: ${KEY}\n---\nPython cannot write to a TemporaryDirectory here. Use tempfile.mkstemp in the project.`;

test('an error line keeps nothing private, and the same trouble has the same key', () => {
  for (const l of [LINE, `Error: EPERM: operation not permitted, lstat 'C:\\Users\\Someone\\AppData'`, `cat: /home/someone/secret plans/x.txt: Permission denied`, `x C:/Users/Someone/Documents/My firm/list.docx EBUSY: locked`, 'see https://firm.example/a?token=1 or me@firm.example']) assert.doesNotMatch(tidyLine(l), /someone|firm|secret|plans|list|bill|token|example/i, l);
  assert.match(tidyLine(`Error: EPERM: operation not permitted, lstat 'C:\\Users\\Someone\\AppData'`), /lstat <AppData>/); assert.match(tidyLine(LINE), /<a file in Temp>/); assert.match(tidyLine("ENOENT 'C:\\Users\\Someone'"), /<your user folder>/);
  assert.equal(keyOf('Permission denied', LINE.replace('tmp81', 'tmpzz9')), KEY); assert.notEqual(keyOf('Permission denied', "Error: EPERM: operation not permitted, lstat 'C:\\Users\\A\\AppData'"), KEY);
  assert.notEqual(keyOf('a port in use', 'Error: listen EADDRINUSE: address already in use :::3000'), keyOf('a port in use', 'Error: listen EADDRINUSE: address already in use :::8188')); assert.doesNotMatch(tidyLine(`denied for ${homedir()} and \u001b[31mred`), /\u001b/);
});
test('the place card: the system, the rights of a chat, versions, and names the user gives', async () => {
  assert.deepEqual(system('win32', '10.0.26300'), { os: 'Windows 11', build: '26300' }); assert.equal(system('win32', '10.0.19045').os, 'Windows 10'); assert.equal(system('linux', '6.8.0-31').build, '6.8');
  assert.deepEqual(chatPlace([{ type: 'sandbox/mode', data: { mode: 'workspace-write' } }, { type: 'model/selection', data: { model: 'x' } }, { type: 'sandbox/mode', data: { mode: 'danger-full-access' } }], { agentPreset: 'ptc' }), { preset: 'ptc', mode: 'full access', model: 'x' });
  let asked = 0; const dir = temp(), h = openPlace(dir, { sys: WIN, find: n => n === 'python' ? 'C:/python.exe' : undefined, ask: async () => { asked++; return 'Python 3.12.4'; } }); assert.equal(await h.version('python'), '3.12'); await h.version('python'); assert.equal(asked, 1); assert.equal(await h.version('evil; rm'), undefined); assert.equal(await h.version('node'), undefined);
  assert.deepEqual((await h.facts({ chat: { mode: 'protected' }, commands: ['python -m x', 'rm -rf'] })).python, '3.12'); h.call({ name: '  Home   PC<script> ', places: ['Office', 'Client', 'Office'], at: 'Office' }); assert.equal(h.name, 'Home PC script'); assert.equal(h.quick().place, 'Office'); assert.equal(openPlace(dir, { sys: WIN }).id, h.id); assert.equal(openPlace(dir, { sys: WIN }).at, 'Office'); h.call({ places: ['Client'] }); assert.equal(h.at, '');
  writeFileSync(join(dir, 'here.json'), 'broken'); assert.match(openPlace(dir, { sys: WIN }).id, /^[0-9a-f]{12}$/); assert.equal(onPath('../x'), undefined); assert.ok(onPath('node', process.env)); assert.equal(appVersion(join(temp(), 'a', 'b.js')), undefined);
});
test('where a lesson fits: worked, changed, new, failed, another system', () => {
  const me = { pc: 'a', f: { ...MODE, python: '3.12' } }, row = (o = {}) => ({ pc: 'a', name: 'Home PC', f: { ...MODE, python: '3.12' }, worked: 1, failed: 0, last: Date.parse('2026-12-20'), ...o });
  assert.equal(fit([], me).state, 'unknown'); assert.match(fit([row({ worked: 3 })], me).say, /3 times on this PC, last on 20 Dec/); assert.match(fit([row({ f: { ...MODE, python: '3.11' } })], me).say, /before python changed from 3\.11 to 3\.12\. Check first/); assert.match(fit([row({ f: { ...MODE, build: '26200' } })], me).say, /before Windows changed\. Check/);
  assert.match(fit([row({ pc: 'b' })], me).say, /worked on Home PC, but was not tried on this PC/); assert.equal(fit([row({ worked: 0, failed: 2 })], me).state, 'failed'); assert.equal(fit([row({ worked: 0, failed: 1 })], me).state, 'unknown'); assert.equal(fit([row({ f: { os: 'macOS' } })], me).state, 'other');
  // The difference between the places where it works and where it does not.
  const mixed = [row({ pc: 'b', f: { ...MODE, mode: 'full access' }, worked: 2 }), row({ pc: 'c', worked: 0, failed: 2 })]; assert.deepEqual(culprit(mixed), { fact: 'mode', value: 'protected' }); assert.match(fit(mixed, me).say, /failed where the protection is protected/); assert.equal(fit(mixed, { pc: 'd', f: { ...MODE, mode: 'full access' } }).state, 'new');
  assert.equal(fit([row({ worked: 1 }), row({ f: { ...MODE, python: '3.12', place: 'Office' } })], { pc: 'a', f: { ...me.f, tool: 'run_code' } }).state, 'worked', 'the tool does not matter');
});
test('a trouble is over only with the same command and the same rights', () => {
  const l = learner(vault(), pc('Home PC')), T = (chat, at, o = {}, p = P) => l.trouble(chat, { ...HIT, at, tokens: at, ...o }, p), O = (chat, at, ran = HIT.ran, p = P, tool = 'pwsh') => l.ok(chat, { ran, tool, at, tokens: at }, p), open = () => l.list()[0].open;
  T('a', 1000); T('a', 2000); O('a', 3000, ['npm test']); assert.ok(open()); O('a', 3500, HIT.ran, { ...P, facts: { ...MODE, mode: 'full access' } }); assert.ok(open(), 'full access proves nothing'); O('b', 3600, HIT.ran, { facts: MODE, where: 'other' }); assert.ok(open(), 'another project'); O('a', 4000); assert.ok(!open());
  const e = l.load().list[0].cases[0]; assert.deepEqual([e.tries, e.ms, e.tokens, e.how], [2, 3000, 3000, 'same']); T('c', 5000); O('d', 9000); assert.equal(l.load().list[0].cases[1].how, 'later'); assert.equal(l.load().list[0].ask, 9000);
  T('e', 20000, { wide: true, tool: 'run_code', key: 'bbbbbbbbbb' }); O('f', 21000, ['=x'], { facts: MODE, where: 'far' }, 'run_code'); assert.equal(l.load().list.find(m => m.key === 'bbbbbbbbbb').cases[0].how, 'later', 'a tool that did not start is over with any command');
  l.save(); const again = openLearner({ dir: l.here.dir, notes: () => l.n, here: l.here }); assert.equal(again.list().length, 2); assert.doesNotMatch(readFileSync(join(l.here.dir, 'mistakes.json'), 'utf8'), /Someone|bill\.csv/); again.forget(); assert.equal(again.list().length, 0);
  for (let i = 0; i < 230; i++) T('z' + i, 30000 + i, { key: i.toString(16).padStart(10, '0') }); assert.ok(l.load().list.length <= 200); const off = openLearner({ dir: temp(), notes: () => l.n, here: l.here, on: () => false }); off.trouble('a', HIT, P); assert.equal(off.list().length, 0);
});
const TURNS = [
  { key: 'c-11112222', app: 'Claude', n: 3, at: 5e8, answer: 'The colour of the page is blue now. It works again.' },
  { key: 'c-33334444', app: 'Claude', n: 7, at: 9e8, answer: '**DeepSeek works again.** I removed only the PhotoTool entry from AppData, which had blocked the protected mode.\n\n| a | b |\n|---|---|\n\n**Why it came back**\nPhotoTool adds its permission entry to AppData every time it starts.\n\n```\nAppData works again\n```' },
];
test('what helped is found in an old chat, and without proof there is no lesson', async () => {
  const m = { key: KEY, name: 'Permission denied', line: 'Error: EPERM: operation not permitted, lstat <AppData>', words: 'permission denied access blocked sandbox', wide: true, mode: 'protected' }, x = explained(m, TURNS, 1e9); assert.match(x.cure, /removed only the PhotoTool entry/); assert.equal(x.why, 'Why it came back: PhotoTool adds its permission entry to AppData every time it starts.'); assert.deepEqual([x.from, x.n], ['chat:33334444', 7]);
  assert.equal(explained(m, TURNS.slice(0, 1), 1e9), undefined); assert.equal(explained({ ...m, line: 'Error: something failed' }, TURNS, 1e9), undefined, 'nothing special to look for'); assert.equal(explained(m, [{ ...TURNS[1], answer: 'AppData is a folder. I looked at it and it is full.' }], 1e9), undefined, 'no cure');
  const chats = { can: () => true, between: () => TURNS }, make = (may = true) => { const l = learner(vault(), pc('Home PC'), { chats, may: async () => may, now: () => 1e9 }); l.trouble('a', { ...HIT, ...m, tool: 'run_code', at: 7e8 }, P); l.ok('b', { ran: [], tool: 'run_code', at: 9.5e8 }, P); return l; };
  const l = make(), made = await l.explain(); assert.equal(made.length, 1); const n = await l.n.get(made[0]); assert.match(n.body, /What stops you:[\s\S]*What helped:[\s\S]*Why:[\s\S]*nobody checked it: chat:33334444, message 7\.[\s\S]*ask the user first/); assert.deepEqual(keysOf(n), [KEY]); assert.equal(n.top, 'Lessons'); assert.deepEqual(await l.explain(), [], 'only once');
  assert.deepEqual(await make(false).explain(), [], 'chats the user does not share are not used');
});
test('the lesson for a trouble comes once, short, and the one that fits best', async () => {
  const l = learner(vault({ 'Lessons/Temp.md': LESSON, 'Lessons/Other.md': 'Round once.' }), pc('Home PC')); l.trouble('a', HIT, P); const h = await l.hint('a', HIT, { facts: MODE }); assert.match(h.text, /Use tempfile\.mkstemp/); assert.match(h.text, /not proven yet\. Check first/); assert.match(h.text, /never gives permission/); assert.ok(h.cost <= FULL, String(h.cost)); assert.equal(await l.hint('a', HIT, { facts: MODE, told: new Set(h.paths) }), undefined);
  assert.equal(await l.hint('a', HIT, { facts: MODE, spent: LIMIT - 20 }), undefined, 'the limit holds'); assert.equal(await l.hint('a', { ...HIT, key: 'cccccccccc', name: 'a full disk', words: 'disk space full' }), undefined);
  const long = learner(vault({ 'Skills/Long.md': LESSON + '\n' + 'More words about it. '.repeat(60) }), pc('Home PC')), r = await long.hint('a', HIT, { facts: MODE }); assert.match(r.text, /A skill from[\s\S]*Open it with tidemind_open/); assert.doesNotMatch(r.text, /More words/); assert.ok(r.cost <= 120, String(r.cost));
  // Found by its words, although it was written without any mark.
  const old = learner(vault({ 'Lessons/T.md': 'On Windows, tempfile.TemporaryDirectory gives Permission denied. Use mkstemp.' }), pc('Home PC')); assert.match((await old.hint('a', HIT, { facts: MODE })).text, /Use mkstemp/); assert.doesNotMatch(readFileSync(join((await old.n.graph()).root, 'Lessons/T.md'), 'utf8'), /proof/, 'only looking changes no note');
});
test('the second success makes a skill, two failures put it to sleep, and one undo brings it back', async () => {
  const folder = vault({ 'Lessons/Temp.md': LESSON }), l = learner(folder, pc('Home PC')), chat = async (id, good) => { l.trouble(id, HIT, P); const h = await l.hint(id, HIT, { facts: MODE }); if (h) { if (good) { l.ok(id, { ran: HIT.ran, tool: 'pwsh' }, P); l.ok(id, { ran: HIT.ran, tool: 'pwsh' }, P); } else { l.trouble(id, HIT, P); l.trouble(id, HIT, P); l.trouble(id, HIT, P); } } await l.idle(); return h; };
  await chat('a', true); assert.ok(existsSync(join(folder, 'Lessons/Temp.md')), 'once is not enough'); await chat('b', true); assert.ok(existsSync(join(folder, 'Skills/Temp.md'))); const s = await l.n.get('Skills/Temp.md'); assert.equal(s.head.skill, 'tide-temp'); assert.match((await chat('c', true)).text, /A skill[\s\S]*worked 2 times on this PC/);
  const [c] = (await l.n.changes()).filter(c => c.what === 'moved'); await l.n.undo(c.id); assert.ok(existsSync(join(folder, 'Lessons/Temp.md'))); await chat('d', true); assert.ok(existsSync(join(folder, 'Lessons/Temp.md')), 'what the user took back stays there');
  const bad = learner(vault({ 'Lessons/Temp.md': LESSON }), pc('Home PC')); l.trouble; for (const id of ['a', 'b']) { bad.trouble(id, HIT, P); await bad.hint(id, HIT, { facts: MODE }); bad.trouble(id, HIT, P); bad.trouble(id, HIT, P); await bad.idle(); assert.equal((await bad.n.proof()).flatMap(p => Object.values(p.skills).flat()).length, id === 'a' ? 0 : 1, 'the chat is not over yet'); bad.close(id); await bad.idle(); } const z = await bad.n.get('Lessons/Temp.md'); assert.equal(z.head.state, 'asleep'); assert.match(z.head.reason, /failed 2 times and worked never/); assert.equal(await bad.hint('c', HIT, { facts: MODE }), undefined);
});
test('proof belongs to the computer: a second one starts with "not tried"', async () => {
  const folder = vault({ 'Skills/Temp.md': LESSON }), a = learner(folder, pc('Home PC')), b = learner(folder, pc('Laptop')), mac = learner(folder, pc('Mac', { os: 'macOS', build: '15.2' })); a.trouble('a', HIT, P); await a.hint('a', HIT, { facts: MODE }); a.ok('a', { ran: HIT.ran, tool: 'pwsh' }, P); await a.idle();
  assert.match((await b.hint('x', HIT, { facts: MODE })).text, /worked on Home PC, but was not tried on this PC\. Check first/); assert.equal(await mac.hint('x', HIT, { facts: { os: 'macOS' } }), undefined); b.trouble('x', HIT, P); b.ok('x', { ran: HIT.ran, tool: 'pwsh' }, P); await b.idle(); assert.equal((await b.n.proof()).length, 2); assert.match((await b.hint('y', HIT, { facts: MODE })).text, /worked once on this PC/);
  for (const p of await a.n.proof()) assert.doesNotMatch(JSON.stringify(p), new RegExp(homedir().split(/[\\/]/).at(-1), 'i'));
});
test('an AI that saves a lesson links it to the trouble, and hears about one that is there already', async () => {
  const l = learner(vault(), pc('Home PC')); l.trouble('a', HIT, P); l.ok('a', { ran: HIT.ran, tool: 'pwsh' }, P); const extra = await l.heads('a', 'Lessons'); assert.equal(extra.trouble, KEY); assert.equal(await l.heads('a', 'Projects/Shop'), undefined); const r = await l.n.save({ who: 'DeepSeek', folder: 'Lessons', title: 'Temp', text: 'Use mkstemp.', trusted: true, extra }); assert.equal(await l.saved('a', r.path, MODE), ''); await l.saved('a', r.path, MODE); await l.idle();
  assert.equal((await l.view(MODE))((await l.n.all()).find(n => n.path === r.path)).n, 1, 'counted once'); l.trouble('b', HIT, P); const again = await l.n.save({ who: 'DeepSeek', folder: 'Lessons', title: 'Temp files', text: 'Use mkstemp in tests.', trusted: true, extra: await l.heads('b', 'Lessons') }); assert.match(await l.saved('b', again.path, MODE), /"Lessons\/Temp\.md" \(version \w+\) is about the same trouble/);
  assert.equal(slugOf('Größe: Ünïcode & more!'), 'tide-große-unicode-more'.replace('ß', '-').replace('gro-e', 'gro-e')); assert.equal(slugOf('日本'), 'tide-skill');
});
test('the chats from before are read once, in the order they happened', async () => {
  const root = temp(), write = (id, list, at) => { const d = join(root, 'w', id); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'session.v4.jsonl.zstd'), zstdCompressSync(Buffer.from([{ type: 'session', id: `session-${id}`, cwd: 'C:\\work\\shop' }, { type: 'sandbox/mode', data: { mode: 'workspace-write' } }, { type: 'turn/start', data: {} }, ...list].map((e, i) => JSON.stringify({ ...e, time: at + i * 1000 })).join('\n')))); };
  const call = (n, args, text) => [{ type: 'tool/call', data: { callId: n, name: 'pwsh', arguments: JSON.stringify(args) } }, { type: 'tool/result', data: { message: { toolCallId: n, content: [{ type: 'text', text }] } } }]; const now = Date.now();
  write('b', call('1', { command: 'python -m unittest' }, 'OK'), now - 1000e3); write('a', [...call('1', { command: 'python -m unittest' }, `[stderr]\n${LINE}\n[exit code: 1]`), ...call('2', { command: 'python -m unittest', sandbox_permissions: 'danger-full-access' }, 'OK')], now - 5000e3); mkdirSync(join(root, 'w', 'c')); writeFileSync(join(root, 'w', 'c', 'session.v4.jsonl.zstd'), 'broken');
  const { events: past, chats } = readPast(root); assert.deepEqual([...chats].sort(), ['session-a', 'session-b']); assert.deepEqual(past.map(p => [p.chat, p.ok]), [['session-a', false], ['session-b', true]]); assert.equal(past[0].facts.mode, 'protected'); const l = learner(vault(), pc('Home PC')); l.past(past); assert.equal(l.load().list[0].cases[0].how, 'later'); assert.ok(l.read); const m = learner(vault(), pc('Home PC')); m.trouble('session-a', HIT, P); m.past(past); assert.equal(m.load().list[0].cases[0].tries, 1, 'a running chat is not counted twice'); assert.ok(await m.heads('session-a', 'Lessons').then(x => x.trouble), 'and it is not forgotten'); assert.deepEqual(readPast(join(root, 'gone')), { events: [], chats: [] });
});

test('a lesson fails only when the same trouble stays, and the yes of the user may come in between', async () => {
  const l = learner(vault({ 'Lessons/Temp.md': LESSON }), pc('Home PC')), rows = async () => { await l.idle(); return (await l.n.proof()).flatMap(p => Object.values(p.skills).flat()).map(r => [r.worked, r.failed]); }, OTHER = { ...HIT, key: 'abcdef0123' };
  const start = async id => { l.trouble(id, HIT, P); await l.hint(id, HIT, { facts: MODE }); }, stop = id => { l.trouble(id, HIT, P); l.trouble(id, HIT, P); };
  await start('a'); l.trouble('a', OTHER, P); l.trouble('a', OTHER, P); l.close('a'); assert.deepEqual(await rows(), [], 'another trouble with the same name says nothing about it');
  await start('b'); stop('b'); l.turn('b'); l.ok('b', { ran: HIT.ran, tool: 'pwsh' }, P); l.close('b'); assert.deepEqual(await rows(), [[1, 0]], 'it helped after the user said yes');
  await start('c'); l.trouble('c', HIT, P); l.turn('c'); l.trouble('c', HIT, P); l.turn('c'); assert.deepEqual(await rows(), [[1, 1]], 'twice, in two turns'); l.close('c'); assert.deepEqual(await rows(), [[1, 1]], 'counted once');
  await start('d'); for (let i = 0; i < 5; i++) l.opened('d', 'Lessons/Temp.md'); l.turn('d'); l.close('d'); assert.deepEqual(await rows(), [[1, 1]], 'reading it often is no failure');
});
test('a skill the user calls by its name counts too', async () => {
  const l = learner(vault({ 'Skills/Temp.md': LESSON.replace('---\n', '---\nskill: tide-temp\n') }), pc('Home PC')); l.trouble('a', HIT, P); await l.called('a', 'tide-nothing'); await l.called('a', 'tide-temp'); l.ok('a', { ran: HIT.ran, tool: 'pwsh' }, P); await l.idle(); assert.equal((await l.n.proof())[0]?.skills && Object.values((await l.n.proof())[0].skills)[0][0].worked, 1);
});
test('a package that was missing: only an installation is worth a lesson', async () => {
  const l = learner(vault(), pc('Home PC')), M = { ...HIT, key: 'aaaaaaaaa1', name: 'a missing package', line: "ModuleNotFoundError: No module named 'shop'" }; l.trouble('a', M, P); l.ok('b', { ran: HIT.ran, tool: 'pwsh' }, P); assert.equal(l.load().list[0].ask, undefined); l.ok('a', { ran: HIT.ran, tool: 'pwsh' }, P); assert.equal(l.load().list[0].cases[0].how, 'same'); l.trouble('c', M, P); l.ok('d', { ran: HIT.ran, tool: 'pwsh', setup: true }, P); assert.ok(l.load().list[0].ask); l.trouble('e', M, P); l.ok('e', { ran: HIT.ran, tool: 'pwsh', setup: true, free: true }, P); assert.equal(l.load().list[0].cases.at(-1).end, undefined, 'full access proves nothing');
});
test('false troubles written down by 1.0 go away, and true ones stay with all they know', () => {
  const here = pc('Home PC'), one = (chat, more = {}) => ({ chat, at: 1000, last: 2000, tries: 2, from: 0, f: MODE, ran: ['node a.js'], ...more }), m = (key, line, cases, more = {}) => ({ key, name: 'Permission denied', line, tool: 'pwsh', cases, last: 2000, ...more });
  writeFileSync(join(here.dir, 'mistakes.json'), JSON.stringify({ read: 5, list: [m(KEY, tidyLine(LINE), [one('good', { helped: 'aaaa1111', end: 3000, how: 'same' }), one('false')], { lesson: true }), m('aaaaaaaaa2', '- Permission denied at AppData [Skills/x.md]: Error: EPERM: x', [one('false')]), m('aaaaaaaaa3', '**What stops you:** `Error: EPERM: x`', [one('false')]), m('aaaaaaaaa4', 'Error: EPERM: only read in a log', [one('false')]), m('aaaaaaaaa5', 'Error: EPERM: in a chat that is gone', [one('gone')])] }));
  const l = learner(vault(), here); assert.deepEqual(l.list().map(x => x.key).sort(), [KEY, 'aaaaaaaaa4', 'aaaaaaaaa5'].sort(), 'at once'); assert.equal(l.old, true); l.trouble('live', { ...HIT, key: 'aaaaaaaaa6' }, P);
  l.recheck([{ chat: 'good', ok: false, t: { ...HIT, at: 1000 }, facts: MODE }, { chat: 'new', ok: false, t: { ...HIT, key: 'aaaaaaaaa7', at: 1500 }, facts: MODE }, { chat: 'live', ok: false, t: { ...HIT, key: 'aaaaaaaaa6', at: 1 }, facts: MODE }], ['good', 'false', 'new', 'live']); assert.equal(l.old, false);
  const v = l.load().list; assert.deepEqual(v.map(x => x.key).sort(), [KEY, 'aaaaaaaaa5', 'aaaaaaaaa6', 'aaaaaaaaa7'].sort()); const g = v.find(x => x.key === KEY); assert.deepEqual([g.lesson, g.cases.length, g.cases[0].helped, g.cases[0].tries], [true, 1, 'aaaa1111', 2]); assert.equal(v.find(x => x.key === 'aaaaaaaaa6').cases[0].tries, 1, 'the running chat is not counted twice');
});

test('many old chats never push out the one that runs now', async () => {
  const l = learner(vault(), pc('Home PC')), t0 = Date.parse('2026-12-01'); l.trouble('now', { ...HIT, at: t0 + 9e8 }, P); l.past(Array.from({ length: 30 }, (_, i) => ({ chat: 'old' + i, ok: false, t: { ...HIT, at: t0 + i * 1000 }, ...P }))); const m = l.load().list[0]; assert.equal(m.cases.length, 12); assert.ok(m.cases.some(e => e.chat === 'now')); assert.ok(m.cases.some(e => e.chat === 'old29')); assert.equal(m.last, t0 + 9e8, 'an old chat is not the last time');
  l.ok('now', { ran: HIT.ran, tool: 'pwsh', at: t0 + 9e8 + 1000 }, P); const r = await l.n.save({ who: 'DeepSeek', folder: 'Lessons', title: 'Temp', text: 'Use mkstemp.', trusted: true, extra: await l.heads('now', 'Lessons') }); await l.saved('now', r.path, MODE); await l.idle(); assert.equal(Object.values((await l.n.proof())[0].skills)[0][0].worked, 1);
});

test('a lesson from an old chat keeps what lasts, and a hint too', async () => {
  const m = { key: KEY, name: 'Permission denied', line: 'Error: EPERM: operation not permitted, lstat <AppData>', words: 'permission denied access blocked sandbox', wide: true, mode: 'protected' }, turn = answer => [{ key: 'c-11112222aa', n: 3, app: 'Claude', at: 9e8, answer }], x = explained(m, turn('The protected mode works again. I removed only the PhotoTool permission entry from AppData. PhotoTool is closed now.\n\nWhy it came back: PhotoTool adds its permission entry to AppData every time it starts. PhotoTool is closed now, so you are fine until then.'), 1e9);
  assert.match(x.cure, /removed only the PhotoTool permission entry from AppData\.$/); assert.match(x.why, /every time it starts\.$/); assert.equal(explained(m, turn('AppData is blocked right now by a permission entry for the protected mode tools.'), 1e9), undefined, 'nothing that lasts');
  const l = learner(vault({ 'Lessons/T.md': '---\nadded: 2026-12-01\nproof: aaaa1111\ntrouble: ' + KEY + '\n---\nUse mkstemp. The disk is full today.' }), pc('Home PC')); l.trouble('a', HIT, P); assert.match((await l.hint('a', HIT, { facts: MODE })).text, /Use mkstemp\. The disk is full today\. \(Written on 1 December 2026/);
});
