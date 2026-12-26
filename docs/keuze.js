// De regels van de kleurkeuze: markers die op zijn, sferen, willekeurig kiezen, kleurboeken, geschiedenis en favorieten. Geen scherm en geen opslag.
//   boeken         { id, titel, paginas, klaar: [nummers] }
//   op             [codes] van markers die leeg zijn: die stelt de app niet voor
//   geschiedenis   { id, tijd, boek: { id, titel } of null, pagina, sfeer, manier, stiften: [codes], favoriet }, nieuwste eerst
//                  Bij reeks, buur, tegen en drie staan de stiften per drie: licht, midden, donker.
import { oklab } from './cirkel.js';

export const MAXSTIFTEN = 20, MAXPAGINAS = 500, MAXTITEL = 80, MAXBOEKEN = 200, MAXGESCHIEDENIS = 100, MAXFAVORIETEN = 300;
export const legeKeuze = () => ({ versie: 1, boeken: [], geschiedenis: [], op: [] });
export const isLeeg = k => !k.boeken.length && !k.geschiedenis.length && !k.op?.length;

// Een sfeer kijkt naar de kleur zelf. L = helderheid (0 tot 1), C = hoe fel, h = plaats in de regenboog in graden.
export const SFEREN = {
  alles: { naam: 'Alle kleuren', past: () => true },
  warm: { naam: 'Warm', past: k => k.C > .045 && (k.h < 112 || k.h > 350) && k.familie !== 'Grijs en zwart' },
  koel: { naam: 'Koel', past: k => k.C > .02 && k.h > 150 && k.h < 325 },
  winter: { naam: 'Winter', past: k => (k.C > .012 && k.h > 185 && k.h < 300 && k.familie !== 'Paars') || (k.familie === 'Grijs en zwart' && k.L > .6 && k.h > 150 && k.h < 300) },
  herfst: { naam: 'Herfst', past: k => k.L > .3 && k.L < .8 && k.C > .045 && k.h > 15 && k.h < 125 && k.familie !== 'Roze en magenta' && !k.code.startsWith('FY') },
  pastel: { naam: 'Pastel', past: k => k.L > .83 && k.C > .012 && k.C < .1 }
};
const meet = (code, { hex, familie }) => { const [L, a, b] = oklab(hex); return { code, familie, L, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360, lab: [L, a, b] }; };
export const inSfeer = (codes, kleuren, sfeer) => codes.filter(c => SFEREN[sfeer].past(meet(c, kleuren[c])));

const loting = (lijst, toeval) => { const l = [...lijst]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(toeval() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
// Kiest willekeurig, maar vermijdt markers die bijna dezelfde kleur hebben, zolang er andere zijn.
// 'al' zijn markers die al gekozen zijn: daar moeten de nieuwe van verschillen.
export function kiesStiften(codes, kleuren, aantal, toeval = Math.random, al = []) {
  const lab = Object.fromEntries([...codes, ...al].map(c => [c, meet(c, kleuren[c]).lab])), pot = loting(codes.filter(c => !al.includes(c)), toeval), uit = [];
  const ver = (a, b) => Math.hypot(...lab[a].map((v, i) => v - lab[b][i]));
  for (const minst of [.12, .08, .05, 0]) for (const c of pot) if (uit.length < aantal && !uit.includes(c) && [...uit, ...al].every(x => ver(x, c) >= minst)) uit.push(c);
  return uit;
}

// ---- Hoe combineren ----
// Een code van Ohuhu bestaat uit letters (kleurfamilie), één cijfer (hoe fel) en een of twee cijfers (hoe donker).
// Kleuren met dezelfde letters en hetzelfde eerste cijfer vormen een reeks: die mengen volgens Ohuhu goed.
export const MANIEREN = { verrassing: 'Verrassing', reeks: 'Licht, midden, donker', buur: 'Buurkleuren', tegen: 'Tegengestelde kleuren', drie: 'Drie hoeken van de kleurencirkel', foto: 'Uit een foto', rad: 'Met het keuzerad' };
export const isLos = manier => ['verrassing', 'foto', 'rad'].includes(manier); // losse stiften, niet per drie in een reeks
export const reeksNaam = code => /^([A-Z]+\d)\d{1,2}$/.exec(code)?.[1] ?? null;
const hoek = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

// Alle drietallen licht, midden, donker die in een sfeer passen. 'bekend' zegt of een code uit de lijst van Ohuhu komt.
export function drietallen(codes, kleuren, sfeer, bekend = () => true) {
  const groepen = new Map(), { past } = SFEREN[sfeer];
  for (const c of codes) { const n = bekend(c) && !c.startsWith('FY') && reeksNaam(c); if (n) groepen.set(n, [...(groepen.get(n) ?? []), meet(c, kleuren[c])]); } // FY is fluo: elke code is daar een andere kleur
  const uit = [];
  for (const [naam, l] of groepen) {
    l.sort((a, b) => b.L - a.L);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) for (let k = j + 1; k < l.length; k++) {
      const d = [l[i], l[j], l[k]]; if (d[0].L - d[1].L < .05 || d[1].L - d[2].L < .05) continue; // duidelijk verschil tussen de drie
      if (d.some(x => d.some(y => x.C > .03 && y.C > .03 && hoek(x.h, y.h) > 35))) continue; // zelfde kleur, enkel lichter of donkerder
      if (!past(d[1]) || d.filter(past).length < 2 || (sfeer === 'pastel' && d[2].L < .74)) continue;
      const a = d.reduce((s, x) => s + x.lab[1], 0) / 3, b = d.reduce((s, x) => s + x.lab[2], 0) / 3;
      uit.push({ naam, codes: d.map(x => x.code), C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 });
    }
  }
  return uit;
}
// Elke reeks heeft evenveel kans, ook als er weinig drietallen in zitten.
function lootReeks(lijst, toeval) { const namen = [...new Set(lijst.map(r => r.naam))], n = namen[Math.floor(toeval() * namen.length)], l = lijst.filter(r => r.naam === n); return l[Math.floor(toeval() * l.length)] ?? null; }
export const kiesReeks = (lijst, toeval = Math.random, niet = null) => lootReeks(lijst.some(r => r.naam !== niet) ? lijst.filter(r => r.naam !== niet) : lijst, toeval);

// Welke hoek op de kleurencirkel hoort er bij de volgende reeks?
const VERBAND = {
  buur: [(h, a) => hoek(h, a) >= 25 && hoek(h, a) <= 60, (h, a, b) => hoek(h, a) >= 25 && hoek(h, b) >= 25 && Math.min(hoek(h, a), hoek(h, b)) <= 60],
  tegen: [(h, a) => hoek(h, a) >= 155, (h, a, b) => Math.min(hoek(h, a), hoek(h, b)) >= 25 && Math.min(hoek(h, a), hoek(h, b)) <= 60],
  drie: [(h, a) => hoek(h, a) >= 100 && hoek(h, a) <= 140, (h, a, b) => hoek(h, a) >= 100 && hoek(h, b) >= 100]
};
// Twee of drie reeksen die samen passen. Geeft { manier, reeksen } of null als het met deze markers niet lukt.
export function kiesSamen(lijst, aantal, toeval = Math.random) {
  const kleurig = lijst.filter(r => r.C > .04), wegen = loting(aantal === 3 ? ['buur', 'tegen', 'drie'] : ['buur', 'tegen'], toeval); // grijs heeft geen vaste plaats op de cirkel
  for (const manier of wegen) for (let poging = 0; poging < 300; poging++) {
    const reeksen = [lootReeks(kleurig, toeval)]; if (!reeksen[0]) return null;
    while (reeksen.length < aantal) { const r = lootReeks(kleurig.filter(r => !reeksen.some(x => x.naam === r.naam) && VERBAND[manier][reeksen.length - 1](r.h, ...reeksen.map(x => x.h))), toeval); if (!r) break; reeksen.push(r); }
    if (reeksen.length === aantal) return { manier, reeksen };
  }
  return null;
}

// ---- Kleurboeken ----
export const vrijePaginas = b => Array.from({ length: b.paginas }, (_, i) => i + 1).filter(n => !b.klaar.includes(n));
// Kiest een pagina die nog niet klaar is. 'niet' is de pagina die er al stond.
export const kiesPagina = (b, toeval = Math.random, niet = null) => { const v = vrijePaginas(b), w = v.filter(n => n !== niet), l = w.length ? w : v; return l.length ? l[Math.floor(toeval() * l.length)] : null; };
// Kiest een boek. Moet er ook een pagina bij, dan enkel uit boeken die nog niet uit zijn.
export const kiesBoek = (boeken, metPagina, toeval = Math.random, niet = null) => { const v = boeken.filter(b => !metPagina || vrijePaginas(b).length), w = v.filter(b => b.id !== niet), l = w.length ? w : v; return l.length ? l[Math.floor(toeval() * l.length)] : null; };

function keurInvoer(boeken, id, titel, paginas) {
  const t = titel.trim().replace(/\s+/g, ' ');
  if (!t) throw new Error('Vul een titel in.');
  if (t.length > MAXTITEL) throw new Error(`Een titel telt hoogstens ${MAXTITEL} tekens.`);
  if (!Number.isInteger(paginas) || paginas < 1 || paginas > MAXPAGINAS) throw new Error(`Vul een aantal pagina's in van 1 tot ${MAXPAGINAS}.`);
  if (boeken.some(b => b.id !== id && b.titel.toLowerCase() === t.toLowerCase())) throw new Error('Dit kleurboek staat al in de lijst.');
  return t;
}
export function voegBoekToe(k, id, titel, paginas) {
  if (k.boeken.length >= MAXBOEKEN) throw new Error(`Er passen hoogstens ${MAXBOEKEN} kleurboeken in de lijst.`);
  return { ...k, boeken: [...k.boeken, { id, titel: keurInvoer(k.boeken, id, titel, paginas), paginas, klaar: [] }].sort((a, b) => a.titel.localeCompare(b.titel, 'nl', { numeric: true })) };
}
export function wijzigBoek(k, id, titel, paginas) {
  const t = keurInvoer(k.boeken, id, titel, paginas);
  return { ...k, boeken: k.boeken.map(b => b.id === id ? { ...b, titel: t, paginas, klaar: b.klaar.filter(n => n <= paginas) } : b).sort((a, b) => a.titel.localeCompare(b.titel, 'nl', { numeric: true })),
    geschiedenis: k.geschiedenis.map(g => g.boek?.id === id ? { ...g, boek: { id, titel: t } } : g) };
}
// De geschiedenis onthoudt de titel, ook als het boek weg is.
export const verwijderBoek = (k, id) => ({ ...k, boeken: k.boeken.filter(b => b.id !== id) });
export const zetPagina = (k, id, nr, klaar) => ({ ...k, boeken: k.boeken.map(b => b.id === id && nr >= 1 && nr <= b.paginas ? { ...b, klaar: klaar ? [...new Set([...b.klaar, nr])].sort((x, y) => x - y) : b.klaar.filter(n => n !== nr) } : b) });

// ---- Markers die op zijn ----
export const zetOp = (k, code, leeg) => ({ ...k, op: leeg ? [...new Set([...k.op, code])] : k.op.filter(c => c !== code) });

// ---- Geschiedenis en favorieten ----
// Bewaart de laatste keuzes. Een favoriet verdwijnt nooit vanzelf.
export function onthoudKeuze(k, item) { let n = 0; return { ...k, geschiedenis: [item, ...k.geschiedenis].filter(g => g.favoriet || ++n <= MAXGESCHIEDENIS) }; }
export function zetFavoriet(k, id, aan) {
  if (aan && k.geschiedenis.filter(g => g.favoriet).length >= MAXFAVORIETEN) throw new Error(`Je kunt hoogstens ${MAXFAVORIETEN} favorieten bewaren.`);
  return { ...k, geschiedenis: k.geschiedenis.map(g => g.id === id ? { ...g, favoriet: aan } : g) };
}
export const verwijderKeuze = (k, id) => ({ ...k, geschiedenis: k.geschiedenis.filter(g => g.id !== id) });

// Kijkt alles na en geeft een schone kopie terug. Klopt er iets niet, dan volgt een fout.
export function keurKeuze(k) {
  const eis = (ok, wat) => { if (!ok) throw new Error('Ongeldige gegevens: ' + wat); };
  const isObject = o => o !== null && typeof o === 'object' && !Array.isArray(o), isId = i => typeof i === 'string' && /^[\w-]{1,40}$/.test(i), isTitel = t => typeof t === 'string' && t.length > 0 && t.length <= MAXTITEL, isPagina = (n, max = MAXPAGINAS) => Number.isInteger(n) && n >= 1 && n <= max;
  const uniek = (l, wat) => eis(new Set(l).size === l.length, wat);
  eis(isObject(k) && k.versie === 1, 'versie van de kleurkeuze'); eis(Array.isArray(k.boeken) && k.boeken.length <= MAXBOEKEN, 'kleurboeken'); eis(Array.isArray(k.geschiedenis) && k.geschiedenis.length <= MAXGESCHIEDENIS + MAXFAVORIETEN, 'geschiedenis');
  const boeken = k.boeken.map(b => { eis(isObject(b) && isId(b.id) && isTitel(b.titel) && isPagina(b.paginas) && Array.isArray(b.klaar) && b.klaar.every(n => isPagina(n, b.paginas)), 'kleurboek'); uniek(b.klaar, 'pagina'); return { id: b.id, titel: b.titel, paginas: b.paginas, klaar: [...b.klaar] }; });
  const geschiedenis = k.geschiedenis.map(g => {
    eis(isObject(g) && isId(g.id) && typeof g.tijd === 'string' && g.tijd.length <= 40 && (g.boek === null || (isObject(g.boek) && isId(g.boek.id) && isTitel(g.boek.titel))) && (g.pagina === null || (g.boek && isPagina(g.pagina))) && Object.hasOwn(SFEREN, g.sfeer) && Object.hasOwn(MANIEREN, g.manier ?? 'verrassing') && Array.isArray(g.stiften) && g.stiften.length <= MAXSTIFTEN && g.stiften.every(c => typeof c === 'string' && /^[A-Z0-9]{1,7}$/.test(c)) && typeof g.favoriet === 'boolean', 'geschiedenis');
    uniek(g.stiften, 'stiften'); if (!isLos(g.manier ?? 'verrassing')) eis(g.stiften.length > 0 && g.stiften.length % 3 === 0, 'reeksen'); return { id: g.id, tijd: g.tijd, boek: g.boek && { id: g.boek.id, titel: g.boek.titel }, pagina: g.pagina, sfeer: g.sfeer, manier: g.manier ?? 'verrassing', stiften: [...g.stiften], favoriet: g.favoriet };
  });
  uniek(boeken.map(b => b.id), 'kleurboek'); uniek(geschiedenis.map(g => g.id), 'geschiedenis');
  const op = k.op ?? []; eis(Array.isArray(op) && op.length <= 500 && op.every(c => typeof c === 'string' && /^[A-Z0-9]{1,7}$/.test(c)), 'markers die op zijn'); uniek(op, 'markers die op zijn');
  return { versie: 1, boeken, geschiedenis, op: [...op] };
}
