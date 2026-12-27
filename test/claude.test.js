import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, renameSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { bring, filesOf, findProjects, idOf, nameFor, noteText, realOf } from '../src/claude.js';
import { openChats } from '../src/chats.js';
import { openNotes } from '../src/notes.js';

const T = Date.UTC(2026, 10, 3, 9), H = 3600e3, temp = () => mkdtempSync(join(tmpdir(), 'tidemind-claude-')), put = (f, t) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, t); return f; };
const alive = setInterval(() => {}, 1000); test.after(() => clearInterval(alive));
const slug = f => f.replace(/[^a-zA-Z0-9]/g, '-');
// A small PC: Claude's folder, its settings file, project folders, TideMind's notes.
async function pc() {
  const home = temp(), projects = join(home, '.claude', 'projects'), file = join(home, '.claude.json'), dir = temp(), work = join(home, 'Work'), root = join(temp(), 'Notes'); mkdirSync(projects, { recursive: true });
  const notes = openNotes(root), talks = openChats({ dir, set: () => ({ chats: false, claudeChats: true }), roots: { deepseek: temp(), claude: projects }, now: () => T + 9 * H }); await notes.create();
  const p = { home, projects, file, work, root, notes, talks, known: list => put(file, JSON.stringify({ secret: 'giraffe', projects: Object.fromEntries(list.map(k => [k, {}])) })) };
  p.chat = (folder, id, turns, title) => put(join(projects, slug(folder), `${id}.jsonl`), turns.map(([q, a], i) => ['user', 'assistant'].map((type, k) => JSON.stringify({ type, uuid: `${id}${i}${k}`, isSidechain: false, timestamp: new Date(T + i * 60e3).toISOString(), cwd: folder, message: { role: type, content: [{ type: 'text', text: k ? a : q }] } })).join('\n')).join('\n') + '\n' + (title ? JSON.stringify({ type: 'ai-title', aiTitle: title }) + '\n' : ''));
  p.memory = (folder, name, text) => put(join(projects, slug(folder), 'memory', name), text);
  p.find = async () => { await talks.update({ force: true }); const list = await findProjects({ projects, file }), all = talks.of('Claude'); return list.map(x => ({ ...x, chats: all.filter(c => c.folder && idOf(c.folder) === x.id) })); };
  p.one = async folder => (await p.find()).find(x => x.id === idOf(folder));
  p.in = async (folder, more = {}) => { const x = await p.one(folder); return bring(notes, talks, x, { first: true, chats: x.chats, ...more }); };
  p.again = async folder => { const x = await p.one(folder); return bring(notes, talks, x, { chats: x.chats }); };
  p.read = path => readFileSync(join(root, path), 'utf8'); p.all = async () => (await notes.all()).map(n => n.path); return p;
}
const LONG = 'Please plan the whole shop with a price list and a page for orders';
async function shop(p, name = 'garden-shop') {
  const f = join(p.work, name); put(join(f, 'CLAUDE.md'), '# Rules\n\nPrices are in rupees. See [the plan](docs/plan.md) and [readme](README.md).\n'); put(join(f, 'README.md'), '<p align="center"><img src="a.png" alt="x"></p>\n\n# Garden shop\n\n[![build](https://x.y/b.svg)](https://x.y)\n\nSells roses. ![photo](rose.png)\n');
  p.chat(f, 'aaaa1111', [[LONG, 'The plan is ready.'], ['Now add tulips to the list', 'Tulips are in.']], 'Shop plan'); p.memory(f, 'MEMORY.md', '# Memory\n- [Pays cash](pays-cash.md)\n'); p.memory(f, 'pays-cash.md', '---\nname: pays-cash\ndescription: x\n---\nCustomers pay cash. Linked to [[tulip-rule]] and [[not-there]].\n'); p.memory(f, 'tulip_rule.md', '---\nname: tulip-rule\n---\nTulips only in spring.\n'); return f;
}

test('projects are found from chats and from the settings file, and copies for one task belong to their project', async () => {
  const p = await pc(), a = join(p.work, 'shop'), b = join(p.work, 'empty'); p.known([a.replaceAll('\\', '/'), b, 'not a path']); p.chat(a, 'a1', [[LONG, 'ok']]); p.chat(join(a, '.claude', 'worktrees', 'blue-fox', 'src'), 'a2', [[LONG, 'ok']]); put(join(p.projects, '.backup'), 'a file'); put(join(p.projects, 'loose.txt'), 'x'); mkdirSync(join(p.projects, 'nothing-here'));
  const list = await p.find(), shop = list.find(x => x.id === idOf(a)); assert.equal(shop.chats.length, 2); assert.equal(realOf(join(a, '.claude', 'worktrees', 'x')), a); assert.equal(idOf(a.toUpperCase()), idOf(a)); assert.equal(list.filter(x => x.folder && idOf(x.folder) === idOf(b)).length, 1); assert.doesNotMatch(JSON.stringify(list), /giraffe/);
  rmSync(p.file); assert.ok((await p.find()).some(x => x.id === idOf(a)), 'without the settings file'); writeFileSync(p.file, '{broken'); assert.ok((await p.find()).some(x => x.id === idOf(a)), 'with a broken one'); assert.deepEqual(await findProjects({ projects: join(p.home, 'none'), file: p.file }), []);
});
test('files: known ones are ticked, others are offered, and links out of the project are not', async () => {
  const p = await pc(), f = await shop(p); put(join(f, 'CLAUDE.local.md'), 'mine'); put(join(f, 'ideas.md'), 'x'); put(join(f, 'empty.md'), ''); put(join(f, 'AGENTS.md'), 'y'.repeat(200001)); put(join(f, 'api', 'README.md'), 'api'); put(join(f, 'node_modules', 'README.md'), 'no'); put(join(f, '.claude', 'rules', 'money.md'), 'round once'); const secret = put(join(p.home, 'private.md'), 'zebra'); let linked = true; try { symlinkSync(secret, join(f, 'LINK.md')); } catch { linked = false; }
  const { files } = await filesOf(await p.one(f)), on = files.filter(x => x.on).map(x => x.key).sort(); assert.deepEqual(on, ['.claude/rules/money.md', 'CLAUDE.md', 'README.md', 'api/README.md', 'memory/pays-cash.md', 'memory/tulip_rule.md']); assert.equal(files.find(x => x.key === 'AGENTS.md').why, 'too long'); assert.ok(files.some(x => x.key === 'CLAUDE.local.md' && !x.on) && files.some(x => x.key === 'ideas.md' && !x.on)); assert.ok(!files.some(x => /node_modules|empty|MEMORY/.test(x.key))); if (linked) assert.ok(!files.some(x => x.key === 'LINK.md'));
  p.memory(f, 'MEMORY.md', '# Memory\nThe customer is called Rose.\n'); assert.ok((await filesOf(await p.one(f))).files.some(x => x.key === 'memory/MEMORY.md'), 'older versions kept notes in it');
});
test('names: a real folder keeps its name, others get the name of the longest chat', () => {
  const c = [{ title: 'Small', turns: 1 }, { title: 'PhotoLab: local model setup', turns: 12 }]; assert.equal(nameFor({ folder: 'C:\\Work\\garden-shop' }, c), 'garden-shop'); for (const f of ['scratch-2026-01-02-ab12cd', 'New folder', 'src', 'project 2']) assert.equal(nameFor({ folder: `C:\\Work\\${f}` }, c), 'PhotoLab local model setup'); assert.equal(nameFor({ folder: 'C:\\Work\\src' }, []), 'src'); assert.equal(nameFor({ folder: 'C:\\Work\\web2026shop' }, c), 'web2026shop'); assert.ok(nameFor({ folder: 'C:\\x\\tmp' }, [{ title: 'word '.repeat(40), turns: 1 }]).length <= 50);
});
test('a project comes in with its files, memory and chats, all linked, and one undo takes it back', async () => {
  const p = await pc(), f = await shop(p), before = await p.all(), r = await p.in(f, { name: 'Garden/Shop' }); assert.equal(r.status, 'done'); assert.equal(r.chats, 1); assert.equal(r.files, 4);
  const all = await p.all(); for (const x of ['Garden Shop in Claude Code', 'Rules for Claude', 'Readme', 'Claude memory/Pays cash', 'Claude memory/Tulip rule']) assert.ok(all.includes(`Projects/Garden Shop/${x}.md`), x); const main = p.read(r.path), rules = p.read('Projects/Garden Shop/Rules for Claude.md'), cash = p.read('Projects/Garden Shop/Claude memory/Pays cash.md'), readme = p.read('Projects/Garden Shop/Readme.md');
  assert.match(rules, /See the plan \(`docs\/plan\.md`\) and \[\[Projects\/Garden Shop\/Readme\|readme\]\]/); assert.match(cash, /\[\[Projects\/Garden Shop\/Claude memory\/Tulip rule\|/); assert.match(cash, /and not-there\./); assert.match(readme, /# Garden shop\n\nSells roses\. \(picture: photo\)/); assert.doesNotMatch(readme, /<p|img|badge|svg/); assert.match(main, /\[\[Conversations\/2026-11\/2026-11-03 Shop plan\|Shop plan\]\], 3 November 2026, 2 messages/);
  for (const n of await p.notes.all()) assert.deepEqual(p.notes.missing(n), [], n.path); const chat = all.find(x => /Shop plan/.test(x)); assert.match(p.read(chat), /Project: \[\[Projects\/Garden Shop\/Garden Shop in Claude Code\|/);
  const [c, ...rest] = await p.notes.changes(); assert.equal(rest.length, 0); assert.equal(c.project, 'Garden Shop'); assert.equal(c.parts, 5); await p.notes.undo(c.id); assert.deepEqual(await p.all(), before); assert.equal((await p.again(f)).status, 'off', 'nothing comes back by itself'); assert.equal((await p.in(f)).status, 'done', 'but it can be brought in again'); assert.ok((await p.all()).some(x => /Shop plan/.test(x)));
});
test('unticked files stay out, also later', async () => {
  const p = await pc(), f = await shop(p); put(join(f, 'ideas.md'), 'Sell cactus'); await p.in(f, { name: 'S', leave: ['README.md', 'memory/pays-cash.md'] }); const all = await p.all(); assert.ok(all.includes('Projects/S/Ideas.md') && !all.some(x => /Readme|Pays/.test(x))); await p.again(f); assert.deepEqual(await p.all(), all);
});
test('it stays up to date, but never touches what the user changed, moved or removed', async () => {
  const p = await pc(), f = await shop(p); await p.in(f, { name: 'S' }); const n0 = (await p.notes.changes()).length; assert.equal((await p.again(f)).changed, 0); assert.equal((await p.notes.changes()).length, n0, 'nothing new, no change');
  writeFileSync(join(f, 'CLAUDE.md'), 'Prices are in dollars.'); p.memory(f, 'new-one.md', 'Closed on Friday.'); const r = await p.again(f); assert.equal(r.changed, 3); assert.match(p.read('Projects/S/Rules for Claude.md'), /dollars/); assert.match(p.read('Projects/S/Claude memory/New one.md'), /Friday/); assert.match(p.read(r.path), /New one/); assert.equal((await p.notes.changes()).length, n0 + 1);
  const get = async x => p.notes.get(x), rules = await get('Projects/S/Rules for Claude.md'); await p.notes.write({ path: rules.path, body: 'My own words.', version: rules.version }); await p.notes.remove('Projects/S/Readme.md'); await p.notes.move('Projects/S/Claude memory/New one.md', 'Ideas'); writeFileSync(join(f, 'CLAUDE.md'), 'Euro.'); writeFileSync(join(f, 'README.md'), 'Changed.'); p.memory(f, 'new-one.md', 'Closed on Sunday.'); await p.again(f);
  assert.match(p.read('Projects/S/Rules for Claude.md'), /My own words/); assert.ok(!(await p.all()).includes('Projects/S/Readme.md')); assert.match(p.read('Ideas/New one.md'), /Sunday/); const c = (await p.notes.changes())[0]; await p.notes.undo(c.id); assert.match(p.read('Ideas/New one.md'), /Friday/);
  const k = await p.notes.claude(); k[idOf(f)].stop = true; await p.notes.claude(k); p.memory(f, 'later.md', 'x y'); assert.equal((await p.again(f)).status, 'off');
});
test('files that disappear leave their notes, and a folder that is gone does no harm', async () => {
  const p = await pc(), f = await shop(p); await p.in(f, { name: 'S' }); const all = await p.all(); rmSync(f, { recursive: true }); rmSync(join(p.projects, slug(f)), { recursive: true }); p.known([f]); const x = { id: idOf(f), folder: f, memory: [] }; await bring(p.notes, p.talks, x, { chats: [] }); assert.deepEqual(await p.all(), all); assert.match(p.read('Projects/S/Readme.md'), /roses/); assert.match(p.read('Projects/S/S in Claude Code.md'), /Readme[\s\S]*Pays cash[\s\S]*Shop plan/, 'the list still shows them');
});
test('a project that is there already gets the notes, and its own notes stay', async () => {
  const p = await pc(), f = await shop(p); await p.notes.write({ folder: 'Projects/GARDEN shop', title: 'Readme', body: 'Mine.' }); const r = await p.in(f, { name: 'Garden Shop' }); assert.match(r.path, /^Projects\/GARDEN shop\//); assert.match(p.read('Projects/GARDEN shop/Readme.md'), /Mine/); assert.match(p.read('Projects/GARDEN shop/Readme 2.md'), /roses/);
});
test('passwords are taken out, twins come once, and a chat note with other words stays', async () => {
  const p = await pc(), f = await shop(p); writeFileSync(join(f, 'CLAUDE.md'), 'The password is hunter22!x and more.'); writeFileSync(join(f, 'AGENTS.md'), 'The password is hunter22!x and more.'); await p.talks.update({ force: true }); const c = p.talks.of('Claude')[0]; await p.talks.note(p.notes, { key: c.key, text: 'Written by an AI for me.' }); const r = await p.in(f, { name: 'S' }); assert.equal(r.hidden, 1); assert.doesNotMatch(p.read('Projects/S/Rules for Claude.md'), /hunter/); assert.ok(!(await p.all()).some(x => /AI helpers/.test(x))); assert.match(p.read((await p.all()).find(x => /Shop plan/.test(x))), /Written by an AI/); assert.match(p.read(r.path), /Shop plan/);
});
test('when saving fails halfway, nothing stays', async () => {
  const p = await pc(), f = await shop(p), before = await p.all(), real = p.notes.fromFiles; p.notes.fromFiles = (items, o) => real(items.map(i => i.key ? i : { ...i, body() { throw new Error('disk full'); } }), o); await assert.rejects(p.in(f, { name: 'S' }), /disk full/); assert.deepEqual(await p.all(), before); assert.equal((await p.notes.changes()).length, 0); p.notes.fromFiles = real; assert.equal((await p.in(f, { name: 'S' })).status, 'done');
});
test('an empty project is refused, and code keeps its brackets', async () => {
  const p = await pc(), f = join(p.work, 'bare'); mkdirSync(f, { recursive: true }); p.known([f]); await assert.rejects(p.in(f), /nothing to bring in/);
  assert.equal(noteText('Use `[[bin]]`.\n\n```toml\n[[bin]]\n<p>x</p>\n```\n[web](https://a.b/c.md)').text, 'Use `[[bin]]`.\n\n```toml\n[[bin]]\n<p>x</p>\n```\n[web](https://a.b/c.md)'); assert.equal(noteText('Type <T> and a < b, <!-- hidden --> end').text, 'Type <T> and a < b,  end');
});
test("Claude's own files are never changed", async () => {
  const p = await pc(), f = await shop(p), shot = d => readdirSync(d, { recursive: true }).map(x => join(d, x)).filter(x => statSync(x).isFile()).map(x => [x, readFileSync(x, 'utf8'), statSync(x).mtimeMs]); p.known([f]); const a = shot(p.home); await p.in(f, { name: 'S' }); await p.again(f); assert.deepEqual(shot(p.home), a);
});
test('general rules for Claude come in by themselves', async () => {
  const p = await pc(); put(join(p.home, '.claude', 'CLAUDE.md'), 'Answer in simple English.'); const g = (await p.find()).find(x => x.general); assert.equal(nameFor(g, []), 'Claude Code'); const r = await bring(p.notes, p.talks, g, { first: true, chats: [] }); assert.match(p.read(r.path), /What Claude Code gets in every project/); assert.match(p.read('Projects/Claude Code/My general rules for Claude.md'), /simple English/);
});
