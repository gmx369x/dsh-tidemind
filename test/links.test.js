import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { openNotes } from '../src/notes.js';
import { relink, retag } from '../src/links.js';

const vault = async files => { const root = mkdtempSync(join(tmpdir(), 'tm-links-')); for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t); } return { root, notes: openNotes(root), raw: p => readFileSync(join(root, p), 'utf8') }; };

test('notes that name each other without a link are suggested, and one click links them', async () => {
  const v = await vault({
    'Projects/Shop/Garden shop.md': 'Sells plants.', 'Ideas/Rain barrel.md': 'For the Garden shop we could sell a rain barrel. See `Garden shop` and https://x.test/Garden shop.\n\n# Garden shop',
    'Ideas/Linked.md': 'Already [[Garden shop]] and Garden shop.', 'Ideas/Back.md': 'garden-shopping and Garden shops are other words.', 'Ideas/Table.md': '| Garden shop | 3 |\n|---|---|\n| a | b |',
    'Projects/Shop/Decisions.md': 'We decided.', 'Ideas/Words.md': 'Our decisions and open problems.', 'Projects/Shop/Open problems.md': 'None.',
    'Conversations/2026-12/2026-12-20 Roof repair plan.md': '---\nby: TideMind\nchat: d-1\n---\n\nAbout the Garden shop.', 'Ideas/Roof.md': 'Look at the roof repair plan again.', 'Documents/Offer.md': '---\ndocument: abc\n---\n\nThe Garden shop pays.', 'Inbox/New.md': 'The Garden shop.' });
  const all = (await v.notes.suggest()).map(s => `${s.from.path} > ${s.to.path}`).sort();
  assert.deepEqual(all, ['Conversations/2026-12/2026-12-20 Roof repair plan.md > Projects/Shop/Garden shop.md', 'Ideas/Rain barrel.md > Projects/Shop/Garden shop.md', 'Ideas/Roof.md > Conversations/2026-12/2026-12-20 Roof repair plan.md']);
  assert.equal((await v.notes.suggest('Projects/Shop/Garden shop.md')).length, 2); assert.match((await v.notes.suggest('Ideas/Rain barrel.md'))[0].line, /For the Garden shop we/);
  assert.deepEqual(await v.notes.link([{ path: 'Ideas/Rain barrel.md', to: 'Projects/Shop/Garden shop.md' }, { path: 'Ideas/Roof.md', to: 'Conversations/2026-12/2026-12-20 Roof repair plan.md' }]), { links: 2, notes: 2 });
  assert.match(v.raw('Ideas/Rain barrel.md'), /For the \[\[Garden shop\]\] we could sell a rain barrel\. See `Garden shop` and https:\/\/x\.test\/Garden shop\.\n\n# Garden shop/);
  assert.match(v.raw('Ideas/Roof.md'), /Look at the \[\[2026-12-20 Roof repair plan\|roof repair plan\]\] again/); assert.equal((await v.notes.suggest()).length, 1);
  assert.equal((await v.notes.get('Projects/Shop/Garden shop.md')).back.some(b => b.path === 'Ideas/Rain barrel.md'), true);
  const [c] = await v.notes.changes(); assert.equal(c.parts, 1); await v.notes.undo(c.id); assert.equal((await v.notes.suggest()).length, 3);
  await v.notes.noLink({ path: 'Ideas/Roof.md', to: 'Conversations/2026-12/2026-12-20 Roof repair plan.md' }); assert.equal((await v.notes.suggest()).length, 2);
  await assert.rejects(v.notes.link([{ path: 'Ideas/Back.md', to: 'Projects/Shop/Garden shop.md' }]), { code: 'changed' });
});

test('a new title: every link follows, also in folders, headings, other words and Markdown links, but not in code', async () => {
  const v = await vault({
    'Projects/Shop/Plan.md': 'Me: [[Plan]]. The plan of the shop.', 'Projects/Farm/Plan.md': 'The plan of the farm.', 'Projects/Shop/Notes on price.md': 'See [[Plan]], [[Plan#Costs|the costs]], [[Projects/Shop/Plan|Plan]], [here](Plan.md) and [there](../Shop/Plan.md).\n\n```\n[[Plan]]\n```\n`[[Plan]]`',
    'Projects/Farm/Cows.md': '[[Plan]] and [[Projects/Shop/Plan]]', 'Ideas/Other.md': '---\nstate: new\nmy-own: 5\n---\n\n[[Projects/Shop/Plan.md]]', 'Packs/Friend/A.md': '---\npack: p1\n---\n\n[[Projects/Shop/Plan]]', 'Inbox/Plan.md': '---\nfor: Projects/Shop/Plan.md\nby: Claude\n---\n\nNew text.' });
  const before = Object.fromEntries(['Projects/Shop/Notes on price.md', 'Projects/Farm/Cows.md', 'Ideas/Other.md', 'Projects/Shop/Plan.md'].map(p => [p, v.raw(p)]));
  const r = await v.notes.rename({ path: 'Projects/Shop/Plan.md', title: 'Shop plan 2027' }); assert.equal(r.path, 'Projects/Shop/Shop plan 2027.md'); assert.equal(existsSync(join(v.root, 'Projects/Shop/Plan.md')), false);
  assert.equal(v.raw('Projects/Shop/Notes on price.md'), 'See [[Shop plan 2027]], [[Shop plan 2027#Costs|the costs]], [[Projects/Shop/Shop plan 2027|Shop plan 2027]], [here](Shop%20plan%202027.md) and [there](../Shop/Shop%20plan%202027.md).\n\n```\n[[Plan]]\n```\n`[[Plan]]`\n');
  assert.match(v.raw('Projects/Farm/Cows.md'), /^\[\[Plan\]\] and \[\[Projects\/Shop\/Shop plan 2027\]\]/); assert.match(v.raw('Ideas/Other.md'), /state: new\nmy-own: 5\n---\n\n\[\[Projects\/Shop\/Shop plan 2027\]\]/); assert.match(v.raw('Packs/Friend/A.md'), /Shop\/Plan\]\]/); assert.match(v.raw('Inbox/Plan.md'), /for: Projects\/Shop\/Shop plan 2027\.md/); assert.match(v.raw('Projects/Shop/Shop plan 2027.md'), /Me: \[\[Shop plan 2027\]\]/);
  // A link written after the new name goes back too.
  await v.notes.write({ folder: 'Ideas', title: 'Later', body: 'And [[Shop plan 2027]].' }); const c = (await v.notes.changes()).find(c => c.what === 'renamed'); assert.equal(c.renamed, 'Projects/Shop/Plan.md'); assert.equal(await v.notes.undo(c.id), 'Projects/Shop/Plan.md');
  for (const [p, t] of Object.entries(before)) assert.equal(v.raw(p).trim(), t.replace('Plan.md]]', 'Plan]]').trim(), p); assert.match(v.raw('Ideas/Later.md'), /\[\[Projects\/Shop\/Plan\|Plan\]\]/); assert.equal((await v.notes.get('Projects/Shop/Plan.md')).back.length, 5);
});

test('a new title: only other letters in size, taken names, long documents, chats and what may not be renamed', async () => {
  const v = await vault({ 'Ideas/rain barrel.md': 'x', 'Ideas/Taken.md': 'y', 'Ideas/See.md': '[[rain barrel]]', 'Conversations/2026-12/2026-12-20 Old name.md': '---\nby: TideMind\nchat: d-7\n---\n\nText.', 'Packs/F/N.md': '---\npack: p\n---\n\nz' });
  assert.equal((await v.notes.rename({ path: 'Ideas/rain barrel.md', title: 'Rain Barrel' })).path, 'Ideas/Rain Barrel.md'); assert.ok(readdirSync(join(v.root, 'Ideas')).includes('Rain Barrel.md')); assert.match(v.raw('Ideas/See.md'), /\[\[Rain Barrel\]\]/);
  await v.notes.undo((await v.notes.changes())[0].id); assert.ok(readdirSync(join(v.root, 'Ideas')).includes('rain barrel.md'));
  await assert.rejects(v.notes.rename({ path: 'Ideas/rain barrel.md', title: 'taken' }), { code: 'exists' }); await assert.rejects(v.notes.rename({ path: 'Packs/F/N.md', title: 'M' }), { code: 'input' }); await assert.rejects(v.notes.rename({ path: 'Ideas/rain barrel.md', title: ' ?? ' }), { code: 'input' });
  await v.notes.kept({ 'd-7': { path: 'Conversations/2026-12/2026-12-20 Old name.md', version: (await v.notes.get('Conversations/2026-12/2026-12-20 Old name.md')).version, last: 1 } });
  const r = await v.notes.rename({ path: 'Conversations/2026-12/2026-12-20 Old name.md', title: 'Better name' }); assert.equal(r.path, 'Conversations/2026-12/2026-12-20 Better name.md'); const k = (await v.notes.kept())['d-7']; assert.equal(k.path, r.path); assert.equal(k.version, (await v.notes.get(r.path)).version);
  await v.notes.document({ file: 'Report.docx', folder: 'Documents', title: 'Report', sum: 'aa11', pages: 4, pieces: [{ text: 'One', from: 1, to: 2, heads: ['A'] }, { text: 'Two', from: 3, to: 4, heads: ['B'] }] }); await v.notes.write({ folder: 'Ideas', title: 'About it', body: '[[Report]] and [[Report, pages 3 to 4]]' });
  await v.notes.rename({ path: 'Documents/Report.md', title: 'Water report' }); const all = (await v.notes.all()).filter(n => n.head.document); assert.deepEqual(all.map(n => n.path), ['Documents/Water report.md', 'Documents/Water report/Water report, pages 1 to 2.md', 'Documents/Water report/Water report, pages 3 to 4.md']); assert.equal(all[0].links.length, 2); assert.equal(all[1].links[0], 'Documents/Water report.md'); assert.match(all[1].body, /\|Water report\]\]/); assert.match(v.raw('Ideas/About it.md'), /\[\[Water report\]\] and \[\[Water report, pages 3 to 4\]\]/);
  assert.equal((await v.notes.graph()).notes.filter(n => n.of !== undefined).length, 2); await assert.rejects(v.notes.rename({ path: all[1].path, title: 'Q' }), { code: 'input' });
  await v.notes.undo((await v.notes.changes())[0].id); assert.ok(existsSync(join(v.root, 'Documents/Report/Report, pages 1 to 2.md'))); assert.match(v.raw('Ideas/About it.md'), /\[\[Report\]\] and \[\[Report, pages 3 to 4\]\]/);
});

test('another folder: links that name the folder follow', async () => {
  const v = await vault({ 'Projects/A/Decisions.md': 'a', 'Projects/B/Decisions.md': 'b', 'Projects/A/See.md': '[[Decisions]]', 'Ideas/X.md': '[[Projects/A/Decisions|why]]' });
  const to = await v.notes.move('Projects/A/Decisions.md', 'Decisions'); assert.equal(to, 'Decisions/Decisions.md'); assert.match(v.raw('Ideas/X.md'), /\[\[Decisions\/Decisions\|why\]\]/); assert.equal((await v.notes.get('Projects/A/See.md')).links[0].path, to); await v.notes.undo((await v.notes.changes())[0].id); assert.match(v.raw('Ideas/X.md'), /\[\[Projects\/A\/Decisions\|why\]\]/); assert.match(v.raw('Projects/A/See.md'), /^\[\[Decisions\]\]/);
});

test('keywords: another name, two become one, #keywords in the notes follow, and back', async () => {
  const v = await vault({ 'Ideas/A.md': '---\ntags: rain water, garden\n---\n\nText #rain-water here, `#rain-water`.', 'Ideas/B.md': 'Rain water is free. #garden/tools', 'Ideas/C.md': 'Collect rain water now. #storm', 'Ideas/D.md': 'More #storm.', 'Documents/F.md': '---\ndocument: d\ntags: rain water\n---\n\nrain water' });
  const words = async () => (await v.notes.keywords()).list, find = async n => (await words()).find(w => w.name === n), w = await find('rain water'); assert.ok(w?.own); assert.equal((await find('storm')).on.length, 2);
  const r = await v.notes.word({ key: w.key, name: 'Storm', was: w.name }); assert.equal(r.changed, 1); const j = await find('Storm'); assert.equal(j.on.length, 5); assert.deepEqual(j.joined, ['rain water']); assert.equal(await find('rain water'), undefined);
  assert.match(v.raw('Ideas/A.md'), /tags: Storm, garden\n---\n\nText #Storm here, `#rain-water`/); assert.match(v.raw('Documents/F.md'), /tags: rain water/);
  await v.notes.word({ key: j.key, name: 'Weather' }); assert.equal((await find('Weather')).on.length, 5); assert.match(v.raw('Ideas/D.md'), /#Weather/);
  await v.notes.word({ key: (await find('Weather')).key, split: true }); assert.ok((await words()).length); await assert.rejects(v.notes.word({ key: 'x', name: '...' }), { code: 'input' });
  for (const c of (await v.notes.changes()).filter(c => c.word)) await v.notes.undo(c.id); assert.match(v.raw('Ideas/A.md'), /tags: rain water, garden/); assert.match(v.raw('Ideas/D.md'), /#storm/); assert.ok(await find('rain water'));
});

test('small rules of links and keywords in a text', () => {
  const f = n => n === 'A' ? { name: 'B' } : undefined; assert.equal(relink('![[A]] [[A|x]] [[AA]] [[A#h]]', f), '![[B]] [[B|x]] [[AA]] [[B#h]]'); assert.equal(relink('[t](<A.md>) [u](https://a.test/A.md)', f), '[t](<B.md>) [u](https://a.test/A.md)');
  assert.deepEqual(retag('#aa #ab x#aa (#aa)', '[aa, "b"]', t => t === 'aa', 'new name'), { body: '#new-name #ab x#aa (#new-name)', tags: '[new name, "b"]' }); assert.equal(retag('x', undefined, () => true, 'y').tags, undefined);
});

test('the name of a project leads to its first note, and a summary of a chat stays TideMind\'s own after a link', async () => {
  const chat = 'Conversations/2026-12/2026-12-21 Bill module.md', v = await vault({ 'Projects/Water Works/What it does.md': 'Pumps.', 'Projects/Water Works/How to run.md': 'Water Works runs daily.', 'Projects/Two Things/A.md': 'a', 'Projects/Two Things/B.md': 'b', 'Ideas/N.md': 'Two Things.', [chat]: '---\nby: TideMind\nchat: d-9\nchanged: 2026-12-21\n---\n\nLike Water Works.' });
  assert.deepEqual((await v.notes.suggest()).map(s => [s.from.path, s.to.path]), [[chat, 'Projects/Water Works/What it does.md']]); await v.notes.kept({ 'd-9': { path: chat, version: (await v.notes.get(chat)).version, last: 1 } });
  await v.notes.link([{ path: chat, to: 'Projects/Water Works/What it does.md' }]); assert.match(v.raw(chat), /Like \[\[What it does\|Water Works\]\]/); assert.equal((await v.notes.kept())['d-9'].version, (await v.notes.get(chat)).version); assert.match(v.raw(chat), /changed: 2026-12-21/);
  await v.notes.undo((await v.notes.changes())[0].id); assert.equal((await v.notes.kept())['d-9'].version, (await v.notes.get(chat)).version); assert.doesNotMatch(v.raw(chat), /\[\[/);
});

test('an edit in another program during a rename is never lost', async () => {
  const v = await vault({ 'Ideas/One.md': 'x', 'Ideas/Two.md': '[[One]]', 'Ideas/Three.md': '[[One]]' }); await v.notes.all(); writeFileSync(join(v.root, 'Ideas/Two.md'), '[[One]] and new words');
  const r = await v.notes.rename({ path: 'Ideas/One.md', title: 'First' }); assert.equal(r.links, 2); assert.match(v.raw('Ideas/Two.md'), /^\[\[First\]\] and new words/); await Promise.all([v.notes.rename({ path: 'Ideas/First.md', title: 'A' }), v.notes.write({ folder: 'Ideas', title: 'Four', body: '[[First]]' })]); assert.match(v.raw('Ideas/Three.md'), /\[\[A\]\]/);
});
