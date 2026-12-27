import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { makeArchive, workspaceFile } from '../src/archive.js';
import { openChats } from '../src/chats.js';
import { openList } from '../src/chatlist.js';
import { openNotes } from '../src/notes.js';
import { fitting, makeTools } from '../src/tools.js';
import { labels, sections, seek, tokens } from '../src/words.js';

const temp = () => mkdtempSync(join(tmpdir(), 'tm-search-')), put = (root, files) => { for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t); } return root; };

test('numbers of sections, chapters and appendices', () => {
  assert.deepEqual(seek('Section 6.3 and v0.6.3.'), ['section', '6.3', '0.6.3']); assert.deepEqual(seek('192.168.1.1 on 25.12.2026').includes('2026'), true); assert.deepEqual(seek('6.3a'), tokens('6.3a'));
  for (const [h, l] of [['6.3 Limits', ['6.3']], ['6.3. Limits', ['6.3']], ['**6.3.1** Data', ['6.3.1']], ['CHAPTER 4. METHOD', ['4', 'chapter 4']], ['Chapter IV: Method', ['4', 'chapter 4']], ['Appendix C: Data', ['appendix c']], ['4. Results', ['4']], ['I am here', []], ['2027 plan', ['2027']], ['3rd step', []], ['Appendixes', []]]) assert.deepEqual(labels(h), l, h);
  for (const [q, l] of [['what does section 6.3 say', ['6.3']], ['chapter 4 and appendix c', ['chapter 4', 'appendix c']], ['Kapitel 2', ['chapter 2']], ['§ 12', ['12']], ['build 0.6.3', ['0.6.3']], ['6 apples', []], ['part of it', []], ['chapter iv', ['chapter 4']]]) assert.deepEqual(sections(q), l, q);
});

const REPORT = { 'Documents/River report.md': '---\ndocument: r1\n---\n\nThis document is long, so its text is in 2 parts:\n\n- [[Documents/River report/River report, pages 1 to 4|pages 1 to 4]]: 2.3 Tools', 'Documents/River report/River report, pages 1 to 4.md': '---\ndocument: r1\npart: 1 of 2\n---\n\n*Page 2*\n\n### 2.3 Tools\n\nThe river 6 and 3 report 6 limits 3 section.\n\n*Page 4*\n\n## CHAPTER 3: FIELD WORK\n\nBoats.', 'Documents/River report/River report, pages 5 to 9.md': '---\ndocument: r1\npart: 2 of 2\n---\n\nPart of [[Documents/River report|River report]]\n\n*Page 5*\n\nLimits are everywhere: the limits of the current boats, and the current limits of the method.\n\n*Page 7*\n\n### 6.3 Limits of the current method\n\nThe boats cannot measure at night.\n\n### 6.3.1 Weather\n\nRain.\n\n*Page 9*\n\n6.4 Plain Heading Without Marks\nText below it.' };
test('a section is found by its number, and a heading by its words, with the right page', async () => {
  const n = openNotes(put(temp(), { ...REPORT, 'Ideas/Version 6.3.md': 'Six and three.', 'Ideas/Numbers.md': '6 of 3 boats, 3 of 6.' })), first = async q => { const [o] = await n.search(q); return `${o.note.title}|${o.page}|${o.line.slice(0, 46)}`; };
  assert.equal(await first('section 6.3 of the river report'), 'River report, pages 5 to 9|7|6.3 Limits of the current method: The boats ca'); assert.equal(await first('What does 6.3.1 say?'), 'River report, pages 5 to 9|7|6.3.1 Weather: Rain.'); assert.equal(await first('limits of the current method'), 'River report, pages 5 to 9|7|6.3 Limits of the current method: The boats ca');
  assert.equal(await first('chapter 3'), 'River report, pages 1 to 4|4|CHAPTER 3: FIELD WORK: Boats.'); assert.doesNotMatch((await n.search('river report pages')).map(o => o.line).join('\n'), /^Part of/m); assert.match(await first('section 6.4'), /pages 5 to 9\|9\|6\.4 Plain Heading/); assert.equal((await n.search('6.3')).some(o => o.note.title === 'Numbers'), false);
});

function chats({ archived = [], more = [] } = {}) {
  const dir = temp(), root = join(temp(), 'sessions'), db = openList(join(dir, 'chats.db'), { write: true }); mkdirSync(root, { recursive: true }); put(dirname(root), { 'storages/workspace.json': JSON.stringify({ v: 1, state: { archivedSessionIds: archived } }) });
  const add = (key, title, ask, answer, look = 0, last = 1e12) => { db.prepare('INSERT INTO chats(key, app, file, title, folder, first, last, turns) VALUES(?,?,?,?,?,?,?,1)').run(key, 'DeepSeek', key, title, 'C:/x', last, last); const { lastInsertRowid: id } = db.prepare('INSERT INTO turns(chat, n, at, ask, answer, files, leads, look) VALUES(?,1,?,?,?,?,?,?)').run(key, last, ask, answer, '[]', '[]', look); db.prepare('INSERT INTO words(rowid, title, ask, answer) VALUES(?,?,?,?)').run(id, tokens(title).join(' '), tokens(ask).join(' '), tokens(answer).join(' ')); };
  add('d-aaaaaaaa1', 'River limits', 'What are the river limits in the report?', 'The limits stand on page 58.', 1); add('d-bbbbbbbb1', 'River limits checked', 'Compare the river limits of the report with the boats, please', 'The river limits are on page 99.'); for (const m of more) add(...m); db.close();
  return { root, chats: Object.assign(openChats({ dir, set: () => ({}), roots: { deepseek: root, claude: '', apps: [] } }), { update: async () => {} }) };
}
test('archived chats are never offered unasked and stand behind everything else', async () => {
  const more = [['d-cccccccc1', 'Boats and river', 'Where do the boats stop on the river, and what are the limits?', 'At the bridge.']], a = chats({ more }), b = chats({ archived: ['session-aaaaaaaa1', 'session-bbbbbbbb1'], more }), q = 'river limits of the report with the boats';
  assert.equal(a.chats.search(q)[0].key, 'd-bbbbbbbb1'); assert.equal(a.chats.fits(q)[0].key, 'd-bbbbbbbb1');
  assert.deepEqual(b.chats.search(q, { ai: true }).map(c => [c.key, !!c.away]), [['d-cccccccc1', false], ['d-bbbbbbbb1', true]]); assert.ok(b.chats.fits(q).every(c => !c.away)); assert.equal(b.chats.search(q).find(c => c.key === 'd-aaaaaaaa1').away, true); assert.equal(b.chats.recent().filter(c => c.away).length, 2);
  const n = openNotes(put(temp(), { 'Conversations/2026-12/Old.md': '---\nby: TideMind\nchat: d-bbbbbbbb1\n---\n\nRiver limits river limits.', 'Ideas/River.md': 'A river idea without more.' })), t = makeTools(n, { who: 'DeepSeek', chats: b.chats }), found = await t.tidemind_find({ words: 'river limits' });
  assert.match(found, /^- River \[Ideas\/River\.md\]/); assert.match(found, /nobody checked it[^\n]*\n- Boats and river[^\n]*\n- River limits checked[^\n]*\(the user archived this chat/); assert.doesNotMatch(found, /page 58/); assert.match(await t.tidemind_find({ words: 'river limits', folder: 'Conversations' }), /- Old \(from a chat the user archived/); assert.match(await t.tidemind_open({ note: 'chat:bbbbbbbb' }), /The user archived this chat, so it may be old or wrong/);
  a.chats.close(); b.chats.close();
});
test('an old chat never gives its answer unasked, and stays away when the document itself fits', async () => {
  const { chats: c } = chats(), q = 'Compare the river limits of the report with the boats', n = openNotes(put(temp(), { 'Ideas/Tea.md': 'Green tea.' })), f = await fitting(n, 'DeepSeek', q, new Set(), c); assert.match(f.text, /Old chat: River limits checked \[chat:bbbbbbbb\].*The user asked: "Compare the river limits/); assert.doesNotMatch(f.text, /99/);
  const g = await fitting(openNotes(put(temp(), REPORT)), 'DeepSeek', 'What does section 6.3 of the river report say about limits?', new Set(), c); assert.match(g.text, /page 7: 6\.3 Limits/); assert.doesNotMatch(g.text, /Old chat/); c.close();
});
test('the archive list: both apps, changes, damaged files, and only when the user shares these chats', () => {
  let now = 1e6; const d = temp(), ws = workspaceFile(join(d, 'sessions')), apps = join(d, 'claude'), write = (p, v, t) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, v); utimesSync(p, t, t); }, read = makeArchive({ deepseek: ws, claude: [apps], now: () => now }), both = { deepseek: true, claude: true };
  assert.equal(read(both).size, 0); write(ws, JSON.stringify({ a: { archivedSessionIds: ['session-1', 5] } }), 100); write(join(apps, 'x', 'y', 'local_1.json'), JSON.stringify({ isArchived: true, cliSessionId: 'q1' }), 100); write(join(apps, 'x', 'y', 'local_2.json'), JSON.stringify({ isArchived: false, cliSessionId: 'q2' }), 100); now += 11e3;
  assert.deepEqual([...read(both)], ['d-1', 'c-q1']); assert.deepEqual([...read({ deepseek: true })], ['d-1']); write(ws, '{ damaged', 200); assert.deepEqual([...read({ deepseek: true })], ['d-1']); write(ws, '{}', 300); assert.equal(read({ deepseek: true }).size, 0);
});
