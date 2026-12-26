// Tekent de iconen van de app. Uitvoeren met: node controle/maak-iconen.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const kleuren = ['#d38092', '#c0504f', '#e8a35c', '#ecd24e', '#8fc36b', '#4fa98f', '#4b9fd0', '#4c5fa8', '#8a5fa3'];
const hex = h => [1, 3, 5].map(p => parseInt(h.slice(p, p + 2), 16));
const donker = hex('#212329'), wit = [255, 255, 255], accent = hex('#0b57d0');
// Een kring van doppen in regenboogvolgorde, met één dop die aangeduid is. Maten zijn delen van de breedte.
const straal = .29, dop = .078, gekozen = 2;
const doppen = kleuren.map((k, i) => { const h = (i / kleuren.length) * 2 * Math.PI - Math.PI / 2; return { x: .5 + straal * Math.cos(h), y: .5 + straal * Math.sin(h), k: hex(k), aan: i === gekozen }; });
const punt = (x, y) => {
  for (const d of doppen) { const a = Math.hypot(x - d.x, y - d.y); if (a <= dop) return d.k; if (d.aan && a <= dop + .016) return wit; if (d.aan && a <= dop + .036) return accent; }
  return donker;
};
const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const stuk = (naam, data) => { const t = Buffer.concat([Buffer.from(naam), data]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(data.length); c.writeUInt32BE(crc(t)); return Buffer.concat([l, t, c]); };
function png(n) {
  const S = 4, rauw = Buffer.alloc(n * (n * 3 + 1));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const som = [0, 0, 0];
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) punt((x + (b + .5) / S) / n, (y + (a + .5) / S) / n).forEach((v, i) => som[i] += v);
    som.forEach((v, i) => rauw[y * (n * 3 + 1) + 1 + x * 3 + i] = Math.round(v / (S * S)));
  }
  const kop = Buffer.alloc(13); kop.writeUInt32BE(n, 0); kop.writeUInt32BE(n, 4); kop.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), stuk('IHDR', kop), stuk('IDAT', deflateSync(rauw, { level: 9 })), stuk('IEND', Buffer.alloc(0))]);
}
for (const n of [180, 192, 512]) writeFileSync(new URL(`../docs/iconen/icoon-${n}.png`, import.meta.url), png(n));
