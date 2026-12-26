// De regels van de tas: toevoegen, verhuislijst, ongedaan maken en back-up. Geen scherm en geen opslag.
// Een 'stand' bevat alles wat van de gebruikster is:
//   raster      294 plaatsen met een code of null: zo hoort de tas te zijn
//   kleuren     kleur en familie van wat ze zelf toevoegde
//   vorige      eerdere indelingen, voor Ongedaan maken
//   ligging     waar elke marker lag toen de verhuislijst gemaakt werd (null = in de hand)
//   stappen     de verhuislijst, met wat al afgevinkt is
import { KOL, N, VAST } from './cirkel.js';

export const MAXCODE = 7, MAXVORIGE = 100;
export const plek = i => ({ rij: Math.floor(i / KOL) + 1, kolom: i % KOL + 1 });
const plaatsen = raster => Object.fromEntries(raster.map((c, i) => [c, i]).filter(([c]) => c));

export const beginStand = indeling => { const raster = indeling.raster.flat(); return { versie: 1, raster, kleuren: {}, vorige: [], ligging: plaatsen(raster), stappen: [] }; };

// Alle bekende kleuren samen: de lijst van de app, aangevuld met wat ze zelf toevoegde.
export const alleKleuren = (lijst, stand) => ({ ...Object.fromEntries(lijst.map(k => [k.code, { hex: k.hex, familie: k.familie }])), ...stand.kleuren });

// Waar ligt elke marker nu echt, rekening houdend met wat al afgevinkt is?
export function nuInTas(stand) {
  const nu = { ...stand.ligging };
  for (const s of stand.stappen) if (s.klaar) { if (s.soort === 'uit') delete nu[s.code]; else nu[s.code] = s.soort === 'zet' ? s.naar : null; }
  return nu;
}

// Verhuislijst in een volgorde waarbij het doelvakje telkens vrij is. Ruilen markers onderling, dan gaat er eerst één opzij.
export function maakStappen(nu, raster) {
  const doel = plaatsen(raster), wie = Array.from({ length: N }, () => new Set()), stappen = [];
  for (const c in nu) if (nu[c] !== null) wie[nu[c]].add(c);
  for (const c in nu) if (!(c in doel) && nu[c] !== null) { stappen.push({ code: c, soort: 'uit', van: nu[c], naar: null, klaar: false }); wie[nu[c]].delete(c); }
  const over = new Map(raster.flatMap((c, i) => c && nu[c] !== i ? [[c, { van: nu[c] ?? null, naar: i }]] : []));
  const vrij = i => wie[i].size === 0;
  let volgende = null;
  while (over.size) {
    const code = volgende ?? [...over.keys()].find(c => vrij(over.get(c).naar));
    volgende = null;
    if (code) {
      const { van, naar } = over.get(code); over.delete(code);
      stappen.push({ code, soort: 'zet', van, naar, klaar: false }); wie[naar].add(code);
      if (van !== null) { wie[van].delete(code); if (vrij(van) && over.has(raster[van])) volgende = raster[van]; } // vul meteen het vakje dat vrijkomt
    } else {
      const [c, m] = [...over].find(([, m]) => m.van !== null);
      stappen.push({ code: c, soort: 'opzij', van: m.van, naar: null, klaar: false }); wie[m.van].delete(c); m.van = null;
    }
  }
  return stappen;
}

function wissel(stand, raster, kleuren, vorige) {
  const ligging = nuInTas(stand);
  return { versie: 1, raster, kleuren, vorige, ligging, stappen: maakStappen(ligging, raster) };
}
export const voegToe = (stand, code, kleur, raster, tijd) => wissel(stand, raster, { ...stand.kleuren, [code]: { hex: kleur.hex, familie: kleur.familie } },
  [...stand.vorige, { raster: stand.raster, kleuren: stand.kleuren, tekst: `${code} toegevoegd`, tijd }].slice(-MAXVORIGE));
export const maakOngedaan = stand => { const v = stand.vorige.at(-1); return wissel(stand, v.raster, v.kleuren, stand.vorige.slice(0, -1)); };
// De lijst loopt altijd van boven naar onder: de eerste 'aantal' stappen zijn gedaan, de rest niet. Zo liggen er nooit twee markers in één vakje.
export const vinkAf = (stand, aantal) => ({ ...stand, stappen: stand.stappen.map((s, i) => ({ ...s, klaar: i < aantal })) });
export const nogTeDoen = stand => stand.stappen.filter(s => !s.klaar).length;

export const maakBackup = (stand, tijd) => JSON.stringify({ app: 'wegwijzer', soort: 'back-up', versie: 1, gemaakt: tijd, stand }, null, 1);

// Kijkt een stand helemaal na en geeft een schone kopie terug. Klopt er iets niet, dan volgt een fout en verandert er niets.
export function keurStand(s, lijst, families) {
  const eis = (ok, wat) => { if (!ok) throw new Error('Ongeldige gegevens: ' + wat); };
  const isObject = o => o !== null && typeof o === 'object' && !Array.isArray(o), isPlaats = i => Number.isInteger(i) && i >= 0 && i < N, isCode = c => typeof c === 'string' && /^[A-Z0-9]{1,7}$/.test(c);
  const bekend = new Set(lijst.map(k => k.code));
  const keurKleuren = k => { eis(isObject(k), 'kleuren'); return Object.fromEntries(Object.entries(k).map(([c, w]) => { eis(isCode(c) && isObject(w) && /^#[0-9a-f]{6}$/i.test(w.hex) && families.includes(w.familie), 'kleur ' + c); return [c, { hex: w.hex, familie: w.familie }]; })); };
  const keurRaster = (r, k) => {
    eis(Array.isArray(r) && r.length === N, 'aantal vakjes'); const codes = r.filter(c => c !== null);
    eis(codes.every(c => isCode(c) && (bekend.has(c) || Object.hasOwn(k, c))), 'onbekende code'); eis(new Set(codes).size === codes.length, 'dubbele code');
    for (const c in VAST) eis(r[VAST[c]] === c, c + ' staat niet op zijn vaste plaats'); return [...r];
  };
  const keurTekst = t => { eis(typeof t === 'string' && t.length <= 60, 'tekst'); return t; };
  eis(isObject(s) && s.versie === 1, 'versie');
  const kleuren = keurKleuren(s.kleuren), raster = keurRaster(s.raster, kleuren);
  eis(Array.isArray(s.vorige) && s.vorige.length <= MAXVORIGE, 'vorige indelingen');
  const vorige = s.vorige.map(v => { eis(isObject(v), 'vorige indeling'); const k = keurKleuren(v.kleuren); return { raster: keurRaster(v.raster, k), kleuren: k, tekst: keurTekst(v.tekst), tijd: keurTekst(v.tijd) }; });
  eis(isObject(s.ligging), 'ligging');
  const ligging = Object.fromEntries(Object.entries(s.ligging).map(([c, i]) => { eis(isCode(c) && (i === null || isPlaats(i)), 'ligging ' + c); return [c, i]; }));
  eis(Array.isArray(s.stappen) && s.stappen.length <= 3 * N, 'verhuislijst');
  const stappen = s.stappen.map(t => {
    eis(isObject(t) && isCode(t.code) && ['zet', 'opzij', 'uit'].includes(t.soort) && (t.van === null || isPlaats(t.van)) && (t.soort === 'zet' ? isPlaats(t.naar) : t.naar === null) && typeof t.klaar === 'boolean', 'verhuislijst');
    return { code: t.code, soort: t.soort, van: t.van, naar: t.naar, klaar: t.klaar };
  });
  eis(stappen.every((t, i) => !t.klaar || i === 0 || stappen[i - 1].klaar), 'volgorde van de verhuislijst');
  const schoon = { versie: 1, raster, kleuren, vorige, ligging, stappen };
  // Is alles afgevinkt, dan moet de tas er precies uitzien zoals het raster.
  const eind = nuInTas(vinkAf(schoon, N * 3)), doel = plaatsen(raster);
  eis(Object.keys(doel).every(c => eind[c] === doel[c]) && Object.keys(eind).every(c => c in doel || eind[c] === null), 'verhuislijst past niet bij de tas');
  return schoon;
}
export function leesBackup(tekst, lijst, families) {
  let b; try { b = JSON.parse(tekst); } catch { throw new Error('Dit is geen back-up van Wegwijzer.'); }
  if (b?.app !== 'wegwijzer' || b.soort !== 'back-up') throw new Error('Dit is geen back-up van Wegwijzer.');
  if (b.versie !== 1) throw new Error('Deze back-up komt uit een nieuwere versie van de app. Vernieuw de app eerst.');
  try { return { stand: keurStand(b.stand, lijst, families), gemaakt: String(b.gemaakt) }; } catch (f) { throw new Error('Deze back-up is beschadigd en wordt niet gebruikt. ' + f.message); }
}
