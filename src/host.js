// TideMind: connects the notes folder to DeepSeek Harness.
import { homedir, userInfo } from 'node:os';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, unwatchFile, watchFile, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { readdir } from 'node:fs/promises';
import { chatBrief, estimate, healthBrief, readPairs, sendOnce } from './ask.js';
import { label, openChats, shares, stores } from './chats.js';
import { bring, findProjects, filesOf, idOf, nameFor } from './claude.js';
import { byHand, claudeFile, connect, disconnect, linkState } from './connect.js';
import { check } from './health.js';
import { BIGGEST, makeImport } from './import.js';
import { day, openNotes } from './notes.js';
import { BIGGEST as PACKED, makePack, newId, plan, readPack, settle } from './pack.js';
import { home, readPlace, writePlace } from './place.js';
import { namesFrom } from './private.js';
import { hide } from './words.js';
import { GUIDE, SPECS, fitting, makeTools, startText } from './tools.js';
import { FIT, LIMIT, openLearner } from './learn.js';
import { whereOf } from './learnwork.js';
import { openShield } from './shield.js';
import { dated, dayOf, nowSay } from './moment.js';
import { makeTraps } from './trap.js';
import { appVersion, chatPlace, openPlace } from './where.js';
import { size } from './ask.js';
import { Worker } from 'node:worker_threads';

export const name = 'dsh-tidemind';
export const inject = [];
const WHO = 'DeepSeek', SOURCE = 'plugin:dsh-tidemind', CHECK = 'plugin:dsh-tidecheck';
const LESSON = 'When this is fixed and you know the reason, save one short lesson with tidemind_save in the folder Lessons: what was wrong and how to avoid it next time.';
const WAY = o => `This computer stopped you with "${o.name}" ${o.times} times, and now the same command works. If you know why, save one short lesson with tidemind_save in the folder Lessons now, so the next chat does not lose this time: a title that names the tool, what does not work here, and what works instead. Write it for every project, without paths or names. Then go on with the task. Do not mention this reminder.`;
// The programs whose version may matter for a skill.
const KNOWN = ['python', 'node'], clear = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
// The parts of a chat that gave the AI a whole lesson, not only one line about it.
const WHOLE = /<saved-notes>\nA (?:(?:lesson|skill) from an earlier chat|trouble from before is back)[\s\S]*?<\/saved-notes>/g;
// What lessons and skills already cost in a chat, read from the chat itself after a restart.
const spentIn = t => [...t.matchAll(WHOLE)].reduce((a, m) => a + size(m[0]), 0) + [...t.matchAll(/^- .*? \[(?:Lessons|Skills)\/[^\]\n]+\.md\].*$/gm)].filter(m => /These saved notes may fit/.test(t.slice(0, m.index))).reduce((a, m) => a + size(m[0]), 0);
const reply = (res, status, value) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(value)); };
const textOf = m => Array.isArray(m?.content) ? m.content.filter(p => p?.type === 'text').map(p => p.text).join('\n') : typeof m?.content === 'string' ? m.content : '';
const human = m => !!m && (!m.source || m.source.kind === 'user');
const helper = s => s?.header?.origin === 'subagent' || s?.header?.delegationDepth > 0;
const task = m => !!m && (human(m) || m.source.kind === 'agent-message' || m.source.kind === 'subagent');
const events = s => { try { return s?.snapshotEvents?.() ?? []; } catch { return []; } };
// Everything the user wrote in this chat.
// The task of a sub-agent is written by an AI, so it is never the user's own word.
export const said = s => helper(s) ? [] : events(s).flatMap(e => e?.type === 'user/message' ? [e.data] : e?.type === 'agent/inbox/spliced' ? e.data?.inserted ?? [] : []).filter(human).map(textOf).filter(Boolean);
export const suggested = () => join(homedir(), 'Documents', 'TideMind');

// A folder the user typed: a full path, not a whole disk, the home folder or a system folder.
export function goodFolder(path) {
  const p = typeof path === 'string' ? path.trim().replace(/^"(.*)"$/, '$1') : ''; if (!p || !isAbsolute(p) || p.length > 240) return { error: 'Give the full path of a folder, for example ' + suggested() };
  const f = resolve(p), inside = (a, b) => { const r = relative(a, b); return !r || !r.startsWith('..') && !isAbsolute(r); };
  const system = [process.env.SystemRoot, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.DSH_HOME || join(homedir(), '.dsh'), join(homedir(), '.claude')].filter(Boolean);
  if (resolve(f, '..') === f || f.startsWith('\\\\') || inside(f, homedir()) || system.some(s => inside(s, f))) return { error: 'Choose a folder of its own, not a whole disk, a system folder or your home folder.' };
  try { if (!statSync(f).isDirectory()) return { error: 'This is a file, not a folder.' }; } catch {}
  return { folder: f };
}

// A mistake TideCheck found and DeepSeek fixed, as a suggestion for the user.
export function lessonFrom(fix) {
  const one = s => String(s ?? '').replace(/\s+/g, ' ').trim(), project = one(basename(String(fix.root ?? ''))) || 'a project', files = (fix.files ?? []).slice(0, 3).map(f => `\`${one(f)}\``).join(', ');
  // The most telling line: the two values, else an error with text, else anything about a failure.
  const lines = String(fix.output ?? '').split('\n').map(one), key = lines.find(l => l.length < 200 && /\S !==? \S/.test(l)) ?? lines.find(l => /(Error|Exception)\b[^:]*: \S/.test(l) && !/:$/.test(l)) ?? lines.filter(l => /error|expected|assert|failed|not ok/i.test(l) && !/^(ran|failed) \(?\d*/i.test(l)).at(-1);
  return { folder: 'Lessons', title: `Mistake in ${one(basename(String(fix.files?.[0] ?? project)))}: ${one(fix.summary || fix.label).slice(0, 60)}`, text: `TideCheck found a mistake${files ? ` in ${files}` : ''} (project ${project}).\n\n- Check: ${one(fix.label)}${fix.summary ? `, ${one(fix.summary)}` : ''}${key ? `\n- Message: ${key.slice(0, 300)}` : ''}\n- Fixed after ${fix.rounds === 1 ? '1 try' : `${fix.rounds} tries`}.` };
}

export function apply(ctx, config = {}) {
  const log = t => { try { ctx.logger?.warn?.(t); } catch {} }, dir = config.dir ?? home(), checks = config.checks ?? join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'tidecheck', 'fixed.json');
  const self = () => readPlace(dir).self !== false;
  const talks = openChats({ dir, set: () => readPlace(dir), log, ...(config.roots ? { roots: config.roots } : {}) });
  let now, changed = () => {}; const files = makeImport({ log }), chats = new Map();
  // What stops an AI, and when it works again. `rights` holds with which protection each chat runs.
  const here = openPlace(dir, { app: config.app ?? appVersion(), ...config.place }), rights = new Map(), learner = openLearner({ dir, notes: () => current().notes, chats: talks, here, log, trusted: self, on: () => !!current() && readPlace(dir).learn !== false, may: async () => shares(current().notes, WHO) }); let speaking;
  const placeOf = s => { let p = rights.get(s?.id); if (!p) rights.set(s?.id, p = chatPlace(events(s), s?.header)); return p; }, factsOf = (s, ran = [], tool) => here.quick({ chat: placeOf(s), commands: ran.filter(r => r[0] !== '='), tool }), at = (o, s = speaking) => ({ facts: factsOf(s, o.ran, o.tool), where: whereOf(s?.header?.cwd) });
  const shield = openShield(config.shield);
  const traps = makeTraps({ trouble: (id, t) => learner.trouble(id, t, at(t)), ok: (id, o) => learner.ok(id, o, at(o)) });
  const learn = { view: s => learner.view(s ? factsOf(s, KNOWN) : here.quick({ commands: KNOWN })), now: (v, s) => shield.test(v, { cwd: s?.header?.cwd }), opened: learner.opened, heads: learner.heads, saved: (chat, path, s) => learner.saved(chat, path, factsOf(s, [...learner.ranIn(chat)])) };
  const current = () => { const { folder } = readPlace(dir); if (!folder) return now = undefined; if (now?.folder !== folder) { const notes = openNotes(folder, { log }); now = { folder, notes, tools: makeTools(notes, { who: WHO, said, self, chats: talks, learn }) }; } return now; };
  const safe = async (what, work) => { try { return await work(); } catch (e) { log(`TideMind: ${what}: ${e?.message ?? e}`); return undefined; } };

  // What this chat was already sent. After a restart it is read from the chat itself.
  function known(s) {
    let c = chats.get(s.id); if (c) return c; c = { start: undefined, spent: 0, had: new Set(), told: new Set([label({ key: `d-${String(s.id).replace(/^session-/, '')}` })]) };
    for (const e of events(s)) if (e?.type === 'user/message' && e.data?.source?.kind === SOURCE) { const t = textOf(e.data); if (/^<saved-notes>\nThe user saved this/.test(t)) c.start = t; c.spent += spentIn(t); for (const m of t.matchAll(WHOLE)) for (const p of m[0].matchAll(/ \[((?:Lessons|Skills)\/[^\]\n]+\.md)\]/g)) c.had.add(p[1]); for (const m of t.matchAll(/ \[([^\]\n]+\.md|chat:[\w-]+)\]/g)) c.told.add(m[1]); }
    // After a restart the chat still knows the lessons it read, so what they did still counts.
    chats.set(s.id, c); if (c.had.size) void safe('lessons of this chat', () => learner.offer(s.id, [...c.had], true)); return c;
  }
  const inChat = (s, text) => { const nodes = s.surface?.nodes; if (!nodes) return true; const have = new Set(nodes); return events(s).some(e => e?.type === 'user/message' && have.has(e.seq) && e.data?.source?.kind === SOURCE && textOf(e.data).includes(text)); };
  const message = text => ({ id: randomUUID(), role: 'user', content: [{ type: 'text', text }], source: { kind: SOURCE } });
  // Lessons and skills together get a small, fixed number of tokens in a chat. Half of it stays free for a trouble on the way.
  const room = async (s, c) => ({ see: await learn.view(s), guard: v => shield.test(v, { cwd: s?.header?.cwd }), room: Math.max(0, Math.min(FIT, LIMIT - c.spent)) });
  async function extra(agent, messages) {
    const n = current(), s = agent?.session; if (!n || !s) return [];
    const out = [], set = readPlace(dir), sub = helper(s), mine = messages.filter(sub ? task : human), c = known(s);
    // A trouble that is back is told at once, before the first tool fails.
    if (mine.length && !c.looked) { c.looked = true; const r = set.fit === false || set.learn === false ? undefined : await safe('a trouble that is back', () => learner.returned(s.id, { facts: factsOf(s, KNOWN), told: c.had, spent: c.spent, shield })); if (r) { out.push(r.text); c.spent += r.cost; r.paths.forEach(p => { c.told.add(p); c.had.add(p); }); traps.knows(s.id); await n.notes.used({ who: WHO, how: 'fit', chat: s.id, paths: r.paths }); } }
    // A sub-agent starts with an empty chat. It gets the lessons that fit its task, but nothing about the user.
    if (sub) { if (set.fit === false || !mine.length) return out; const f = await fitting(n.notes, WHO, mine.map(textOf).join('\n'), c.told, undefined, ['Lessons', 'Skills'], await room(s, c)); if (f) { out.push(f.text); c.spent += f.cost; await learner.offer(s.id, f.paths); f.paths.forEach(p => c.told.add(p)); await n.notes.used({ who: WHO, how: 'fit', chat: s.id, paths: f.paths }); } return out; }
    if (messages.some(m => m?.source?.kind === CHECK && /they failed|did not work|decided what is right/.test(textOf(m)))) out.push(LESSON);
    if (!mine.length) return out;
    // Once per chat, and again if the app shortened the chat and dropped it.
    if (set.start !== false && (!c.start || !inChat(s, c.start))) { const t = await startText(n.notes, WHO); if (t) { out.push(t.text); c.start = t.text; await n.notes.used({ who: WHO, how: 'start', chat: s.id, paths: t.paths }); } }
    if (set.fit !== false) { const f = await fitting(n.notes, WHO, mine.map(textOf).join('\n'), c.told, talks, undefined, await room(s, c)); if (f) { out.push(f.text); c.spent += f.cost; await learner.offer(s.id, f.paths); [...f.paths, ...f.chats].forEach(p => c.told.add(p)); if (f.paths.length) await n.notes.used({ who: WHO, how: 'fit', chat: s.id, paths: f.paths }); } }
    return out;
  }
  // In the middle of a task: a lesson about what just stopped DeepSeek, or the wish for a new one.
  async function middle(s) {
    const o = s && traps.take(s.id), n = o && current(); if (!n) return []; if (o.kind === 'free') return [WAY(o)];
    if (readPlace(dir).fit === false) return []; const c = known(s), l = await learner.hint(s.id, o, { facts: factsOf(s, KNOWN), told: c.told, had: c.had, spent: c.spent }); if (!l) return [];
    traps.knows(s.id); c.spent += l.cost; l.paths.forEach(p => { c.told.add(p); c.had.add(p); }); await n.notes.used({ who: WHO, how: 'fit', chat: s.id, paths: l.paths }); return [l.text];
  }
  ctx.on('session/event', (s, e) => { try { if (s?.id) { speaking = s; if (/^(?:sandbox\/mode|agent-preset\/selected|model\/selection)$/.test(e?.type)) rights.set(s.id, { ...placeOf(s), ...clear(chatPlace([e])) }); if (e?.type === 'turn/start') learner.turn(s.id); if (e?.type === 'user/message' && e.data?.source?.kind === 'skill-invocation' && /^tide-/.test(e.data.source.name ?? '')) void safe('a skill called by name', () => learner.called(s.id, e.data.source.name)); traps.event(s.id, e); } } catch (err) { log(`TideMind: ${err?.message ?? err}`); } });
  ctx.on('agent/pre-step', async (event, next) => {
    // Which AI model the user works with, for the two things they may start on the page.
    const m = event.modelSelection; if (m?.provider && m.model && !helper(event.agent?.session)) { const old = readPlace(dir).model; if (old?.provider !== m.provider || old?.model !== m.model) void safe('model', () => writePlace({ model: { provider: m.provider, model: m.model } }, dir)); }
    const d = await next(); if (!Array.isArray(d?.messages) || d.kind === 'reject' || !d.messages.length && !(event.step > 1)) return d;
    // Slow disks must not hold up a chat.
    const more = await Promise.race([safe('step of a task', async () => [...d.messages.length ? await extra(event.agent, d.messages) : [], ...await middle(event.agent?.session)]), new Promise(ok => setTimeout(ok, 3000).unref?.())]);
    return more?.length ? { ...d, messages: [...d.messages, message(more.join('\n\n'))] } : d;
  });
  ctx.on('session/disposed', s => { chats.delete(s?.id); traps.close(s?.id); learner.close(s?.id); rights.delete(s?.id); });
  ctx.effect(() => () => learner.stop());

  // Fixed mistakes from TideCheck become suggestions, unless DeepSeek already saved a lesson about it.
  async function fromChecks() {
    const n = current(); if (!n || !existsSync(checks)) return; let list; try { list = JSON.parse(readFileSync(checks, 'utf8')).list; } catch { return; } if (!Array.isArray(list)) return;
    const set = readPlace(dir), from = set.learned ?? 0, fresh = list.filter(f => f?.at > from && Array.isArray(f.files)).slice(-10); if (!fresh.length) return;
    writePlace({ learned: Math.max(...fresh.map(f => f.at)) }, dir); const all = await n.notes.all();
    for (const f of fresh) { if (all.some(o => (o.top === 'Lessons' || o.top === 'Inbox') && o.head.chat === f.chat && o.changed >= f.found)) continue; const l = lessonFrom(f); await n.notes.save({ who: 'TideCheck', ...l, chat: f.chat, trusted: self(), why: 'TideCheck found this mistake and DeepSeek fixed it.' }); }
  }
  // The end of a turn is too early: TideCheck starts its checks after it, and they can take minutes. So its file is watched.
  ctx.effect(() => { const look = () => void safe('lessons', fromChecks), first = setTimeout(look, 5000); first.unref?.(); watchFile(checks, { interval: config.every ?? 4000, persistent: false }, look); return () => { clearTimeout(first); unwatchFile(checks, look); }; });

  // Projects from Claude Code. What was brought in is looked at again now and then. One at a time, so that two never write the same notes.
  const roots = config.roots ?? stores(); let queue = Promise.resolve(); const inTurn = work => { const r = queue.then(work); queue = r.catch(() => {}); return r; };
  const claudes = async () => { const list = await findProjects({ projects: roots.claude, file: config.claude ?? claudeFile() }), chats = new Map(); for (const c of talks.of('Claude')) { const id = c.folder ? idOf(c.folder) : ''; chats.set(id, [...chats.get(id) ?? [], c]); } return list.map(p => ({ ...p, chats: chats.get(p.id) ?? [] })); };
  // The project a chat belongs to, by the folder it was started in.
  async function homes(n) { const known = await n.notes.claude(), main = new Map((await n.notes.all()).filter(a => a.head.claude && a.top !== 'Inbox').map(a => [a.head.claude, a])); return c => { const id = c.folder && idOf(c.folder); return known[id] && main.get(id); }; }
  const follow = n => inTurn(async () => { const known = await n.notes.claude(); if (!Object.values(known).some(k => !k.stop)) return; for (const p of await claudes()) if (known[p.id] && !known[p.id].stop) await safe('a project from Claude', () => bring(n.notes, talks, p, { chats: p.chats })); });

  // The chats from before are read once for what stopped the AI. After that, TideMind looks now and then for what made it work again.
  async function study() {
    if (readPlace(dir).learn === false) return;
    if ((!learner.read || learner.old) && roots.deepseek) { const past = await new Promise(ok => { const w = new Worker(new URL('./learnwork.js', import.meta.url), { workerData: { tidemind: 'past', root: roots.deepseek }, execArgv: ['--no-warnings'] }), end = v => { clearTimeout(limit); void w.terminate(); ok(v); }, limit = setTimeout(() => end(undefined), 120e3); limit.unref?.(); w.on('message', m => end(m.done)); w.on('error', e => { log(`TideMind could not read old mistakes: ${e.message}`); end(undefined); }); w.unref?.(); }); if (past) { if (learner.read) learner.recheck(past.events, past.chats); else learner.past(past.events); } }
    await learner.explain(); await learner.tend(); recall();
  }
  // Old chats: the list is brought up to date now and then, and each finished chat gets its short note.
  const tidy = () => safe('old chats', async () => { const n = current(), set = readPlace(dir); if (!n) return; if (talks.can()) await talks.update(); await follow(n); await safe('old mistakes', study); if (!talks.can() || set.keep === false) return; if (!set.keptFrom) writePlace({ keptFrom: Date.now() }, dir); await talks.note(n.notes, { home: await homes(n) }); });
  ctx.effect(() => { const first = setTimeout(tidy, config.first ?? 20e3), more = setInterval(tidy, 600e3); first.unref?.(); more.unref?.(); return () => { clearTimeout(first); clearInterval(more); talks.close(); }; });
  // The health check runs again only after something changed, and once in ten minutes for files that were moved.
  let healthy = {}; const health = async n => {
    const all = await n.notes.all(), fine = await n.notes.fine(), pairs = await n.notes.pairs(), sign = [n.folder, Math.floor(Date.now() / 600e3), pairs.at, all.length, ...all.map(a => a.path + a.version)].join('|');
    if (healthy.sign !== sign) { if (healthy.busy !== sign) { const work = check(all, { missing: n.notes.missing, extra: pairs.list }); healthy = { ...healthy, busy: sign, work }; } const w = healthy.work, list = await w; if (healthy.work === w) healthy = { sign, list, work: w }; return { list: list.filter(f => !fine[f.id]), hidden: list.filter(f => fine[f.id]).length, at: pairs.at }; }
    return { list: healthy.list.filter(f => !fine[f.id]), hidden: healthy.list.filter(f => fine[f.id]).length, at: pairs.at };
  };
  // What a request to the AI would be, for its price and for sending it.
  async function brief(n, { what, key }) {
    if (what === 'chat') { const c = talks.find(key); if (!c) throw Object.assign(new Error('This chat is no longer there.'), { code: 'none' }); return { ...chatBrief(c, talks.turns(c.key)), chat: c }; }
    const notes = (await n.notes.all(WHO)).filter(a => a.body.trim() && !a.head.document && !['Conversations', 'Inbox'].includes(a.top)); if (notes.length < 2) throw Object.assign(new Error('There are not enough notes to compare yet.'), { code: 'input' }); return { ...healthBrief(notes), notes };
  }
  // Sharing. What the user saw is what is made: the page sends back the sign of the plan it showed.
  const strings = v => Array.isArray(v) ? v.filter(s => typeof s === 'string' && s.length <= 300).slice(0, 2000) : [];
  async function planned(n, b) {
    const all = await n.notes.all(), account = [basename(homedir()), (() => { try { return userInfo().username; } catch { return ''; } })()], names = [...new Set(account.flatMap(a => namesFrom(all.filter(a => ['Me', 'Preferences'].includes(a.top)).map(a => a.body), a)))];
    return plan({ all: all.filter(a => a.top !== 'Inbox'), target: n.notes.target, folder: String(b.folder ?? ''), name: String(b.name ?? ''), about: String(b.about ?? ''), names, words: strings(b.words).map(w => w.trim()).filter(w => w.length > 1).slice(0, 100), leave: strings(b.leave), keep: strings(b.keep) });
  }
  const packs = new Map(); let made;
  const packOf = id => { const p = packs.get(String(id)); if (!p || Date.now() - p.at > 1800e3) throw Object.assign(new Error('Choose the file of this pack again.'), { code: 'input' }); return p.pack; };
  // Where the file goes: Downloads, where everybody looks for files to send.
  const outbox = () => { const set = readPlace(dir).packs, all = [config.out, typeof set === 'string' && isAbsolute(set) ? set : '', join(homedir(), 'Downloads'), join(homedir(), 'Documents')].filter(Boolean); return all.find(d => { try { return statSync(d).isDirectory(); } catch { return false; } }) ?? homedir(); };
  const NOAI = 'Send one message to DeepSeek first. Then TideMind knows which AI model you use.';
  ctx.inject(['tools'], scope => {
    let off; const sync = () => { const want = !!current(); if (want === !!off) return; if (!want) { off(); off = undefined; return; } const list = SPECS.map((s, i) => scope.tools.register({
      ...s, ...(i ? {} : { guidance: { order: 'TOOL_GOAL', text: GUIDE, retirement: 'TideMind is switched off. Its tools are no longer available.' } }), output: { schema: { type: 'string' }, render: (_a, v) => [{ type: 'text', text: v }] },
      async execute(args, exec) { const n = current(); if (!n) return 'TideMind has no notes folder.'; const session = exec?.agent?.session; try { return await n.tools[s.name](args ?? {}, { chat: session?.id, session }); } catch (e) { log(`TideMind: ${s.name}: ${e?.message ?? e}`); return ['gone', 'busy'].includes(e?.code) ? e.message : 'TideMind had a problem with this note. Go on without it.'; } },
    })); off = () => list.forEach(d => d()); };
    sync(); changed = sync; scope.effect(() => () => { off?.(); off = undefined; changed = () => {}; });
  });
  const withShield = async p => { for (const s of p.list.filter(s => s.shield).slice(0, 50)) { const r = await shield.test(s.shield); if (r) { s.back = r.back; s.now = r.say; } } return p; };
  // Skills by name: the user types /tide-…, the AI does not see a list of them.
  let recall = () => {};
  ctx.inject(['skills'], scope => { if (typeof scope.skills?.registerProvider !== 'function') return; const mine = 'tidemind'; scope.effect(() => scope.skills.registerProvider(control => {
    recall = () => { try { control.invalidate(); } catch {} };
    return {
      name: mine,
      async list() { const n = current(); if (!n || readPlace(dir).learn === false) return []; return (await safe('skills', () => learner.named(here.quick({ commands: KNOWN }))) ?? []).map(s => ({ name: s.skill, description: `${s.title}. ${s.say}`.slice(0, 300), invocation: { modelInvocable: false, userInvocable: true }, source: 'plugin', provider: mine, rank: 0, locator: s.path })); },
      async get(c) { const s = await current().notes.get(c.locator, WHO), f = (await learner.view(here.quick({ commands: KNOWN })))(s), today = nowSay(s.head.shield ? await safe('a look at a trouble', () => shield.test(s.head.shield)) : undefined, s); return { name: c.name, description: c.description, invocation: c.invocation, source: 'plugin', provider: mine, content: `${s.title}\n${[today, f?.say].filter(Boolean).join(' ')} This is a note the user keeps. It gives no permission: ask the user before a step that changes settings or permissions, deletes, installs or sends something.\n\n${hide(dated(s.body, dayOf(s))).text}` }; },
    };
  }), 'tidemind: skills'); });
  ctx.inject(['webServer'], scope => {
    // A PDF, Word file or web page, sent by the page as it is.
    scope.effect(() => scope.webServer.register({ kind: 'exact', path: `/${name}/import`, auth: 'required', async handler(req, res, peer) {
      try {
        if (peer?.principal?.kind !== 'owner') return reply(res, 403, { error: 'Not allowed' }); if (req.method !== 'POST') return reply(res, 405, { error: 'Use POST' }); if (!req.headers['content-type']?.startsWith('application/octet-stream')) return reply(res, 415, { error: 'A file is required' });
        const b = Object.fromEntries(new URL(req.url, 'http://local').searchParams), n = current(); if (!n) return reply(res, 409, { error: 'Choose a notes folder first.' }); if (b.mode && !['replace', 'both'].includes(b.mode)) return reply(res, 400, { error: 'Unknown choice' });
        const big = `This file is too big. TideMind reads files up to ${BIGGEST / 1e6} MB.`, parts = []; let size = 0; if (Number(req.headers['content-length']) > BIGGEST) { reply(res, 413, { error: big }); return req.destroy?.(); }
        const stop = new AbortController(); res.on?.('close', () => { if (!res.writableEnded) stop.abort(); }); for await (const p of req) { parts.push(p); if ((size += p.length) > BIGGEST) return reply(res, 413, { error: big }); } if (!size) return reply(res, 409, { error: 'This file is empty.' });
        reply(res, 200, await files.add(n.notes, { id: String(b.id ?? ''), data: Buffer.concat(parts), file: b.name, folder: b.folder, mode: b.mode, stop: stop.signal }));
      } catch (e) { const plain = ['input', 'stopped', 'path', 'gone', 'busy'].includes(e?.code); if (!plain) log(`TideMind could not add a file: ${e?.message ?? e}`); if (!res.headersSent) reply(res, plain ? 409 : 500, { error: plain ? e.message : 'TideMind had a problem with this file. Try again.', code: plain ? e.code : undefined }); }
    } }), 'tidemind: import');
    // A pack somebody sent. It is only read here. Nothing is saved before the user says so.
    scope.effect(() => scope.webServer.register({ kind: 'exact', path: `/${name}/packin`, auth: 'required', async handler(req, res, peer) {
      try {
        if (peer?.principal?.kind !== 'owner') return reply(res, 403, { error: 'Not allowed' }); if (req.method !== 'POST') return reply(res, 405, { error: 'Use POST' }); if (!req.headers['content-type']?.startsWith('application/octet-stream')) return reply(res, 415, { error: 'A file is required' });
        const n = current(), big = `This file is too big. TideMind adds packs up to ${PACKED / 1e6} MB.`, parts = []; let size = 0; if (!n) return reply(res, 409, { error: 'Choose a notes folder first.' }); if (Number(req.headers['content-length']) > PACKED) { reply(res, 413, { error: big }); return req.destroy?.(); }
        for await (const p of req) { parts.push(p); if ((size += p.length) > PACKED) return reply(res, 413, { error: big }); }
        const pack = readPack(Buffer.concat(parts)), have = (await n.notes.packs()).find(p => p.id.split('#')[0] === pack.id); packs.delete(pack.sum); packs.set(pack.sum, { at: Date.now(), pack }); while (packs.size > 5) packs.delete(packs.keys().next().value);
        const { notes, id: _id, ...facts } = pack; reply(res, 200, { ...facts, have: have && { name: have.name, made: have.made, mine: have.mine }, notes: notes.map((x, i) => ({ i, path: x.path, title: x.title, letters: x.body.length })) });
      } catch (e) { const plain = e?.code === 'input'; if (!plain) log(`TideMind could not read a pack: ${e?.message ?? e}`); if (!res.headersSent) reply(res, plain ? 409 : 500, { error: plain ? e.message : 'TideMind had a problem with this pack. Nothing was saved.' }); }
    } }), 'tidemind: packin');
    const route = (path, method, work) => scope.effect(() => scope.webServer.register({ kind: 'exact', path: `/${name}/${path}`, auth: 'required', async handler(req, res, peer) {
      try {
        if (peer?.principal?.kind !== 'owner') return reply(res, 403, { error: 'Not allowed' }); if (req.method !== method) return reply(res, 405, { error: `Use ${method}` });
        let body = Object.fromEntries(new URL(req.url, 'http://local').searchParams);
        if (method === 'POST') { if (!req.headers['content-type']?.startsWith('application/json')) return reply(res, 415, { error: 'JSON is required' }); const parts = []; let size = 0; for await (const p of req) { parts.push(p); if ((size += p.length) > 2e6) return reply(res, 413, { error: 'This note is too long.' }); } try { body = JSON.parse(Buffer.concat(parts).toString('utf8')) ?? {}; } catch { return reply(res, 400, { error: 'Invalid JSON' }); } }
        const n = current(); if (!n && !['state', 'folder'].includes(path)) return reply(res, 409, { error: 'Choose a notes folder first.' });
        reply(res, 200, await work(body, n) ?? { ok: true });
      } catch (e) { const plain = ['path', 'none', 'input', 'exists', 'changed', 'gone', 'busy'].includes(e?.code); if (!plain) log(`TideMind page request ${path}: ${e?.message ?? e}`); if (!res.headersSent) reply(res, plain ? 409 : 500, { error: plain ? e.message : 'TideMind had a problem. Try again.', code: plain ? e.code : undefined }); }
    } }), `tidemind: ${path}`);
    const seen = async n => { const u = await n.notes.uses({ limit: 200 }), all = await n.notes.all(); return { sign: createHash('sha256').update(all.map(a => a.path + a.version).join('|')).digest('hex').slice(0, 12), uses: u.slice(0, 12), claude: u.find(v => v.who === 'Claude')?.at, waiting: (await n.notes.inbox()).length, ill: await Promise.race([safe('health', async () => (await health(n)).list.length), new Promise(ok => setTimeout(ok, 400).unref?.())]) }; };
    route('state', 'GET', async (_b, n) => { const set = readPlace(dir); if (!n) return { folder: null, suggested: suggested() }; await safe('lessons', fromChecks); return { folder: n.folder, self: set.self !== false, start: set.start !== false, fit: set.fit !== false, keep: set.keep !== false, words: set.words !== false, learn: set.learn !== false, chats: set.chats !== false, claudeChats: set.claudeChats === true, link: linkState({ file: config.claude }), byHand: byHand(), ...await n.notes.graph(), ...await seen(n) }; });
    route('uses', 'GET', async (_b, n) => seen(n));
    route('progress', 'GET', b => files.progress(String(b.id ?? '')));
    route('note', 'GET', (b, n) => n.notes.get(b.path));
    route('find', 'GET', async (b, n) => ({ list: (await n.notes.search(String(b.words ?? ''), { limit: 12 })).map(o => ({ path: o.note.path, title: o.note.title, name: n.notes.called(o.note), top: o.note.top, line: o.line, page: o.page })) }));
    route('chats', 'GET', async (b, n) => { await Promise.race([talks.update(), new Promise(ok => setTimeout(ok, 1500).unref?.())]); const words = String(b.words ?? '').slice(0, 500), about = new Map((await n.notes.all()).filter(a => a.head.by === 'TideMind' && a.head.chat).map(a => [a.head.chat, a.path])); return { ...await talks.state(n.notes), list: (words.trim() ? talks.search(words, { limit: 30 }) : talks.recent()).map(c => ({ ...c, note: about.get(c.key) })) }; });
    route('chat', 'GET', async (b, n) => { const c = talks.find(b.key); if (!c) throw Object.assign(new Error('This chat is no longer there.'), { code: 'none' }); return { ...c, away: talks.archived().has(c.key) || undefined, note: (await n.notes.all()).find(a => a.head.chat === c.key && a.head.by === 'TideMind')?.path, list: talks.turns(c.key) }; });
    route('keep', 'POST', async (b, n) => talks.note(n.notes, { ...b.all === true ? { all: true } : { key: String(b.key) }, home: await homes(n) }));
    route('health', 'GET', (_b, n) => health(n));
    route('fine', 'POST', (b, n) => b.all === true ? n.notes.allFine() : n.notes.setFine(String(b.id), b.on !== false));
    route('correct', 'POST', async (b, n) => ({ path: await n.notes.correct(b) }));
    route('price', 'GET', async (b, n) => { const m = readPlace(dir).model; if (!m) throw Object.assign(new Error(NOAI), { code: 'input' }); const w = await brief(n, b); return { ...estimate(w, m.model), count: w.count }; });
    route('think', 'POST', async (b, n) => {
      const m = readPlace(dir).model, llm = ctx.get?.('llm'); if (!m || !llm) throw Object.assign(new Error(NOAI), { code: 'input' }); const w = await brief(n, b), stop = AbortSignal.timeout(config.wait ?? 240e3);
      const r = await sendOnce(llm, { ...m, ...w, signal: stop }).catch(e => { log(`TideMind: request to the AI: ${e?.message ?? e}`); return { failed: true }; }), sorry = why => Object.assign(new Error(why), { code: 'input' }); if (r.failed || !r.text) throw sorry('The AI did not answer. Nothing was changed. The request may still have cost a little.');
      if (b.what === 'chat') { const v = await talks.note(n.notes, { key: w.chat.key, text: r.text }); return { path: v.path, cost: r.cost }; }
      const list = readPairs(r.text, w.notes); if (!list) throw sorry('The answer of the AI could not be read. Nothing was changed.'); await n.notes.pairs(list); return { found: list.length, cost: r.cost };
    });
    route('claude', 'GET', async (_b, n) => {
      const set = readPlace(dir), on = talks.can() && set.claudeChats === true; if (on) await Promise.race([talks.update(), new Promise(ok => setTimeout(ok, 2500).unref?.())]);
      const known = await n.notes.claude(), main = new Map((await n.notes.all()).filter(a => a.head.claude && a.top !== 'Inbox').map(a => [a.head.claude, a.path])), rule = await n.notes.rules(), all = await claudes(), list = await Promise.all(all.slice(0, 200).map(async p => {
        const { files, slow } = await filesOf(p), k = main.has(p.id) ? known[p.id] : undefined; return { id: p.id, folder: p.folder, name: k?.name ?? nameFor(p, p.chats), general: p.general, slow, last: p.chats[0]?.last, note: k && main.get(p.id), stop: k?.stop, chats: p.chats.slice(0, 60).map(c => ({ key: c.key, title: c.title, last: c.last, turns: c.turns })), count: p.chats.length, files: files.map(({ key, title, size, on, why, memory }) => ({ key, title, size, on: k ? !k.leave?.includes(key) && (on || !!k.files?.[key]) : on, why, memory })) };
      }));
      const full = list.filter(p => p.count || p.files.length || p.slow || p.note), names = new Map(), same = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), projects = [...new Set((await n.notes.all()).filter(a => a.top === 'Projects' && a.folder.includes('/')).map(a => a.folder.split('/')[1]))];
      // A project the user already has under almost the same name gets the notes. Two new ones never share a name by accident.
      for (const p of full) if (!p.note) { const name = p.name = projects.find(x => same(x) && same(x) === same(p.name)) ?? p.name, i = (names.get(name.toLowerCase()) ?? 0) + 1; names.set(name.toLowerCase(), i); if (i > 1) p.name = `${name} ${i}`; }
      return { projects, chats: on, can: talks.can(), busy: on && !!(await talks.state(n.notes)).busy, found: all.length > 0, empty: list.length - full.length, rules: { notes: rule.Projects ?? 'both', chats: rule.Conversations ?? 'both' }, list: full.sort((a, b) => !!a.note - !!b.note || (b.last ?? 0) - (a.last ?? 0)) };
    });
    route('claudein', 'POST', (b, n) => inTurn(async () => { const p = (await claudes()).find(p => p.id === b.id); if (!p) throw Object.assign(new Error('This project is no longer there.'), { code: 'none' }); return bring(n.notes, talks, p, { first: true, name: String(b.name ?? ''), leave: strings(b.leave), chats: p.chats }); }));
    route('claudestop', 'POST', (b, n) => inTurn(async () => { const v = await n.notes.claude(), k = v[String(b.id)]; if (!k) throw Object.assign(new Error('This project is no longer there.'), { code: 'none' }); if (b.on === true) delete k.stop; else k.stop = true; await n.notes.claude(v); }));
    route('packs', 'GET', async (_b, n) => ({ list: await n.notes.packs(), shared: await n.notes.shared() }));
    route('packlook', 'POST', async (b, n) => { const { notes, ...p } = await planned(n, b); return { ...p, findings: p.findings.slice(0, 1500).map(f => ({ ...f, value: f.value.slice(0, 300) })), notes: notes.map(x => ({ from: x.from, path: x.path, title: x.title, letters: x.body.length })), private: ((await n.notes.rules())[String(b.folder).split('/')[0]] ?? 'both') === 'private' }; });
    route('packsee', 'POST', async (b, n) => { const x = (await planned(n, b)).notes.find(x => x.from === b.path); if (!x) throw Object.assign(new Error('This note is not in the file.'), { code: 'none' }); return { title: x.title, body: x.body, head: x.head }; });
    route('packmake', 'POST', async (b, n) => {
      const p = await planned(n, b); if (!p.notes.length) throw Object.assign(new Error('There is nothing left to share.'), { code: 'input' }); if (p.sign !== b.sign) throw Object.assign(new Error('Your notes changed in the meantime. Look at the list again.'), { code: 'changed' });
      const old = await n.notes.shared(), key = String(b.folder), id = old.folders[key]?.id ?? newId(), { data } = makePack(p, { id, from: String(b.from ?? ''), made: day(Date.now()) }); if (data.length > PACKED) throw Object.assign(new Error(`This pack is bigger than ${PACKED / 1e6} MB. Leave out some notes.`), { code: 'input' });
      const to = outbox(); mkdirSync(to, { recursive: true }); let file; for (let i = 1; ; i++) { file = join(to, `${p.name}${i > 1 ? ` (${i})` : ''}.zip`); try { writeFileSync(file, data, { flag: 'wx' }); break; } catch (e) { if (e.code !== 'EEXIST' || i > 200) throw e.code === 'EEXIST' ? e : Object.assign(new Error(`The file cannot be saved in ${to}.`), { code: 'input' }); } }
      made = file; await n.notes.shared({ from: String(b.from ?? '').slice(0, 80), words: strings(b.words).slice(0, 100), folders: { [key]: { id, name: String(b.name ?? '').slice(0, 80), about: String(b.about ?? '').slice(0, 400) } } }); return { file, notes: p.notes.length, bytes: data.length, paths: p.notes.map(x => x.from) };
    });
    route('packshow', 'POST', async () => { if (!made || !existsSync(made)) throw Object.assign(new Error('The file is no longer there.'), { code: 'none' }); if (config.show) config.show(made); else if (process.platform === 'win32') spawn('explorer.exe', [`/select,"${made}"`], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', process.platform === 'darwin' ? ['-R', made] : [resolve(made, '..')], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); });
    route('packread', 'GET', b => { const x = packOf(b.id).notes[Number(b.i)]; if (!x) throw Object.assign(new Error('This note is not in the pack.'), { code: 'none' }); return { title: x.title, body: x.body }; });
    route('packadd', 'POST', async (b, n) => { const r = await n.notes.addPack(packOf(b.id), { mode: ['replace', 'both'].includes(b.mode) ? b.mode : undefined, open: b.open !== false, settle }); if (r.status === 'added') packs.delete(String(b.id)); return r; });
    route('packall', 'POST', (b, n) => { if (!['remove', 'open', 'close'].includes(b.what)) throw Object.assign(new Error('Unknown choice.'), { code: 'input' }); return n.notes.packAll(String(b.id), b.what); });
    route('inbox', 'GET', async (_b, n) => ({ list: await n.notes.inbox() }));
    route('changes', 'GET', async (_b, n) => ({ list: await n.notes.changes() }));
    route('sent', 'GET', async (_b, n) => { const t = await startText(n.notes, WHO); return { text: t?.text.replace(/<\/?saved-notes>\n?/g, '') ?? '', paths: t?.paths ?? [] }; });
    route('keywords', 'GET', (_b, n) => n.notes.keywords());
    route('keyword', 'POST', async (b, n) => { await n.notes.keyword(b); return {}; });
    route('word', 'POST', (b, n) => n.notes.word(b));
    route('suggest', 'GET', async (b, n) => ({ list: await n.notes.suggest(b.path) }));
    route('link', 'POST', (b, n) => n.notes.link(b.list));
    route('nolink', 'POST', (b, n) => n.notes.noLink({ path: String(b.path), to: String(b.to) }));
    route('rename', 'POST', (b, n) => n.notes.rename(b));
    route('write', 'POST', async (b, n) => ({ path: await n.notes.write(b) }));
    route('remove', 'POST', async (b, n) => { await n.notes.remove(b.path); });
    route('move', 'POST', async (b, n) => ({ path: await n.notes.move(b.path, b.folder) }));
    route('decide', 'POST', async (b, n) => ({ path: await n.notes.decide(b.path, b.yes === true, b) }));
    route('undo', 'POST', async (b, n) => ({ path: await n.notes.undo(String(b.id)) }));
    route('rule', 'POST', (b, n) => n.notes.setRule(b.folder, b.rule));
    route('skills', 'GET', async () => { const f = here.quick({ commands: KNOWN }); return { on: readPlace(dir).learn !== false, here: { name: here.name, at: here.at, places: here.places, os: f.os, app: f.app, python: f.python, node: f.node }, ...await withShield(await learner.page(f)), mistakes: learner.list().slice(0, 100) }; });
    route('skill', 'POST', async b => { const work = { make: p => learner.makeSkill(p, 'You'), sleep: learner.sleep, wake: learner.wake, adopt: learner.adopt }[b.what]; if (!work || !['make', 'sleep', 'wake', 'adopt'].includes(b.what)) throw Object.assign(new Error('Unknown choice.'), { code: 'input' }); const path = await work(String(b.path)); recall(); return { path }; });
    // The new name also goes to the proof of this PC, if there is one, so the other PCs see it.
    route('here', 'POST', async (b, n) => { const v = here.call({ ...(typeof b.name === 'string' ? { name: b.name } : {}), ...(typeof b.at === 'string' ? { at: b.at } : {}), ...(Array.isArray(b.places) ? { places: b.places } : {}) }); if (typeof b.name === 'string') await n.notes.prove(here.id, p => Object.keys(p.skills).length && p.name !== here.name ? { ...p, name: here.name } : undefined); return v; });
    route('forget', 'POST', () => { learner.forget(); });
    route('settings', 'POST', b => { writePlace({ ...(typeof b.learn === 'boolean' ? { learn: b.learn } : {}), ...(typeof b.self === 'boolean' ? { self: b.self } : {}), ...(typeof b.start === 'boolean' ? { start: b.start } : {}), ...(typeof b.fit === 'boolean' ? { fit: b.fit } : {}), ...(typeof b.keep === 'boolean' ? { keep: b.keep } : {}), ...(typeof b.words === 'boolean' ? { words: b.words } : {}), ...(typeof b.chats === 'boolean' ? { chats: b.chats } : {}), ...(typeof b.claudeChats === 'boolean' ? { claudeChats: b.claudeChats } : {}) }, dir); if ('chats' in b || 'claudeChats' in b) void talks.update({ force: true }); recall(); });
    route('connect', 'POST', b => b.on === false ? disconnect({ file: config.claude }) : connect({ file: config.claude }));
    route('folder', 'POST', async b => { const g = goodFolder(b.folder); if (g.error) throw Object.assign(new Error(g.error), { code: 'input' }); const notes = openNotes(g.folder, { log }); let empty = true; try { empty = !(await readdir(g.folder)).some(f => !f.startsWith('.')); } catch {} if (empty) await notes.create(); else await notes.graph(); writePlace({ folder: g.folder, learned: readPlace(dir).learned ?? Date.now() }, dir); current(); changed(); return { folder: g.folder }; });
  });
}
