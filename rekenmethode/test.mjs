// Controle van de rekenmethode. Uitvoeren met: node rekenmethode/test.mjs
import { readFileSync } from 'node:fs';
import { gesplitst, voegRustigToe, berekenVolledig, verhuizingen, oklab, diepte, KOL, N, VAST } from './cirkel.js';
const lees = p => JSON.parse(readFileSync(new URL('../data/' + p, import.meta.url)));
const lijst = lees('kleuren.json'), ind = lees('indeling.json'), start = ind.raster.flat();
const K = Object.fromEntries(lijst.map(k => [k.code, k])), rest = lijst.filter(k => !k.inTas).map(k => k.code);
const eis = (ok, t) => { if (!ok) { console.error('FOUT:', t); process.exitCode = 1; } };
const brokken = g => gesplitst(g, K);
const buur = g => { let s = 0, n = 0; g.forEach((c, i) => { for (const j of [i % KOL < KOL - 1 ? i + 1 : N, i + KOL]) if (c && g[j]) { const a = oklab(K[c].hex), b = oklab(K[g[j]].hex); s += Math.hypot(...a.map((v, t) => v - b[t])); n++; } }); return (s / n).toFixed(4); };
const goed = (g, cs, t) => { const v = g.filter(Boolean); eis(v.length === cs.length && new Set(v).size === v.length && cs.every(c => v.includes(c)), t + ': codes kloppen niet'); eis(!brokken(g).length, t + ': familie gesplitst ' + JSON.stringify(brokken(g))); for (const c in VAST) eis(g[VAST[c]] === c, t + ': ' + c + ' staat niet vast'); };
const basis = start.filter(Boolean); goed(start, basis, 'start'); console.log('Start:', basis.length, 'markers, gemiddeld buurverschil', buur(start));
let zet = [], geen = 0; for (const c of rest) { const g = voegRustigToe(start, c, K); if (!g) { geen++; continue; } goed(g, [...basis, c], 'rustig ' + c); zet.push(verhuizingen(start, g).length - 1); }
console.log(`Rustig, elk van ${rest.length} kleuren apart: gemiddeld ${(zet.reduce((a, b) => a + b, 0) / zet.length).toFixed(1)} markers verhuizen, hoogstens ${Math.max(...zet)}, niet gelukt: ${geen}`);
// Vijf reeksen van 46 nieuwe kleuren in willekeurige volgorde, tot de tas vol is.
for (let r = 1; r <= 5; r++) { let z = r * 7919; const kans = () => (z = z * 48271 % 2147483647) / 2147483647, mix = rest.map(c => [kans(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 46);
  let g = start, bij = [], vol = [], som = 0; for (const c of mix) { let h = voegRustigToe(g, c, K); bij.push(c); if (!h) { vol.push(bij.length); h = berekenVolledig([...basis, ...bij], K, ind.families, { stappen: 1e6 }); } else som += verhuizingen(g, h).length - 1; g = h; goed(g, [...basis, ...bij], `reeks ${r}, na ${c}`); }
  console.log(`Reeks ${r}: ${g.filter(Boolean).length} markers, gemiddeld ${(som / (46 - vol.length)).toFixed(1)} verhuizingen, volledig nodig bij kleur: ${vol.join(', ') || 'nooit'}, buurverschil ${buur(g)}`); }
eis((() => { try { voegRustigToe(start, 'R15', K); } catch { return true; } })(), 'dubbele niet geweigerd');
for (const cs of [basis, [...basis, ...rest.slice(0, 20)]]) { const t = Date.now(), v = berekenVolledig(cs, K, ind.families); goed(v, cs, 'volledig ' + cs.length); console.log('Volledig met', cs.length, 'markers:', ((Date.now() - t) / 1000).toFixed(1), 's, buurverschil', buur(v), ', verhuizingen', verhuizingen(start, v).length); }
console.log(process.exitCode ? 'NIET IN ORDE' : 'ALLES IN ORDE');
