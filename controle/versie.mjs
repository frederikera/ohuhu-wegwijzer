// Geeft elke wijziging van de app een eigen versie, zodat toestellen weten dat er iets nieuws is.
// Nakijken: node controle/versie.mjs    Nieuwe versie zetten: node controle/versie.mjs --zet
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const docs = new URL('../docs/', import.meta.url), sw = new URL('sw.js', docs);
let tekst = readFileSync(sw, 'utf8');
const [regel, nummer, oud] = tekst.match(/const VERSIE = '(\d+)-(\w+)';/);
const lijst = JSON.parse(tekst.match(/const BESTANDEN = (\[.*?\]);/s)[1].replace(/'/g, '"')).map(b => b === './' ? 'index.html' : b);
const aanwezig = readdirSync(docs, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !f.name.startsWith('.')).map(f => (f.parentPath + '/' + f.name).split('/docs/').pop().replace(/^\/+/, '')).filter(f => f !== 'sw.js');
const vergeten = aanwezig.filter(f => !lijst.includes(f)), weg = lijst.filter(f => !aanwezig.includes(f));
const h = createHash('sha256').update(tekst.replace(regel, ''));
for (const b of [...lijst].sort()) if (!weg.includes(b)) h.update(b).update(readFileSync(new URL(b, docs)));
const nu = h.digest('hex').slice(0, 8);
let goed = !vergeten.length && !weg.length;
if (vergeten.length) console.error('FOUT: niet offline bewaard:', vergeten.join(', '));
if (weg.length) console.error('FOUT: bestaat niet:', weg.join(', '));
if (nu !== oud && process.argv.includes('--zet')) { writeFileSync(sw, tekst.replace(regel, `const VERSIE = '${+nummer + 1}-${nu}';`)); console.log('Nieuwe versie:', +nummer + 1); }
else if (nu !== oud) { goed = false; console.error('FOUT: de app is gewijzigd zonder nieuwe versie. Voer uit: node controle/versie.mjs --zet'); }
else console.log('Versie', nummer, 'is actueel');
console.log(goed ? 'ALLES IN ORDE' : 'NIET IN ORDE'); process.exitCode = goed ? 0 : 1;
