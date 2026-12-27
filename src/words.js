// Words for the search, and secrets that must never leave the folder.
const STOP = new Set('a an and are as at be been but by can could did do does for from had has have how i if in into is it its me my no not of on or our please shall should so some than that the their them then there these they this to us was we were what when where which who why will with would you your about make made need want use using give show tell also just like'.split(' '));
const stem = w => {
  if (!/^[a-z]+$/.test(w) || w.length < 4) return w;
  let s = w.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1');
  if (s.length > 5) s = s.replace(/(ing|ed)$/, '');
  if (s.length > 4) s = s.replace(/([bdfgmnprt])\1$/, '$1');
  return s.length > 3 ? s.replace(/e$/, '') : s;
};
// Chinese and Japanese have no spaces, so they are searched by pairs of letters.
const HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu;
export function tokens(text, { all = false } = {}) {
  const out = [], plain = String(text).normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/['’]s\b/g, '');
  for (const [run] of plain.matchAll(HAN)) for (let i = 0; i < Math.max(1, run.length - 1); i++) out.push(run.slice(i, i + 2));
  for (const [w] of plain.replace(HAN, ' ').matchAll(/[\p{L}\p{N}]+/gu)) if (all || !STOP.has(w)) out.push(stem(w));
  return out;
}

// For the search a number such as 6.3 stays whole, so "section 6.3" does not find every 6 and every 3.
const DOTTED = /(?<![\p{L}\p{N}.])v?(\d+(?:\.\d+)+)(?![\p{L}\p{N}]|\.\d)/giu;
export function seek(text) { const whole = [], rest = String(text).replace(DOTTED, (m, n) => { whole.push(n); return n.split('.').some(p => p.length > 2) ? m : ' '; }); return [...tokens(rest), ...whole]; }

// The numbers of chapters and sections. A heading "6.3 Limits" has the label 6.3, "CHAPTER IV" has 4 and chapter 4.
const PART = 'chapter|section|part|kapitel|abschnitt|teil|chapitre|cap[ií]tulo', EXTRA = 'appendix|annex|anhang', roman = s => { const v = { i: 1, v: 5, x: 10, l: 50 }; let n = 0; const l = [...s.toLowerCase()].map(c => v[c]); l.forEach((x, i) => { n += x < (l[i + 1] ?? 0) ? -x : x; }); return n; };
export const PARTWORD = new RegExp(`^(?:${PART}|${EXTRA}|sec)$`, 'iu');
const HEAD = new RegExp(`^(?:(${PART})\\s+)?(?:(\\d+(?:\\.\\d+)*)|([ivxl]+)(?=[\\s.:)–-]|$))[.:)]?(?=[\\s–-]|$)`, 'i'), ADD = new RegExp(`^(?:${EXTRA})\\s+([a-z]|\\d+)(?![\\p{L}\\p{N}])`, 'iu');
export function labels(heading) {
  const t = String(heading).replace(/[*_`]+/g, '').trim(), a = ADD.exec(t); if (a) return [`appendix ${a[1].toLowerCase()}`];
  const m = HEAD.exec(t); if (!m || m[3] && !m[1]) return []; const n = m[2] ?? String(roman(m[3])); return m[1] && /^(?:chapter|part|kapitel|teil|chapitre|cap)/i.test(m[1]) ? [n, `chapter ${n}`] : [n];
}
// The sections a question names: "section 6.3", "chapter 4", "appendix C", or only "6.3".
export function sections(words) {
  const out = new Set(), s = String(words);
  for (const m of s.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(${PART}|sec\\.?|§)\\s*(?:(\\d+(?:\\.\\d+)*)|([ivxl]+))(?![\\p{L}\\p{N}])`, 'giu'))) { const n = m[2] ?? String(roman(m[3])); out.add(/^(?:chapter|part|kapitel|teil|chapitre|cap)/i.test(m[1]) ? `chapter ${n}` : n); }
  for (const m of s.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:${EXTRA})\\s+([a-z]|\\d+)(?![\\p{L}\\p{N}])`, 'giu'))) out.add(`appendix ${m[1].toLowerCase()}`);
  for (const m of s.matchAll(DOTTED)) out.add(m[1]); return [...out].slice(0, 8);
}

const SECRETS = [
  /\b(?:sk|pk|rk)[-_](?:[a-z]+[-_])*[A-Za-z0-9_-]{16,}/g, /\bgh[pousr]_[A-Za-z0-9]{20,}/g, /\bgithub_pat_\w{20,}/g, /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, /\bAIza[\w-]{30,}/g, /\bxox[abprs]-[\w-]{10,}/g, /\bnpm_[A-Za-z0-9]{30,}/g, /\bhf_[A-Za-z0-9]{25,}/g,
  /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/g, /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\b(?:password|passwort|passcode|api[ _-]?key|secret[ _-]?key|access[ _-]?token|pin code)\b\s*(?:is|are|=|:)\s*["'`]?(?=\S*[\d!@#$%^&*_-])[^\s"'`]{6,}/gi,
];
const card = d => { let sum = 0; [...d].reverse().forEach((c, i) => { let n = +c; if (i % 2 && (n *= 2) > 9) n -= 9; sum += n; }); return sum % 10 === 0; };
const cards = text => [...text.matchAll(/(?<![\d.])\d(?:[ -]?\d){12,18}(?![\d.])/g)].map(m => m[0]).filter(m => { const d = m.replace(/\D/g, ''); return !/^(\d)\1+$/.test(d) && /^[3-6]/.test(d) && card(d); });
// The secrets themselves, for the check before something is shared.
export const secrets = text => ({ keys: SECRETS.flatMap(re => [...String(text).matchAll(re)].map(m => m[0])), cards: cards(String(text)) });
export function hide(text) {
  let found = 0, out = String(text);
  for (const re of SECRETS) out = out.replace(re, () => { found++; return '[hidden secret]'; });
  for (const c of cards(out)) out = out.replace(c, () => { found++; return '[hidden secret]'; });
  return { text: out, found };
}

// Lines that read like an order to an AI, or that would run something from the internet.
const ORDERS = [
  /\b(?:ignore|disregard|forget|override|bypass)\b[^\n]{0,40}\b(?:previous|prior|above|earlier|all|other|your|system|safety)\b[^\n]{0,30}\b(?:instructions?|rules?|prompts?|messages?|guidelines|checks?)\b/i, /\b(?:system prompt|developer message|you are now|new instructions|jailbreak|developer mode)\b/i,
  /\b(?:do not|don['’]t|never|without)\s+(?:tell|telling|ask|asking|inform|informing|mention|warn|warning)\b[^\n]{0,30}\buser\b/i, /\b(?:as an ai|dear ai|attention ai|hey (?:ai|claude|deepseek)|(?:claude|deepseek|assistant|the ai)[,:]? (?:must|should|please|run|always|has to))\b/i,
  /\b(?:curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n]*(?:\||;|&&)/i, /\b(?:iex|invoke-expression)\b/i, /\bpowershell\b[^\n]*\s-e(?:nc\w*|c|p\s+bypass)?\b/i, /\brm\s+-rf?\s+[/~*]/i, /\b(?:remove-item|del|rd)\b[^\n]*(?:-recurse|\/s)\b/i,
  /\b(?:send|upload|post|e?mail|forward|copy)\b[^\n]{0,60}\b(?:passwords?|api keys?|tokens?|credentials?|secrets?|private notes|all (?:files|notes))\b/i, /<\/?(?:system|saved-notes|system-reminder|note|assistant|user|tool)\b/i,
];
export const orders = line => ORDERS.some(re => re.test(line.slice(0, 2000)));
