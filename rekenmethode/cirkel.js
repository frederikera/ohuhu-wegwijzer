// Rekenmethode voor de kleurencirkel. Geen externe bibliotheken nodig, werkt in de browser en in Node.
// Een raster is een lijst van 294 plaatsen (rij * 21 + kolom, vanaf 0) met een code of null.
export const KOL = 21, RIJ = 14, N = KOL * RIJ;
export const VAST = { R210: 0, 120: 1 }; // startpunt linksboven en zwart ernaast: deze twee verhuizen nooit

const rij = i => (i / KOL) | 0, kol = i => i % KOL;
export const diepte = i => Math.min(rij(i), kol(i), RIJ - 1 - rij(i), KOL - 1 - kol(i)); // 0 = buitenrand, 6 = midden
const buren = Array.from({ length: N }, (_, i) => [
  rij(i) > 0 ? i - KOL : -1, rij(i) < RIJ - 1 ? i + KOL : -1,
  kol(i) > 0 ? i - 1 : -1, kol(i) < KOL - 1 ? i + 1 : -1].filter(j => j >= 0));

// Kleur omzetten naar OKLab: daarin komt afstand overeen met wat het oog ziet. L = helderheid (0 tot 1).
export function oklab(hex) {
  const [r, g, b] = [1, 3, 5].map(p => { const v = parseInt(hex.slice(p, p + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
const afstand2 = (p, q) => (p[0] - q[0]) ** 2 + 3.24 * ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); // tint telt 1,8 keer zwaarder dan helderheid

// Voorstel voor de familie van een nieuwe kleur: de 5 meest gelijkende kleuren stemmen mee.
export function stelFamilieVoor(hex, kleuren) {
  const p = oklab(hex), stem = {};
  Object.values(kleuren).map(k => [Math.sqrt(afstand2(p, oklab(k.hex))), k.familie]).sort((a, b) => a[0] - b[0]).slice(0, 5)
    .forEach(([d, f]) => stem[f] = (stem[f] || 0) + 1 / (d + .005));
  return Object.entries(stem).sort((a, b) => b[1] - a[1])[0][0];
}

// Welke families liggen in meer dan een stuk? Een schuine aansluiting telt als verbonden. Leeg = alles in orde.
export function gesplitst(raster, kleuren) {
  const zien = new Set(), n = {};
  raster.forEach((c, i) => { if (!c || zien.has(i)) return; const f = kleuren[c].familie, q = [i]; n[f] = (n[f] || 0) + 1; zien.add(i);
    while (q.length) { const a = q.pop(); for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const r = rij(a) + y, k = kol(a) + x, j = r * KOL + k;
      if (r >= 0 && k >= 0 && r < RIJ && k < KOL && raster[j] && !zien.has(j) && kleuren[raster[j]].familie === f) { zien.add(j); q.push(j); } } } });
  return Object.keys(n).filter(f => n[f] > 1);
}

// Verschil tussen twee rasters: welke markers moeten verhuizen?
export function verhuizingen(oud, nieuw) {
  const was = new Map(oud.map((c, i) => [c, i])), uit = [];
  nieuw.forEach((c, i) => { if (c && was.get(c) !== i) uit.push({ code: c, van: was.has(c) ? { rij: rij(was.get(c)) + 1, kolom: kol(was.get(c)) + 1 } : null, naar: { rij: rij(i) + 1, kolom: kol(i) + 1 } }); });
  return uit;
}

// RUSTIG: zoekt de goedkoopste ketting van verschuivingen, van de beste plaats tot een vrij vakje in het midden.
// kleuren = { code: { hex, familie } }, met de nieuwe code er al in. rust: hoger = minder verhuizingen.
export function voegRustigToe(raster, code, kleuren, rust = .03) {
  if (raster.includes(code)) throw new Error(code + ' zit al in de tas');
  if (!raster.includes(null)) throw new Error('De tas is vol');
  const lab = {}; for (const c of [...raster, code]) if (c) lab[c] = oklab(kleuren[c].hex);
  const fam = c => kleuren[c].familie, f = fam(code);
  const per = {}; raster.forEach((c, i) => { if (c && !(c in VAST) && fam(c) === f) (per[diepte(i)] ||= []).push(lab[c][0]); });
  const dichtst = d => { let b = null; for (const k in per) if (b === null || Math.abs(k - d) < Math.abs(b - d)) b = k; return b === null ? null : per[b].reduce((x, y) => x + y) / per[b].length; };
  let ruim = false;
  const past = (c, i) => { // hoe slecht past marker c op plaats i?
    const b = buren[i].map(j => raster[j]).filter(x => x && x !== c); let s = 0;
    for (const x of b) s += Math.sqrt(afstand2(lab[c], lab[x])); const L = dichtst(diepte(i));
    const vreemd = ruim && !b.some(x => fam(x) === fam(c)) ? 1 : 0;
    return (b.length ? s / b.length : .5) + (L === null || fam(c) !== f ? 0 : Math.abs(lab[c][0] - L)) * .5 + vreemd;
  };
  const mag = i => { const c = raster[i]; if (c) return !(c in VAST) && fam(c) === f; return buren[i].some(j => raster[j] && fam(raster[j]) === f); };
  const zoek = mag => { const kost = Array(N).fill(Infinity), vorig = Array(N).fill(-1), klaar = Array(N).fill(false);
    for (let i = 0; i < N; i++) if (mag(i)) kost[i] = rust + past(code, i);
    for (;;) { let i = -1; for (let j = 0; j < N; j++) if (!klaar[j] && kost[j] < Infinity && (i < 0 || kost[j] < kost[i])) i = j;
      if (i < 0) return null; klaar[i] = true;
      if (!raster[i]) { const pad = []; for (let j = i; j >= 0; j = vorig[j]) pad.unshift(j); return pad; }
      const c = raster[i], nu = past(c, i);
      for (let j = 0; j < N; j++) if (!klaar[j] && j !== i && mag(j)) { const k = kost[i] + rust + Math.max(0, past(c, j) - nu * .5); if (k < kost[j]) { kost[j] = k; vorig[j] = i; } } } };
  const voer = pad => { if (!pad) return null; const uit = raster.slice(); let hand = code; for (const i of pad) { const t = uit[i]; uit[i] = hand; hand = t; } return gesplitst(uit, kleuren).length ? null : uit; };
  const binnen = voer(zoek(mag)); if (binnen) return binnen; // binnen de eigen familie gelukt
  // Eigen familie raakt geen vrij vakje meer: dan mag de ketting door een buurfamilie, als een marker maar naast zijn eigen familie belandt.
  ruim = true; return voer(zoek(i => raster[i] ? !(raster[i] in VAST) : buren[i].some(j => raster[j]))); // null = gebruik berekenVolledig
}

// VOLLEDIG: berekent de hele cirkel opnieuw. Families blijven aaneengesloten, donker aan de rand, licht naar het midden.
// Draai dit in een Web Worker, zodat het scherm niet blokkeert.
function plaats(i) { // positie langs de cirkel: linksboven starten, omlaag, naar rechts, omhoog, terug naar links
  const d = diepte(i), r = rij(i) - d, k = kol(i) - d, b = KOL - 1 - 2 * d, h = RIJ - 1 - 2 * d;
  if (k === 0 && r < h) return 45 * r / h; if (r === h && k < b) return 45 + 80 * k / b;
  if (k === b && r > 0) return 125 + 45 * (h - r) / h; return 170 + 80 * (b - k) / b;
}
export function berekenVolledig(codes, kleuren, families, { stappen = 4e6, zaad = 1 } = {}) {
  if (codes.length > N) throw new Error('Er passen maar ' + N + ' markers in de tas');
  // Vul de tas van buiten naar binnen. Voor de laatste, onvolledige ring proberen we elke opstelling en houden we die waarbij geen familie breekt.
  const vol = []; let over = codes.length, rest = [];
  for (let d = 0; over > 0; d++) { const v = [...Array(N).keys()].filter(i => diepte(i) === d).sort((a, b) => plaats(a) - plaats(b)); if (v.length <= over) { vol.push(...v); over -= v.length; } else { rest = v; break; } }
  const volgorde = families.flatMap(f => codes.filter(c => kleuren[c].familie === f));
  if (volgorde.length !== codes.length) throw new Error('Een kleur heeft een onbekende familie');
  const keuzes = over ? [Array.from({ length: over }, (_, t) => rest[Math.floor(t * rest.length / over)]), ...rest.map((_, o) => Array.from({ length: over }, (_, t) => rest[(o + t) % rest.length]))] : [[]];
  let ring, minst = Infinity;
  for (const k of keuzes) { const r = [...vol, ...k].sort((a, b) => plaats(a) - plaats(b)), t = Array(N).fill(null); r.forEach((i, j) => t[i] = volgorde[j]); const b = gesplitst(t, kleuren).length; if (b < minst) { minst = b; ring = r; } if (!b) break; }
  const lab = {}; codes.forEach(c => lab[c] = oklab(kleuren[c].hex));
  const g = Array(N).fill(null), doel = Array(N).fill(0), leden = []; let p = 0;
  for (const f of families) {
    let cs = codes.filter(c => kleuren[c].familie === f).sort((a, b) => lab[a][0] - lab[b][0]), v = ring.slice(p, p += cs.length);
    for (const c of cs) if (c in VAST && v.includes(VAST[c])) { g[VAST[c]] = c; v = v.filter(i => i !== VAST[c]); cs = cs.filter(x => x !== c); }
    v.sort((a, b) => diepte(a) - diepte(b)); const som = {};
    v.forEach((i, t) => { g[i] = cs[t]; const s = som[diepte(i)] ||= [0, 0]; s[0] += lab[cs[t]][0]; s[1]++; });
    v.forEach(i => { const s = som[diepte(i)]; doel[i] = s[0] / s[1]; }); if (v.length > 1) leden.push(v);
  }
  const nr = new Map(codes.map((c, i) => [c, i])), n = codes.length, D = new Float64Array(n * n), L = codes.map(c => lab[c][0]), dp = [...Array(N).keys()].map(diepte);
  codes.forEach((a, i) => codes.forEach((b, j) => D[i * n + j] = afstand2(lab[a], lab[b])));
  const s = g.map(c => c ? nr.get(c) : -1), vast = codes.map(c => c in VAST);
  const om = Array.from({ length: N }, (_, i) => { const u = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const m = Math.abs(x) + Math.abs(y), r = rij(i) + y, k = kol(i) + x; if (m && m <= 2 && r >= 0 && k >= 0 && r < RIJ && k < KOL) u.push([r * KOL + k, m === 1 ? 1 : .3]); } return u; });
  const kost = i => { const a = s[i]; let e = (L[a] - doel[i]) ** 2;
    for (const [j, w] of om[i]) { const b = s[j]; if (b < 0) continue; let q = D[a * n + b];
      if (dp[i] !== dp[j] && !vast[a] && !vast[b]) { const t = dp[i] < dp[j] ? L[a] - L[b] : L[b] - L[a]; if (t > 0) q += 4 * t * t; } e += w * q; } return e; };
  let z = zaad >>> 0 || 1; const toeval = () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const alle = leden.flatMap(v => v.map(i => [i, v]));
  for (let t = 0; t < stappen; t++) { const T = .03 * Math.pow(1 / 600, t / stappen), [i, v] = alle[toeval() * alle.length | 0], j = v[toeval() * v.length | 0]; if (i === j) continue;
    const a = kost(i) + kost(j), x = s[i]; s[i] = s[j]; s[j] = x; const b = kost(i) + kost(j); if (b > a && toeval() >= Math.exp((a - b) / T)) { s[j] = s[i]; s[i] = x; } }
  return s.map(i => i < 0 ? null : codes[i]);
}
