// Notices when the computer, not the code, stops DeepSeek twice in one task and it then finds a way round.
// Such a way is worth a lesson: without it, the next chat walks into the same trap.
const SHELLS = /^(pwsh|powershell|bash|shell|cmd|run_code)$/i;
// Only lines that a program printed as an error. Text in files, such as "raise PermissionError", does not count.
const BLOCKS = [
  { name: 'Permission denied', words: 'permission denied access blocked sandbox', at: /^\s*(?:\w+\.)*PermissionError: .*$|^.*\b(?:EACCES|EPERM)\b: .*$|^\S+ ?: Access to the path .* is denied.*$|^.*: Permission denied\s*$/m },
  { name: 'a missing program', words: 'program command missing not recognized found', at: /^.*\bis not recognized as (?:the name of a cmdlet|an internal or external).*$|^.*: command not found\s*$/m },
  { name: 'UnicodeEncodeError', words: 'unicode encoding utf-8 charmap', at: /^\s*UnicodeEncodeError: .*$/m },
  { name: 'UnicodeDecodeError', words: 'unicode encoding utf-8 charmap', at: /^\s*UnicodeDecodeError: .*$/m },
];
export const blockIn = text => { for (const b of BLOCKS) { const m = b.at.exec(text); if (m) return { ...b, line: m[0].trim(), index: m.index }; } return undefined; };

// The commands in a call, short: "python -m unittest a -v" and "python -m unittest" are the same one. One-off code after -c or -e is none.
export function commandsIn(args) {
  const found = new Set();
  for (const m of String(args ?? '').matchAll(/\b(python3?|py|node|npm|npx|pnpm|yarn|pytest|go|cargo|dotnet|php|ruby|java|git)\b((?: +[^\s;|&"'`\\)]+){0,3})/g)) {
    const w = m[2].trim().split(/ +/).filter(Boolean); if (['-c', '-e'].includes(w[0])) continue;
    const n = w[0] === '-m' || w[0] === 'run' ? 2 : 1; if (w.length || m[1] === 'pytest') found.add([m[1], ...w.slice(0, n)].join(' '));
  }
  return [...found];
}
// What to look for in the lessons: the error and the user's own lines of code around it, without paths and quoted text.
const clue = (text, b) => {
  const rows = text.split(/\r?\n/), code = rows.flatMap((r, i) => /^\s*File "/.test(r) && !/[\\/](lib|site-packages)[\\/]/i.test(r) ? [rows[i + 1]?.trim() ?? ''] : []);
  const words = [...new Set(code)].slice(0, 6).concat(b.line).join(' ').replace(/(['"]).*?\1/g, ' ').replace(/\S*[\\/]\S*/g, ' ').replace(/[._()=]/g, ' ').replace(/ +/g, ' ').slice(0, 400);
  return `${words} ${(words.match(/\b[A-Za-z]+[a-z][A-Z][A-Za-z]*/g) ?? []).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2')} ${b.words}`; // TemporaryDirectory is also temporary directory
};
const textOf = m => Array.isArray(m?.content) ? m.content.filter(p => p?.type === 'text').map(p => String(p.text)).join('\n') : '';

export function makeTraps() {
  const chats = new Map(), fresh = () => ({ calls: new Map(), blocks: new Map(), out: undefined, done: false }), of = id => { let c = chats.get(id); if (!c) chats.set(id, c = fresh()); return c; };
  return {
    event(id, e) {
      const d = e?.data; if (e?.type === 'turn/start') return void chats.set(id, fresh()); if (!d) return;
      if (e.type === 'tool/call' || e.type === 'tool/ptc-dispatch-start') {
        if (d.name === 'tidemind_save' && /Lessons/.test(typeof d.arguments === 'string' ? d.arguments : JSON.stringify(d.arguments ?? ''))) of(id).done = true;
        if (e.type === 'tool/call' && d.callId && SHELLS.test(d.name)) of(id).calls.set(d.callId, commandsIn(typeof d.arguments === 'string' ? d.arguments : ''));
        return;
      }
      if (e.type !== 'tool/result') return; const c = of(id), call = d.message?.toolCallId, ran = c.calls.get(call); if (!ran) return; c.calls.delete(call);
      const text = textOf(d.message), b = blockIn(text);
      if (b) {
        const old = c.blocks.get(b.name) ?? { times: 0, ran: new Set() }; old.times++; ran.forEach(r => old.ran.add(r)); c.blocks.set(b.name, old);
        if (old.times === 1) c.out = { kind: 'met', name: b.name, words: clue(text, b) }; return;
      }
      if (c.done) return;
      for (const [name, o] of c.blocks) if (o.times >= 2 && ran.some(r => o.ran.has(r))) { c.done = true; c.out = { kind: 'free', name, times: o.times }; return; }
    },
    // DeepSeek has the lesson already, so it is not asked to write it.
    knows(id) { of(id).done = true; },
    take(id) { const c = chats.get(id), o = c?.out; if (c) c.out = undefined; return o; },
    close(id) { chats.delete(id); },
  };
}
