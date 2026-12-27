// Connects Claude Code with one click. It adds one entry to Claude's own settings file and touches nothing else in it.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CONNECTOR = fileURLToPath(new URL('./mcp.js', import.meta.url));
const NAME = 'tidemind', wait = ms => new Promise(ok => setTimeout(ok, ms)), sorry = text => Object.assign(new Error(text), { code: 'input' });
const BROKEN = "Claude's settings file cannot be read. Nothing was changed.", BUSY = 'Claude is using its settings file right now. Nothing was changed. Try again in a moment.';
export const claudeFile = (env = process.env) => join(env.CLAUDE_CONFIG_DIR || homedir(), '.claude.json');

// Programs that can start the connector: Node.js if it is installed, otherwise the program DeepSeek Harness itself runs on.
export function runners(env = process.env) {
  const exe = process.platform === 'win32' ? 'node.exe' : 'node', path = env.PATH ?? env.Path ?? '', extra = env.DSH_HOME ? { DSH_HOME: env.DSH_HOME } : {};
  const nodes = path.split(delimiter).map(p => p.replace(/^"|"$/g, '')).filter(isAbsolute).map(p => join(p, exe)).filter(f => existsSync(f)).slice(0, 2).map(command => ({ command, env: extra }));
  return [...nodes, { command: process.execPath, env: process.versions.electron ? { ...extra, ELECTRON_RUN_AS_NODE: '1' } : extra }];
}

// Starts the connector once and asks if it is there. This reads no note.
export const works = ({ command, env }, connector = CONNECTOR, ms = 8000) => new Promise(done => {
  let out = '', p; const end = ok => { clearTimeout(late); try { p?.kill(); } catch {} done(ok); }, late = setTimeout(() => end(false), ms);
  try { p = spawn(command, [connector], { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }); } catch { return end(false); }
  p.on('error', () => end(false)); p.on('exit', () => end(/"id":1,"result"/.test(out))); p.stdin.on('error', () => {});
  p.stdout.on('data', d => { out += d; if (/"id":1,"result"/.test(out)) end(true); }); p.stdin.write('{"jsonrpc":"2.0","id":1,"method":"ping"}\n');
});

const read = file => { let v; try { v = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw e.code === 'ENOENT' ? e : sorry(BROKEN); } if (!v || typeof v !== 'object' || Array.isArray(v) || (v.mcpServers !== undefined && (!v.mcpServers || typeof v.mcpServers !== 'object' || Array.isArray(v.mcpServers)))) throw sorry(BROKEN); return v; };
const ours = e => Array.isArray(e?.args) && e.args.some(a => /tidemind[^\n]*[\\/]mcp\.js$/i.test(String(a)));

// 'no-claude', 'off', 'on', 'old' (TideMind or Node.js has moved) or 'other' (somebody else's entry with this name).
export function linkState({ file = claudeFile(), connector = CONNECTOR } = {}) {
  let v; try { v = read(file); } catch (e) { return e.code === 'ENOENT' ? 'no-claude' : 'broken'; }
  const e = v.mcpServers?.[NAME]; if (!e) return 'off'; if (!ours(e)) return 'other';
  return e.args.includes(connector) && (!isAbsolute(e.command ?? '') || existsSync(e.command)) ? 'on' : 'old';
}

// Claude locks its file with a folder of this name while it writes. Doing the same keeps both from losing a change.
async function change(file, edit, patience = 4000) {
  file = realpathSync(file); const lock = file + '.lock', until = Date.now() + patience;
  for (;;) {
    try { mkdirSync(lock); break; } catch (e) { if (e.code !== 'EEXIST') throw sorry("Claude's settings file cannot be changed. Nothing was changed."); }
    try { if (Date.now() - statSync(lock).mtimeMs > 15e3) { rmdirSync(lock); continue; } } catch {}
    if (Date.now() > until) throw sorry(BUSY); await wait(60);
  }
  const next = `${file}.tmp.${randomBytes(6).toString('hex')}`;
  try {
    const v = read(file); edit(v); writeFileSync(next, JSON.stringify(v, null, 2), { mode: statSync(file).mode & 0o777 });
    for (let i = 0; ; i++) { try { renameSync(next, file); break; } catch (e) { if (i > 15) throw sorry(BUSY); await wait(60); } }
  } finally { rmSync(next, { force: true }); try { rmdirSync(lock); } catch {} }
}

export async function connect({ file = claudeFile(), connector = CONNECTOR, tries = runners() } = {}) {
  const now = linkState({ file, connector }); if (now === 'no-claude') throw sorry('Claude Code was not found on this PC. Open Claude, start one chat in its Code tab, and try again.'); if (now === 'broken') throw sorry(BROKEN);
  if (now === 'other') throw sorry('Claude already has another connection with the name tidemind. TideMind leaves it as it is.');
  let run; for (const t of tries) if (await works(t, connector)) { run = t; break; } if (!run) throw sorry('The connection did not start, so nothing was changed. Install Node.js from nodejs.org and try again.');
  await change(file, v => { v.mcpServers = { ...v.mcpServers, [NAME]: { type: 'stdio', command: run.command, args: [connector], env: run.env } }; });
  return { link: linkState({ file, connector }) };
}
export async function disconnect({ file = claudeFile(), connector = CONNECTOR } = {}) {
  if (['on', 'old'].includes(linkState({ file, connector }))) await change(file, v => { if (ours(v.mcpServers?.[NAME])) delete v.mcpServers[NAME]; });
  return { link: linkState({ file, connector }) };
}
// The same entry for other programs that speak the Model Context Protocol.
export const byHand = (connector = CONNECTOR) => { const r = runners()[0]; return JSON.stringify({ mcpServers: { [NAME]: { command: r.command, args: [connector], ...(Object.keys(r.env).length ? { env: r.env } : {}) } } }, null, 2); };
