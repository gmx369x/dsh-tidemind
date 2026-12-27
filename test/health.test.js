import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { check, dates, pathsIn } from '../src/health.js';
import { healthBrief, readPairs, estimate, price, size } from '../src/ask.js';
import { openNotes } from '../src/notes.js';

const NOW = Date.UTC(2026, 11, 27, 12), DAY = 864e5;
export async function vault(files) { const dir = mkdtempSync(join(tmpdir(), 'tidemind-health-')); let i = 0; for (const [f, v] of Object.entries(files)) { const [body, days = 5] = Array.isArray(v) ? v : [v]; mkdirSync(dirname(join(dir, f)), { recursive: true }); const at = new Date(NOW - days * DAY); writeFileSync(join(dir, f), `---\nadded: ${at.toISOString().slice(0, 10)}\n---\n\n${body}\n`); utimesSync(join(dir, f), at, new Date(+at + i++)); } return openNotes(dir); }
const look = async (files, more = {}) => check(await (await vault(files)).all(), { now: NOW, exists: async p => !/gone/.test(p), ...more });
const brief = r => r.map(f => `${f.kind}: ${f.notes.map(n => n.title).join(' + ')}`);

const PLANTED = [
  ['a number', 'conflict', { 'Projects/Shop/Prices.md': 'Delivery costs 250 rupees in the city.', 'Projects/Shop/Plan.md': '# Plan\n\n- Delivery costs 300 rupees in the city.' }],
  ['a number with a comma', 'conflict', { 'Projects/Shop/Rent.md': 'The rent is 45,000 rupees.', 'Projects/Shop/Costs.md': 'The rent is 48,000 rupees.' }],
  ['a name with a value', 'conflict', { 'Projects/Shop/Tech.md': '- Database: SQLite\n- Language: Python', 'Projects/Shop/Decisions.md': 'Database: PostgreSQL' }],
  ['a table row', 'conflict', { 'Projects/Shop/Fees.md': '| Item | Price |\n|---|---|\n| Delivery | 250 |', 'Projects/Shop/Costs.md': '| Item | Price |\n|---|---|\n| Delivery | 300 |' }],
  ['not', 'conflict', { 'Preferences/Tabs.md': 'Use tabs in Python code.', 'Preferences/Code style.md': 'Do not use tabs in Python code.' }],
  ['always and never', 'conflict', { 'Preferences/Tests.md': 'Always write tests before the code.', 'Lessons/Testing.md': 'Never write tests before the code.' }],
  ['opposite words', 'conflict', { 'Preferences/Answers.md': 'I like short answers.', 'Me/About me.md': 'I like long answers.' }],
  ['dark and light', 'conflict', { 'Preferences/Look.md': 'The user prefers dark themes.', 'Preferences/Design.md': 'The user prefers light themes.' }],
  ['a phone number', 'conflict', { 'Me/Contact.md': 'Phone number: 0300 1234567', 'Me/About me.md': 'Phone number: 0300 7654321' }],
  ['a note against itself', 'conflict', { 'Projects/Shop/Long.md': '# Costs\n\nDelivery costs 250 rupees in the city.\n\n# Later\n\nDelivery costs 300 rupees in the city.' }],
  ['Urdu numbers', 'conflict', { 'Projects/Shop/A.md': 'شہر میں ترسیل کی قیمت ۲۵۰ روپے ہے۔', 'Projects/Shop/B.md': 'شہر میں ترسیل کی قیمت ۳۰۰ روپے ہے۔' }],
  ['Urdu not', 'conflict', { 'Preferences/A.md': 'رات کو پیغام بھیجیں', 'Preferences/B.md': 'رات کو پیغام نہیں بھیجیں' }],
  ['big numbers', 'conflict', { 'Projects/Shop/A.md': 'The house costs 1,250,000 rupees.', 'Projects/Shop/B.md': 'The house costs 1350000 rupees.' }],
  ['a copy', 'double', { 'Lessons/Quotes.md': 'PowerShell needs double quotes around a path with spaces. Otherwise the command stops.', 'Tools/PowerShell.md': 'PowerShell needs double quotes around a path with spaces. Otherwise the command stops.' }],
  ['nearly a copy', 'double', { 'Projects/Shop/What it does.md': 'The shop sells plants and pots to people in the city and brings them home on the same day when they order before noon.', 'Projects/Shop/Overview.md': 'The shop sells plants and pots to people in the city and brings them home on the same day when they order before noon. Cash only.' }],
  ['a passed date', 'old', { 'Projects/Shop/Offer.md': ['The offer is valid until 1 December 2026.', 40] }],
  ['another date form', 'old', { 'Ideas/Trip.md': ['Book the hotel before 2026-11-15.', 60] }],
  ['currently', 'old', { 'Projects/Shop/State.md': ['The website is currently offline.', 90] }],
  ['a missing file', 'old', { 'Projects/Shop/Files.md': 'The prices are in `C:\\Work\\gone folder\\prices.csv`.' }],
  ['a link to nowhere', 'link', { 'Projects/Shop/Links.md': 'See [[Supplier list]].' }],
  ['an empty note', 'empty', { 'Ideas/Blank.md': '' }],
];
for (const [name, kind, files] of PLANTED) test(`found: ${name}`, async () => { const r = await look(files, { missing: n => n.names.filter(x => x === 'Supplier list') }); assert.deepEqual(r.map(f => f.kind), [kind], JSON.stringify(brief(r))); if (kind === 'conflict') { assert.equal(r[0].rows.length, 2); assert.ok(r[0].rows.every(x => x.text)); } });

test('quiet about normal notes that only look alike', async () => {
  const r = await look({
    'Projects/Shop/What it does.md': 'The shop sells plants.\n\n- Database: SQLite\n- Delivery costs 250 rupees.', 'Projects/Bakery/What it does.md': 'The bakery sells bread.\n\n- Database: PostgreSQL\n- Delivery costs 300 rupees.',
    'Projects/Shop/Log.md': '- 2026-12-01: sold 12 plants\n- 2026-12-02: sold 15 plants\n- Step 1: open the door\n- Step 2: sweep the floor', 'Projects/Shop/Log 2.md': '- 2026-12-03: sold 9 plants\n- 2026-12-04: sold 11 plants',
    'Projects/Shop/Sizes.md': 'A small pot costs 200 rupees.\nA big pot costs 500 rupees.', 'Projects/Shop/Releases.md': 'Version 0.4.1 fixed 3 faults.', 'Projects/Shop/Releases 2.md': 'Version 0.4.2 fixed 5 faults.',
    'Preferences/Language.md': 'Always answer in simple English.', 'Preferences/Tests.md': 'Never skip a failing test.', 'Preferences/Buttons.md': 'Do not put more than two buttons in a row.', 'Preferences/Commits.md': 'Do not commit without my yes.', 'Lessons/Order.md': 'Make a backup before the update.', 'Lessons/After.md': 'Look at the list of plugins after the update.',
    'Decisions/Python.md': 'We chose Python because it is simple.\nReason: many libraries', 'Decisions/Edge.md': 'We chose Edge because it is on every Windows PC.\nReason: nothing to install', 'Me/Birthday.md': 'Born on 4 May 1990.', 'Projects/Shop/Start.md': 'The shop opened on 1 March 2026.', 'Projects/Shop/Next.md': 'The next fair is on 5 March 2027.', 'Ideas/Old plan.md': 'The offer ended before 1 June 2020, long before this note.',
    'Projects/Shop/Path.md': 'Files are in C:\\Work\\shop and on \\\\server\\share\\gone.', 'Projects/Shop/Web.md': 'See https://example.com/gone/C:/x and use C:\\Users\\<name>\\gone.', 'Lessons/Open.md': 'Open the file first.', 'Lessons/Close.md': 'Close the last window.', 'Projects/Shop/Phases.md': 'Phase 1 is finished and paid.\n\nRoom 1 has a window to the garden.\nRoom 2 has a window to the garden.', 'Projects/Shop/Phases 2.md': 'Phase 2 is finished and paid.', 'Projects/Shop/Same.md': 'The house costs 1,250,000 rupees in total.', 'Projects/Shop/Same 2.md': 'The house costs 1250000 rupees in total. It is old.', 'Tools/Git.md': '```\nDatabase: gone\n```\nGit keeps versions.' });
  assert.deepEqual(brief(r), []);
});
test('one look at a saved note tells only what has to do with it', async () => { const r = await look({ 'Projects/Shop/A.md': 'Delivery costs 250 rupees in the city.', 'Projects/Shop/B.md': 'Delivery costs 300 rupees in the city.', 'Preferences/C.md': 'I like short answers.', 'Preferences/D.md': 'I like long answers.' }, { only: 'Projects/Shop/B.md' }); assert.deepEqual(brief(r), ['conflict: A + B']); });
test('a finding keeps its name until the text changes', async () => { const a = await look({ 'Me/A.md': 'Phone number: 1234567', 'Me/B.md': 'Phone number: 7654321' }), b = await look({ 'Me/A.md': 'Phone number: 1234567\n\nMore.', 'Me/B.md': 'Phone number: 7654321' }), c = await look({ 'Me/A.md': 'Phone number: 1234568', 'Me/B.md': 'Phone number: 7654321' }); assert.equal(a[0].id, b[0].id); assert.notEqual(a[0].id, c[0].id); });
test('dates and paths', () => { assert.deepEqual(dates('on 3 May 2026, 2026-06-07 and Dec 5, 2025').map(d => new Date(d.end).toISOString().slice(0, 10)), ['2026-05-03', '2026-06-07', '2025-12-05']); assert.deepEqual(pathsIn('`D:\\my files\\a b.txt`, C:/x/y.md. and \\\\srv\\x or https://a.b/c'), ['D:\\my files\\a b.txt', 'C:/x/y.md']); });
test('3,000 notes are checked quickly', async () => { const all = Array.from({ length: 3000 }, (_, i) => ({ path: `Projects/P${i % 60}/N${i}.md`, title: `N${i}`, folder: `Projects/P${i % 60}`, top: 'Projects', head: {}, names: [], links: [], added: NOW, changed: NOW - i, version: 'v', body: Array.from({ length: 12 }, (_, k) => `- Item ${k} of part ${i}: word${(i * 7 + k * 13) % 900} thing${(i * 3 + k) % 700} is ready and costs ${i + k} rupees.`).join('\n') })), t = Date.now(); await check(all, { now: NOW }); const took = Date.now() - t; assert.ok(took < 4000, `${took} ms`); });
test('prices are honest and the brief has limits', () => { const m = new Date(Date.UTC(2026, 11, 27, 12)), p = new Date(Date.UTC(2026, 11, 28, 2)); assert.equal(price(1e6, 0, 'deepseek-v4-pro', m), .66); assert.equal(price(1e6, 0, 'deepseek-v4-pro', p), 1.32); assert.equal(price(1, 1, 'other'), undefined); assert.ok(size('学习'.repeat(50)) >= 100); const e = estimate({ system: 'a', text: 'b'.repeat(3600), most: 1000 }, 'deepseek-v4-flash', m); assert.ok(e.dollars < e.most && e.most < .001); assert.ok(healthBrief(Array.from({ length: 100 }, (_, i) => ({ path: `${i}.md`, changed: NOW, body: 'x '.repeat(3000) }))).text.length < 120000); });
test('the AI may only name sentences that really stand in the notes', async () => {
  const all = await (await vault({ 'Me/A.md': '- We ship on Fridays.', 'Me/B.md': 'Nothing leaves the house at the end of the week.' })).all(), a = { note: 'Me/A.md', text: 'We ship on Fridays.' }, b = { note: 'Me/B.md', text: 'Nothing leaves the house at the end of the week.' };
  const p = readPairs('Sure! {"pairs":[' + [{ a, b, why: 'Friday is the end of the week' }, { a, b: { ...b, text: 'Invented words here' }, why: 'x' }, { a: { note: '../x.md', text: 'We ship' }, b, why: 'x' }].map(v => JSON.stringify(v)).join() + ']}', all); assert.equal(p.length, 1); assert.equal(readPairs('no idea', all), undefined);
  const r = await check(all, { now: NOW, extra: p }); assert.equal(r.length, 1); assert.match(r[0].why, /Friday is the end of the week \(found by AI\)/);
});
