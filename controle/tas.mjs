// Controle van toevoegen, verwijderen, verhuislijst, ongedaan maken en back-up. Uitvoeren met: node controle/tas.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { voegRustigToe, berekenVolledig, verhuizingen, gesplitst, N } from '../docs/cirkel.js';
import * as T from '../docs/tas.js';
const tekst = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
assert.equal(tekst('docs/cirkel.js'), tekst('rekenmethode/cirkel.js'), 'docs/cirkel.js verschilt van rekenmethode/cirkel.js');
const ind = JSON.parse(tekst('data/indeling.json')), lijst = JSON.parse(tekst('data/kleuren.json')), begin = T.beginStand(ind), keur = s => T.keurStand(s, lijst, ind.families);
const rest = lijst.filter(k => !k.inTas), tijd = '2026-01-01T12:00:00.000Z';
// Speel de verhuislijst na: een marker mag nooit in een vakje terechtkomen waar nog een andere zit.
function speel(stand, wat) {
  const nu = T.nuInTas(stand), vol = new Map(Object.entries(nu).filter(([, i]) => i !== null).map(([c, i]) => [i, c]));
  for (const s of stand.stappen.filter(s => !s.klaar)) {
    if (s.van !== null) { assert.equal(vol.get(s.van), s.code, `${wat}: ${s.code} ligt niet waar de lijst zegt`); vol.delete(s.van); }
    if (s.soort === 'zet') { assert(!vol.has(s.naar), `${wat}: vakje voor ${s.code} is niet vrij`); vol.set(s.naar, s.code); }
  }
  assert.deepEqual(Array.from({ length: N }, (_, i) => vol.get(i) ?? null), stand.raster.map(c => stand.ontbreekt.includes(c) ? null : c), `${wat}: eindresultaat klopt niet`);
}
const erbij = (s, k) => { const K = T.alleKleuren(lijst, s); K[k.code] = k; const r = voegRustigToe(s.raster, k.code, K); return r && T.voegToe(s, k.code, k, r, tijd); };
assert.deepEqual(keur(begin), begin);
let n = 0;
for (const k of rest) {
  const s = erbij(begin, k); speel(s, k.code); assert.deepEqual(keur(s), s);
  assert.equal(s.stappen.length, verhuizingen(begin.raster, s.raster).length); assert.equal(s.stappen.at(-1).code, k.code, 'de nieuwe marker komt als laatste');
  // Halverwege bedacht: ongedaan maken vanaf elk punt in de lijst brengt de markers terug.
  for (let d = 0; d <= s.stappen.length; d++) { const h = T.vinkAf(s, d), o = T.maakOngedaan(h); speel(o, `${k.code} ongedaan na ${d}`); assert.deepEqual(o.raster, begin.raster); assert.deepEqual(o.kleuren, {}); assert.equal(d === 0, o.stappen.length === 0); keur(o); }
  n++;
}
console.log(`${n} kleuren apart toegevoegd en teruggedraaid`);
// Elke marker apart verwijderen: enkel dat vakje verandert, en opnieuw toevoegen of ongedaan maken brengt hem naar hetzelfde vakje.
const K0 = T.alleKleuren(lijst, begin); let w = 0; const breekt = [];
for (const c of begin.raster.filter(Boolean)) {
  if (c === 'R210' || c === '120') { assert.throws(() => T.verwijder(begin, c, tijd)); continue; }
  const i = begin.raster.indexOf(c), s = T.verwijder(begin, c, tijd); speel(s, c + ' weg'); assert.deepEqual(keur(s), s);
  assert.deepEqual(s.raster, begin.raster.with(i, null)); assert.equal(T.nogTeDoen(s), 0); assert(!(c in T.nuInTas(s)));
  const o = T.maakOngedaan(s); speel(o, c + ' terug'); assert.deepEqual(o.raster, begin.raster); assert.equal(o.stappen.length, 1); keur(o);
  assert.deepEqual(T.opOudePlaats(s, c, K0), begin.raster); if (gesplitst(s.raster, K0).length) breekt.push(c); w++;
}
assert.throws(() => T.verwijder(begin, 'B03', tijd)); assert.equal(T.opOudePlaats(begin, 'B03', K0), null);
console.log(`${w} markers apart verwijderd en teruggezet (familie in twee stukken bij ${breekt.join(', ')})`);
// Verwijderen midden in een verhuislijst, vanaf elk punt, ook van een marker die nog onderweg is.
{ const k = lijst.find(k => k.code === 'B03'), t = T.voegToe(begin, 'B03', k, berekenVolledig([...begin.raster.filter(Boolean), 'B03'], T.alleKleuren(lijst, begin), ind.families, { stappen: 2e5 }), tijd); let m = 0;
  for (let d = 0; d <= t.stappen.length; d += 3) { const h = T.vinkAf(t, d); for (const c of ['B03', t.stappen[Math.max(0, d - 1)].code, t.stappen.at(-1).code, 'B27', ...t.stappen.filter(x => x.soort === 'opzij').slice(0, 3).map(x => x.code)]) { const s = T.verwijder(h, c, tijd); speel(s, `${c} weg na ${d}`); keur(s); assert(!(c in T.nuInTas(s))); const o = T.maakOngedaan(s); speel(o, `${c} terug na ${d}`); keur(o); assert.deepEqual(o.raster, t.raster); m++; } }
  console.log(`${m} keer verwijderd midden in een lange verhuislijst`); }
// Vinkjes: apart, alles uit, alles aan, en gemengd met alle andere wijzigingen in willekeurige volgorde.
{ const alles = begin.raster.filter(Boolean), leeg = T.zetOntbreekt(begin, alles); speel(leeg, 'lege tas'); keur(leeg); assert.deepEqual(T.nuInTas(leeg), {}); assert.equal(leeg.ontbreekt.length, 248); assert.deepEqual(T.zetOntbreekt(leeg, []), begin);
  let v = leeg; for (const c of [...alles].reverse()) { v = T.vinkje(v, c, true); assert.equal(T.nuInTas(v)[c], begin.raster.indexOf(c)); } assert.deepEqual(v, begin); assert.deepEqual(T.vinkje(T.vinkje(begin, 'B27', false), 'B27', true), begin);
  const { ontbreekt, ...oud } = begin; assert.deepEqual(keur(oud), begin, 'gegevens van voor de vinkjes'); assert.equal(JSON.parse(T.maakBackup(begin, tijd)).versie, 1); assert.equal(JSON.parse(T.maakBackup(leeg, tijd)).versie, 2);
  let g = 11; const kans = () => (g = g * 48271 % 2147483647) / 2147483647, kies = a => a[Math.floor(kans() * a.length)], tel = {}; let s = begin;
  for (let i = 0; i < 1500; i++) {
    const in_ = s.raster.filter(Boolean), open = T.nogTeDoen(s), r = kans(); let wat, t;
    if (r < .2) { const k = kies(rest.filter(k => !s.raster.includes(k.code))); wat = 'toevoegen'; t = k && s.raster.includes(null) ? erbij(s, k) : null; }
    else if (r < .35) { wat = 'verwijderen'; t = T.verwijder(s, kies(in_.slice(2)), tijd); }
    else if (r < .45) { wat = 'ongedaan'; t = s.vorige.length ? T.maakOngedaan(s) : null; }
    else if (r < .65) { wat = 'verhuizen'; t = T.vinkAf(s, kans() < .6 ? s.stappen.length : Math.floor(kans() * (s.stappen.length + 1))); }
    else if (open) { assert.throws(() => T.vinkje(s, in_[5], false), /verhuislijst/); continue; }
    else if (r < .67) { wat = 'leeg'; t = T.zetOntbreekt(s, in_); } else if (r < .68) { wat = 'alles'; t = T.zetOntbreekt(s, []); }
    else { const c = kies(in_); wat = 'vinkje'; t = T.vinkje(s, c, s.ontbreekt.includes(c)); }
    if (!t) continue; tel[wat] = (tel[wat] ?? 0) + 1; speel(t, `${wat} (${i})`); if (i % 5 === 0) assert.deepEqual(T.leesBackup(T.maakBackup(t, tijd), lijst, ind.families).stand, t); s = t;
  }
  console.log('willekeurig door elkaar:', JSON.stringify(tel)); }
// Tot de tas vol is, telkens met een half afgewerkte verhuislijst, en alles weer terug.
let s = begin, volledig = 0, g = 7; const kans = () => (g = g * 48271 % 2147483647) / 2147483647;
for (const k of rest.map(k => [kans(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 46)) {
  let t = erbij(s, k); if (!t) { const K = T.alleKleuren(lijst, s); K[k.code] = k; t = T.voegToe(s, k.code, k, berekenVolledig([...s.raster.filter(Boolean), k.code], K, ind.families, { stappen: 3e5 }), tijd); volledig++; }
  speel(t, 'reeks ' + k.code); assert.equal(gesplitst(t.raster, T.alleKleuren(lijst, t)).length, 0); s = T.vinkAf(t, Math.floor(kans() * (t.stappen.length + 1)));
}
assert.equal(s.raster.filter(Boolean).length, 294); assert.throws(() => erbij(s, { code: 'NIEUW', hex: '#123456', familie: 'Blauw' }), /vol/);
const kopie = T.leesBackup(T.maakBackup(s, tijd), lijst, ind.families); assert.deepEqual(kopie.stand, s); assert.equal(JSON.stringify(kopie.stand), JSON.stringify(s));
while (s.vorige.length) { s = T.maakOngedaan(s); }
assert.deepEqual(s.raster, begin.raster); console.log(`tas gevuld tot 294 en volledig teruggedraaid (${volledig} keer volledig berekend)`);
// Volledig herberekenen: veel verhuizingen, met ruilkettingen.
const v = T.voegToe(begin, 'B03', { hex: '#c8dce3', familie: 'Blauw' }, berekenVolledig([...begin.raster.filter(Boolean), 'B03'], T.alleKleuren(lijst, begin), ind.families, { stappen: 5e5 }), tijd);
speel(v, 'volledig'); keur(v); console.log(`volledig: ${v.stappen.filter(x => x.soort === 'zet').length} verhuizingen, ${v.stappen.filter(x => x.soort === 'opzij').length} keer eerst opzij`);
// Foute of beschadigde back-ups worden geweigerd.
const stuk = f => { const b = JSON.parse(T.maakBackup(v, tijd)); f(b); return JSON.stringify(b); };
for (const [naam, t] of Object.entries({ leeg: '', tekst: 'hallo', andere: '{"a":1}', nul: 'null', nieuwer: stuk(b => b.versie = 3), vinkjes: stuk(b => b.stand.ontbreekt = ['R15']), vinkjesTekst: stuk(b => b.stand.ontbreekt = 'R15'), vinkjesOnbekend: stuk(b => b.stand.ontbreekt = ['B21']), kort: stuk(b => b.stand.raster.pop()), dubbel: stuk(b => b.stand.raster[5] = b.stand.raster[6]), vast: stuk(b => [b.stand.raster[0], b.stand.raster[1]] = [b.stand.raster[1], b.stand.raster[0]]), kleur: stuk(b => b.stand.kleuren.B03.hex = 'url(x)'), familie: stuk(b => b.stand.kleuren.B03.familie = '<b>'), code: stuk(b => b.stand.raster[200] = '<img>'), stap: stuk(b => b.stand.stappen.pop()), volgorde: stuk(b => b.stand.stappen[3].klaar = true), ligging: stuk(b => delete b.stand.ligging), vorige: stuk(b => b.stand.vorige[0].raster = []) })) assert.throws(() => T.leesBackup(t, lijst, ind.families), undefined, 'aanvaard: ' + naam);
console.log('ALLES IN ORDE');
