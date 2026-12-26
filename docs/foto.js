// Haalt de belangrijkste kleuren uit een foto en zoekt er markers bij. Geen scherm, geen opslag: de foto komt hier enkel als rij kleurpunten binnen.
import { oklab } from './cirkel.js';

export const MINKLEUREN = 3, MAXKLEUREN = 12;
const hexVan = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const ver = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// Hoe dicht liggen twee kleuren voor wie kleurt? De kleurtoon weegt zwaarder dan licht of donker: donkergroen hoort bij een groene marker, niet bij een grijze.
// Bijna zwart is gewoon zwart: donkerder dan de zwarte marker kan niet, en een zweem kleur zie je daarin niet.
const LICHT = .5; // zo zwaar weegt licht of donker mee
const punt = hex => { const [L, a, b] = oklab(hex), zweem = Math.min(1, Math.max(0, (L - .14) / .22)) * 1.5; return [LICHT * Math.max(L, .27), a * zweem, b * zweem]; };

// Voegt punten met bijna dezelfde kleur samen. rgba = rood, groen, blauw en dekking per punt, zoals een canvas ze geeft.
// Wit telt niet mee: dat is het papier zelf.
export function telKleuren(rgba) {
  const bakken = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const s = (rgba[i] >> 3) << 10 | (rgba[i + 1] >> 3) << 5 | rgba[i + 2] >> 3; let b = bakken.get(s); if (!b) bakken.set(s, b = [0, 0, 0, 0]);
    b[0] += rgba[i]; b[1] += rgba[i + 1]; b[2] += rgba[i + 2]; b[3]++;
  }
  return [...bakken.values()].map(([r, g, b, n]) => { const hex = hexVan(r / n, g / n, b / n); return { hex, n, lab: punt(hex) }; }).filter(p => p.lab[0] < .96 * LICHT || Math.hypot(p.lab[1], p.lab[2]) > .03);
}

// De belangrijkste kleuren, grootste eerst. Kleine maar opvallende kleuren krijgen ook een kans: een rode bloem in een groen veld telt mee.
// 'rang' zegt hoe opvallend een kleur is (0 = eerst gekozen). 'op' betekent dat de foto geen andere kleuren meer heeft.
function hoofdkleuren(punten, aantal) {
  const totaal = punten.reduce((s, p) => s + p.n, 0); if (!totaal) return { l: [], op: true };
  // Hoeveel punten hebben ongeveer deze kleur? Zo wint een vlak van losse spikkels.
  const vak = l => l.map(v => Math.round(v / .05)), sleutel = v => v.join(), dicht = new Map();
  for (const p of punten) { const s = sleutel(vak(p.lab)); dicht.set(s, (dicht.get(s) ?? 0) + p.n); }
  const kandidaten = punten.map(p => { const v = vak(p.lab); let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) n += dicht.get(sleutel([v[0] + a, v[1] + b, v[2] + c])) ?? 0; return { ...p, buurt: n / totaal, C: Math.hypot(p.lab[1], p.lab[2]) }; }).filter(p => p.buurt > .004);
  const kern = [];
  while (kern.length < aantal) {
    let best = null, top = 0;
    for (const p of kandidaten) { const d = kern.length ? Math.min(...kern.map(k => ver(k, p.lab))) : .2; if (d < .07) continue; const s = p.buurt ** .3 * Math.min(d, .4) * (1 + 4 * p.C); if (s > top) { top = s; best = p; } }
    if (!best) break; kern.push(best.lab);
  }
  // Schuif elke kleur naar het midden van haar eigen groep.
  let groepen = [];
  for (let ronde = 0; ronde < 6; ronde++) {
    groepen = kern.map(() => ({ n: 0, som: [0, 0, 0], l: [] }));
    for (const p of punten) { let w = 0, m = Infinity; kern.forEach((k, i) => { const d = ver(k, p.lab); if (d < m) { m = d; w = i; } }); if (m > .12) continue; const g = groepen[w]; g.n += p.n; g.l.push(p); p.lab.forEach((v, i) => { g.som[i] += v * p.n; }); }
    groepen.forEach((g, i) => { if (g.n) kern[i] = g.som.map(v => v / g.n); });
  }
  // Toon een kleur die echt in de foto zit, niet een berekend gemiddelde.
  const uit = groepen.map((g, i) => g.n ? { deel: g.n / totaal, rang: i, ...g.l.reduce((a, p) => ver(p.lab, kern[i]) < ver(a.lab, kern[i]) ? p : a) } : null).filter(Boolean).sort((a, b) => b.deel - a.deel);
  return { l: uit.filter((k, i) => uit.slice(0, i).every(x => ver(x.lab, k.lab) > .04)), op: kern.length < aantal };
}

// Hoe goed past een marker bij een kleur uit de foto? Verschil in helderheid weegt minder dan een andere kleurtoon.
function past(k, m) {
  const C = Math.hypot(k[1], k[2]), M = Math.hypot(m[1], m[2]), zelfde = C && M ? (k[1] * m[1] + k[2] * m[2]) / (C * M) : 1;
  return Math.hypot(.56 / LICHT * (k[0] - m[0]), .7 * (C - M), 1.5 * C * Math.sqrt(Math.max(0, 2 - 2 * zelfde)));
}

// De belangrijkste kleuren met bij elk de best passende marker, grootste kleur eerst: { hex, deel, code, afstand }.
// Hebben twee kleuren dezelfde marker nodig, dan tellen ze als één en komt er een andere kleur bij.
// Fluo doet niet mee: die kleuren zijn in het echt veel feller dan op het scherm.
export function kiesUitFoto(punten, aantal, codes, kleuren) {
  const pot = codes.filter(c => !c.startsWith('FY')).map(code => ({ code, lab: punt(kleuren[code].hex) })); if (!pot.length) return [];
  let uit = [];
  for (let n = aantal; n <= aantal + 16; n++) {
    const per = new Map(), { l, op } = hoofdkleuren(punten, n);
    for (const k of l) {
      let code, afstand = Infinity; for (const p of pot) { const d = past(k.lab, p.lab); if (d < afstand) { afstand = d; code = p.code; } }
      const al = per.get(code); if (al) { al.deel += k.deel; al.rang = Math.min(al.rang, k.rang); } else per.set(code, { hex: k.hex, deel: k.deel, rang: k.rang, code, afstand });
    }
    uit = [...per.values()]; if (uit.length >= aantal || op) break;
  }
  return uit.sort((a, b) => a.rang - b.rang).slice(0, aantal).sort((a, b) => b.deel - a.deel).map(({ hex, deel, code, afstand }) => ({ hex, deel, code, afstand }));
}
// De markers die het dichtst bij een kleur liggen, beste eerst: { code, afstand }.
export function bestePassend(hex, codes, kleuren, aantal = 1) { const k = punt(hex); return codes.filter(c => !c.startsWith('FY')).map(code => ({ code, afstand: past(k, punt(kleuren[code].hex)) })).sort((a, b) => a.afstand - b.afstand).slice(0, aantal); }
export const oordeel = afstand => afstand < .03 ? 'past goed' : afstand < .08 ? 'komt in de buurt' : 'geen marker past echt, dit is de beste';
