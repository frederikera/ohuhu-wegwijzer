// Controle van het zoeken in de app. Uitvoeren met: node controle/zoeken.mjs
import { readFileSync } from 'node:fs';
import { maakZoeker, netjes } from '../docs/zoeken.js';
const tekst = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let fouten = 0; const eis = (ok, t) => { if (!ok) { fouten++; console.error('FOUT:', t); } };
for (const f of ['indeling.json', 'kleuren.json']) eis(tekst('data/' + f) === tekst('docs/data/' + f), `docs/data/${f} verschilt van data/${f}`);
const ind = JSON.parse(tekst('data/indeling.json')), z = maakZoeker(ind, JSON.parse(tekst('data/kleuren.json')));
const juist = new Set();
for (const c of z.codes) for (const invoer of [c, c.toLowerCase(), ` ${c[0]} ${c.slice(1)} `, c.replace(/0/g, 'o')]) {
  const u = z.zoek(invoer), ok = u.soort === 'gevonden' && u.plek.code === c && ind.raster[u.plek.rij - 1][u.plek.kolom - 1] === c;
  eis(ok, `${invoer} geeft niet de juiste plaats`); if (ok) juist.add(c);
}
eis(z.codes.length === 248, 'er zijn geen 248 codes');
eis(z.zoek('R210').plek.rij === 1 && z.zoek('R210').plek.kolom === 1 && z.zoek('120').plek.kolom === 2, 'R210 of 120 staat fout');
for (const [a, b] of [['R15', 'R015'], ['R16', 'R016'], ['BV15', 'BV015']]) eis(z.zoek(a).lijktOp[0] === b && z.zoek(b).lijktOp[0] === a, `${a} en ${b} waarschuwen niet voor elkaar`);
eis(z.zoek('V13').soort === 'nietInTas' && z.zoek('V13').lijktOp[0] === 'V013', 'V13 geeft niet de juiste melding');
eis(z.zoek('ZZ9').soort === 'onbekend' && z.zoek('').soort === 'leeg' && netjes(' bv-310 ') === 'BV310', 'melding bij foute invoer klopt niet');
eis(netjes('bv"&à') === 'BV310' && netjes('r(&"') === 'R513' && netjes('&éà') === '120' && netjes('yg§&&') === 'YG611' && netjes('v\'&§') === 'V416' && netjes('gè!ç') === 'G789', 'Belgisch toetsenbord zonder Shift klopt niet');
console.log(`${juist.size} van ${z.codes.length} codes geven de juiste rij en kolom`);
console.log(fouten ? 'NIET IN ORDE' : 'ALLES IN ORDE'); process.exitCode = fouten ? 1 : 0;
