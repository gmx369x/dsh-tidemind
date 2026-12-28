// Sentences that were only true on the day they were written: "The app is closed now, so you are fine until then."
// In a lesson that is read weeks later they are wrong, and an AI repeats them as if they were true today.
const STATE = '(?:closed|open|running|stopped|started|active|empty|full|busy|free|offline|online|off|on|down|up|gone|there|installed|blocked|locked|safe|fine)', BE = "(?:(?:is|are|was|were|am)(?:n['’]t| not)?|(?:it|that|you|they|he|she|we)['’](?:s|re)|i['’]m)";
const TODAY = new RegExp([
  `\\b${BE}\\b[^.!?]*\\b(?:now|(?<!\\bof )today|tonight|for now)\\b(?=\\s*(?:[,.;:!?)]|$|so\\b|and\\b|but\\b|because\\b))`,
  `\\b${BE}\\s+(?:now|currently|still)\\s+(?:not\\s+)?${STATE}\\b`,
  `\\b${BE}\\b[^.!?]*\\b(?:right now|at the moment|at this moment|as we speak|this (?:morning|afternoon|evening))\\b`, `\\b${BE}\\b[^.!?]*\\buntil then\\b`, '\\bas of (?:now|today)\\b', '\\bcurrently\\s+(?:closed|open|running|offline|online|down)\\b'].join('|'), 'i');
// An instruction or a condition stays true: "Look whether it is running right now", "If it is open now, close it".
const RULE = /\b(?:if|whether|when|whenever|unless|while|before|check|look|see|ask|make sure|wait|test|every|always|never)\b/i;
// "It is fixed now" tells what helped.
const DONE = /\b(?:fixed|solved|repaired|works?|working|gone for good)\b/i;
export const momentary = s => { const t = String(s).replace(/`[^`]*`|"[^"]*"/g, 'Q'); return TODAY.test(t) && !RULE.test(t) && !DONE.test(t); };

// Every sentence outside of code and tables, with the space behind it.
const over = (text, turn) => { let code = false; return String(text).split('\n').map(line => { if (/^\s*(?:```|~~~)/.test(line)) { code = !code; return line; } if (code || /^\s*(?:\||#{1,6}\s| {4})/.test(line) || line.length > 5000) return line; const lead = /^\s*(?:[-*+]|\d+[.)])\s+/.exec(line)?.[0] ?? '', rest = line.slice(lead.length), out = rest.split(/(?<=[.!?]["”’)*_]*\s+)(?=["“(*_`[]*[\p{Lu}\d])/u).map(turn).join(''); return out.trim() || !rest.trim() ? lead + out : ''; }).join('\n'); };
// For a new lesson: without them.
export const lasting = text => over(text, s => momentary(s) ? '' : s).replace(/[ \t]+$/gm, '');
// For a lesson that exists: the note stays as it is, but the AI sees from when the sentence is.
export const dated = (text, day) => over(text, s => { if (!momentary(s)) return s; const end = /\s*$/.exec(s)[0], body = s.slice(0, s.length - end.length); return `${body} (Written ${day ? `on ${day}` : 'some time ago'}. It may not be true today.)${end}`; });
const nice = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const dayOf = n => { const t = Date.parse(n.head?.changed ?? n.head?.added ?? '') || n.changed; return t ? nice(t) : undefined; };

// What the shield sees at this moment, as one sentence for the AI.
export const nowSay = (r, n) => r?.back ? `Checked just now: ${r.say}. So this trouble is there right now.` : r?.back === false ? 'Checked just now: this trouble is not there right now. Tell the user so.' : n.head.shield ? 'It could not be checked whether this trouble is there right now.' : undefined;
