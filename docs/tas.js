// De regels van de tas: toevoegen, verwijderen, verhuislijst, ongedaan maken en back-up. Geen scherm en geen opslag.
// Een 'stand' bevat alles wat van de gebruikster is:
//   raster      294 plaatsen met een code of null: zo hoort de tas te zijn
//   kleuren     kleur en familie van wat ze zelf toevoegde
//   vorige      eerdere indelingen, voor Ongedaan maken
//   ligging     waar elke marker lag toen de verhuislijst gemaakt werd (null = in de hand)
//   stappen     de verhuislijst, met wat al afgevinkt is
//   ontbreekt   markers zonder vinkje: ze hebben een plaats, maar zitten nog niet in de tas
import { KOL, N, VAST, gesplitst } from './cirkel.js';
import { isLeeg, keurKeuze } from './keuze.js';

export const MAXCODE = 7, MAXVORIGE = 100;
export const plek = i => ({ rij: Math.floor(i / KOL) + 1, kolom: i % KOL + 1 });
const plaatsen = raster => Object.fromEntries(raster.map((c, i) => [c, i]).filter(([c]) => c));

export const beginStand = indeling => { const raster = indeling.raster.flat(); return { versie: 1, raster, kleuren: {}, vorige: [], ligging: plaatsen(raster), stappen: [], ontbreekt: [] }; };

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
  // Wat ontbreekt, komt niet in de verhuislijst: dat krijgt later gewoon zijn vinkje.
  const ligging = nuInTas(stand), ontbreekt = stand.ontbreekt.filter(c => raster.includes(c));
  return { versie: 1, raster, kleuren, vorige, ligging, stappen: maakStappen(ligging, raster.map(c => ontbreekt.includes(c) ? null : c)), ontbreekt };
}
const onthoud = (stand, tekst, tijd) => [...stand.vorige, { raster: stand.raster, kleuren: stand.kleuren, tekst, tijd }].slice(-MAXVORIGE);
export const voegToe = (stand, code, kleur, raster, tijd) => wissel(stand, raster, { ...stand.kleuren, [code]: { hex: kleur.hex, familie: kleur.familie } }, onthoud(stand, `${code} toegevoegd`, tijd));

// Het vakje komt vrij en alle andere markers blijven staan. Ze neemt de marker er meteen uit, dus die stap staat al afgevinkt.
// De kleur zelf blijft bekend, voor als ze later een nieuwe koopt.
export function verwijder(stand, code, tijd) {
  if (code in VAST || !stand.raster.includes(code)) throw new Error(`${code} kan niet verwijderd worden.`);
  const nieuw = wissel(stand, stand.raster.map(c => c === code ? null : c), stand.kleuren, onthoud(stand, `${code} verwijderd`, tijd));
  if (nieuw.ligging[code] === null) delete nieuw.ligging[code];
  const weg = nieuw.stappen.filter(s => s.code === code).map(s => ({ ...s, klaar: true }));
  return { ...nieuw, stappen: [...weg, ...nieuw.stappen.filter(s => s.code !== code)] };
}
// Zat deze kleur vroeger al in de tas en is dat vakje nog vrij? Dan mag ze gewoon terug. Anders null.
export function opOudePlaats(stand, code, kleuren) {
  const v = stand.vorige.findLast(v => v.raster.includes(code)), i = v ? v.raster.indexOf(code) : -1;
  if (i < 0 || stand.raster[i] !== null || stand.raster.includes(code)) return null;
  const raster = stand.raster.with(i, code), stukken = gesplitst(stand.raster, kleuren);
  return gesplitst(raster, kleuren).every(f => stukken.includes(f)) ? raster : null;
}
export const maakOngedaan = stand => { const v = stand.vorige.at(-1); return wissel(stand, v.raster, v.kleuren, stand.vorige.slice(0, -1)); };
// De lijst loopt altijd van boven naar onder: de eerste 'aantal' stappen zijn gedaan, de rest niet. Zo liggen er nooit twee markers in één vakje.
export const vinkAf = (stand, aantal) => ({ ...stand, stappen: stand.stappen.map((s, i) => ({ ...s, klaar: i < aantal })) });
export const nogTeDoen = stand => stand.stappen.filter(s => !s.klaar).length;

// ---- Vinkjes ----
// Zegt welke markers nog ontbreken; al de rest zit op zijn plaats. Kan enkel als er niets meer te verhuizen valt.
export function zetOntbreekt(stand, codes) {
  if (nogTeDoen(stand)) throw new Error('Werk eerst je verhuislijst af.');
  const weg = new Set(codes), ontbreekt = stand.raster.filter(c => c && weg.has(c));
  return { ...stand, ligging: Object.fromEntries(Object.entries(plaatsen(stand.raster)).filter(([c]) => !weg.has(c))), stappen: [], ontbreekt };
}
export const vinkje = (stand, code, aan) => zetOntbreekt(stand, aan ? stand.ontbreekt.filter(c => c !== code) : [...stand.ontbreekt, code]);

// Versie 3 bevat ook de kleurkeuze, versie 2 de vinkjes. Zijn die er niet, dan blijft het versie 1.
export const maakBackup = (stand, tijd, keuze = null) => JSON.stringify({ app: 'wegwijzer', soort: 'back-up', versie: keuze && !isLeeg(keuze) ? 3 : stand.ontbreekt.length ? 2 : 1, gemaakt: tijd, stand, ...(keuze && !isLeeg(keuze) ? { kleurkeuze: keuze } : {}) }, null, 1);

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
  // Gegevens van voor de vinkjes hebben dit deel niet: toen zat alles in de tas.
  const ontbreekt = s.ontbreekt ?? []; eis(Array.isArray(ontbreekt) && new Set(ontbreekt).size === ontbreekt.length && ontbreekt.every(c => typeof c === 'string' && raster.includes(c)), 'vinkjes');
  const schoon = { versie: 1, raster, kleuren, vorige, ligging, stappen, ontbreekt: [...ontbreekt] };
  // Is alles afgevinkt, dan moet de tas er precies uitzien zoals het raster.
  const eind = nuInTas(vinkAf(schoon, N * 3)), doel = plaatsen(raster);
  eis(Object.keys(doel).every(c => ontbreekt.includes(c) ? !(c in eind) : eind[c] === doel[c]) && Object.keys(eind).every(c => c in doel || eind[c] === null), 'verhuislijst past niet bij de tas');
  return schoon;
}
export function leesBackup(tekst, lijst, families) {
  let b; try { b = JSON.parse(tekst); } catch { throw new Error('Dit is geen back-up van Wegwijzer.'); }
  if (b?.app !== 'wegwijzer' || b.soort !== 'back-up') throw new Error('Dit is geen back-up van Wegwijzer.');
  if (![1, 2, 3].includes(b.versie)) throw new Error('Deze back-up komt uit een nieuwere versie van de app. Vernieuw de app eerst.');
  try { return { stand: keurStand(b.stand, lijst, families), keuze: b.versie === 3 ? keurKeuze(b.kleurkeuze) : null, gemaakt: String(b.gemaakt) }; } catch (f) { throw new Error('Deze back-up is beschadigd en wordt niet gebruikt. ' + f.message); }
}
