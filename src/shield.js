// Looks whether a known trouble is there right now, before an AI walks into it.
// The list of tests is fixed and written here. A note can only name one of them; nobody can add code through a note.
// Every test only reads. None changes a setting, a file or a permission.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { onPath } from './where.js';

// "program:ffmpeg" and so on. Everything else in a note is ignored.
export function shieldOf(value) {
  const m = /^(access-entry|program|port|package)(?::(.{1,80}))?$/.exec(String(value ?? '').trim()); if (!m) return undefined; const [, kind, what] = m;
  if (kind === 'access-entry') return what === undefined ? { kind } : undefined;
  if (kind === 'program') return /^[\w][\w.+-]{0,39}$/.test(what ?? '') ? { kind, what } : undefined;
  if (kind === 'port') return /^\d{1,5}$/.test(what ?? '') && +what > 0 && +what < 65536 ? { kind, what: +what } : undefined;
  return /^(?:@[\w][\w.-]*\/)?[\w][\w.-]*$/.test(what ?? '') ? { kind, what } : undefined;
}
// Which test belongs to a trouble. Most troubles have none.
export function shieldFor(m) {
  const l = String(m?.line ?? ''); let v;
  if (m?.name === 'Permission denied' && m.wide && /\bEPERM\b.*<(?:your user folder|AppData|AppData Local)>/.test(l)) v = 'access-entry';
  else if (m?.name === 'a missing program') { const p = /The term '([^']+)' is not recognized|^'?([\w.+-]+)'? is not recognized|(?:^|: )([\w.+-]+): command not found|ObjectNotFound: \(([\w.+-]+):String\)|\bspawn ([\w.+-]+) ENOENT/.exec(l); if (p) v = `program:${p.slice(1).find(Boolean)}`; }
  else if (m?.name === 'a port in use') { const p = /EADDRINUSE.*:(\d{2,5})\b|\bport (\d{2,5})\b/i.exec(l); if (p) v = `port:${p[1] ?? p[2]}`; }
  else if (m?.name === 'a missing package') { const p = /Cannot find (?:module|package) ['"]([^'".][^'"]*)['"]/.exec(l); if (p) v = `package:${p[1]}`; }
  return v && shieldOf(v) ? v : undefined;
}

// An entry for one single app (S-1-15-2- and seven long numbers). Windows itself only uses the short ones for all apps.
export const appEntry = sddl => /;S-1-15-2-\d{5,}(?:-\d+){6,}\)/.test(String(sddl));
const PLACES = ['your user folder', 'AppData', 'AppData Local'];
const readAccess = () => new Promise(ok => {
  const h = homedir(), env = { ...process.env, TM_A: h, TM_B: join(h, 'AppData'), TM_C: join(h, 'AppData', 'Local') };
  try { execFile(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', "foreach ($p in $env:TM_A, $env:TM_B, $env:TM_C) { try { 'A ' + (Get-Acl -LiteralPath $p -ErrorAction Stop).Sddl } catch { 'X' } }"], { env, timeout: 8000, windowsHide: true, maxBuffer: 1e6 }, (e, out) => ok(e ? undefined : String(out).split(/\r?\n/).filter(Boolean).map(l => l.startsWith('A ') ? l.slice(2) : undefined))); } catch { ok(undefined); }
});
const inUse = port => new Promise(ok => { const s = connect({ port, host: '127.0.0.1' }), end = v => { clearTimeout(t); s.destroy(); ok(v); }, t = setTimeout(() => end(undefined), 400); s.on('connect', () => end(true)); s.on('error', e => end(e.code === 'ECONNREFUSED' ? false : undefined)); });

export function openShield({ now = Date.now, access = readAccess, port = inUse, find = onPath, there = existsSync, win = platform() === 'win32' } = {}) {
  const old = new Map(); const keep = (key, ms, work) => { const o = old.get(key); if (o && now() - o.at < ms) return o.v; const v = Promise.resolve().then(work).catch(() => undefined); old.set(key, { at: now(), v }); if (old.size > 500) old.delete(old.keys().next().value); return v; };
  return {
    // { back: true, say } when the trouble is there, { back: false } when it is not, undefined when nobody can tell.
    async test(value, { cwd } = {}) {
      const s = shieldOf(value); if (!s) return undefined;
      if (s.kind === 'access-entry') { if (!win) return { back: false }; const list = await keep('access', 60e3, access); if (!list?.some(l => l !== undefined)) return undefined; const at = PLACES.filter((_p, i) => appEntry(list[i])); if (at.length) return { back: true, say: `A permission entry of another app is on ${at.length > 1 ? `${at.slice(0, -1).join(', ')} and ${at.at(-1)}` : at[0]}` }; return list.every(l => l !== undefined) ? { back: false } : undefined; }
      if (s.kind === 'program') return await keep(`p ${s.what}`, 60e3, () => find(s.what)) ? { back: false } : { back: true, say: `${s.what} is not found on this computer` };
      if (s.kind === 'port') { const v = await keep(`o ${s.what}`, 5e3, () => port(s.what)); return v === undefined ? undefined : v ? { back: true, say: `Port ${s.what} is in use` } : { back: false }; }
      if (!cwd) return undefined; return there(join(cwd, 'node_modules', s.what)) ? { back: false } : { back: true, say: `The package ${s.what} is not in this project` };
    },
  };
}
