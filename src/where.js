// The place card: on which computer and with which settings something worked. Made without any AI. It stays on this computer.
// The notes folder only gets the name the user gave the computer and the few facts that matter. No serial numbers, user names or paths.
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { platform, release } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

const MODES = { 'workspace-write': 'protected', 'read-only': 'read only', 'danger-full-access': 'full access' };
export const system = (p = platform(), r = release()) => p === 'win32' ? { os: `Windows ${+r.split('.')[2] >= 22000 ? 11 : 10}`, build: r.split('.').slice(2).join('.') } : { os: p === 'darwin' ? 'macOS' : p === 'linux' ? 'Linux' : p, build: r.split('.').slice(0, 2).join('.') };

// "0.4.0-rc.1", from the package this program was started from.
export function appVersion(from = process.argv[1]) { let d = from; for (let i = 0; d && i < 8; i++) { const up = dirname(d); if (up === d) break; d = up; try { const p = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')); if (/^(?:@deepseek-ai\/)?dsh$/.test(p.name) && typeof p.version === 'string') return p.version; } catch {} } return undefined; }
// What this chat runs with, from the chat itself.
export function chatPlace(events, header = {}) {
  const v = { preset: header.agentPreset }; for (const e of events) { const d = e?.data; if (!d) continue; if (e.type === 'sandbox/mode') v.mode = MODES[d.mode] ?? d.mode; else if (e.type === 'agent-preset/selected') v.preset = d.agentPreset; else if (e.type === 'model/selection') v.model = d.model; } return v;
}

// Programs whose version may decide whether something works. Only these are ever asked, and only with their own version question.
const ASK = { python: ['--version'], python3: ['--version'], py: ['--version'], node: ['--version'], git: ['--version'], go: ['version'], cargo: ['--version'], dotnet: ['--version'], php: ['--version'], ruby: ['--version'], java: ['--version'], ffmpeg: ['-version'] };
export function onPath(name, env = process.env, win = platform() === 'win32') {
  if (!/^[\w.+-]{1,40}$/.test(name)) return undefined; const ends = win ? ['.exe', '.cmd', '.bat', '.com'] : [''];
  for (const d of String(env.PATH ?? env.Path ?? '').split(delimiter)) { if (!d) continue; for (const x of ends) { const f = join(d.replace(/^"|"$/g, ''), name + x); try { if (!statSync(f).isFile()) continue; } catch { continue; }
    // Windows has empty stand-ins there that only open the shop.
    if (win && /[\\/]WindowsApps$/i.test(d) && /^python3?$/.test(name)) { try { if (statSync(f).size === 0) continue; } catch { continue; } } return f; } }
  return undefined;
}
const run = (file, args) => new Promise(ok => { try { execFile(file, args, { timeout: 4000, windowsHide: true, maxBuffer: 1e5 }, (_e, out, err) => ok(`${out ?? ''}\n${err ?? ''}`)); } catch { ok(''); } });

export function openPlace(dir, { now = Date.now, ask = run, find = onPath, sys = system(), app, keep = true } = {}) {
  const file = join(dir, 'here.json'); let v; const load = () => { if (v) return v; try { v = JSON.parse(readFileSync(file, 'utf8')); } catch {} if (!v || typeof v !== 'object' || !/^[0-9a-f]{12}$/.test(v.id)) v = { id: randomBytes(6).toString('hex'), name: '', places: [], at: '' }; return v; };
  const save = () => { if (!keep) return; try { mkdirSync(dir, { recursive: true }); writeFileSync(file + '.tmp', JSON.stringify(v, null, 2)); renameSync(file + '.tmp', file); } catch {} }, versions = new Map(), one = s => String(s ?? '').replace(/[^\p{L}\p{N} ._()'-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!existsSync(file)) { load(); save(); }
  return {
    get id() { return load().id; }, get name() { return load().name; }, get at() { return load().at; }, get places() { return load().places ?? []; },
    // "Home PC", and the places the user goes to with it, such as "Office".
    call({ name, at, places } = {}) { v = undefined; load(); if (name !== undefined) v.name = one(name); if (Array.isArray(places)) v.places = [...new Set(places.map(one).filter(Boolean))].slice(0, 12); if (at !== undefined) { v.at = one(at); if (v.at && !v.places.includes(v.at)) v.places = [...v.places ?? [], v.at].slice(-12); } if (v.at && !v.places.includes(v.at)) v.at = ''; save(); return { name: v.name, at: v.at, places: v.places }; },
    // The version of a program, asked at most once in six hours.
    async version(name) {
      if (!Object.hasOwn(ASK, name)) return undefined; const old = versions.get(name); if (old && now() - old.at < 6 * 3600e3) return old.v; const f = find(name), t = f && !/\.(cmd|bat)$/i.test(f) ? await ask(f, ASK[name]) : '', n = /(\d+)\.(\d+)/.exec(t); const r = n ? `${n[1]}.${n[2]}` : undefined; versions.set(name, { at: now(), v: r }); return r;
    },
    // The same at once: versions that are not known yet are asked in the background and are there the next time.
    quick({ chat = {}, commands = [], tool } = {}) {
      const f = { os: sys.os, build: sys.build.split('.')[0], ...(app ? { app } : {}), ...(chat.mode ? { mode: chat.mode } : {}), ...(tool ? { tool } : {}), ...(load().at ? { place: v.at } : {}) };
      for (const p of [...new Set(commands.map(c => String(c).split(' ')[0]))].slice(0, 3)) { const n = versions.get(p); if (n?.v) f[p] = n.v; if (!n || now() - n.at > 6 * 3600e3) void this.version(p).catch(() => {}); } return f;
    },
    // The facts that can matter for one trouble. Fewer facts are better: a fact that has no part in it only makes a lesson look too narrow.
    async facts({ chat = {}, commands = [], tool } = {}) {
      const f = { os: sys.os, build: sys.build.split('.')[0], ...(app ? { app } : {}), ...(chat.mode ? { mode: chat.mode } : {}), ...(tool ? { tool } : {}), ...(load().at ? { place: v.at } : {}) };
      for (const p of [...new Set(commands.map(c => String(c).split(' ')[0]))].slice(0, 3)) { const n = await this.version(p); if (n) f[p] = n; } return f;
    },
  };
}
