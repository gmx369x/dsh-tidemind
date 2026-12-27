import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = new URL('../lib/client.js', import.meta.url), text = readFileSync(file, 'utf8');
const load = () => { let mod; const react = { Component: class { constructor(p) { this.props = p; } }, createElement: (type, props, ...kids) => ({ type, props, kids }) }; new Function('window', text)({ __ModuleLoader__: { load: m => { mod = m; } } }); return { id: mod.id, ...mod.factory(n => { assert.equal(n, 'react'); return react; }) }; };

test('the page adds one entry and one page, both under its own name', () => {
  const m = load(), slots = [], styles = []; assert.equal(m.id, 'dsh-tidemind'); globalThis.document = { createElement: () => ({ remove: () => styles.pop() }), head: { append: s => styles.push(s) } };
  let off; m.apply({ effect: run => { off = run(); }, slots: { inject: (_n, f) => f(), register: o => slots.push(o) } }); assert.deepEqual(slots.map(s => [s.name, s.id ?? s.key]), [['sidebar.panellist', 'dsh-tidemind'], ['main', 'dsh-tidemind']]); assert.equal(slots[0].label(), 'TideMind'); assert.equal(styles.length, 1); off(); assert.equal(styles.length, 0); delete globalThis.document;
});
test('lists of different pages never share their content, and a broken panel cannot blank the page', () => {
  const lists = [...text.matchAll(/h\(List, \{ (key: '(\w+)', )?path: '(\w+)'/g)]; assert.equal(lists.length, 2); for (const l of lists) assert.equal(l[2], l[3]); assert.match(text, /class Guard extends React\.Component/); assert.match(text, /h\(Guard, \{ key: panel/);
});
test('styles stay inside the page', () => {
  const css = /const CSS = `([\s\S]*?)`;/.exec(text)[1].replace(/@keyframes tm-\w+\{(?:[^{}]*\{[^{}]*\})*\}/g, ''); for (const rule of css.split('}').map(r => r.split('{')[0].trim()).filter(Boolean)) assert.match(rule, /^\.(tidemind|tm-)/, rule);
});
test('note text can never become HTML, and links only open web pages', () => { assert.doesNotMatch(text, /innerHTML|outerHTML|insertAdjacentHTML|dangerouslySet|eval\(|document\.write/); assert.match(text, /\(https\?:/); });
test('nothing private or borrowed is in the package', () => {
  const root = fileURLToPath(new URL('..', import.meta.url)), pack = JSON.parse(readFileSync(root + 'package.json', 'utf8')); for (const f of ['lib', 'src'].flatMap(d => readdirSync(root + d, { withFileTypes: true }).filter(e => e.isFile()).map(e => d + '/' + e.name))) assert.doesNotMatch(readFileSync(root + f, 'utf8'), /C:[\\/]+Users|@gmail/i, f); assert.ok(pack.files.includes('lib') || pack.files.some(f => f.startsWith('lib')));
});
test('links inside a note open the right note', () => {
  const m = load(), went = [], all = []; const walk = v => { if (Array.isArray(v)) v.forEach(walk); else if (v?.type) { all.push(v); walk(v.kids); } }; walk(m.Markdown({ text: 'See [[Decisions]] and [[Projects/Lighthouse/How to run|the steps]], **now**.\n\n- [[Open problems]] [web](https://example.com) [bad](javascript:alert(1))', open: t => went.push(t) }));
  const links = all.filter(e => e.props?.className === 'tm-link'); for (const l of links) l.props.onClick(); assert.deepEqual(went, ['Decisions', 'Projects/Lighthouse/How to run', 'Open problems']); assert.equal(links[1].kids[0], 'the steps'); assert.deepEqual(all.filter(e => e.type === 'a').map(e => e.props.href), ['https://example.com']);
});

test('the parts of a long document are folded into it, and nothing gets lost', () => {
  const { fold, cut } = load(), n = (path, links = [], more = {}) => ({ path, title: path, name: path, links, ...more });
  const f = fold([n('b2', [1], { of: 1, part: 2 }), n('Book', [0, 2], { pages: 74 }), n('b1', [1, 3], { of: 1, part: 1 }), n('Idea', [0, 4]), n('Lost', [], { of: 9 })]); assert.deepEqual(f.map(x => x.path), ['Book', 'Idea', 'Lost']); assert.deepEqual(f[0].parts.map(p => p.path), ['b1', 'b2']); assert.deepEqual(f[0].links, [1], 'links of the parts count for the whole, and not to itself'); assert.deepEqual(f[1].links, [0, 2]); assert.deepEqual(fold([]), []);
  const loop = fold([n('x', [], { of: 1 }), n('y', [], { of: 0 })]); assert.equal(loop.length, 2, 'two that point at each other both stay');
  assert.equal(cut('Short name'), 'Short name'); const a = cut('VILLAGE WATER PLAN-Report, pages 1 to 8'), b = cut('VILLAGE WATER PLAN-Report, pages 9 to 14'); assert.notEqual(a, b); assert.match(a, /1 to 8$/); assert.ok(a.length <= 36); assert.ok(cut('یہ ایک بہت لمبا نام ہے جو نقشے پر پورا نہیں آتا اور کاٹا جاتا ہے').includes('…'));
});

test('the list for [[ and #: what is before the cursor, the best names first, and links that are never mixed up', () => {
  const m = load(), { typed, offers } = m.factory ? m.factory(() => ({ Component: class {}, createElement() {} })) : m; const at = s => typed(s, s.length);
  assert.deepEqual(at('see [[gar'), { kind: 'note', said: 'gar', from: 4 }); assert.deepEqual(at('see #ga'), { kind: 'word', said: 'ga', from: 4 }); for (const s of ['[[a]] b', '# Head', '#', 'a#b', '[[a|b', 'x [a', '[[a\nb', '#1']) assert.equal(at(s), null, s);
  const n = (path, more) => ({ path, title: path.split('/').at(-1).replace('.md', ''), top: path.split('/')[0], added: 1, ...more }), notes = [n('Ideas/Big garden.md'), n('Ideas/Garden.md'), n('Projects/A/Plan.md'), n('Projects/B/Plan.md'), n('Conversations/2026-12/2026-12-20 Garden talk.md', { added: 5 }), n('Inbox/Garden new.md')];
  assert.deepEqual(offers(at('[[gar'), notes, []).map(o => o.put), ['[[2026-12-20 Garden talk|Garden talk]]', '[[Garden]]', '[[Big garden]]']); assert.deepEqual(offers(at('[[plan'), notes, [], 'Projects/A/Plan.md').map(o => o.put), ['[[Projects/B/Plan|Plan]]']);
  const words = [{ name: 'rain water', on: [1, 2, 3] }, { name: 'rainbow', own: true, on: [1] }, { name: 'late rain', on: [1, 2, 3, 4] }, { name: 'Élan', on: [1] }]; assert.deepEqual(offers(at('#rai'), [], words).map(o => o.put), ['#rainbow ', '#rain-water ', '#late-rain ']); assert.deepEqual(offers(at('#el'), [], words).map(o => o.put), ['#Élan ']);
});
