// Reads a web page (.html, or a page saved as one file: .mhtml). Nothing in the page runs and nothing is loaded:
// it is only text. Scripts, menus and text that the page hides are left out.
import { words } from './blocks.js';

const bad = (code, message) => Object.assign(new Error(message), { code: 'file', kind: code });
export const BUILT = 'This page is filled by a script when it opens, so the file itself holds no text. Open it in your browser, press Ctrl+P, choose Save as PDF, and add that file.';

// ---------- from bytes to letters ----------
function decode(b, told) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  if (b.length > 8 && !b[1] && !b[3] && !b[5] && b[0]) return new TextDecoder('utf-16le').decode(b);
  const said = told ?? /<meta[^>]{0,300}charset\s*=\s*["']?\s*([\w:-]+)/i.exec(b.subarray(0, 4096).toString('latin1'))?.[1] ?? /^\s*<\?xml[^>]{0,200}encoding\s*=\s*["']([\w:-]+)/i.exec(b.subarray(0, 300).toString('latin1'))?.[1];
  // Many pages name the wrong set of letters. Real UTF-8 can be recognised for certain.
  let utf; try { utf = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch {} if (utf !== undefined && (!said || /^utf/i.test(said) || /[^\u0000-\u007f]/.test(utf))) return utf;
  try { if (said && !/^utf/i.test(said)) return new TextDecoder(said).decode(b); } catch {} return new TextDecoder(said ? 'utf-8' : 'windows-1252').decode(b);
}
// A page saved as one file is built like an e-mail. The first web page in it is the page itself, and its styles say what is hidden.
function single(b) {
  const all = b.toString('latin1'), top = all.slice(0, 8192), mark = /boundary\s*=\s*(?:"([^"\r\n]{1,200})"|([^\s;]{1,200}))/i.exec(top); if (!mark) return undefined; const cut = '--' + (mark[1] ?? mark[2]), css = []; let text;
  for (let at = all.indexOf(cut); at >= 0;) {
    const next = all.indexOf(cut, at + cut.length), part = all.slice(at + cut.length, next < 0 ? undefined : next), gap = /\r?\n\r?\n/.exec(part.slice(0, 8192)); at = next; if (!gap) continue;
    const head = part.slice(0, gap.index).replace(/\r?\n[ \t]+/g, ' '); const kind = /^content-type:\s*(text\/html|application\/xhtml|text\/css)/im.exec(head)?.[1].toLowerCase(); if (!kind || kind !== 'text/css' && text !== undefined) continue;
    let body = part.slice(gap.index + gap[0].length); const how = /^content-transfer-encoding:\s*([\w-]+)/im.exec(head)?.[1].toLowerCase();
    if (how === 'quoted-printable') body = body.replace(/=[ \t]*\r?\n/g, '').replace(/=([0-9a-f]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)));
    const said = decode(how === 'base64' ? Buffer.from(body, 'base64') : Buffer.from(body, 'latin1'), /^content-type:.*charset\s*=\s*"?([\w:-]+)/im.exec(head)?.[1]); if (kind === 'text/css') css.push(said); else text = said;
  }
  return text === undefined ? undefined : { text, css };
}
// What a file is, by its first letters.
export const isWeb = head => /^\s*(?:\ufeff|\u00ef\u00bb\u00bf)?\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<(?:!doctype\s+html|html|head|body)\b/i.test(head) || isSingle(head);
const isSingle = head => /^(?:[\w-]+:[^\n]*\r?\n(?:[ \t][^\n]*\r?\n)*)+/.test(head) && /^content-type:\s*multipart\/related/im.test(head);

// ---------- names of letters ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", AMP: '&', LT: '<', GT: '>', QUOT: '"', OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š', Yuml: 'Ÿ', fnof: 'ƒ', circ: 'ˆ', tilde: '˜', ensp: ' ', emsp: ' ', thinsp: ' ', hairsp: ' ', numsp: ' ', zwnj: '\u200c', zwj: '\u200d', lrm: '', rlm: '', ndash: '–', mdash: '—', horbar: '―', lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', dagger: '†', Dagger: '‡', bull: '•', hellip: '…', permil: '‰', prime: '′', Prime: '″', lsaquo: '‹', rsaquo: '›', oline: '‾', frasl: '⁄', euro: '€', trade: '™', larr: '←', uarr: '↑', rarr: '→', darr: '↓', harr: '↔', crarr: '↵', lArr: '⇐', uArr: '⇑', rArr: '⇒', dArr: '⇓', hArr: '⇔', forall: '∀', part: '∂', exist: '∃', empty: '∅', nabla: '∇', isin: '∈', notin: '∉', ni: '∋', prod: '∏', sum: '∑', minus: '−', lowast: '∗', radic: '√', prop: '∝', infin: '∞', ang: '∠', and: '∧', or: '∨', cap: '∩', cup: '∪', int: '∫', there4: '∴', sim: '∼', cong: '≅', asymp: '≈', ne: '≠', equiv: '≡', le: '≤', ge: '≥', sub: '⊂', sup: '⊃', nsub: '⊄', sube: '⊆', supe: '⊇', oplus: '⊕', otimes: '⊗', perp: '⊥', sdot: '⋅', loz: '◊', spades: '♠', clubs: '♣', hearts: '♥', diams: '♦', check: '✓', checkmark: '✓', cross: '✗', star: '☆', starf: '★', phone: '☎', numero: '№', nbsp: ' ', shy: '', NewLine: ' ', Tab: ' ', colon: ':', semi: ';', comma: ',', period: '.', excl: '!', quest: '?', num: '#', dollar: '$', percnt: '%', lpar: '(', rpar: ')', ast: '*', plus: '+', equals: '=', commat: '@', lsqb: '[', lbrack: '[', rsqb: ']', rbrack: ']', bsol: '\\', Hat: '^', lowbar: '_', grave: '`', lcub: '{', lbrace: '{', rcub: '}', rbrace: '}', vert: '|', verbar: '|', sol: '/', hyphen: '‐', dash: '‐' };
'iexcl cent pound curren yen brvbar sect uml copy ordf laquo not - reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(' ').forEach((n, i) => { if (n !== '-') ENT[n] = String.fromCharCode(161 + i); });
'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho - Sigma Tau Upsilon Phi Chi Psi Omega'.split(' ').forEach((n, i) => { if (n !== '-') { ENT[n] = String.fromCharCode(913 + i); ENT[n.toLowerCase()] = String.fromCharCode(945 + i); } }); ENT.sigmaf = 'ς';
const OLD = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ', chr = n => n >= 128 && n < 160 ? OLD[n - 128] : n > 0 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : '';
const plain = s => s.includes('&') ? s.replace(/&(?:#x([0-9a-f]{1,8});?|#(\d{1,9});?|([a-z][a-z0-9]{1,30});|(amp|lt|gt|quot|nbsp|copy|reg)(?![a-z0-9=]))/gi, (m, x, d, e, f) => x ? chr(parseInt(x, 16)) : d ? chr(+d) : Object.hasOwn(ENT, e ?? f) ? ENT[e ?? f] : m) : s;

// ---------- from letters to a tree ----------
const set = s => new Set(s.split(' '));
const VOID = set('area base br col embed hr img input link meta param source track wbr'), RAW = set('script style textarea title noscript iframe noembed noframes xmp');
const BLOCK = set('address article aside blockquote body caption center dd details dialog dir div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr html legend li main menu nav ol optgroup option p pre search section summary table tbody td tfoot th thead tr ul');
const CLOSES_P = set('address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre search section summary table ul'), KEEP = set('hidden style class id role aria-hidden href alt colspan rowspan start value type checked open encoding');
const TABLE = set('table tbody thead tfoot tr td th caption'), H = /^h[1-6]$/, DEEP = 400;
export function tree(text) {
  const root = { n: '', a: {}, c: [] }, stack = [root], open = new Map(), facts = { title: undefined, css: [], script: 0 }, xhtml = /^\s*<\?xml/.test(text); let i = 0, over = 0, inSvg = 0;
  const pop = () => { const e = stack.pop(); open.set(e.n, open.get(e.n) - 1); if (e.n === 'svg') inSvg--; };
  // Closes the nearest of these, but never looks out of the box it is in.
  const shut = (names, walls) => { if (!names.some(n => open.get(n) > 0)) return; for (let k = stack.length - 1; k > 0; k--) { const n = stack[k].n; if (names.includes(n)) { while (stack.length > k) pop(); return; } if (walls.includes(n)) return; } };
  const say = s => { if (s) stack.at(-1).c.push(plain(s)); };
  while (i < text.length) {
    const lt = text.indexOf('<', i); if (lt < 0) { say(text.slice(i)); break; } if (lt > i) say(text.slice(i, lt)); const c = text[lt + 1] ?? '';
    if (c === '!' || c === '?') {
      if (text.startsWith('<!--', lt)) { if (text.startsWith('>', lt + 4) || text.startsWith('->', lt + 4)) { i = text.indexOf('>', lt) + 1; continue; } const e = text.indexOf('-->', lt + 4); if (e < 0) break; i = e + 3; continue; }
      if (xhtml && text.startsWith('<![CDATA[', lt)) { const e = text.indexOf(']]>', lt); stack.at(-1).c.push(text.slice(lt + 9, e < 0 ? undefined : e)); if (e < 0) break; i = e + 3; continue; }
      const e = text.indexOf('>', lt); if (e < 0) break; i = e + 1; continue;
    }
    const end = c === '/', from = lt + (end ? 2 : 1); if (!/[a-z]/i.test(text[from] ?? '')) { if (end) { const e = text.indexOf('>', lt); if (e < 0) break; i = e + 1; } else { say('<'); i = lt + 1; } continue; }
    let j = from; while (j < text.length && !/[\s/>]/.test(text[j])) j++; let n = text.slice(from, Math.min(j, from + 40)).toLowerCase(); n = n.slice(n.indexOf(':') + 1) || n; const a = {}; let self = false;
    // The rest of the tag. A ">" inside quotes does not end it.
    for (;;) {
      while (j < text.length && /[\s/]/.test(text[j])) { self = text[j] === '/'; j++; } if (j >= text.length || text[j] === '>') break; self = false;
      const s = j; j++; while (j < text.length && !/[\s/>=]/.test(text[j])) j++; const key = j - s < 20 ? text.slice(s, j).toLowerCase() : ''; let v = '', k = j; while (k < text.length && /\s/.test(text[k])) k++;
      if (text[k] === '=') { j = k + 1; while (j < text.length && /\s/.test(text[j])) j++; const q = text[j]; if (q === '"' || q === "'") { const e = text.indexOf(q, j + 1); v = text.slice(j + 1, e < 0 ? undefined : e); j = e < 0 ? text.length : e + 1; } else { const s2 = j; while (j < text.length && !/[\s>]/.test(text[j])) j++; v = text.slice(s2, j); } }
      if (KEEP.has(key) && !Object.hasOwn(a, key)) a[key] = plain(v.slice(0, 4000));
    }
    if (j >= text.length) break; i = j + 1;
    if (end) {
      if (over && !VOID.has(n)) { over--; continue; } if (!(open.get(n) > 0)) continue;
      for (let k = stack.length - 1; k > 0; k--) { const m = stack[k].n; if (m === n) { while (stack.length > k) pop(); break; } if (!BLOCK.has(n) && BLOCK.has(m) || !TABLE.has(n) && TABLE.has(m)) break; }
      continue;
    }
    if (RAW.has(n) && !(xhtml && self)) {
      const re = new RegExp(`</${n}(?=[\\s/>])`, 'gi'); re.lastIndex = i; const e = re.exec(text), body = text.slice(i, e ? e.index : undefined);
      if (n === 'title' && !inSvg) facts.title ??= plain(body).replace(/\s+/g, ' ').trim(); if (n === 'style') facts.css.push(body); if (n === 'script' && !/json|template/i.test(a.type ?? '')) facts.script += body.length || 3000;
      if (!e) break; const g = text.indexOf('>', e.index); if (g < 0) break; i = g + 1; continue;
    }
    if (CLOSES_P.has(n)) shut(['p'], ['table', 'td', 'th', 'caption', 'button']); if (H.test(n) && H.test(stack.at(-1).n)) pop();
    if (n === 'li') shut(['li'], ['ul', 'ol', 'menu', 'table']); else if (n === 'dt' || n === 'dd') shut(['dt', 'dd'], ['dl', 'table']); else if (n === 'td' || n === 'th') shut(['td', 'th', 'caption'], ['tr', 'table']); else if (n === 'tr') { shut(['tr'], ['table']); shut(['caption'], ['table']); } else if (n === 'tbody' || n === 'thead' || n === 'tfoot') { shut(['tbody', 'thead', 'tfoot'], ['table']); shut(['caption'], ['table']); }
    const e = { n, a, c: [] }; stack.at(-1).c.push(e); if (VOID.has(n) || self && (xhtml || inSvg)) continue; if (stack.length > DEEP) { over++; continue; } stack.push(e); open.set(n, (open.get(n) ?? 0) + 1); if (n === 'svg') inSvg++;
  }
  return { root, ...facts };
}

// ---------- what the page hides ----------
const HIDES = /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse)|opacity\s*:\s*0*(?:\.0+)?%?\s*(?:!|;|$)|font-size\s*:\s*(?:0+(?:\.0+)?(?:px|pt|em|rem|%)?|0*(?:\.\d+|1)(?:px|pt))\s*(?:!|;|$)|(?:left|top|right|text-indent|margin-left)\s*:\s*-\d{3,}|color\s*:\s*transparent|mso-hide\s*:\s*all|content-visibility\s*:\s*hidden)/i, SHOWS = /(?:^|;)\s*(?:display\s*:\s*(?!none)\w|visibility\s*:\s*visible|opacity\s*:\s*(?:1|0*\.[1-9]))/i;
function hider(css) {
  const by = new Map(), reveal = new Set(); let n = 0;
  for (const raw of css) {
    const text = raw.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, ' '); let depth = 0, at = 0, head = '', skip = 0;
    for (const m of text.matchAll(/[{}]/g)) {
      const s = text.slice(at, m.index); at = m.index + 1;
      if (m[0] === '{') { depth++; if (depth === 1 || !skip) { head = s.split(';').at(-1).trim(); if (head.startsWith('@') && !skip) { if (!/^@(?:media\s+(?:only\s+)?(?:screen|all)\s*$|layer|supports)/i.test(head)) skip = depth; head = ''; } } continue; }
      if (!skip && head && n < 20000) { const hide = HIDES.test(s), show = !hide && SHOWS.test(s); if (hide || show) for (const one of head.split(',')) { const sel = one.trim(), last = sel.split(/[\s>+~]+/).at(-1) ?? ''; if (show && (sel !== last || /[.#[:].*[.#[:]/.test(last))) for (const x of last.matchAll(/[.#][\w-]+/g)) reveal.add(x[0]);
        const r = /^([a-z][a-z0-9]*|\*)?((?:[.#][\w-]+)*)$/i.exec(sel); if (!r || !sel) continue; const parts = r[2].match(/[.#][\w-]+/g) ?? [], tag = r[1]?.toLowerCase(), key = parts[0] ?? tag; if (key === '*') continue; if (!by.has(key)) by.set(key, []); by.get(key).push({ tag, parts, hide, w: parts.reduce((w, p) => w + (p[0] === '#' ? 100 : 10), tag ? 1 : 0), n: n++ }); } }
      head = ''; if (skip === depth) skip = 0; depth = Math.max(0, depth - 1);
    }
  }
  return e => {
    if ('hidden' in e.a || e.a['aria-hidden'] === 'true') return true; if (e.a.style) { if (HIDES.test(e.a.style)) return true; if (SHOWS.test(e.a.style)) return false; } if (!by.size) return false;
    const own = [...(e.a.class ?? '').split(/\s+/).filter(Boolean).slice(0, 60).map(c => '.' + c), ...(e.a.id ? ['#' + e.a.id] : [])]; let best;
    for (const k of [...own, e.n]) for (const r of by.get(k) ?? []) if ((!r.tag || r.tag === '*' || r.tag === e.n) && r.parts.every(p => own.includes(p)) && (!best || r.w > best.w || r.w === best.w && r.n > best.n)) best = r;
    // Tabs and parts that open with a click are hidden at first, but they belong to the page.
    return !!best?.hide && !best.parts.some(p => reveal.has(p));
  };
}

// ---------- from the tree to a document ----------
const SKIP = set('head template svg canvas video audio object embed select datalist map base link meta param source track col colgroup rp rt'), EDGE = set('header footer aside'), ROLE = { navigation: 'nav', search: 'nav', menu: 'nav', menubar: 'nav', banner: 'header', contentinfo: 'footer', complementary: 'aside' };
export function readWeb(buffer) {
  const one = isSingle(buffer.subarray(0, 8192).toString('latin1')), whole = one ? single(buffer) : { text: decode(buffer), css: [] }, text = whole?.text; if (text === undefined || /\u0000/.test(text.slice(0, 2000))) throw bad('broken', 'This web page could not be read. Open it in your browser, press Ctrl+P, choose Save as PDF, and add that file.');
  const { root, title, css, script } = tree(text), hidden = hider([...whole.css, ...css]), seen = { pictures: 0, hidden: 0, around: 0 };
  const size = e => e.size ??= e.c.reduce((n, c) => n + (typeof c === 'string' ? c.replace(/\s+/g, '').length : SKIP.has(c.n) ? 0 : size(c)), 0), linked = e => e.linked ??= e.n === 'a' || e.n === 'button' ? size(e) : e.c.reduce((n, c) => n + (typeof c === 'string' ? 0 : linked(c)), 0);
  const some = (e, f) => e.c.some(c => typeof c !== 'string' && (f(c) || c.n !== 'table' && some(c, f)));
  let links = 0; { const go = e => { for (const c of e.c) if (typeof c !== 'string' && !SKIP.has(c.n) && kindOf(c) !== 'nav') { if (c.n === 'a' && /^https?:/i.test(c.a.href ?? '')) links++; go(c); } }; go(root); }
  function kindOf(e) { return ROLE[e.a.role] ?? e.n; }
  const flat = list => list.map(b => b.k === 'table' ? b.rows.map(r => r.filter(Boolean).join(', ')).join('\n') : b.k === 'li' ? `${/^\d/.test(b.m) ? b.m : '•'} ${b.t}` : b.t).filter(Boolean).join('\n');
  function read(box, at = {}) {
    const out = []; let line = '', mark = at.mark, late = [];
    const put = (k, more = {}) => { const t = line.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim(); line = ''; if (t && t !== '~~~~') { if (mark && k === 'p') out.push({ k: 'li', ...mark, t }); else out.push({ k, ...more, t: mark && k === 'h' && /^\d/.test(mark.m) ? `${mark.m} ${t}` : t }); mark = undefined; } out.push(...late); late = []; };
    const deeper = (e, more) => { put('p'); out.push(...read(e, { ...at, mark: undefined, ...more })); };
    const go = e => { for (const c of e.c) {
      if (typeof c === 'string') { line += c.replace(/[ \t\r\n\f]+/g, ' '); continue; } const n = c.n; if (SKIP.has(n)) { if (n === 'svg' && size(c) > 20 || n === 'canvas') seen.pictures++; continue; }
      if (hidden(c) || n === 'dialog' && !('open' in c.a)) { seen.hidden += size(c); continue; }
      const kind = kindOf(c); if (kind === 'nav' || EDGE.has(kind) && !at.main && size(c) && linked(c) > size(c) / 2) { seen.around += size(c); continue; }
      switch (n) {
        case 'br': line += '\n'; break; case 'wbr': break; case 'hr': put('p'); break;
        case 'img': { const t = (c.a.alt ?? '').replace(/\s+/g, ' ').trim(); if (c.a.alt === '') break; seen.pictures++; if (t.length > 2 && !/^[\w-]+\.\w{3,4}$/.test(t)) late.push({ k: 'note', t: `Picture: ${t.slice(0, 300)}` }); break; }
        case 'input': if (c.a.type?.toLowerCase() === 'checkbox') line += 'checked' in c.a ? '☑ ' : '☐ '; break;
        case 'button': if (at.head || at.fold || size(c) > 30) go(c); break;
        case 'a': { const was = line.length; go(c); const said = line.slice(was).trim(), to = (c.a.href ?? '').trim(); if (links <= 40 && /^https?:/i.test(to) && to.length <= 300 && said && !said.includes(to.replace(/^https?:\/\/|\/$/g, ''))) line = line.trimEnd() + ` (${to})`; break; }
        case 'del': case 's': case 'strike': { const was = line; line = ''; go(c); const t = line.trim(); line = was + (t ? line.replace(t, () => `~~${t}~~`) : line); break; }
        // 10 with a small 6 above it is not 106.
        case 'sup': { const was = line; line = ''; go(c); const t = line.trim(); line = was + (/^[-+−]?[\w]{1,6}$/.test(t) && /[\p{L}\p{N})]$/u.test(was) && !/^(st|nd|rd|th|er|e|re|tm|sm)$/i.test(t) ? `^${t}` : t); break; }
        case 'q': line += '“'; go(c); line += '”'; break;
        case 'math': { let tex; const look = e => { for (const x of e.c) if (typeof x !== 'string') { if (x.n === 'annotation' && /tex/i.test(x.a.encoding ?? '')) tex ??= x.c.filter(y => typeof y === 'string').join('').trim(); else look(x); } }; look(c); line += tex ? ` ${tex} ` : ''; if (!tex) go(c); break; } case 'annotation': case 'annotation-xml': break;
        case 'pre': { put('p'); let t = ''; const take = e => { for (const x of e.c) if (typeof x === 'string') t += x; else if (x.n === 'br') t += '\n'; else if (!SKIP.has(x.n) && x.n !== 'button' && !hidden(x)) { take(x); if (BLOCK.has(x.n) && !t.endsWith('\n')) t += '\n'; } }; take(c); t = t.replace(/\r\n?/g, '\n').replace(/^\n/, '').trimEnd(); if (t.trim()) out.push({ k: at.cell ? 'p' : 'code', t }); mark = undefined; break; }
        case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': { put('p'); const was = at; at = { ...at, head: true }; go(c); at = was; line = line.replace(/\s*[¶#]\s*$/, ''); put(at.cell ? 'p' : 'h', { n: +n[1] }); break; }
        case 'summary': { put('p'); const was = at; at = { ...at, fold: true }; go(c); at = was; put('p'); break; }
        case 'ul': case 'ol': case 'menu': case 'dir': {
          put('p'); const d = Math.min(5, at.deep ?? 0); let k = n === 'ol' ? (parseInt(c.a.start, 10) || (c.a.start === '0' ? 0 : 1)) : 0;
          for (const x of c.c) { if (typeof x === 'string') { if (x.trim()) out.push({ k: 'p', t: x }); continue; } if (SKIP.has(x.n)) continue; if (hidden(x)) { seen.hidden += size(x); if (n === 'ol' && x.n === 'li') k++; continue; } if (x.n !== 'li') { out.push(...read({ c: [x] }, { ...at, mark: undefined, deep: ['ul', 'ol'].includes(x.n) ? d + 1 : d })); continue; } if (n === 'ol' && /^-?\d{1,9}$/.test(x.a.value ?? '')) k = +x.a.value; out.push(...read(x, { ...at, deep: d + 1, mark: { d, m: n === 'ol' && k >= 0 ? `${k}.` : '-' } })); k++; }
          break;
        }
        case 'li': deeper(c, { deep: (at.deep ?? 0) + 1, mark: { d: 0, m: '-' } }); break;
        case 'dd': deeper(c, { mark: { d: Math.min(5, at.deep ?? 0), m: '-' } }); break;
        case 'table': put('p'); out.push(...grid(c, at)); mark = undefined; break;
        case 'main': case 'article': deeper(c, { main: true }); break;
        default: if (kind === 'main') deeper(c, { main: true }); else if (BLOCK.has(n)) { put('p'); go(c); put('p'); } else go(c);
      }
    } };
    go(box); put('p'); return out;
  }
  const rowsOf = t => t.c.flatMap(c => typeof c === 'string' ? [] : c.n === 'tr' ? hidden(c) ? (seen.hidden += size(c), []) : [c] : ['tbody', 'thead', 'tfoot'].includes(c.n) && !hidden(c) ? rowsOf(c) : []);
  function grid(t, at) {
    const out = [], rows = [], list = rowsOf(t), cells = r => r.c.filter(c => c.n === 'td' || c.n === 'th'), th = list.some(r => cells(r).some(c => c.n === 'th'));
    const stray = e => { for (const c of e.c) if (typeof c === 'string' ? c.trim() : !['tr', 'td', 'th', 'tbody', 'thead', 'tfoot'].includes(c.n)) out.push(...read({ c: [c.n === 'caption' ? { ...c, n: 'div' } : c] }, at)); else if (typeof c !== 'string' && ['tr', 'tbody', 'thead', 'tfoot'].includes(c.n) && !hidden(c)) stray(c); }; stray(t);
    // Old pages and e-mails use tables only to place things. Those are read as normal text.
    if (/^(presentation|none)$/.test(t.a.role ?? '') || !th && (some(t, c => c.n === 'table' || H.test(c.n)) || list.every(r => cells(r).length < 2) || list.some(r => cells(r).some(c => size(c) > 800)))) { for (const r of list) for (const c of cells(r)) if (hidden(c)) seen.hidden += size(c); else out.push(...read(c, at)); return out; }
    let held = [];
    for (const r of list) {
      const row = [], now = []; const down = () => { while (held[row.length]) { const h = held[row.length]; if (h.left > 1) now[row.length] = { ...h, left: h.left - 1 }; row.push(h.t); } };
      for (const c of cells(r)) {
        if (hidden(c)) { seen.hidden += size(c); continue; } down(); const s = flat(read(c, { ...at, cell: true, mark: undefined, deep: 0 })); if (row.length >= 200) { if (s) row[199] += ', ' + s; continue; }
        const wide = Math.min(60, 200 - row.length, Math.max(1, parseInt(c.a.colspan, 10) || 1)), long = Math.min(65534, c.a.rowspan === '0' ? 65534 : Math.max(1, parseInt(c.a.rowspan, 10) || 1));
        // A cell over several rows repeats its text, so that every row can be understood alone.
        for (let k = 0; k < wide; k++) { if (long > 1) now[row.length] = { t: k ? '' : s, left: long - 1 }; row.push(k ? '' : s); }
      }
      down(); for (const k of held.keys()) if (k >= row.length && held[k]?.left > 1) now[k] = { ...held[k], left: held[k].left - 1 }; held = now; rows.push(row);
    }
    if (rows.length) out.push({ k: 'table', rows }); return out;
  }
  const blocks = read(root), has = words(blocks); if (has < 60 && script > 2000) throw bad('built', BUILT);
  if (title && !blocks.some(b => b.k === 'h' && b.n === 1)) blocks.unshift({ k: 'h', n: 1, t: title });
  return { kind: 'Web', blocks: has ? blocks : [], pictures: seen.pictures, covered: seen.hidden, around: seen.around, built: has < 400 && script > 5000 };
}
