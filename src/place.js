// Where the notes folder is. DeepSeek's plugin and Claude's connector read the same small file.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const home = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'tidemind');
export const readPlace = (dir = home()) => { try { const v = JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8')); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
export function writePlace(change, dir = home()) { const next = { ...readPlace(dir), ...change }, f = join(dir, 'settings.json'); mkdirSync(dir, { recursive: true }); writeFileSync(f + '.tmp', JSON.stringify(next, null, 2)); renameSync(f + '.tmp', f); return next; }
