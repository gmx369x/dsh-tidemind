// Chats the user put into the archive of their app. Only this one fact is read, and only on this PC.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const list = d => { try { return readdirSync(d, { withFileTypes: true }); } catch { return []; } };
// Where the Claude app keeps what it knows about its chats. It is not the same on every PC.
export function claudeStores(env = process.env, home = homedir()) {
  const local = env.LOCALAPPDATA, out = [env.APPDATA && join(env.APPDATA, 'Claude'), join(home, 'Library', 'Application Support', 'Claude'), join(home, '.config', 'Claude')];
  if (local) { for (const e of list(join(local, 'Claude-Data'))) if (e.isDirectory()) out.push(join(local, 'Claude-Data', e.name)); for (const e of list(join(local, 'Packages'))) if (e.isDirectory() && /^Claude_/i.test(e.name)) out.push(join(local, 'Packages', e.name, 'LocalCache', 'Roaming', 'Claude')); }
  return out.filter(Boolean).map(d => join(d, 'claude-code-sessions')).filter(existsSync);
}
const ids = (v, deep = 0) => !v || typeof v !== 'object' || deep > 5 ? [] : Object.entries(v).flatMap(([k, x]) => k === 'archivedSessionIds' ? Array.isArray(x) ? x.filter(i => typeof i === 'string') : [] : ids(x, deep + 1));

// Gives the keys of all archived chats. A file is read again only after it changed. A file that cannot be read changes nothing.
export function makeArchive({ deepseek, claude = claudeStores, now = Date.now } = {}) {
  const known = new Map(); let at = 0, apps = new Set();
  const seen = (file, read) => { let info; try { info = statSync(file); } catch { known.delete(file); return []; } const old = known.get(file), sign = `${info.mtimeMs}|${info.size}`; if (old?.sign === sign) return old.keys; let keys = old?.keys ?? []; try { keys = read(JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))); } catch { return keys; } known.set(file, { sign, keys }); return keys; };
  return use => {
    const out = new Set(use.deepseek && deepseek ? seen(deepseek, v => ids(v).map(i => `d-${i.replace(/^session-/, '')}`)) : []); if (!use.claude) return out;
    if (!at || now() - at > 10e3 || now() < at) {
      at = now(); apps = new Set(); const files = [], walk = (d, n) => { for (const e of list(d)) { const p = join(d, e.name); if (e.isDirectory()) { if (n) walk(p, n - 1); } else if (/^local_.*\.json$/.test(e.name) && files.length < 5000) files.push(p); } }; for (const d of typeof claude === 'function' ? claude() : claude) walk(d, 3);
      for (const f of files) for (const k of seen(f, v => v?.isArchived === true && typeof v.cliSessionId === 'string' ? [`c-${v.cliSessionId}`] : [])) apps.add(k);
    }
    for (const k of apps) out.add(k); return out;
  };
}
export const workspaceFile = sessions => join(dirname(sessions), 'storages', 'workspace.json');
