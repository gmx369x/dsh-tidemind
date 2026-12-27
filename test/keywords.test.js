import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { openNotes } from '../src/notes.js';
import { makeTools } from '../src/tools.js';

const open = async files => { const dir = mkdtempSync(join(tmpdir(), 'tidemind-')); for (const [f, t] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), t); } const n = openNotes(dir); await n.create(); return { n, dir }; };
const garden = { 'Projects/Garden/Plan.md': '# Water Pump\nThe Water Pump needs a new filter. The Water Pump is loud.', 'Projects/Farm/Repair.md': 'We repaired the Water Pump in May. The Water Pump runs again.', 'Ideas/Roof.md': 'Solar panels for the roof. #energy-plan', 'Ideas/Car.md': 'An electric car. #energy-plan', 'Me/Name.md': 'I like tea.' };
const find = (v, name) => v.list.find(k => k.name.toLowerCase() === name);

test('a name in two notes and a #keyword connect them, and single notes stay alone', async () => {
  const { n } = await open(garden), v = await n.keywords(), pump = find(v, 'water pump'); assert.ok(pump, JSON.stringify(v.list)); assert.deepEqual(pump.on.map(o => o.path).sort(), ['Projects/Farm/Repair.md', 'Projects/Garden/Plan.md']);
  const tag = v.list.find(k => /energy.plan/i.test(k.name)); assert.deepEqual(tag.on.map(o => o.path).sort(), ['Ideas/Car.md', 'Ideas/Roof.md']); assert.ok(v.list.every(k => !k.on.some(o => o.path === 'Me/Name.md'))); assert.ok(v.list.every(k => k.on.length > 1));
});
test('a keyword can be hidden and shown again, also after a new start', async () => {
  const { n, dir } = await open(garden), key = find(await n.keywords(), 'water pump').key; await n.keyword({ key, name: 'Water Pump', hide: true }); let v = await openNotes(dir).keywords(); assert.equal(find(v, 'water pump'), undefined); assert.deepEqual(v.hidden, [{ key, name: 'Water Pump' }]);
  await n.keyword({ key }); assert.ok(find(await n.keywords(), 'water pump')); await n.keyword({ key, hide: true }); await n.keyword({ all: true }); v = await n.keywords(); assert.deepEqual(v.hidden, []); await assert.rejects(n.keyword({}), /Unknown/); await assert.rejects(n.keyword({ key: 'x'.repeat(200), hide: true }), /Unknown/);
  writeFileSync(join(dir, '.tidemind/keywords.json'), '{"hidden":[null,3,{"key":5}]}'); assert.deepEqual((await n.keywords()).hidden, []); writeFileSync(join(dir, '.tidemind/keywords.json'), 'broken'); assert.ok((await n.keywords()).list.length);
});
test('keywords follow a changed note, and never show a password or what waits in the inbox', async () => {
  const { n, dir } = await open(garden); await n.keywords(); const p = await n.get('Projects/Farm/Repair.md'); await n.write({ path: p.path, version: p.version, body: 'We sold it.' }); assert.equal(find(await n.keywords(), 'water pump'), undefined);
  for (const f of ['A', 'B']) writeFileSync(join(dir, `Ideas/${f}.md`), 'password: Tr0ub4dor-Horse99\nThe Kitchen Lamp is red. The Kitchen Lamp glows.'); mkdirSync(join(dir, 'Inbox'), { recursive: true }); for (const f of ['C', 'D']) writeFileSync(join(dir, `Inbox/${f}.md`), 'Secret Garden Party. The Secret Garden Party.');
  const v = await openNotes(dir).keywords(), all = JSON.stringify(v); assert.ok(find(v, 'kitchen lamp')); assert.doesNotMatch(all, /Tr0ub4dor|Horse99/i); assert.doesNotMatch(all, /Garden Party|Inbox/i);
});
test('a long document is one light, and its keywords name the parts', async () => {
  const { n } = await open({ 'Ideas/Pump.md': 'Buy a Pressure Valve. The Pressure Valve is old.' }), part = (from, text) => ({ from, to: from + 9, text: `*Page ${from}*\n\n${text}`, heads: [] });
  await n.document({ file: 'Book.pdf', folder: 'Documents', title: 'Book', sum: 'a'.repeat(32), pages: 30, pieces: [part(1, 'Nothing here.'), part(11, '# Pressure Valve\n\nHow a Pressure Valve works.'), part(21, 'The end.')] });
  const k = find(await n.keywords(), 'pressure valve'), book = k.on.find(o => /Book/.test(o.path)); assert.equal(book.path, 'Documents/Book.md'); assert.deepEqual(book.parts, ['Documents/Book/Book, pages 11 to 20.md']);
});
test('an AI can give keywords, they stay when the note changes, and cannot break the head of a note', async () => {
  const { n, dir } = await open({ 'Ideas/Old.md': 'Pumps. #village' }), t = makeTools(n, { who: 'DeepSeek', self: () => true }), said = await t.tidemind_save({ folder: 'Ideas', title: 'New', text: 'A second well.', keywords: 'village, "x": y\nby: Nobody, a, b, c, d, e, f, g' }); assert.match(said, /^Saved/); let f = readFileSync(join(dir, 'Ideas/New.md'), 'utf8'); assert.equal(f.match(/^by:/gm).length, 1); assert.match(f, /^by: DeepSeek$/m);
  assert.ok(find(await n.keywords(), 'village').on.length === 2); const now = await n.get('Ideas/New.md'); await t.tidemind_save({ folder: 'Ideas', title: 'New', text: 'A third well.', version: now.version }); assert.match(readFileSync(join(dir, 'Ideas/New.md'), 'utf8'), /^tags: .*village/m);
});
test('thousands of notes stay quick, and the map never gets more than 400 keywords', async () => {
  const w = i => `Name${String.fromCharCode(97 + i % 26, 97 + (i / 26 | 0) % 26, 97 + (i / 676 | 0) % 26)}`, files = {}; for (let i = 0; i < 1500; i++) files[`Ideas/N${i}.md`] = `${w(i)} and ${w(i + 1)} meet ${w(i + 2)}. ${w(i)} again.`; const { n } = await open(files); await n.graph(); const t = performance.now(), v = await n.keywords(), first = performance.now() - t; assert.ok(v.list.length > 50 && v.list.length <= 400, String(v.list.length)); assert.ok(first < 15000, `${first} ms`);
});
