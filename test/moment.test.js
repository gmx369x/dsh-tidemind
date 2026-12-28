import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { dated, lasting, momentary, nowSay } from '../src/moment.js';
import { openNotes } from '../src/notes.js';
import { fitting, makeTools } from '../src/tools.js';

const vault = files => { const dir = mkdtempSync(join(tmpdir(), 'tidemind-')); for (const [f, t] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), t); } return dir; };
test('a sentence that was only true on one day is recognised, and a rule is not', () => {
  for (const s of ['PhotoTool is closed now, so you are fine until then.', 'The server is running right now.', "It's offline at the moment.", 'The port is currently blocked.', 'The program is now closed.', 'The disk is full today.', "The printer isn't connected now.", 'As of now the shop has two printers.', 'You are safe for now.', 'The app is still open.', 'It is currently not running.']) assert.ok(momentary(s), s);
  for (const s of ['If the app is open now, close it first.', 'Look whether it is running right now.', 'Run free.cjs now.', 'The total is now made from cents.', 'The protected mode works again now.', 'The error is fixed now.', 'It is now possible to use two printers.', 'PhotoTool adds the entry every time it starts.', 'The next time you open PhotoTool, the tools will be blocked again.', 'Close the app before the server is running at the moment of the test.', 'The text "it is closed now" stands on the button.', 'Write \x60x is closed now\x60 into the file.', 'The list is sorted by the date of today, not by name.', 'Now the list is saved.', 'Rounding every line made the total wrong.', 'Know how it is known.', '']) assert.ok(!momentary(s), s);
});
test('new lessons leave it out, old ones say from when it is, and code and tables stay as they are', () => {
  const t = '**Why:** PhotoTool adds the entry. PhotoTool is closed now, so you are fine until then.\n\n| a | It is closed now. |\n\x60\x60\x60\nserver is running right now.\n\x60\x60\x60\n# It is closed now.\n- The port is currently blocked. Use another one.';
  assert.equal(lasting(t), t.replace(' PhotoTool is closed now, so you are fine until then.', '').replace('The port is currently blocked. ', '')); const d = dated(t, '28 December 2026'); assert.equal(d.split('(Written on 28 December 2026. It may not be true today.)').length, 3); assert.match(d, /until then\. \(Written on 28 December 2026\. It may not be true today\.\)\n/); assert.equal(dated('Nothing special.\r\nStays 1.5 as it is. Yes!  ', 'x'), 'Nothing special.\r\nStays 1.5 as it is. Yes!  '); assert.equal(lasting('No end'), 'No end'); assert.equal(lasting('- It is closed now.\n- Stays.'), '\n- Stays.'); assert.match(dated('It is closed now.'), /some time ago/);
  for (const x of ['a. '.repeat(100000), 'It is closed now. '.repeat(20000), ' '.repeat(500000), 'is '.repeat(200000) + '.']) { const s = performance.now(); dated(x, 'y'); lasting(x); assert.ok(performance.now() - s < 1500); }
});
const NOTE = '---\nby: TideMind\nadded: 2026-12-28\ntrouble: da8b324f6c\nshield: access-entry\n---\n**What stops you:** The tools stop with a permission error.\n\n**Why:** PhotoTool adds its entry. PhotoTool is closed now, so you are fine until then.';
test('an opened skill says whether its trouble is there right now', async () => {
  const dir = vault({ 'Skills/Tools stop.md': NOTE, 'Lessons/Round once.md': 'Round once at the end. The shop is closed now.', 'Projects/Shop/Plan.md': 'The shop is closed now.' }), n = openNotes(dir), look = []; const t = r => makeTools(n, { who: 'DeepSeek', self: () => true, learn: { view: async () => () => undefined, now: async (v, s) => { look.push([v, s?.id]); if (r === 'throw') throw new Error('x'); return r; } } }), open = (r, note = 'Tools stop') => t(r).tidemind_open({ note }, { session: { id: 's' } });
  const no = await open({ back: false }); assert.match(no, /Checked just now: this trouble is not there right now\. Tell the user so\./); assert.match(no, /until then\. \(Written on 28 December 2026\. It may not be true today\.\)/); assert.deepEqual(look, [['access-entry', 's']]);
  assert.match(await open({ back: true, say: 'A permission entry of another app is on AppData' }), /Checked just now: A permission entry of another app is on AppData\. So this trouble is there right now\./); for (const r of [undefined, 'throw']) assert.match(await open(r), /could not be checked whether this trouble is there right now/);
  const round = await open({ back: false }, 'Round once'); assert.doesNotMatch(round, /Checked just now|could not be checked/, 'nothing to check'); assert.match(round, /closed now\. \(Written/); assert.doesNotMatch(await open({ back: false }, 'Projects/Shop/Plan.md'), /Written on/, 'only lessons and skills'); assert.match(await t({ back: false }).tidemind_find({ words: 'permission error tools' }), /Skills\/Tools stop\.md\].*This trouble is not there right now\./); assert.match(await t({ back: true, say: 'Port 3000 is in use' }).tidemind_find({ words: 'permission error tools' }), /Port 3000 is in use right now\./);
  assert.match(await makeTools(n, { who: 'Claude' }).tidemind_open({ note: 'Tools stop' }), /could not be checked/, 'without a check'); assert.equal(readFileSync(join(dir, 'Skills/Tools stop.md'), 'utf8'), NOTE, 'the note itself stays as it is'); assert.equal(nowSay(undefined, { head: {} }), undefined);
});
test('a slow check never holds an AI back', async () => {
  const n = openNotes(vault({ 'Skills/Tools stop.md': NOTE })), t = makeTools(n, { who: 'DeepSeek', learn: { now: () => new Promise(() => {}) } }), keep = setInterval(() => {}, 100), s = Date.now(); assert.match(await t.tidemind_open({ note: 'Tools stop' }), /could not be checked/); clearInterval(keep); assert.ok(Date.now() - s < 5500);
});
test('the first line about a lesson says from when it is', async () => {
  const n = openNotes(vault({ 'Lessons/Printer.md': '---\nadded: 2026-12-01\n---\nThe label printer server is offline at the moment.' })), f = await fitting(n, 'DeepSeek', 'Print the labels with the label printer server', new Set()); assert.match(f.text, /at the moment\. \(Written on 1 December 2026/);
});
