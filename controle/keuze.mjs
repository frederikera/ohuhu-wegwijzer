// Controle van de kleurkeuze: sferen, loting, kleurboeken, geschiedenis en back-up. Uitvoeren met: node controle/keuze.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as K from '../docs/keuze.js';
import * as T from '../docs/tas.js';
import { oklab } from '../docs/cirkel.js';
const lees = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const ind = lees('data/indeling.json'), lijst = lees('data/kleuren.json'), begin = T.beginStand(ind), kleuren = T.alleKleuren(lijst, begin), tas = begin.raster.filter(Boolean), tijd = '2026-01-01T12:00:00.000Z';
let z = 4711; const toeval = () => (z = z * 48271 % 2147483647) / 2147483647, een = n => 1 + Math.floor(toeval() * n);
// Sferen: genoeg keuze, en geen kleuren die er duidelijk niet bij horen.
const sfeer = Object.fromEntries(Object.keys(K.SFEREN).map(s => [s, K.inSfeer(tas, kleuren, s)]));
assert.equal(sfeer.alles.length, 248); for (const s in sfeer) assert.ok(sfeer[s].length >= 2 * K.MAXSTIFTEN, s);
const nooit = { warm: ['Blauw', 'Turquoise', 'Paars', 'Grijs en zwart'], koel: ['Rood', 'Geel', 'Oranje', 'Geeloranje', 'Huidtinten'], winter: ['Rood', 'Geel', 'Oranje', 'Geeloranje', 'Aardetinten', 'Groen'], herfst: ['Blauw', 'Turquoise', 'Paars', 'Roze en magenta'], pastel: [] };
for (const s in nooit) for (const c of sfeer[s]) assert.ok(!nooit[s].includes(kleuren[c].familie), `${c} hoort niet bij ${s}`);
assert.ok(!sfeer.warm.some(c => sfeer.koel.includes(c))); assert.ok(!sfeer.pastel.includes('120') && !sfeer.herfst.includes('FY01'));
// Loting: juist aantal, geen dubbele, altijd uit de sfeer, en elke marker komt aan de beurt.
const ver = (a, b) => { const x = oklab(kleuren[a].hex), y = oklab(kleuren[b].hex); return Math.hypot(...x.map((v, i) => v - y[i])); };
for (const s in sfeer) for (let i = 0; i < 60; i++) { const n = een(K.MAXSTIFTEN), l = K.kiesStiften(sfeer[s], kleuren, n, toeval); assert.equal(l.length, n); assert.equal(new Set(l).size, n); assert.ok(l.every(c => sfeer[s].includes(c))); }
const gezien = {}; for (let i = 0; i < 4000; i++) { const l = K.kiesStiften(tas, kleuren, 5, toeval); for (const c of l) gezien[c] = (gezien[c] || 0) + 1; for (const a of l) for (const b of l) if (a !== b) assert.ok(ver(a, b) >= .12); }
assert.equal(Object.keys(gezien).length, 248); console.log(`loting: alle 248 markers komen voor, tussen ${Math.min(...Object.values(gezien))} en ${Math.max(...Object.values(gezien))} keer op 4000`);
for (let i = 0; i < 300; i++) { const al = K.kiesStiften(tas, kleuren, 4, toeval), [n] = K.kiesStiften(tas, kleuren, 1, toeval, al); assert.ok(n && !al.includes(n)); }
assert.deepEqual(K.kiesStiften(['B02', 'B05'], kleuren, 5, toeval).sort(), ['B02', 'B05']); assert.deepEqual(K.kiesStiften([], kleuren, 5, toeval), []); assert.deepEqual(K.kiesStiften(tas, kleuren, 0, toeval), []);
// Hoe combineren: reeksen volgens de codes van Ohuhu, en verbanden op de kleurencirkel.
assert.deepEqual(['BV310', 'R15', 'R015', '120', 'FY02'].map(K.reeksNaam), ['BV3', 'R1', 'R0', null, 'FY0']);
const L = c => oklab(kleuren[c].hex)[0], hoek = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
for (const s in sfeer) {
  const d = K.drietallen(tas, kleuren, s); assert.ok(new Set(d.map(r => r.naam)).size >= 4, s);
  for (const r of d) { assert.ok(r.codes.every(c => K.reeksNaam(c) === r.naam && tas.includes(c))); assert.ok(L(r.codes[0]) - L(r.codes[1]) >= .05 && L(r.codes[1]) - L(r.codes[2]) >= .05); assert.ok(sfeer[s].includes(r.codes[1])); }
  const teller = {}; for (let i = 0; i < 200; i++) for (const n of [2, 3]) {
    const u = K.kiesSamen(d, n, toeval); assert.ok(u, `${s}: geen ${n} reeksen`); teller[n + u.manier] = (teller[n + u.manier] || 0) + 1; assert.equal(u.reeksen.length, n); assert.equal(new Set(u.reeksen.map(r => r.naam)).size, n); assert.equal(new Set(u.reeksen.flatMap(r => r.codes)).size, 3 * n);
    const h = u.reeksen.map(r => r.h); for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) assert.ok(hoek(h[a], h[b]) >= 25); if (u.manier === 'tegen') assert.ok(hoek(h[0], h[1]) >= 155); if (u.manier === 'drie') assert.ok(hoek(h[0], h[1]) >= 100 && hoek(h[1], h[2]) >= 100 && hoek(h[0], h[2]) >= 100);
    assert.notEqual(K.kiesReeks(d, toeval, d[0].naam).naam, d[0].naam);
  }
  console.log(`${s}: ${new Set(d.map(r => r.naam)).size} reeksen, ${JSON.stringify(teller)}`);
}
assert.equal(K.kiesReeks([], toeval), null); assert.equal(K.kiesSamen([], 2, toeval), null); assert.deepEqual(K.drietallen(tas, kleuren, 'alles', () => false), []);
// Kleurboeken en pagina's.
let k = K.voegBoekToe(K.legeKeuze(), 'a', '  Tuin   10 ', 3); k = K.voegBoekToe(k, 'b', 'Tuin 9', 2); assert.deepEqual(k.boeken.map(b => b.titel), ['Tuin 9', 'Tuin 10']);
for (const [t, n] of [['', 5], ['  ', 5], ['tuin 9', 5], ['Nieuw', 0], ['Nieuw', 501], ['Nieuw', 2.5], ['Nieuw', NaN], ['x'.repeat(81), 5]]) assert.throws(() => K.voegBoekToe(k, 'c', t, n), undefined, t + n);
for (let i = 0; i < 30; i++) assert.equal(K.kiesPagina(k.boeken[1], toeval, 2) === 2, false);
k = K.zetPagina(K.zetPagina(k, 'a', 3, true), 'a', 1, true); assert.deepEqual(k.boeken[1].klaar, [1, 3]); assert.equal(K.kiesPagina(k.boeken[1], toeval, 2), 2); assert.equal(K.zetPagina(k, 'a', 4, true).boeken[1].klaar.length, 2);
k = K.zetPagina(k, 'a', 2, true); assert.equal(K.kiesPagina(k.boeken[1], toeval), null); for (let i = 0; i < 30; i++) assert.equal(K.kiesBoek(k.boeken, true, toeval).id, 'b'); assert.ok(Array.from({ length: 40 }, () => K.kiesBoek(k.boeken, false, toeval).id).includes('a'));
k = K.onthoudKeuze(k, { id: 'g', tijd, boek: { id: 'a', titel: 'Tuin 10' }, pagina: 3, sfeer: 'warm', manier: 'verrassing', stiften: ['R15', '120'], favoriet: false });
k = K.wijzigBoek(k, 'a', 'Bos', 2); assert.deepEqual(k.boeken[0], { id: 'a', titel: 'Bos', paginas: 2, klaar: [1, 2] }); assert.equal(k.geschiedenis[0].boek.titel, 'Bos'); k = K.verwijderBoek(k, 'a'); assert.equal(k.geschiedenis[0].boek.titel, 'Bos');
// Lang gebruik: willekeurig door elkaar. De gegevens blijven altijd geldig en favorieten verdwijnen nooit vanzelf.
let favoriet = new Set(k.geschiedenis.filter(g => g.favoriet).map(g => g.id)); const kies = l => l[Math.floor(toeval() * l.length)];
for (let i = 0; i < 6000; i++) {
  const r = toeval(), b = k.boeken.length ? kies(k.boeken) : null, g = k.geschiedenis.length ? kies(k.geschiedenis) : null;
  if (r < .5) k = K.onthoudKeuze(k, { id: 'i' + i, tijd, boek: b && { id: b.id, titel: b.titel }, pagina: b ? een(b.paginas) : null, sfeer: kies(Object.keys(K.SFEREN)), manier: 'verrassing', stiften: K.kiesStiften(sfeer.koel, kleuren, een(5), toeval), favoriet: false });
  else if (r < .6 && g) { const aan = toeval() < .7; try { k = K.zetFavoriet(k, g.id, aan); aan ? favoriet.add(g.id) : favoriet.delete(g.id); } catch (f) { assert.equal(favoriet.size, K.MAXFAVORIETEN); } }
  else if (r < .8 && b) k = K.zetPagina(k, b.id, een(b.paginas), toeval() < .7);
  else if (r < .85 && k.boeken.length < 30) k = K.voegBoekToe(k, 'b' + i, 'Boek ' + i, een(500)); else if (r < .87 && b) k = K.verwijderBoek(k, b.id); else if (r < .9 && b) k = K.wijzigBoek(k, b.id, 'Anders ' + i, een(500));
  else if (r < .92 && g) { k = K.verwijderKeuze(k, g.id); favoriet.delete(g.id); }
  if (i % 20 === 0) assert.deepEqual(K.keurKeuze(k), k); assert.ok([...favoriet].every(id => k.geschiedenis.some(g => g.id === id && g.favoriet)));
}
console.log(`lang gebruik: ${k.geschiedenis.length} keuzes, waarvan ${favoriet.size} favorieten, ${k.boeken.length} boeken`);
// Back-up: heen en terug precies gelijk, oude back-ups blijven leesbaar, beschadigde worden geweigerd.
const uit = T.leesBackup(T.maakBackup(begin, tijd, k), lijst, ind.families); assert.equal(JSON.stringify(uit.keuze), JSON.stringify(k)); assert.deepEqual(uit.stand, begin);
{ const b = JSON.parse(T.maakBackup(begin, tijd, k)); b.kleurkeuze.geschiedenis.forEach(g => delete g.manier); assert.deepEqual(T.leesBackup(JSON.stringify(b), lijst, ind.families).keuze, k); } // back-up van voor 'Hoe combineren'
const oud = T.maakBackup(begin, tijd, K.legeKeuze()); assert.equal(JSON.parse(oud).versie, 1); assert.equal(T.leesBackup(oud, lijst, ind.families).keuze, null);
const stuk = f => { const b = JSON.parse(T.maakBackup(begin, tijd, k)); f(b.kleurkeuze, b); return JSON.stringify(b); };
for (const [n, f] of Object.entries({ weg: (x, b) => delete b.kleurkeuze, nieuwer: (x, b) => b.versie = 4, versie: x => x.versie = 2, titel: x => x.boeken[0].titel = 5, paginas: x => x.boeken[0].paginas = 501, klaar: x => x.boeken[0].klaar = [0], dubbel: x => x.boeken.push(x.boeken[0]), id: x => x.boeken[0].id = '<b>', sfeer: x => x.geschiedenis[0].sfeer = 'constructor', stift: x => x.geschiedenis[0].stiften = ['<b>'], manier: x => x.geschiedenis[0].manier = 'toString', reeks: x => { x.geschiedenis[0].manier = 'reeks'; x.geschiedenis[0].stiften = ['R15', 'R16']; }, ster: x => x.geschiedenis[0].favoriet = 1, pagina: x => { x.geschiedenis[0].boek = null; x.geschiedenis[0].pagina = 3; }, lijst: x => x.geschiedenis = {} })) assert.throws(() => T.leesBackup(stuk(f), lijst, ind.families), undefined, n);
console.log('ALLES IN ORDE');
