// A ZIP file with text files in it, so that every computer can open a pack. No names of people, times or folders of this PC go into it.
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

const sum = crc32 ?? (() => { const t = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n >>> 0; }); return b => { let c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; }; })();
export function zip(files) {
  const out = [], list = []; let at = 0;
  for (const [name, text] of files) {
    const n = Buffer.from(name), raw = Buffer.from(text), body = deflateRawSync(raw), head = Buffer.alloc(26);
    // Version 2.0, names in UTF-8, deflate, and always the same day: 1 January 2026.
    head.writeUInt16LE(20, 0); head.writeUInt16LE(0x0800, 2); head.writeUInt16LE(8, 4); head.writeUInt16LE(0, 6); head.writeUInt16LE(0x5c21, 8); head.writeUInt32LE(sum(raw), 10); head.writeUInt32LE(body.length, 14); head.writeUInt32LE(raw.length, 18); head.writeUInt16LE(n.length, 22);
    out.push(Buffer.from([0x50, 0x4b, 3, 4]), head, n, body); const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10); list.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), head, tail, n); at += 30 + n.length + body.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16); return Buffer.concat([...out, dir, end]);
}
// Reads one with limits, whatever its own numbers claim.
export function unzip(b, { files: most = 1200, bytes = 60e6, each = 1e6 } = {}) {
  const no = code => Object.assign(new Error(code), { code }); let end = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65600); i--) if (b.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw no('broken'); const n = b.readUInt16LE(end + 10), out = new Map(); let at = b.readUInt32LE(end + 16), left = bytes; if (n > most) throw no('big');
  for (let i = 0; i < n; i++) {
    if (at + 46 > b.length || b.readUInt32LE(at) !== 0x02014b50) throw no('broken');
    const flags = b.readUInt16LE(at + 8), way = b.readUInt16LE(at + 10), crc = b.readUInt32LE(at + 16), size = b.readUInt32LE(at + 20), nl = b.readUInt16LE(at + 28), head = b.readUInt32LE(at + 42), name = b.toString('utf8', at + 46, at + 46 + nl).replaceAll('\\', '/'); at += 46 + nl + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
    if (name.endsWith('/')) continue; if (flags & 1) throw no('locked'); if (head + 30 > b.length || b.readUInt32LE(head) !== 0x04034b50) throw no('broken');
    // Only text files matter. Anything else, such as a program, is not even unpacked.
    if (!/\.(md|json)$/i.test(name)) { out.set(name, undefined); continue; }
    const from = head + 30 + b.readUInt16LE(head + 26) + b.readUInt16LE(head + 28), raw = b.subarray(from, from + size); let v;
    try { v = way === 0 ? raw : way === 8 ? inflateRawSync(raw, { maxOutputLength: Math.max(1, Math.min(each, left)) }) : undefined; } catch (e) { throw no(e.code === 'ERR_BUFFER_TOO_LARGE' ? 'big' : 'broken'); }
    if (!v) throw no('broken'); if (v.length > each || (left -= v.length) < 0) throw no('big'); if (sum(v) !== crc) throw no('broken'); out.set(name, v.toString('utf8'));
  }
  return out;
}
