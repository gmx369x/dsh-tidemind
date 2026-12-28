// Notices when the computer, not the code, stops an AI, and when the same thing works again.
// A way round such a block is worth a lesson: without it, the next chat walks into the same trap.
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { basename } from 'node:path';
import { hide } from './words.js';

const SHELLS = /^(pwsh|powershell|bash|shell|cmd|run_code)$/i;
// Only lines that a program printed as an error. Text in files, such as "raise PermissionError", does not count.
const BLOCKS = [
  { name: 'Permission denied', words: 'permission denied access blocked sandbox', at: /^\s*(?:E\s+)?(?:\w+\.)*PermissionError: .*$|^.*\b(?:EACCES|EPERM)\b: .*$|^.*\bspawn (?:EACCES|EPERM)\b.*$|^\s*(?:\+ CategoryInfo\s*: )?PermissionDenied: \(.*$|^\s*(?:ERROR: )?Access is denied\.?\s*$|^(?:\S+ ?: )?Access to the path .* is denied.*$|^.*: Permission denied\s*$/m },
  { name: 'a missing program', words: 'program command missing not recognized found', at: /^.*\bis not recognized as (?:the name of a cmdlet|an internal or external).*$|^.*: command not found\s*$|^.*\bspawn \S+ ENOENT\b.*$|^\s*(?:\+ CategoryInfo\s*: )?ObjectNotFound: \(.*CommandNotFoundException.*$/m },
  { name: 'UnicodeEncodeError', words: 'unicode encoding utf-8 charmap', at: /^\s*(?:E\s+)?UnicodeEncodeError: .*$/m },
  { name: 'UnicodeDecodeError', words: 'unicode encoding utf-8 charmap', at: /^\s*(?:E\s+)?UnicodeDecodeError: .*$/m },
  { name: 'an unexpected BOM', words: 'bom utf-8 encoding json', at: /^.*Unexpected UTF-8 BOM.*$/m },
  { name: 'a missing package', words: 'package module missing install import', at: /^\s*(?:E\s+)?ModuleNotFoundError: No module named .*$|^\s*(?:Error(?: \[ERR_MODULE_NOT_FOUND\])?: )?Cannot find (?:module|package) ['"].*$/m },
  { name: 'a locked file', words: 'file locked busy another process', at: /^.*\bEBUSY\b: .*$|^.*being used by another process.*$/m },
  { name: 'a port in use', words: 'port address use server', at: /^.*\bEADDRINUSE\b.*$|^.*(?:address already in use|Only one usage of each socket address).*$/m },
  { name: 'no connection', words: 'network connection internet proxy', at: /^.*\b(?:ENOTFOUND|ETIMEDOUT|ECONNREFUSED|ECONNRESET|EAI_AGAIN)\b.*$|^.*Could not resolve host.*$|^.*(?:CERTIFICATE_VERIFY_FAILED|unable to get local issuer certificate).*$/m },
  { name: 'a path that is too long', words: 'path long name file', at: /^.*\bENAMETOOLONG\b.*$|^.*\[WinError 206\].*$|^.*Filename too long.*$/m },
  { name: 'a full disk', words: 'disk space full', at: /^.*\bENOSPC\b.*$|^.*There is not enough space on the disk.*$|^.*No space left on device.*$/m },
  { name: 'blocked scripts', words: 'powershell scripts disabled execution policy', at: /^.*running scripts is disabled on this system.*$/m },
  { name: 'a PowerShell rule', words: 'powershell version operator syntax', at: /^.*The token '(?:&&|\|\|)' is not a valid statement separator.*$/m },
  { name: 'too little memory', words: 'memory out heap cuda', at: /^.*(?:JavaScript heap out of memory|CUDA out of memory).*$|^\s*(?:numpy\.\S*)?MemoryError\b.*$/m },
  { name: 'a wrong version', words: 'version engine unsupported requires', at: /^.*\bEBADENGINE\b.*$|^.*requires (?:a different Python|Python ['"]?[<>=]).*$/m },
  { name: 'a tool that broke', words: 'tool run_code arguments json', at: /^.*code run failed \((?:worker-exit|exception)\): (?:Node process exited.*|ToolCallError: (?:binding arguments|unknown tool).*)$/m },
];
// Colours in the output of a program are no text.
const bare = t => String(t).replace(/\u001b\[[\d;]*[A-Za-z]/g, '');
// Lines that only talk about an error: a warning, a list, a difference between two texts, a line of a file with its number.
const TALK = /^\s*(?:npm (?:WARN|warn)\b|\(node:\d+\)|[-*>|#] |\+ (?!CategoryInfo)\S|[+-][^\s+-]|\d+\s*[:|-]\s|["`]|\*\*|\S+\.\w{1,5}:\d+:|(?:const|let|var|import|export|function|return|if|for|def|class|raise|except|assert|throw|test|await)\b[^:]*[=({'"`;])| \| /;
// PowerShell 7 draws a small picture: "Line |", the command, and then the message behind a bar.
const drawn = rows => { const i = rows.findIndex(r => /^\s*Line \|\s*$/.test(r)); return i < 0 ? rows : rows.map((r, k) => k > i && k < i + 12 ? r.replace(/^\s+\|\s+(?=[^\s~])/, '') : r); };
const LONG = 4000;
export const blockIn = text => {
  let rows = String(text).split(/\r?\n/); if (rows.length > LONG) rows = [...rows.slice(0, LONG / 2), ...rows.slice(-LONG / 2)]; rows = drawn(rows).filter(r => r.length < 5000 && !TALK.test(r)); const all = rows.join('\n');
  for (const b of BLOCKS) { const m = b.at.exec(all); if (m) return { ...b, line: m[0].trim(), index: m.index }; } return undefined;
};
// A line that was written down earlier: is it one that a program prints, or a sentence about it?
export const happened = line => !!blockIn(String(line));
// ---- Did it really happen? -------------------------------------------------
// The app ends the text of a command with its own marks: "[exit code: 1]", "[timed out after 5000ms]". What a program wrote as an error stands below "[stderr]".
const MARK = /^\[(?:exit code: -?\d+|timed out after .*|stopped: .*|killed by signal: .*|still running after .*|shell (?:killed|exited).*|status: .*|sandbox: .*|some output was dropped.*|output truncated)\]$|^File sandbox enforcement is .*$|^\s*$/;
export function outcome(text) {
  const rows = String(text).split(/\r?\n/); let i = rows.length; while (i > 0 && MARK.test(rows[i - 1])) i--; const marks = rows.slice(i).join('\n'), body = rows.slice(0, i), at = body.lastIndexOf('[stderr]');
  const code = /\bexit code: (-?\d+)/.exec(marks)?.[1], job = /moved to background job ([\w-]+)/.exec(marks)?.[1] ?? /^started background job ([\w-]+)\s*$/.exec(body.join('\n').trim())?.[1];
  return { failed: code !== undefined && code !== '0', cut: /^\[(?:timed out|stopped|killed|shell (?:killed|exited)|status: (?:killed|stopping))/m.test(marks), job, running: !!job || /^\[(?:still running|status: running)/m.test(marks), out: (at < 0 ? body : body.slice(0, at)).join('\n'), err: at < 0 ? '' : body.slice(at + 1).join('\n') };
}
// Commands that only show something. What they print happened somewhere else, or long ago.
const READS = /^(?:get-content|gc|cat|type|select-string|sls|findstr|grep|rg|ag|head|tail|less|more|get-childitem|gci|ls|dir|tree|find|wc|sort|uniq|strings|jq|awk|test-path|get-item|resolve-path|select-object|select|where-object|sort-object|measure-object|foreach-object|out-string|format-\w+|convertfrom-json|convertto-json|write-host|write-output|echo|cd|set-location|push-location|pop-location|curl|wget|invoke-webrequest|iwr|invoke-restmethod|irm|get-winevent|get-eventlog|sed(?! +-i)|git +(?:-\S+ +)*(?:log|diff|show|blame|grep|status|branch))\b/i;
export function onlyReads(command) {
  const parts = String(command).replace(/@?'[^']*'@?|@?"[^"]*"@?/g, ' Q ').split(/\|\||&&|[;|\n]/).map(p => p.replace(/^[\s({&]+/, '').replace(/^\$[\w:]+\s*=\s*/, '').replace(/^[\s({&]+/, '').trim()).filter(Boolean);
  return parts.length > 0 && parts.some(p => !/^(?:cd|set-location|push-location|pop-location)\b/i.test(p)) && parts.every(p => READS.test(p));
}
// A command that ended well was not stopped, unless a step in the middle left the trace of a crash.
const CRASH = /^Traceback \(most recent call last\):|^\s*\+ (?:CategoryInfo|FullyQualifiedErrorId)\b|^Node\.js v\d|^npm (?:ERR!|error)\b|^FAILED\b|^\s*Line \|\s*$|^\S.*: (?:command not found|Permission denied)\s*$/m, PASSED = /^Ran \d+ tests?\b[\s\S]*^OK\b/m;
export function stoppedBy(command, r) {
  if (onlyReads(command)) return blockIn(r.err); if (r.failed || r.cut) return blockIn(r.err) ?? blockIn(r.out);
  const text = /[|]|2>&1|\*>/.test(command) ? `${r.out}\n${r.err}` : r.err; return CRASH.test(text) && !PASSED.test(text) ? blockIn(text) : undefined;
}
// The missing thing was installed or made findable. Without this, a missing package was most likely a file the AI had not written yet.
const SETUP = /\b(?:pip3?|uv|poetry|pipenv|conda|mamba|npm|pnpm|yarn|bun|gem|composer|cargo|go|dotnet)\b[^\n;|&]*\b(?:install|add|ci|i|sync|get|restore)\b|PYTHONPATH|NODE_PATH|\bvenv\b|\bactivate\b/i;
export const KINDS = BLOCKS.map(b => b.name);

// The commands in a call, short: "python -m unittest a -v" and "python -m unittest" are the same one. One-off code after -c or -e is none.
export function commandsIn(args) {
  const found = new Set();
  for (const m of String(args ?? '').matchAll(/\b(python3?|py|node|npm|npx|pnpm|yarn|pytest|go|cargo|dotnet|php|ruby|java|git)\b((?: +[^\s;|&"'`\\)]+){0,3})/g)) {
    const w = m[2].trim().split(/ +/).filter(Boolean); if (['-c', '-e'].includes(w[0])) continue;
    const n = w[0] === '-m' || w[0] === 'run' ? 2 : 1; if (w.length || m[1] === 'pytest') found.add([m[1], ...w.slice(0, n)].join(' '));
  }
  return [...found];
}

// An error line without anything private: a path becomes the well-known folder it is in, or only "a file".
const KNOWN = ['AppData', 'LocalLow', 'Roaming', 'Temp', 'Program Files', 'System32', 'Windows', 'node_modules', 'site-packages', '.venv', 'Desktop', 'Documents', 'Downloads', '.git', '.cache', 'OneDrive'];
const place = p => {
  const parts = p.replace(/['"`]/g, '').split(/[\\/]+/).filter(Boolean), i = parts.findIndex(x => /^(users|home)$/i.test(x)), rest = i >= 0 ? parts.slice(i + 2) : parts;
  if (i >= 0 && !rest.length && parts.length > i + 1) return '<your user folder>'; const end = rest.join('/').toLowerCase(), last = KNOWN.findLast(k => rest.some(x => x.toLowerCase() === k.toLowerCase()));
  if (end === 'appdata/local') return '<AppData Local>'; if (/^appdata\/local\/temp\b/.test(end)) return '<a file in Temp>'; return last ? rest.at(-1)?.toLowerCase() === last.toLowerCase() ? `<${last}>` : `<a file in ${last}>` : '<a file>';
};
const USERS = () => { const n = basename(homedir()); return n.length > 2 ? new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu') : undefined; };
export function tidyLine(line) {
  let s = bare(line).replace(/^\s*\+ CategoryInfo\s*: /, '').slice(0, 2000).replace(/(['"`])((?:[A-Za-z]:|\\\\|\/|~|\.{1,2}[\\/])[^'"`]*)\1/g, (_m, _q, p) => place(p)).replace(/(?<![\w<])(?:[A-Za-z]:[\\/]|\\\\\w)(?:[^\s'"`<>|:]|[ \t]+(?=[^'"`<>|:\n]*[\\/]))*/g, p => place(p)).replace(/(?<![\w<.:/])\/(?:[^\s\/'"`<>|:]+(?: +[^\s\/'"`<>|:]+)*\/)+[^\s\/'"`<>|:]*/g, p => place(p));
  s = s.replace(/\bhttps?:\/\/\S+/gi, '<an address>').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<an address>'); const u = USERS(); if (u) s = s.replace(u, '…'); return hide(s).text.replace(/\s+/g, ' ').trim().slice(0, 240);
}
// One trouble has one key, whatever numbers and temporary names stand in its message.
export const keyOf = (name, line) => { const keep = name === 'a port in use'; return createHash('sha256').update(`${name}|${tidyLine(line).toLowerCase().replace(/^(?:error: |\w+ ?: )+/, '').replace(keep ? /$^/ : /\d+(?:\.\d+)*/g, '#')}`).digest('hex').slice(0, 10); };

// What to look for in the lessons: the error and the user's own lines of code around it, without paths and quoted text.
const clue = (text, b) => {
  const rows = text.split(/\r?\n/), code = rows.flatMap((r, i) => /^\s*File "/.test(r) && !/[\\/](lib|site-packages)[\\/]/i.test(r) ? [rows[i + 1]?.trim() ?? ''] : []);
  const words = [...new Set(code)].slice(0, 6).concat(b.line).join(' ').replace(/(['"]).*?\1/g, ' ').replace(/\S*[\\/]\S*/g, ' ').replace(/[._()=]/g, ' ').replace(/ +/g, ' ').slice(0, 400);
  return `${words} ${(words.match(/\b[A-Za-z]+[a-z][A-Z][A-Za-z]*/g) ?? []).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2')} ${b.words}`; // TemporaryDirectory is also temporary directory
};
const textOf = m => { const c = m?.content; return bare(Array.isArray(c) ? c.filter(p => p?.type === 'text').map(p => String(p.text)).join('\n') : ''); };
// A command that was allowed to do everything says nothing about the way it normally runs.
const FREE = /["']?sandbox_permissions["']?\s*:\s*\\?["'](?:danger-full-access|require_escalated)/;
const same = args => { let t = args; try { const v = typeof args === 'string' ? JSON.parse(args) : args; t = v?.command ?? v?.code ?? JSON.stringify(v ?? ''); } catch {} return '=' + createHash('sha256').update(String(t).replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 10); };
const read = args => typeof args === 'string' ? args : args && typeof args === 'object' ? JSON.stringify(args) : '';

const said = args => { try { const v = typeof args === 'string' ? JSON.parse(args) : args; return String(v?.command ?? v?.code ?? ''); } catch { return ''; } };
// A tool for files is stopped at one file, whatever it wanted to write there.
const pathOf = args => { try { const v = typeof args === 'string' ? JSON.parse(args) : args, p = v?.file_path ?? v?.path ?? v?.filePath; return typeof p === 'string' && p ? '=' + createHash('sha256').update(p.replaceAll('\\', '/').toLowerCase()).digest('hex').slice(0, 10) : undefined; } catch { return undefined; } };
const MINE = /^(?:tidemind|tidecheck)_/;

// `trouble` and `ok` tell the learner, across chats, what was stopped and what ran.
export function makeTraps({ trouble = () => {}, ok = () => {} } = {}) {
  const chats = new Map(), fresh = (old = {}) => ({ calls: new Map(), jobs: old.jobs ?? new Map(), blocks: new Map(), out: undefined, done: false, tokens: old.tokens ?? 0, setup: old.setup ?? false }), of = id => { let c = chats.get(id); if (!c) chats.set(id, c = fresh()); return c; };
  function stopped(id, c, e, b, { ran, tool, free, wide, text }) {
    const at = e.time ?? Date.now(), key = keyOf(b.name, b.line), old = c.blocks.get(b.name) ?? { times: 0, ran: new Set() }; old.times++; ran.forEach(r => old.ran.add(r)); c.blocks.set(b.name, old); if (b.name === 'a missing package') c.setup = false;
    const t = { key, name: b.name, line: tidyLine(b.line), words: clue(text, b), wide: !!wide }; if (old.times === 1) c.out = { kind: 'met', ...t };
    if (!free) trouble(id, { ...t, tool, ran, at, tokens: c.tokens, guarded: /\[sandbox: file access denied/.test(text) || undefined });
  }
  function worked(id, c, e, { ran, tool }) {
    ok(id, { tool, ran, at: e.time ?? Date.now(), tokens: c.tokens, setup: c.setup }); if (c.done) return;
    for (const [name, o] of c.blocks) if (o.times >= 2 && ran.some(r => r[0] !== '=' && o.ran.has(r)) && (name !== 'a missing package' || c.setup)) { c.done = true; c.out = { kind: 'free', name, times: o.times }; return; }
  }
  // The end of one command. `w` is what was called.
  function command(id, c, e, w, text, error) {
    const r = outcome(text); if (r.job) { c.jobs.set(r.job, { ...w, seen: `${r.out}\n${r.err}`.slice(-20000) }); if (c.jobs.size > 50) c.jobs.delete(c.jobs.keys().next().value); return undefined; }
    if (error) r.failed = true; if (r.running) return undefined; const b = stoppedBy(w.command, r); if (b) stopped(id, c, e, b, { ...w, text }); else if (!r.failed && !r.cut && !w.free) worked(id, c, e, w); return b;
  }
  // The answer to a question about a command that ran on in the background.
  function background(id, c, args, e, text, error) {
    let job; try { job = String((typeof args === 'string' ? JSON.parse(args) : args)?.job_id ?? ''); } catch { return; } const w = c.jobs.get(job); if (!w || error) return; const r = outcome(text); w.seen = `${w.seen}\n${r.out}\n${r.err}`.slice(-20000); if (r.running || !/\[status: /.test(text)) return; c.jobs.delete(job);
    const b = r.failed ? blockIn(w.seen) : undefined; if (b) stopped(id, c, e, b, { ...w, text: w.seen }); else if (!r.failed && !r.cut && !w.free) worked(id, c, e, w);
  }
  const heads = (name, args) => { const text = said(args), a = read(args); return { tool: name, command: text, ran: [...commandsIn(text || a), same(args)], free: FREE.test(a) }; };
  return {
    event(id, e) {
      const d = e?.data; if (e?.type === 'turn/start') return void chats.set(id, fresh(chats.get(id))); if (!d) return;
      if (e.type === 'assistant/message') { const u = d.usage ?? d.message?.usage; if (u) of(id).tokens += (Number(u.inputTokens) || 0) + (Number(u.outputTokens) || 0); return; }
      if (e.type === 'tool/call' || e.type === 'tool/ptc-dispatch-start') {
        const c = of(id); if (d.name === 'tidemind_save' && /Lessons|Skills/.test(read(d.arguments))) c.done = true; if (SHELLS.test(d.name ?? '') && SETUP.test(said(d.arguments))) c.setup = true;
        if (e.type === 'tool/call' && d.callId && typeof d.name === 'string' && !MINE.test(d.name)) c.calls.set(d.callId, SHELLS.test(d.name) ? heads(d.name, d.arguments) : { tool: d.name, args: d.arguments, file: pathOf(d.arguments) }); return;
      }
      // What run_code itself called: each command and each tool counts for itself.
      if (e.type === 'tool/ptc-dispatch') {
        const name = String(d.name ?? ''); if (!name || MINE.test(name)) return; const c = of(id), root = c.calls.get(d.rootCallId), text = textOf(d), error = d.isError === true; let b;
        if (name === 'job_output') return background(id, c, d.arguments, e, text, error); if (SHELLS.test(name)) { const w = heads(name, d.arguments); w.free ||= !!root?.free; b = command(id, c, e, w, text, error); } else b = other(id, c, e, { tool: name, file: pathOf(d.arguments), free: root?.free }, text, error);
        if (b && root) (root.inner ??= new Set()).add(b.name); return;
      }
      if (e.type !== 'tool/result') return; const c = of(id), call = d.message?.toolCallId, was = c.calls.get(call); if (!was) return; c.calls.delete(call); const text = textOf(d.message), error = d.message?.isError === true;
      if (was.tool === 'job_output') return background(id, c, was.args, e, text, error); if (!SHELLS.test(was.tool)) return void other(id, c, e, was, text, error); if (was.tool !== 'run_code') return void command(id, c, e, was, text, error);
      // run_code hands back whatever it was asked to show, also notes, files and pages about errors. Only when run_code itself broke did something happen.
      const broke = /^Error: code run failed/.exec(text); if (!broke && !error) return void ok(id, { tool: was.tool, ran: was.ran.filter(r => r[0] === '='), at: e.time ?? Date.now(), tokens: c.tokens, setup: c.setup, free: was.free || undefined });
      const cause = text.split('\nCaptured output:\n')[0], b = blockIn(cause); if (b && !was.inner?.has(b.name)) stopped(id, c, e, b, { ...was, wide: /code run failed \(worker-exit\)/.test(cause), text: cause });
    },
    // DeepSeek has the lesson already, so it is not asked to write it.
    knows(id) { of(id).done = true; },
    take(id) { const c = chats.get(id), o = c?.out; if (c) c.out = undefined; return o; },
    close(id) { chats.delete(id); },
  };
  // Every other tool: only its own refusal counts, never the text it brings.
  function other(id, c, e, w, text, error) { if (!error) { if (w.file) ok(id, { tool: w.tool, ran: [w.file], at: e.time ?? Date.now(), tokens: c.tokens, setup: c.setup }); return undefined; } const b = blockIn(text.slice(0, 2000)); if (b) stopped(id, c, e, b, { ran: w.file ? [w.file] : [], tool: w.tool, free: w.free, text: text.slice(0, 2000) }); return b; }
}
