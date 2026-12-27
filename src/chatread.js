// Reads the chats that DeepSeek Harness and Claude Code keep on this PC. Only the words of the user and the answers count, not the messages of plugins or the output of tools.
import { closeSync, openSync, readFileSync, readSync, fstatSync } from 'node:fs';
import { basename } from 'node:path';
import { zstdDecompressSync } from 'node:zlib';
import { hide } from './words.js';

const ASK = 20000, ANSWER = 40000, LINE = 8e6, BIG = 1e9;
const tidy = s => String(s).replace(/<system-reminder>[\s\S]*?(?:<\/system-reminder>|$)/g, '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim();
const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(p => p?.type === 'text' && typeof p.text === 'string').map(p => p.text).join('\n') : '';
const join2 = (a, b) => a ? `${a}\n\n${b}` : b;
const cut = (s, n) => s.length > n ? `${s.slice(0, n)}\n[…]` : s;
// The first words of a reply, as one plain line. A good reply starts with its result. Of a table that follows, the names in the first column are kept.
export function lead(text, most = 200) {
  const bare = s => s.replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, '').replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, '$1').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim(), parts = String(text).replace(/```[\s\S]*?(```|$)/g, '\n\n').split(/\n\s*\n/); let out = '', i = 0;
  for (; i < parts.length; i++) {
    const lines = parts[i].split('\n').map(l => l.trim()).filter(l => l && !/^(#{1,6}\s|\||[-*_]{3,}$)/.test(l)), t = lines.reduce((a, l) => { const item = /^(?:[-*+]|\d+[.)])\s+/.exec(l); return item ? `${a}${a && !/[:;]$/.test(a) ? ';' : ''} ${l.slice(item[0].length)}` : `${a} ${l}`; }, ''); if (!/\p{L}/u.test(t)) { if (out) break; continue; }
    out = `${out} ${bare(t)}`.trim(); if (out.length >= 60 && !/:$/.test(out)) { i++; break; }
  }
  if (out.length > most) { const end = [...out.slice(0, most).matchAll(/[.!?。！？](?=\s)/g)].at(-1)?.index; out = end > most / 3 ? out.slice(0, end + 1) : `${out.slice(0, most).replace(/\s+\S*$/, '')} …`; }
  const rows = (parts[i] ?? '').trim().split('\n'); if (!out || !/^\|/.test(rows[0]) || !/^\s*\|?[\s:|-]+$/.test(rows[1] ?? '')) return out;
  const names = []; let size = 0; for (const r of rows.slice(2)) { const n = bare(r.replace(/^\s*\|/, '').split('|')[0]).slice(0, 50); if (!n) continue; if (size + n.length > 120) { names.push('…'); break; } names.push(n); size += n.length; } return names.length ? `${out} (${names.join('; ')})` : out;
}
// One request can get several replies, for example when a download ends later. The first says what was answered, the last how it came out.
const leads = t => { const l = (t.ends?.length ? t.ends : t.tail ? [t.tail] : []).map(s => lead(hide(s).text)).filter(Boolean); return l.length > 1 && l[0] !== l.at(-1) ? [l[0], l.at(-1)] : l.slice(0, 1); };
// What a task did: 0 only talk, 1 only a look into the notes and old chats, 2 anything else. After a look the answer repeats them, and mistakes in it must not become a new source.
const LOOKS = /^(?:mcp__\w*?__)?tidemind_(?:find|open)$/, ASIDE = /^(?:toolsearch|todo\w*|update_plan|ask_?user\w*|mcp__ccd_\w+)$/i;
export function usedTool(t, name, input) {
  const code = name === 'run_code' && typeof input?.code === 'string' ? input.code : undefined, names = code === undefined ? [name] : [...code.matchAll(/\btools\s*(?:\.\s*|\[\s*['"`])(\w+)/g)].map(m => m[1]);
  if (code !== undefined && /\b(?:require|import|process|fetch)\b/.test(code)) t.did = true;
  for (const n of names) if (LOOKS.test(n)) t.looked = true; else if (!ASIDE.test(n)) t.did = true;
}
export const clean = ({ ends, tail, looked, did, ...t }) => ({ ...t, look: did || t.files.size ? 2 : looked ? 1 : 0, ask: hide(cut(t.ask, ASK)).text, answer: hide(cut(t.answer, ANSWER)).text, files: [...t.files].slice(0, 40), leads: leads({ ends, tail }) });

// Which files a tool call changed, as far as the call says so.
const EDITS = /^(write|edit|multiedit|notebookedit|write_file|edit_file|create_file|str_replace)$/i;
export function changedBy(name, input) {
  if (EDITS.test(name)) return [input?.file_path ?? input?.path ?? input?.notebook_path].filter(f => typeof f === 'string');
  if (/^apply_patch$/i.test(name) && typeof input?.input === 'string') return [...input.input.matchAll(/^\*\*\* (?:Add|Update) File: (.+)$/gm)].map(m => m[1].trim());
  return [];
}

// DeepSeek Harness: one packed file for each chat. Gives undefined for the chats of helpers.
export function readDeepSeek(file, now = Date.now()) {
  const text = zstdDecompressSync(readFileSync(file), { maxOutputLength: BIG }).toString('utf8'), turns = [], seen = new Set(); let id, folder = '', title = '', first = 0, last = 0, turn, helper = false, ended = false;
  const open = at => { turn = { at, ask: '', answer: '', files: new Set() }; turns.push(turn); ended = false; };
  for (const l of text.split('\n')) {
    if (!l || !/^\{"type":"(session|session\/title|turn\/start|turn\/end|user\/message|agent\/inbox\/spliced|assistant\/message|tool\/call)"/.test(l.slice(0, 60))) continue;
    let j; try { j = JSON.parse(l); } catch { continue; } const d = j.data ?? {}, at = j.time ?? 0;
    if (j.type === 'session') { id = j.id; folder = j.cwd ?? ''; first = j.createdAt ?? 0; helper = j.delegationDepth > 0 || j.origin === 'subagent'; if (helper) return undefined; continue; }
    if (j.type === 'session/title') { if (d.title) title = String(d.title); continue; }
    if (j.type === 'turn/start') { open(at); continue; } if (j.type === 'turn/end') { ended = true; last = Math.max(last, at); continue; }
    if (j.type === 'tool/call') { let a; try { a = JSON.parse(d.arguments); } catch {} if (turn) { usedTool(turn, String(d.name ?? ''), a); for (const f of changedBy(String(d.name ?? ''), a)) turn.files.add(f); } continue; }
    if (j.type === 'assistant/message') { const t = tidy(textOf(d.message?.content)); if (t && turn) { turn.answer = join2(turn.answer, t); if (!d.message.content.some?.(p => p?.type === 'tool-call')) (turn.ends ??= []).push(t); } last = Math.max(last, at); continue; }
    // A message can be recorded twice: when it is queued and when it is sent. One that waits for the next task belongs to that task, not to the one before.
    for (const m of j.type === 'user/message' ? [d] : d.inserted ?? []) {
      if (m?.source && m.source.kind !== 'user') continue; const t = tidy(textOf(m?.content)); if (!t || m.id && seen.has(m.id)) continue; if (j.type !== 'user/message' && (!turn || ended || d.target === 'next-turn')) continue; if (m.id) seen.add(m.id);
      if (!turn) open(at); if (!turn.ask) turn.at = at; turn.ask = join2(turn.ask, t); last = Math.max(last, at);
    }
  }
  if (!id) return undefined;
  // The task that is running now is not an old chat yet. After a crash it never ends, so then it counts.
  if (turn && !ended && now - last < 10 * 60e3) turns.pop();
  return { app: 'DeepSeek', id, folder, title: hide(title).text, first, last, turns: turns.filter(t => t.ask || t.answer).map(clean) };
}

// Claude Code: one growing file for each chat. It can be hundreds of megabytes, so it is read in pieces, and later only from the last task on.
const NEED = [Buffer.from('"type":"user"'), Buffer.from('"type":"assistant"'), Buffer.from('"queued_command"'), Buffer.from('"custom-title"'), Buffer.from('"ai-title"'), Buffer.from('"summary"')], SKIP = /^\{"type":"(api-|data-flow|queue|last-prompt|agent-name|file-history|mode|cost|atis|call-|environment|hook)/;
export function readClaude(file, { from = 0, now = Date.now(), piece = 1 << 22 } = {}) {
  const fd = openSync(file, 'r'), turns = [], seen = new Set(); let id = basename(file, '.jsonl'), folder = '', title = '', own = '', first = 0, last = 0, turn, helper = false, size, lastStart = from;
  const ask = (text, at, start, uuid) => {
    const t = tidy(text); if (!t || uuid && seen.has(uuid)) return; if (uuid) seen.add(uuid);
    // Messages the app writes for itself, such as notices and commands.
    if (/^<(command-|local-command|task-notification|bash-|side-sessions|ci-monitor|user-prompt-submit)/.test(t) || /^\[Request interrupted/.test(t) || /^Caveat: The messages below/.test(t)) return;
    turn = { at, start, ask: t, answer: '', files: new Set() }; turns.push(turn); lastStart = start; last = Math.max(last, at);
  };
  const line = (b, start) => {
    if (b.length > LINE || SKIP.test(b.subarray(0, 40).toString('latin1')) || !NEED.some(n => b.includes(n))) return; let j; try { j = JSON.parse(b.toString('utf8')); } catch { return; }
    if (j.isSidechain) { helper = true; return; } if (j.cwd && !folder) folder = j.cwd; const at = Date.parse(j.timestamp) || last; if (!first && at) first = at;
    if (j.type === 'custom-title' && j.customTitle) own = String(j.customTitle); else if (j.type === 'ai-title' && j.aiTitle) title = String(j.aiTitle);
    else if (j.type === 'attachment' && j.attachment?.type === 'queued_command') { const a = j.attachment, p = textOf(a.prompt); if (p && (a.origin?.kind ?? 'human') === 'human' && (a.commandMode ?? 'prompt') === 'prompt' && !a.isMeta) ask(p, at, start, j.uuid); }
    else if (j.type === 'user') { if (j.isMeta || j.isCompactSummary || j.isVisibleInTranscriptOnly || j.origin && j.origin.kind !== 'human' || j.toolUseResult !== undefined) return; ask(textOf(j.message?.content), at, start, j.uuid); }
    else if (j.type === 'assistant' && turn && !j.isApiErrorMessage) { if (j.uuid && seen.has(j.uuid)) return; seen.add(j.uuid); const t = tidy(textOf(j.message?.content)); if (t && t !== 'No response requested.') { turn.answer = join2(turn.answer, t); const m = j.message; if (m.stop_reason !== 'tool_use' && !(Array.isArray(m.content) && m.content.some(p => p?.type === 'tool_use'))) { turn.tail = t; if (m.stop_reason) (turn.ends ??= []).push(t); } } for (const p of Array.isArray(j.message?.content) ? j.message.content : []) if (p?.type === 'tool_use') { usedTool(turn, String(p.name ?? ''), p.input); for (const f of changedBy(String(p.name ?? ''), p.input)) turn.files.add(f); } last = Math.max(last, at); }
  };
  try {
    size = fstatSync(fd).size; const buf = Buffer.allocUnsafe(piece); let rest = Buffer.alloc(0), base = from, at = from, long = false;
    for (;;) {
      const n = readSync(fd, buf, 0, piece, at); if (!n) break; at += n; let b = Buffer.concat([rest, buf.subarray(0, n)]), i = 0, e;
      while ((e = b.indexOf(10, i)) >= 0) { if (!long) line(b.subarray(i, e), base + i); long = false; i = e + 1; }
      base += i; rest = Buffer.from(b.subarray(i)); if (rest.length > LINE * 2) { base += rest.length; rest = Buffer.alloc(0); long = true; }
    }
    if (rest.length && !long) line(rest, base);
  } finally { closeSync(fd); }
  if (helper && !turns.length) return undefined;
  const running = turn && now - last < 2 * 60e3; if (running) turns.pop();
  return { app: 'Claude', id, folder, title: hide(own || title).text, first, last, size, next: lastStart, turns: turns.filter(t => t.ask).map(({ start, ...t }) => clean(t)), popped: running };
}
