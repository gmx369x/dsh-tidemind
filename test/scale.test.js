import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FIT, LIMIT, openLearner } from '../src/learn.js';
import { openNotes } from '../src/notes.js';
import { fitting } from '../src/tools.js';
import { openPlace } from '../src/where.js';

const THINGS = ['printer', 'invoice', 'camera', 'database', 'calendar', 'garden', 'weather', 'recipe', 'payment', 'archive'], WORK = ['exports', 'imports', 'sorting', 'colours', 'backups', 'searches', 'passages', 'tables', 'pictures', 'reports'];
const make = count => { const dir = mkdtempSync(join(tmpdir(), 'tidemind-')); mkdirSync(join(dir, 'Skills')); for (let i = 0; i < count; i++) writeFileSync(join(dir, 'Skills', `Skill ${i}.md`), `---\nskill: tide-skill-${i}\nproof: ${i.toString(16).padStart(8, '0')}\ntrouble: ${i.toString(16).padStart(10, '0')}\n---\nThe ${THINGS[i % 10]} ${WORK[Math.floor(i / 10) % 10]} stop with code ${i}. Write the ${THINGS[i % 10]} file into the project first, then start it again.\n`); return dir; };

test('the cost for the AI stays the same with 10, 1,000 and 10,000 skills', async () => {
  const seen = [];
  for (const count of [10, 1000, 10000]) {
    const data = mkdtempSync(join(tmpdir(), 'tidemind-')), here = openPlace(data, { sys: { os: 'Windows 11', build: '1' }, find: () => undefined }), n = openNotes(make(count)), l = openLearner({ dir: data, notes: () => n, here }), see = await l.view({ os: 'Windows 11' }); await n.all();
    const t = performance.now(), f = await fitting(n, 'DeepSeek', 'Please repair the printer exports, they stop with a code', new Set(), undefined, undefined, { see, room: FIT }), ms = performance.now() - t; assert.ok((f?.cost ?? 0) <= FIT, `${count}: ${f?.cost}`); assert.ok(f?.paths.length <= 3);
    // Many troubles in one chat, one after another: the limit holds for the whole chat.
    let spent = f?.cost ?? 0; const told = new Set(f?.paths); let hints = 0; const t2 = performance.now(); for (let i = 0; i < 10; i++) { const h = await l.hint('a', { key: i.toString(16).padStart(10, '0'), name: 'a tool that broke', words: 'tool broke', ran: [] }, { facts: { os: 'Windows 11' }, told, spent }); if (h) { spent += h.cost; hints++; for (const p of h.paths) told.add(p); } }
    assert.ok(hints >= 1); assert.ok(spent <= LIMIT, `${count}: ${spent}`); seen.push({ count, first: f?.cost, whole: spent, hints, ms: Math.round(ms), hint: Math.round((performance.now() - t2) / 10) }); assert.ok((await l.named()).length <= 50);
  }
  console.log(JSON.stringify(seen)); assert.ok(seen[2].ms < 1500, 'fast enough'); assert.ok(seen[2].hint < 1500);
});
