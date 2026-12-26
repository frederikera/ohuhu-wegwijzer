// Het draaiende keuzerad: tekenen, draaien met een zwiep of een knop, en stilvallen op een vak. Weet niets van markers of opslag.
import { letters } from './scherm.js';

const NS = 'http://www.w3.org/2000/svg', R = 300, B = 132; // R = buitenrand, B = rand van het midden
const vorm = (soort, eigen = {}, ...kinderen) => { const e = document.createElementNS(NS, soort); for (const [k, v] of Object.entries(eigen)) e.setAttribute(k, v); e.append(...kinderen); return e; };
const punt = (r, a) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
const stuk = (a, b, r1, r2, fill) => { const groot = b - a > Math.PI ? 1 : 0; return vorm('path', { fill, d: `M${punt(r1, a)}L${punt(r2, a)}A${r2} ${r2} 0 ${groot} 1 ${punt(r2, b)}L${punt(r1, b)}A${r1} ${r1} 0 ${groot} 0 ${punt(r1, a)}Z` }); };

// vakken: { naam, regels: [tekst op het rad], kleuren: [van licht naar donker], groot: [tekst in het midden], onder, hex }
// bijDraaien: het rad komt in beweging. bijRust(vak): het rad staat stil op een vak.
export function maakRad({ bijDraaien = () => {}, bijRust = () => {} } = {}) {
  const schijf = vorm('g'), midden = vorm('g', { 'text-anchor': 'middle' }), svg = vorm('svg', { viewBox: '-310 -322 620 632', class: 'rad', role: 'img', tabindex: 0 }, schijf, vorm('path', { d: 'M-15 -320H15L0 -292Z', class: 'wijzer' }), vorm('circle', { r: B - 6, class: 'naaf' }), midden);
  let vakken = [], hoek = 0, loop = 0, gedraaid = false, vast = null, uitleg = '';
  const stap = () => 360 / vakken.length, recht = h => Math.round(h / stap()) * stap();
  const bij = () => { const n = vakken.length; return vakken[((Math.round(-hoek / stap()) % n) + n) % n]; };
  const tekst = (t, y, grootte, extra = {}) => { const e = vorm('text', { y, 'font-size': grootte, ...extra }); e.textContent = t; return e; };
  function toonHoek() {
    schijf.setAttribute('transform', `rotate(${hoek})`); const v = bij();
    if (!v || !gedraaid) return midden.replaceChildren(tekst(v ? 'Draai' : 'Leeg', -4, 24, { 'font-weight': 700 }), tekst(v ? uitleg : '', 24, 16, { class: 'zacht' }));
    if (v.hex) midden.replaceChildren(vorm('circle', { cy: -26, r: 52, fill: v.hex, class: 'rand' }), tekst(v.naam, -19, 21, { 'font-weight': 700, fill: letters(v.hex) }), tekst(v.onder, 54, 17, { 'font-weight': 600 }));
    else midden.replaceChildren(...v.groot.map((t, i, l) => tekst(t, -4 + (i - (l.length - 1) / 2) * 28, 24, { 'font-weight': 700 })), tekst(v.onder, 14 + v.groot.length * 14, 16, { class: 'zacht' }));
  }
  function zet(nieuw, zin) {
    cancelAnimationFrame(loop); vakken = nieuw; uitleg = zin; hoek = 0; gedraaid = false; vast = null; svg.setAttribute('aria-label', `Keuzerad met ${nieuw.length} vakken`);
    const w = 2 * Math.PI / Math.max(1, nieuw.length), delen = [];
    nieuw.forEach((v, i) => {
      const a = (i - .5) * w, b = a + (nieuw.length === 1 ? w - .0001 : w), n = v.kleuren.length, dik = (R - B) / n; v.kleuren.forEach((hex, j) => delen.push(stuk(a, b, B + j * dik, B + (j + 1) * dik + (j < n - 1 ? .6 : 0), hex)));
      const op = vorm('g', { transform: `rotate(${i * 360 / nieuw.length - 90}) translate(${(R + B) / 2} 0)`, 'text-anchor': 'middle', 'font-weight': 700, ...(v.hex ? { fill: letters(v.hex) } : { class: 'omrand' }) }); v.regels.forEach((t, j, l) => op.append(tekst(t, 5 + (j - (l.length - 1) / 2) * 17, v.hex ? 18 : 15))); delen.push(op);
    });
    if (nieuw.length > 1) nieuw.forEach((_, i) => delen.push(vorm('path', { d: `M${punt(B, (i - .5) * w)}L${punt(R, (i - .5) * w)}`, class: 'naad' })));
    schijf.replaceChildren(...delen); toonHoek();
  }
  function naar(doel, duur) {
    cancelAnimationFrame(loop); if (matchMedia('(prefers-reduced-motion: reduce)').matches) duur = 1;
    const van = hoek, begin = performance.now(); gedraaid = true; bijDraaien();
    (function verder(t) { const p = Math.min(1, Math.max(0, (t - begin) / duur)); hoek = van + (doel - van) * (1 - (1 - p) ** 3.4); toonHoek(); if (p < 1) loop = requestAnimationFrame(verder); else { hoek = doel % 360; bijRust(bij()); } })(begin);
  }
  // Elk vak heeft evenveel kans.
  const draai = () => { if (vakken.length) naar(recht(hoek) + (Math.random() < .5 ? -1 : 1) * (720 + Math.floor(Math.random() * vakken.length) * stap()), 3200); };
  const waar = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { a: Math.atan2(p.x, -p.y) * 180 / Math.PI, r: Math.hypot(p.x, p.y) }; };
  svg.onpointerdown = e => { const p = waar(e); if (vast || !vakken.length || p.r > R + 8) return; cancelAnimationFrame(loop); svg.setPointerCapture(e.pointerId); vast = { id: e.pointerId, ...p, som: 0, snel: 0, t: performance.now() }; };
  svg.onpointermove = e => {
    if (vast?.id !== e.pointerId) return; const p = waar(e), t = performance.now(); let d = p.a - vast.a; if (d > 180) d -= 360; if (d < -180) d += 360;
    vast.snel = .6 * vast.snel + .4 * d / Math.max(1, t - vast.t); vast.a = p.a; vast.t = t; vast.som += Math.abs(d); if (vast.som < 3) return;
    if (!gedraaid) gedraaid = true; if (!vast.sleept) { vast.sleept = true; bijDraaien(); } hoek += d; toonHoek();
  };
  svg.onpointerup = svg.onpointercancel = e => {
    if (vast?.id !== e.pointerId) return; const v = vast; vast = null;
    if (!v.sleept) { if (e.type === 'pointercancel') return naar(recht(hoek), 200); return v.r < B ? draai() : naar(-Math.round((v.a - hoek) / stap()) * stap(), 500); } // tik: midden draait, een vak kiest dat vak
    const ver = performance.now() - v.t > 90 ? 0 : Math.max(-1800, Math.min(1800, v.snel * 1100)); naar(recht(hoek + ver), Math.min(3600, 350 + Math.abs(ver) * 2.6));
  };
  // Zonder deze regel slikt de iPad de eerste tik na een veeg in: de knop onder het rad reageert dan niet.
  svg.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  svg.onkeydown = e => { const d = { ArrowRight: -1, ArrowLeft: 1 }[e.key]; if (!vakken.length) return; if (d) { e.preventDefault(); naar(recht(hoek) + d * stap(), 200); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); draai(); } };
  return { svg, zet, draai, stop: () => { cancelAnimationFrame(loop); vast = null; } };
}
