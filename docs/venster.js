// Het venster dat over de tas verschijnt, met de vaste onderdelen die elk scherm gebruikt.
import { plek } from './tas.js';
import { el, verf } from './scherm.js';

export const waar = i => { const p = plek(i); return `rij ${p.rij}, kolom ${p.kolom}`; };
export const datum = tijd => { const d = new Date(tijd); return isNaN(d) ? 'onbekende datum' : d.toLocaleString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
export const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
export const p = (tekst, klas = '') => el('p', { textContent: tekst, className: klas });
export const knop = (tekst, doe, klas = '') => el('button', { type: 'button', className: 'knop ' + klas, textContent: tekst, onclick: doe });
export const tekstknop = (tekst, doe) => el('button', { type: 'button', className: 'tekstknop', textContent: tekst, onclick: doe });
export const keuze = (titel, onder, doe, uit) => el('button', { type: 'button', className: 'keuze', onclick: doe, disabled: !!uit }, el('strong', { textContent: titel }), el('span', { textContent: onder }));
export const dop = (code, hex) => verf(el('span', { className: 'dopje' + (code.length > 5 ? ' erglang' : ''), textContent: code }), hex);

const venster = document.getElementById('venster');
let bijWissel = () => {}; // opruimen wat het vorige scherm nog aan het doen was
export const alsHetWisselt = doe => { bijWissel = doe; };
// Het toetsenbord van de iPad schuift soms de hele pagina op. Zet ze na het sluiten terug zoals ze stond, ook als het toetsenbord nog aan het zakken is.
let stond = 0;
function herstel() { const naar = stond, zet = () => { if (!venster.open && scrollY !== naar) scrollTo(0, naar); }; zet(); setTimeout(zet, 400); }
// 'close' komt iets later binnen. Is er intussen een nieuw venster open, laat dat dan met rust.
venster.addEventListener('close', () => { if (!venster.open) { bijWissel(); venster.replaceChildren(); herstel(); } });
// Het toetsenbord van de iPad schuift over de app. Houd het venster in het stuk dat zichtbaar blijft, zodat de knoppen bereikbaar zijn.
const zicht = window.visualViewport;
// De iPad meldt bij het openen of vernieuwen soms een verkeerde hoogte. Tel ze dus enkel mee als er echt een tekstveld in gebruik is.
function pasAan() {
  if (!zicht) return;
  const typt = venster.open && document.activeElement?.matches('#venster :is(input:not([type=checkbox], [type=color], [type=file]), textarea)');
  const onder = !typt || zicht.scale > 1.05 || zicht.height < 150 ? 0 : Math.max(0, document.documentElement.clientHeight - zicht.offsetTop - zicht.height), toetsen = onder > 120;
  venster.style.setProperty('--zicht-boven', toetsen ? `${Math.max(0, zicht.offsetTop)}px` : '0px'); venster.style.setProperty('--zicht-onder', toetsen ? `${onder}px` : '0px');
}
if (zicht) { zicht.addEventListener('resize', pasAan); zicht.addEventListener('scroll', pasAan); venster.addEventListener('focusin', pasAan); }
export const sluit = () => venster.close();
export const sluitNaarBoven = () => { stond = 0; venster.close(); };
export function toon(titel, inhoud, knoppen = []) {
  bijWissel();
  const plaats = venster.open && venster.querySelector('h2')?.textContent === titel ? venster.querySelector('.inhoud').scrollTop : 0;
  const kop = el('h2', { textContent: titel, tabIndex: -1 });
  venster.replaceChildren(el('div', { className: 'kop' }, kop, el('button', { type: 'button', className: 'sluit', ariaLabel: 'Sluiten', textContent: '×', onclick: sluit })),
    el('div', { className: 'inhoud' }, ...inhoud.filter(Boolean)), knoppen.length ? el('div', { className: 'knoppen' }, ...knoppen.filter(Boolean)) : '');
  if (!venster.open) { stond = scrollY; venster.showModal(); }
  kop.focus(); pasAan(); venster.querySelector('.inhoud').scrollTop = plaats;
}
export const mis = fout => { console.error(fout); toon('Dat is niet gelukt', [p(fout.message), p('Er is niets gewijzigd.')], [knop('Sluiten', sluit, 'hoofd')]); };
