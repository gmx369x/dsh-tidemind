import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, readFile, rm, readdir, symlink, utimes } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { openNotes, parse, build, linksIn, cleanName, cleanFolder } from '../src/notes.js';
import { hide, tokens } from '../src/words.js';

const folder = async (files = {}) => { const dir = await mkdtemp(join(tmpdir(), 'tidemind-')); for (const [f, t] of Object.entries(files)) { await mkdir(dirname(join(dir, f)), { recursive: true }); await writeFile(join(dir, f), t); } return dir; };
const said = { who: 'DeepSeek', trusted: true };

test('reads every note in any folder and finds its links', async () => {
  const dir = await folder({ 'Me/About me.md': '# About me\nRuns a [[Garden shop]].', 'Projects/2027/Garden shop.md': '---\nadded: 2026-12-01\ntags: [shop, plants]\n---\nSee [[About me|the owner]] and [plan](../Plan%20A.md) and [[Nowhere]].\n```\n[[Not a link]]\n```', 'Projects/Plan A.md': 'Plan', '.obsidian/x.md': 'no', 'Loose.md': 'At the top', 'Projects/pic.png': 'x' });
  const n = openNotes(dir), g = await n.graph();
  assert.deepEqual(g.notes.map(v => v.path), ['Loose.md', 'Me/About me.md', 'Projects/2027/Garden shop.md', 'Projects/Plan A.md']);
  const shop = await n.get('Projects/2027/Garden shop.md');
  assert.deepEqual(shop.links.map(l => l.title).sort(), ['About me', 'Plan A']); assert.deepEqual(shop.missing, ['Nowhere']); assert.deepEqual(shop.back.map(l => l.title), ['About me']);
  assert.equal(new Date(shop.added).getUTCFullYear(), 2026);
});

test('reads files from other programs: Windows lines, UTF-16, broken heads, empty files', async () => {
  const dir = await folder({ 'A.md': '---\r\nadded: 2026-01-02\r\n---\r\nHello\r\nworld', 'C.md': '---\nnot closed\nbody', 'D.md': '' });
  await writeFile(join(dir, 'B.md'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('Grüße from Notepad', 'utf16le')]));
  const n = openNotes(dir); assert.equal((await n.get('A.md')).body, 'Hello\nworld'); assert.equal((await n.get('B.md')).body, 'Grüße from Notepad'); assert.match((await n.get('C.md')).body, /not closed/); assert.equal((await n.get('D.md')).body, '');
  assert.equal((await n.search('grusse')).length + (await n.search('grüße')).length > 0, true);
});

test('unknown lines in a head survive a change', async () => {
  const dir = await folder({ 'Me/A.md': '---\naliases:\n  - Boss\nmood: "a: b"\nadded: 2026-01-02\n---\n\nOld' }), n = openNotes(dir), a = await n.get('Me/A.md');
  await n.write({ path: 'Me/A.md', body: 'New', version: a.version }); const raw = await readFile(join(dir, 'Me/A.md'), 'utf8');
  assert.match(raw, /aliases:\n  - Boss\nmood: "a: b"\nadded: 2026-01-02\nchanged: \d{4}/); assert.match(raw, /---\n\nNew\n$/);
  assert.equal(parse(build('x', { why: 'a "b": c' })).head.why, 'a "b": c');
});

test('search finds the right note first, with a useful line', async () => {
  const dir = await folder({ 'Documents/Watering guide.md': '# Watering guide\n\nGeneral words about plants.\n\nWater roses every 2 days in summer, 1.5 litres.\n\nCactus: once a month.', 'Projects/Garden shop.md': 'The shop opens on 3 March 2027. It sells roses.', 'Decisions/Open on Mondays.md': 'Roses arrive on Monday mornings.', 'Lessons/Round once.md': 'Rounding every line made the total wrong. Round once, at the end.', 'Preferences/Ask before deleting.md': 'Never delete files without asking first.', 'Me/Notizen.md': '東京都の店は三月に開く' });
  const n = openNotes(dir), first = async q => (await n.search(q))[0]?.note.title;
  assert.equal(await first('watering roses in summer'), 'Watering guide'); assert.match((await n.search('watering roses in summer'))[0].line, /every 2 days/);
  assert.equal(await first('when does the shop open'), 'Garden shop'); assert.equal(await first('can I delete this file?'), 'Ask before deleting'); assert.equal(await first('total is rounded wrongly'), 'Round once'); assert.equal(await first('東京都'), 'Notizen');
  assert.equal((await n.search('the and of')).length, 0); assert.equal((await n.search('zebra')).length, 0); assert.equal((await n.search('roses', { folder: 'decisions' })).length, 1);
});

test('a note from the user\'s own words is saved, a guess waits in the inbox', async () => {
  const dir = await folder(), n = openNotes(dir); await n.create();
  const a = await n.save({ ...said, folder: 'preferences', title: 'Prices in rupees', text: 'Write prices in rupees.', chat: 'c1' }); assert.deepEqual([a.status, a.path], ['saved', 'Preferences/Prices in rupees.md']);
  assert.match(await readFile(join(dir, a.path), 'utf8'), /by: DeepSeek\nadded: \d{4}-\d\d-\d\d\nchat: c1/);
  const b = await n.save({ who: 'Claude', folder: 'Lessons', title: 'Quote paths', text: 'Quote file paths.', why: 'Learned while fixing a build.' }); assert.equal(b.status, 'inbox');
  assert.equal((await n.search('quote paths')).length, 0, 'an unapproved note is never found'); assert.equal((await n.graph()).waiting, 1);
  const [w] = await n.inbox(); assert.deepEqual([w.title, w.folder, w.by], ['Quote paths', 'Lessons', 'Claude']);
  assert.equal((await n.save({ who: 'Claude', folder: 'Lessons', title: 'Quote paths', text: 'Quote file paths.' })).same, true); assert.equal((await n.inbox()).length, 1);
  assert.equal(await n.decide(w.path, true), 'Lessons/Quote paths.md'); const raw = await readFile(join(dir, 'Lessons/Quote paths.md'), 'utf8'); assert.match(raw, /by: Claude/); assert.doesNotMatch(raw, /for:|why:/); assert.equal((await n.inbox()).length, 0); assert.equal((await n.search('quote paths')).length, 1);
});

test('an existing note is never overwritten unseen, and both versions survive a conflict', async () => {
  const dir = await folder({ 'Projects/Shop.md': 'One' }), n = openNotes(dir), one = await n.get('Projects/Shop.md');
  assert.deepEqual(await n.save({ ...said, folder: 'Projects', title: 'shop', text: 'Two' }), { status: 'exists', path: 'Projects/Shop.md' });
  assert.equal((await n.save({ ...said, folder: 'Decisions', title: 'Shop', text: 'Two' })).status, 'exists');
  await writeFile(join(dir, 'Projects/Shop.md'), 'Changed in Obsidian');
  const c = await n.save({ ...said, folder: 'Projects', title: 'Shop', text: 'Two', version: one.version }); assert.equal(c.status, 'inbox'); assert.equal(c.conflict, true); assert.equal(await readFile(join(dir, 'Projects/Shop.md'), 'utf8'), 'Changed in Obsidian');
  const [w] = await n.inbox(); assert.equal(w.changed, true); assert.equal(w.old, 'Changed in Obsidian'); await n.decide(w.path, true, { both: true }); assert.equal((await n.get('Projects/Shop 2.md')).body, 'Two');
  const now = await n.get('Projects/Shop.md'); assert.equal((await n.save({ ...said, folder: 'Projects', title: 'Shop', text: 'Three', version: now.version })).changed, true); assert.equal((await n.get('Projects/Shop.md')).body, 'Three');
  await assert.rejects(n.write({ path: 'Projects/Shop.md', body: 'x', version: now.version }), { code: 'changed' });
});

test('every change can be undone, also a removed note', async () => {
  const dir = await folder({ 'Me/A.md': 'First' }), n = openNotes(dir); await n.write({ path: 'Me/A.md', body: 'Second' }); await n.remove('Me/A.md'); assert.equal(existsSync(join(dir, 'Me/A.md')), false);
  let c = await n.changes(); assert.deepEqual(c.map(v => v.what), ['removed', 'changed']); await n.undo(c[0].id); assert.equal((await n.get('Me/A.md')).body, 'Second'); await n.undo(c[1].id); assert.equal(await readFile(join(dir, 'Me/A.md'), 'utf8'), 'First');
  const to = await n.move('Me/A.md', 'Projects/Old'); assert.equal(to, 'Projects/Old/A.md'); c = await n.changes(); await n.undo(c[0].id); assert.equal(existsSync(join(dir, 'Me/A.md')), true); assert.equal(existsSync(join(dir, to)), false);
  await assert.rejects(n.undo('../x')); await assert.rejects(n.undo('1-00000000'), { code: 'none' });
});

test('nothing outside the notes folder can be read or written', async () => {
  const out = await folder({ 'secret.md': 'secret' }), dir = await folder({ 'Me/A.md': 'x' }), n = openNotes(dir);
  try { await symlink(out, join(dir, 'Leak'), 'junction'); } catch {}
  assert.equal((await n.graph()).notes.length, 1, 'linked folders are not followed');
  for (const path of ['../x.md', '/x.md', 'C:/x.md', 'Me/../../x.md', '.tidemind/x.md', 'Me/A.txt', 'Me/a:b.md', '', null]) await assert.rejects(n.write({ path: path || undefined, title: '', body: 'x' }));
  const s = await n.save({ ...said, folder: '..\\..\\Leak', title: '../../boom', text: 'x' }).catch(e => ({ status: e.code })); assert.equal(existsSync(join(out, 'boom.md')), false); assert.ok(['path', 'saved'].includes(s.status));
  assert.equal(cleanName('a/b: c?.'), 'a b c'); assert.equal(cleanName('CON'), 'CON note'); assert.equal(cleanName('...'), ''); assert.equal(cleanFolder('me//Home\\x'), 'Me/Home/x');
  assert.deepEqual(await readdir(out), ['secret.md']);
});

test('folder rules decide who sees a note', async () => {
  const dir = await folder({ 'Me/Health.md': 'allergic to nuts', 'Projects/Shop.md': 'shop [[Health]]' }), n = openNotes(dir); await n.setRule('Me', 'private');
  assert.equal((await n.search('nuts', { who: 'DeepSeek' })).length, 0); assert.equal((await n.search('nuts')).length, 1); await assert.rejects(n.get('Me/Health.md', 'Claude'), { code: 'none' });
  assert.deepEqual((await n.get('Projects/Shop.md', 'Claude')).links, []); assert.equal((await n.save({ ...said, folder: 'Me', title: 'X', text: 'y' })).status, 'refused');
  await n.setRule('Me', 'claude'); assert.equal((await n.search('nuts', { who: 'DeepSeek' })).length, 0); assert.equal((await n.search('nuts', { who: 'Claude' })).length, 1); await assert.rejects(n.setRule('Me', 'x')); await assert.rejects(n.setRule('__proto__', 'both'));
  assert.equal((await openNotes(dir).search('nuts', { who: 'DeepSeek' })).length, 0, 'the rule is kept in the folder');
});

test('secrets are refused and hidden, normal numbers are not', async () => {
  const dir = await folder(), n = openNotes(dir);
  for (const s of ['sk-abcdefghijklmnopqrstuvwxyz123456', 'my password is Hunter2!x', 'card 4242 4242 4242 4242', 'ghp_abcdefghijklmnopqrstuvwxyz0123456789', '-----BEGIN RSA PRIVATE KEY-----\nabc']) { assert.equal((await n.save({ ...said, folder: 'Me', title: 'Key', text: s })).status, 'refused', s); assert.match(hide(s).text, /hidden secret/); }
  for (const s of ['The password is stored in the safe.', 'Phone 0300 1234567', 'Order 1234567890123', 'Timestamp 1798297250152', 'Use task-based plans', 'Password: ask me first']) assert.equal(hide(s).found, 0, s);
  assert.equal((await n.graph()).notes.length, 0);
});

test('two programs that save at the same moment lose nothing', async () => {
  const dir = await folder(); await openNotes(dir).create();
  const script = `import {openNotes} from ${JSON.stringify(new URL('../src/notes.js', import.meta.url).href)};const n=openNotes(process.argv[1]);let ok=0;for(let i=0;i<12;i++){const r=await n.save({who:process.argv[2],trusted:true,folder:'Lessons',title:process.argv[2]+' '+i,text:'t '+i});if(r.status==='saved')ok++;await n.save({who:process.argv[2],trusted:true,folder:'Projects',title:'Same',text:process.argv[2]+i,version:'old'})}console.log(ok)`;
  const go = who => new Promise(ok => { let t = ''; const c = spawn(process.execPath, ['--input-type=module', '-e', script, dir, who]); c.stdout.on('data', d => t += d); c.stderr.on('data', d => t += d); c.on('exit', () => ok(t.trim())); });
  assert.deepEqual(await Promise.all([go('DeepSeek'), go('Claude')]), ['12', '12']); const n = openNotes(dir); assert.equal((await n.graph()).notes.filter(v => v.top === 'Lessons').length, 24); assert.equal((await n.graph()).notes.filter(v => v.title === 'Same').length, 1); assert.equal((await n.inbox()).length, 23); assert.equal(existsSync(join(dir, '.tidemind/lock')), false);
});

test('a lock left by a crash does not block saving', async () => {
  const dir = await folder({ '.tidemind/lock': '' }), old = new Date(Date.now() - 60e3); await utimes(join(dir, '.tidemind/lock'), old, old); assert.equal((await openNotes(dir).save({ ...said, folder: 'Me', title: 'A', text: 'b' })).status, 'saved');
});

test('says clearly when the folder is gone', async () => { const dir = await folder({ 'A.md': 'x' }), n = openNotes(dir, { now: (() => { let t = 0; return () => t += 5000; })() }); await n.graph(); await rm(dir, { recursive: true }); await assert.rejects(n.graph(), { code: 'gone' }); });

test('3,000 notes stay fast', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tidemind-')); const words = 'garden rose price total shop paper printer window river stone cloud engine mirror candle forest'.split(' ');
  for (let f = 0; f < 10; f++) { await mkdir(join(dir, 'F' + f)); await Promise.all(Array.from({ length: 300 }, (_, i) => writeFile(join(dir, 'F' + f, `Note ${f}-${i}.md`), `${words[i % 15]} ${words[(i * 7 + f) % 15]} text number ${i}\n[[Note ${f}-${(i + 1) % 300}]]\n`.repeat(6)))); }
  const n = openNotes(dir); let t = performance.now(); const g = await n.graph(); const first = performance.now() - t; assert.equal(g.notes.length, 3000); t = performance.now(); await n.search('garden rose'); const find = performance.now() - t; t = performance.now(); await n.graph(); console.log(`# first ${first | 0} ms, search ${find | 0} ms, again ${performance.now() - t | 0} ms`); assert.ok(first < 15000 && find < 500); await rm(dir, { recursive: true });
});

test('words and links', () => { assert.deepEqual(tokens('The roses are watered, watering rose'), ['ros', 'water', 'water', 'ros']); assert.deepEqual(linksIn('[[A#x|b]] `[[no]]` [[C.md]] [t](https://x.y/z.md) [q](<Sub dir/E.md>)'), ['A', 'C', 'Sub dir/E']); });

test('a folder that disappears is reported and never made again', async () => {
  const { existsSync, mkdtempSync, renameSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), root = join(mkdtempSync(join(tmpdir(), 'tidemind-')), 'Notes'), n = openNotes(root); await n.create();
  await n.write({ folder: 'Me', title: 'About me', body: 'Hello' }); renameSync(root, root + '-gone'); await new Promise(ok => setTimeout(ok, 250));
  for (const work of [() => n.write({ folder: 'Me', title: 'Two', body: 'x' }), () => n.save({ who: 'DeepSeek', folder: 'Lessons', title: 'Three', text: 'x' }), () => n.setRule('Me', 'private'), () => n.all()]) await assert.rejects(work, e => e.code === 'gone');
  await n.used({ who: 'Claude', paths: [] }); assert.equal(existsSync(root), false); renameSync(root + '-gone', root); await new Promise(ok => setTimeout(ok, 250)); assert.equal((await n.all()).length, 1);
});

test('two projects can use the same titles, and links stay in the project', async () => {
  const { mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), n = openNotes(mkdtempSync(join(tmpdir(), 'tidemind-'))), rest = () => new Promise(ok => setTimeout(ok, 250)); await n.create();
  const add = async (folder, title, text) => { const r = await n.save({ who: 'DeepSeek', folder, title, text }); if (r.status !== 'inbox') return r; await rest(); await n.decide((await n.inbox()).find(i => i.folder === folder && i.title === title).path, true); await rest(); return r; };
  await add('Projects/Lighthouse', 'What it does', 'Cash. See [[Decisions]].'); await add('Projects/Lighthouse', 'Decisions', 'Only unittest.'); assert.equal((await n.graph()).notes[0].name, 'Decisions');
  // Both wait in the inbox at the same time as others with these names exist.
  assert.equal((await add('Projects/Ferry', 'What it does', 'Salaries. See [[Decisions]] and [[Old plan]].')).status, 'inbox'); await add('Projects/Ferry/Old', 'Old plan', 'x'); await add('Projects/Ferry', 'Decisions', 'Round up.');
  const p = await n.get('Projects/Ferry/What it does.md'), r = await n.get('Projects/Lighthouse/What it does.md'); assert.deepEqual(p.links.map(l => l.path), ['Projects/Ferry/Decisions.md', 'Projects/Ferry/Old/Old plan.md']); assert.deepEqual(r.links.map(l => l.path), ['Projects/Lighthouse/Decisions.md']); assert.equal(p.links[0].name, 'Decisions (Ferry)');
  // From a deeper folder the project still wins, and the other project does not.
  await add('Projects/Ferry/Old', 'Notes', 'See [[Decisions]].'); assert.equal((await n.get('Projects/Ferry/Old/Notes.md')).links[0].path, 'Projects/Ferry/Decisions.md');
  assert.equal((await n.named('Decisions', 'DeepSeek')).length, 2); assert.equal((await n.named('Ferry/Decisions', 'DeepSeek'))[0].path, 'Projects/Ferry/Decisions.md');
  // The same project, or a different kind of folder, is still a double.
  assert.equal((await n.save({ who: 'DeepSeek', folder: 'Projects/Ferry', title: 'decisions', text: 'y' })).status, 'exists'); assert.equal((await n.save({ who: 'DeepSeek', folder: 'Lessons', title: 'Decisions', text: 'y' })).status, 'exists');
});

test('a pack counts as one of the kept changes, and old changes leave as a whole', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tidemind-many-')), n = openNotes(root); await n.graph(); await n.write({ folder: 'Ideas', title: 'First', body: 'one' }); const notes = Array.from({ length: 60 }, (_, i) => ({ path: 'N' + i, title: 'N' + i, body: 'x' + i, head: {} })); await n.addPack({ id: 'p', sum: 's', name: 'P', notes, from: '', about: '', made: '' }); assert.equal((await n.changes()).length, 2); const id = (await n.changes())[0].id; assert.match(id, /^\d+-[0-9a-f]{8}$/); await n.undo(id); assert.equal((await n.all()).length, 1);
});

test('the day of a chat is not part of its heading, unless two chats have the same name', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tidemind-day-')), put = (p, x = 'text') => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), x); }; put('Conversations/2026-12/2026-12-26 Build a bill.md'); put('Conversations/2026-12/2026-12-26 Fix it.md'); put('Conversations/2026-12/2026-12-27 Fix it.md'); put('Conversations/2026-12/2026-12-27.md'); put('Ideas/2026-12-26 Party.md', 'See [[2026-12-26 Build a bill]].');
  const n = openNotes(root), g = await n.graph(), name = p => g.notes.find(x => x.path === p).name; assert.equal(name('Conversations/2026-12/2026-12-26 Build a bill.md'), 'Build a bill'); assert.equal(name('Conversations/2026-12/2026-12-26 Fix it.md'), 'Fix it (26 Dec)'); assert.equal(name('Conversations/2026-12/2026-12-27 Fix it.md'), 'Fix it (27 Dec)'); assert.equal(name('Conversations/2026-12/2026-12-27.md'), '2026-12-27'); assert.equal(name('Ideas/2026-12-26 Party.md'), '2026-12-26 Party');
  const i = await n.get('Ideas/2026-12-26 Party.md'); assert.equal(i.links[0].name, 'Build a bill'); assert.equal(i.links[0].title, '2026-12-26 Build a bill', 'links and file names stay');
});
