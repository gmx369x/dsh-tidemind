// Finds private details before notes are shared. Everything runs on this PC. It finds patterns, so the user still has to read the notes.
import { createHash } from 'node:crypto';
import { secrets } from './words.js';

// What each kind is called, what stands there instead, and whether it is hidden at first. A key or a card number is always hidden.
export const KINDS = {
  key: { name: 'Password or key', put: '(key removed)', always: true }, card: { name: 'Card number', put: '(card number removed)', always: true },
  own: { name: 'Your words', put: '(removed)' }, person: { name: 'Name of a person', put: '(name removed)' }, handle: { name: 'Account name', put: '(account removed)' }, email: { name: 'Email address', put: '(email removed)' }, phone: { name: 'Phone number', put: '(phone number removed)' }, address: { name: 'Address', put: '(address removed)' },
  id: { name: 'Number of a document or account', put: '(number removed)' }, birth: { name: 'Date of birth', put: '(date removed)' }, place: { name: 'Position on the map', put: '(place removed)' }, link: { name: 'Private link', put: '(link removed)' }, net: { name: 'Address of a computer', put: '(computer removed)' },
  folder: { name: 'Folder on your PC', put: '(folder removed)' }, note: { name: 'Hidden comment', put: '' }, out: { name: 'Note that is not in the file', put: '(another note)' }, look: { name: 'Maybe too personal', put: '(sentence removed)', keep: true },
};
export const idOf = (kind, value) => createHash('sha256').update(`${kind}|${value}`).digest('hex').slice(0, 16);
// Digits of Urdu, Arabic and Hindi as normal ones. Every letter keeps its place.
const digits = s => s.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]/g, c => String(c.charCodeAt(0) - (c < '\u06f0' ? 0x660 : c < '\u0966' ? 0x6f0 : 0x966)));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const iban = s => { const v = s.replace(/\s/g, '').toUpperCase(); if (v.length < 15 || v.length > 34) return false; let r = 0; for (const c of (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55)) r = (r * 10 + +c) % 97; return r === 1; };
const NAME = "\\p{Lu}[\\p{L}'’-]+(?:[ \\t]+(?:(?:bin|ibn|al|de|van|von|ur|ul)[ \\t]+)?\\p{Lu}[\\p{L}'’-]+){0,3}", MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*', DATE = `(?:\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4}|\\d{4}-\\d\\d-\\d\\d|\\d{1,2}(?:st|nd|rd|th)? ${MONTH},? \\d{4}|${MONTH} \\d{1,2},? \\d{4})`;
const FULL = /(?<![\p{L}@.])\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+){1,3}/gu, NOTNAME = /^(?:Customer|Customers|Team|Friends?|Sir|Madam|Everyone|There|Bank|Shop|Garden|Call|Ask|Mail|Email|Phone|Contact|Tell|Write|Visit|Tel|Mobile|WhatsApp|Fax|The|This|That|These|Those|My|Our|Your|His|Her|It|Its|He|She|We|You|They|If|When|And|But|Or|Not|No|Yes|New|Old|All|Any|Some|Here|There|See|Use|Open|Read|Do|To|For|From|With|In|On|At|By|Is|Are|Was|Please|Note|TideMind|DeepSeek|Claude|Windows|Microsoft|Google|English|Urdu|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)$/;
const KIN = '(?:wife|husband|son|daughter|brother|sister|mother|father|mum|mom|dad|uncle|aunt|cousin|friend|partner|boss|manager|colleague|neighbou?r|doctor|dentist|teacher|lawyer|client|customer|landlord|tenant|tailor|driver|supplier|employee)';
// [kind, pattern, group with the value, a last check]
const RULES = [
  ['key', /\b(?:pin|otp|(?:door|gate|alarm|safe|lock|entry|security) code|code (?:of|for) the (?:door|gate|safe|alarm|lock)|(?:wlan|wi-?fi|network) key)\b(?: code)?\s*(?:is\s+|[:=]\s*)?\d{4,10}\b/gi], ['key', /\b(?:cvv|cvc)\d?\s*(?:is\s+|[:=]\s*)?\d{3,4}\b/gi],
  ['handle', /\b(?:instagram|insta|twitter|telegram|tiktok|snapchat|skype|discord|facebook|linkedin|username|user name|login name)\b\s*(?:is\s+|[:=]\s*)((?:live:)?@?[\w.-]{3,40})/gi, 1, v => !/^(?:string|password|number|text|null|undefined|true|false|required|optional|your|the|and|not|bot|api|\w\.\w+)$/i.test(v)], ['handle', /(?<![\w@.])@[A-Za-z][\w.]{2,30}(?=\s+(?:on|at|in)\s+(?:instagram|twitter|telegram|tiktok|snapchat|x|facebook|threads)\b)/gi],
  ['link', /\bhttps?:\/\/(?:[\w-]+\.)?(?:facebook\.com|instagram\.com|linkedin\.com\/in|tiktok\.com|twitter\.com|x\.com|snapchat\.com)\/[^\s"'<>)\]]+/gi],
  ['link', /\bhttps?:\/\/[^\s/@"'<>)]+:[^\s/@"'<>)]+@[^\s"'<>)\]]+/gi], ['link', /\bhttps?:\/\/[^\s"'<>)\]]+[?&#](?:[\w-]*(?:token|key|sig|signature|secret|password|pwd|auth|code|invite))=[^\s"'<>)\]]+/gi],
  ['link', /\bhttps?:\/\/(?:docs\.google\.com|drive\.google\.com|photos\.app\.goo\.gl|maps\.app\.goo\.gl|calendar\.google\.com|1drv\.ms|onedrive\.live\.com|[\w-]+\.sharepoint\.com|(?:www\.)?dropbox\.com|we\.tl|[\w.-]*zoom\.us|meet\.google\.com|teams\.microsoft\.com|chat\.whatsapp\.com|wa\.me|t\.me|discord\.gg)\/[^\s"'<>)\]]+/gi],
  ['email', /[\p{L}\d][\p{L}\d._%+-]*@[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}/gu, 0, v => !/\.(?:png|jpe?g|gif|svg|webp|js|css)$/i.test(v)], ['email', /[\w.+-]+\s?[[({]\s?at\s?[\])}]\s?[\w-]+\s?[[({]\s?dot\s?[\])}]\s?\w{2,}/gi],
  ['id', /\b[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){2,7}(?: ?[A-Z\d]{1,4})?\b/g, 0, iban], ['id', /(?<![\d-])\d{5}-\d{7}-\d(?![\d-])/g], ['id', /(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])/g],
  ['id', /\b(?:passport|cnic|nic|nicop|id card|identity card|national id|tax id|ntn|ssn|driving licen[cs]e|licen[cs]e plate|number plate|account|konto|iban|customer|patient|policy|insurance|consumer|reference)(?:nummer| (?:no\.?|number|nr\.?|id))?\s*(?:is\s+|[:=#]\s*)([A-Z]{0,4}[ -]?\d[\dA-Z/-]{4,24})/gi, 1], ['id', /\b(?:passport|account|customer|patient|policy|insurance|consumer|reference|ref|meter|order|konto|kunden)(?:nummer| (?:no\.?|number|nr\.?)) ([A-Z]{0,4}-?\d[\dA-Z/-]{4,24})/gi, 1], ['id', /\b(?:number|licen[cs]e) plate\b[\s:]*(?:is\s+)?([A-Z]{1,4}[ -]\d[\dA-Z-]{2,9})/gi, 1],
  ['birth', new RegExp(`\\b(?:born|date of birth|birth date|dob|birthday)\\b[^\\n.;]{0,16}?(${DATE})`, 'gi'), 1], ['place', /(?<![\d.])-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g],
  ['net', /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g, 0, (v, before) => v.split('.').every(p => +p < 256) && !/^(?:127\.|0\.|255\.)/.test(v) && !/(?:\bv|version|release)\s*$/i.test(before)], ['net', /\b(?:[\da-f]{2}[:-]){5}[\da-f]{2}\b/gi],
  ['folder', /(?:file:\/{2,3})?\b[A-Z]:[\\/]+(?:Users|Benutzer|Documents and Settings)[\\/]+(?:[^\\/\n"'`<>|:*?]{1,60}(?=[\\/])|[^\s\\/"'`<>|:*?,;)]+)(?:[\\/][^\\/\n"'`<>|:*?\s]*(?:(?: [^\\/\n"'`<>|:*?\s]+)*(?=[\\/]))?)*/gi], ['folder', /(?<![\w/.])\/(?:home|Users)\/[\w.-]+(?:\/[^\s"'`<>)]*)?/g],
  ['address', /\b(?:home address|postal address|shipping address|address|anschrift|lives? at|i live in)\s*(?::|is\b|(?<=at|in))[ \t*]*([^\n]{6,120})/gi, 1, (v, before) => /^[\p{Lu}\p{Lo}\d]/u.test(v) && !/[`{}[\]|]|:\/\/|^\d+\.\d/.test(v) && (/\d/.test(v) || /:[ \t*]*$/.test(before))], ['address', /\b(?:house|flat|apartment|apt|plot|suite)\s*(?:no\.?|number|#)?\s*[A-Z]?-?\d+[A-Z]?(?:\/\d+)?[^\n;|]{0,40}?\b(?:street|st|road|rd|block|sector|lane|phase|colony|town|avenue|gali|mohalla|scheme)\b[^\n.;|]{0,60}/gi],
  ['address', /\b\d{1,5}[A-Z]?,?\s+(?:\p{Lu}[\p{L}'-]+\s+){1,3}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Drive|Boulevard|Blvd|Colony|Close|Court|Square)\b\.?[^\n.;|]{0,50}/gu],
  ['person', new RegExp(`\\b(?:Mr|Mrs|Ms|Miss|Mister|Dr|Prof|Sir|Madam|Engr|Haji|Hafiz|Maulana)\\.?[ \\t]+(${NAME})`, 'gu'), 1], ['person', new RegExp(`\\b(?:[Mm]y|[Oo]ur)[ \\t]+(?:late[ \\t]+|older[ \\t]+|younger[ \\t]+|best[ \\t]+)?${KIN}s?,?[ \\t]+(?:is[ \\t]+)?(?:called[ \\t]+|named[ \\t]+)?(${NAME})`, 'gu'), 1],
  ['person', new RegExp(`(?:^|\\n)[ \\t>*-]*\\**(?:[Nn]ame|[Cc]ontact(?: person)?|[Oo]wner|[Cc]ustomer|[Cc]lient|[Pp]atient|[Tt]enant|[Ll]andlord|[Aa]uthor|[Ss]igned(?: by)?|[Aa]ttention|[Aa]ttn|[Rr]egards|[Pp]hoto of)\\**[ \\t]*[:,][ \\t*]*(${NAME})`, 'gu'), 1], ['person', new RegExp(`\\b(?:[Mm]y name is|I am called|[Cc]all me|[Ss]igned by|[Ww]ritten by)[ \\t]+(${NAME})`, 'gu'), 1],
  ['person', new RegExp(`(${NAME})[ \\t]*\\((?:my[ \\t]+|our[ \\t]+)?${KIN}\\)`, 'gu'), 1], ['person', new RegExp(`\\b(?:Dear|Hi|Hello|Salam|Hey)[ \\t]+(${NAME})(?=[ \\t]*(?:[,!:\\n]|$))`, 'gu'), 1], ['person', new RegExp(`\\b(?:[Rr]egards|[Bb]est wishes|[Ss]incerely|[Yy]ours|[Tt]hanks|[Cc]heers)[,.]?\\s+(${NAME})[ \\t]*(?=\\n|$)`, 'gu'), 1],
  ['person', /(?:میرا نام|نام\s*:)\s*([\p{Script=Arabic}\p{M}]+(?: [\p{Script=Arabic}\p{M}]+){0,3}?)(?=\s+ہے|\s*[\n۔،,]|\s*$)/gu, 1],
];
// Sentences about money, health or the law of somebody.
const PERSONAL = /\b(?:my|our|his|her|i|we)\b.{0,60}\b(?:salary|income|earns?|debts?|loan|mortgage|diagnos\w+|illness|disease|medicine|surgery|pregnan\w+|miscarriage|depress\w+|therapy|divorc\w+|affair|arrest\w*|criminal|lawsuit|religion|vote[ds]?)\b/i;
// Phone numbers look like many other numbers, so a sign is needed: a plus, a zero in front, a word such as "call", or the usual gaps.
function phones(t) {
  const out = []; for (const m of t.matchAll(/(?<![\w.,/#-])(?:\+|\(|00)?\(?\d(?:[\d()/. -]{5,18})\d(?![\w-]|[.,]\d)/g)) {
    const v = m[0], d = v.replace(/\D/g, ''), before = t.slice(Math.max(0, m.index - 28), m.index); if (d.length < 7 || d.length > 15 || /^\d{4}[-./]\d\d?[-./]\d\d?/.test(v) || /^\d\d?[-./]\d\d?[-./]\d{2,4}\b/.test(v) || /^\d+\.\d+$/.test(v) || /^\d{4}\s?-\s?\d{4}$/.test(v) || /^(\d)\1+$/.test(d) || /^\(?\d{1,3}(?:\.\d{1,3}){3}$/.test(v.trim()) || /^(?:\d\d ){5,}\d\d$/.test(v.trim())) continue;
    const sign = /^(?:\+|00|\(\+?\d)/.test(v) && d.length >= 9, zero = /^\(?0\d/.test(v) && d.length >= 9, word = /\b(?:phone|tel|telephone|mobile|cell|call|whatsapp|fax|contact|ring|sms|fon|handy|number is)\b[^\d\n]{0,14}$/i.test(before), gaps = /^\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}$/.test(v); if (sign || zero || word || gaps) out.push({ at: m.index, value: v.trim() });
  } return out;
}
// A long text is read in pieces, so that no pattern can get stuck in it. A very long line is cut with some overlap.
function* pieces(t, most = 1000, over = 160) {
  for (let a = 0; a < t.length;) { let b = Math.min(t.length, a + most); if (b < t.length) { const nl = t.lastIndexOf('\n', b); if (nl > a) b = nl + 1; else { const sp = t.lastIndexOf(' ', b); if (sp > a + most / 2) b = sp; } } yield [a, t.slice(a, b)]; if (b >= t.length) return; a = t[b - 1] === '\n' ? b : b - over; }
}
// Every private detail in a text: [{ kind, value, at }]. Names, words and keys are those that are known already.
export function look(text, { names = [], words = [], keys = [] } = {}) {
  const all = digits(text), out = []; for (const m of all.matchAll(/-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]{0,40}PRIVATE KEY-----|$)/g)) out.push({ kind: 'key', value: text.slice(m.index, m.index + m[0].length).trim(), at: m.index });
  // Comments may go over many lines.
  for (const re of [/<!--[\s\S]*?(?:-->|$)/g, /%%[\s\S]*?%%/g]) for (const m of all.matchAll(re)) out.push({ kind: 'note', value: m[0], at: m.index });
  for (const [from, t] of pieces(all)) out.push(...piece(t, text.slice(from, from + t.length)).map(o => ({ ...o, at: o.at + from })));
  const small = text.toLowerCase(); for (const [kind, list] of [['key', keys], ['own', words], ['person', names]]) for (const w of list) if (w.trim().length > 1 && small.includes(w.trim().split(/\s+/)[0].toLowerCase())) for (const m of text.matchAll(around(w.trim(), kind))) out.push({ kind, value: m[0], at: m.index });
  return best(out);
}
function piece(t, text) {
  const out = [], add = (kind, at, value) => { const v = text.slice(at, at + value.length), l = v.length - v.trimStart().length, s = v.trim(); if (s) out.push({ kind, value: s, at: at + l }); }, s = secrets(t);
  for (const [kind, list] of [['key', s.keys], ['card', s.cards]]) for (const v of new Set(list)) for (let i = t.indexOf(v); i >= 0; i = t.indexOf(v, i + v.length)) add(kind, i, v);
  for (const [kind, re, group = 0, ok] of RULES) for (const m of t.matchAll(re)) { const v = m[group]; if (!v) continue; const at = m.index + (group ? m[0].lastIndexOf(v) : 0); if (ok && !ok(v, t.slice(Math.max(0, at - 12), at)) || kind === 'person' && v.split(/\s+/).some(w => NOTNAME.test(w))) continue; add(kind, at, v); }
  for (const p of phones(t)) add('phone', p.at, p.value); for (const m of t.matchAll(/[^\n.!?]+[.!?]?/g)) if (PERSONAL.test(m[0].slice(0, 1000))) add('look', m.index, m[0]);
  // A full name in the same line as a phone number or an email address.
  const reach = out.filter(o => o.kind === 'phone' || o.kind === 'email').map(o => t.lastIndexOf('\n', o.at) + 1); for (const a of new Set(reach)) { const b = t.indexOf('\n', a), row = t.slice(a, b < 0 ? undefined : b).slice(0, 500); for (const m of row.matchAll(FULL)) { const w = m[0].split(/\s+/), v = w.slice(w.findLastIndex(x => NOTNAME.test(x)) + 1); if (v.length > 1) add('person', a + m.index + m[0].lastIndexOf(v.join(' ')), v.join(' ')); } }
  return out;
}
function best(out) {
  // The longest and most important one wins where two meet.
  const rank = Object.keys(KINDS); out.sort((a, b) => a.at - b.at || rank.indexOf(a.kind) - rank.indexOf(b.kind) || b.value.length - a.value.length); const good = [];
  for (const o of out) { const end = o.at + o.value.length, hit = []; for (let i = good.length - 1; i >= 0 && good.length - i < 40; i--) hit.push(good[i]); const hits = hit.filter(g => g.at < end && o.at < g.at + g.value.length && (g.kind === 'look') === (o.kind === 'look')); if (hits.some(g => g.kind === 'key' || g.kind === 'card' || g.kind === 'own' || g.at <= o.at && g.at + g.value.length >= end)) continue; hits.forEach(g => good.splice(good.indexOf(g), 1)); good.push(o); }
  return good;
}
// A word or name on its own, never inside another word. The gaps between its parts may differ.
// A single name must start with a capital, so that "rose" stays when "Rose" is a person.
const around = (v, kind) => { const one = kind === 'person' && !/\s/.test(v), up = v.toUpperCase(), body = one && up !== v ? `(?:${esc(v)}|${esc(up)})` : v.split(/\s+/).map(esc).join('\\s+'); return new RegExp(`${/^[\p{L}\p{N}]/u.test(v) ? '(?<![\\p{L}\\p{N}])' : ''}${body}${/[\p{L}\p{N}]$/u.test(v) ? '(?![\\p{L}\\p{N}])' : ''}`, one ? 'gu' : 'giu'); };
// Takes the chosen details out, everywhere they stand.
const order = new WeakMap();
export function clean(text, hidden) {
  let list = order.get(hidden); if (list?.n !== hidden.length) { list = hidden.map(h => ({ ...h, first: h.value.split(/\s+/)[0].toLowerCase() })).sort((a, b) => b.value.length - a.value.length); list.n = hidden.length; order.set(hidden, list); }
  let out = text; const small = out.toLowerCase(); for (const h of list) if (small.includes(h.first)) out = h.value.length > 300 ? out.replaceAll(h.value, () => KINDS[h.kind].put) : out.replace(around(h.value, h.kind), () => KINDS[h.kind].put); return out;
}
// Letters that nobody sees: they can carry a hidden message or break a word apart. The joiners Urdu needs stay.
export const visible = s => s.replace(/[\u00ad\u061c\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]|\p{Cc}/gu, c => c === '\n' || c === '\t' ? c : c === '\u2028' || c === '\u2029' ? '\n' : '').replace(/[\u{e0000}-\u{e007f}]/gu, '');
// The names a user goes by, from the notes about them. Parts of a name count too.
export function namesFrom(texts, account = '') {
  const out = new Set(), add = n => { const v = n.trim(); if (v.length < 3) return; out.add(v); for (const p of v.split(/\s+/)) if (p.length > 2 && /^\p{Lu}/u.test(p) && !NOTNAME.test(p)) out.add(p); };
  for (const t of texts) for (const re of [new RegExp(`\\b(?:[Mm]y (?:full )?name is|I am called|[Cc]all me|I am|I'm)[ \\t]+(${NAME})`, 'gu'), new RegExp(`(?:^|\\n)[ \\t>*-]*\\**(?:[Ff]ull )?[Nn]ame\\**[ \\t]*[:=][ \\t*]*(${NAME})`, 'gu')]) for (const m of t.matchAll(re)) if (!m[1].split(/\s+/).some(w => NOTNAME.test(w))) add(m[1]);
  if (account.length > 2 && !/^(?:user|admin|administrator|owner|guest|public|default|home|pc|root|student|office|desktop|laptop|test)\d*$/i.test(account)) add(account); return [...out];
}
