import { maakZoeker, netjes } from './zoeken.js';

const $ = id => document.getElementById(id), veld = $('code'), tas = $('tas'), antwoord = $('antwoord'), wis = $('wis');
const haal = async pad => { const a = await fetch(pad); if (!a.ok) throw new Error(pad); return a.json(); };
const maak = (soort, klas, tekst) => { const e = document.createElement(soort); if (klas) e.className = klas; if (tekst != null) e.textContent = tekst; return e; };

// Zwarte of witte letters, naargelang wat het best leesbaar is op de kleur.
const letters = hex => {
  const [r, g, b] = [1, 3, 5].map(p => { const v = parseInt(hex.slice(p, p + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b > .179 ? '#000' : '#fff';
};
const verf = (e, hex) => { e.style.setProperty('--k', hex); e.style.setProperty('--t', letters(hex)); return e; };

try {
  const [indeling, kleuren] = await Promise.all([haal('data/indeling.json'), haal('data/kleuren.json')]);
  start(indeling, maakZoeker(indeling, kleuren));
} catch (fout) {
  console.error(fout);
  antwoord.replaceChildren(maak('p', '', 'De gegevens van de tas konden niet geladen worden. Sluit de app en open ze opnieuw.'));
}

function start(indeling, zoeker) {
  const vakken = new Map(), nummers = [];
  const nummer = (n, soort) => { const e = maak('span', 'nr', n); nummers.push({ e, soort, n }); return e; };

  tas.append(maak('span'));
  for (let k = 1; k <= indeling.kolommen; k++) tas.append(nummer(k, 'kolom'));
  const alle = [];
  indeling.raster.forEach((rij, r) => {
    tas.append(nummer(r + 1, 'rij'));
    rij.forEach((code, k) => {
      const e = maak(code ? 'button' : 'div', 'vak');
      if (code) {
        const p = zoeker.plaats.get(code);
        e.type = 'button'; e.dataset.code = code;
        e.setAttribute('aria-label', `${code}, rij ${r + 1}, kolom ${k + 1}, ${p.familie}`);
        e.append(verf(maak('b', code.length > 4 ? 'lang' : '', code), p.hex));
        vakken.set(code, e);
      }
      alle.push({ e, rij: r + 1, kolom: k + 1 });
      tas.append(e);
    });
  });

  const kies = code => { veld.value = code; toon(); };
  const knop = code => { const b = verf(maak('button', 'kies', code), zoeker.plaats.get(code).hex); b.type = 'button'; b.onclick = () => { veld.blur(); kies(code); }; return b; };
  const lijst = (tekst, codes) => { const d = maak('div', 'lijst'), r = maak('div', 'reeks'); r.append(...codes.map(knop)); d.append(maak('p', '', tekst), r); return d; };

  function teken(uitslag) {
    const { code, soort, plek, begint, lijktOp } = uitslag;
    if (soort === 'leeg') return [maak('p', 'uitleg', 'Typ een code of tik op een dop om de plaats te zien.')];
    if (soort === 'deel') return [lijst(begint.length === 1 ? `1 code begint met ${code}` : `${begint.length} codes beginnen met ${code}`, begint)];
    if (soort !== 'gevonden') {
      const tekst = soort === 'nietInTas' ? `${code} bestaat, maar zit niet in deze tas.` : `${code} staat niet in de lijst. Kijk de code op de dop nog eens na.`;
      return lijktOp.length ? [lijst(`${tekst} Bedoel je deze?`, lijktOp)] : [maak('p', '', tekst)];
    }
    const p = maak('div', 'plek');
    p.append(maak('strong', '', `Rij ${plek.rij}, kolom ${plek.kolom}`), maak('span', '', plek.familie));
    const uit = [verf(maak('div', 'dop', code), plek.hex), p];
    if (lijktOp.length) { const x = maak('div', 'extra let-op'); x.append(maak('p', '', `Let op: ${lijktOp.join(' en ')} is een andere marker.`), ...lijktOp.map(knop)); uit.push(x); }
    else if (begint.length) { const x = maak('div', 'extra'); x.append(maak('p', '', 'Of bedoel je:'), ...begint.map(knop)); uit.push(x); }
    return uit;
  }

  function toon() {
    const uitslag = zoeker.zoek(veld.value), { plek } = uitslag;
    wis.hidden = !veld.value;
    antwoord.replaceChildren(...teken(uitslag));
    tas.classList.toggle('zoekt', !!plek || uitslag.soort === 'deel');
    vakken.forEach((e, code) => { e.classList.toggle('past', !plek && uitslag.begint.includes(code)); e.setAttribute('aria-pressed', code === plek?.code); });
    alle.forEach(v => {
      const zelfdeRij = v.rij === plek?.rij, zelfdeKolom = v.kolom === plek?.kolom;
      v.e.classList.toggle('hier', zelfdeRij && zelfdeKolom);
      // Het spoor loopt van de nummers aan de rand tot aan de marker.
      v.e.classList.toggle('spoor', !!plek && ((zelfdeRij && v.kolom <= plek.kolom) || (zelfdeKolom && v.rij <= plek.rij)));
    });
    nummers.forEach(({ e, soort, n }) => e.classList.toggle('aan', plek?.[soort] === n));
    if (plek) vakken.get(plek.code).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return uitslag;
  }

  veld.addEventListener('input', e => {
    // Toon meteen de nette code, behalve als ze midden in de code iets verbetert.
    if (!e.isComposing && veld.selectionStart === veld.value.length) { const code = netjes(veld.value); if (code !== veld.value) veld.value = code; }
    const uitslag = toon();
    // Op een aanraakscherm gaat het toetsenbord weg zodra de code volledig is. Zo blijft de hele tas zichtbaar.
    if (uitslag.soort === 'gevonden' && !uitslag.begint.length && matchMedia('(pointer: coarse)').matches) veld.blur();
  });
  veld.addEventListener('focus', () => veld.select());
  $('zoekform').addEventListener('submit', e => {
    e.preventDefault();
    const { soort, begint } = zoeker.zoek(veld.value);
    if (soort === 'deel' && begint.length === 1) kies(begint[0]);
    if (matchMedia('(pointer: coarse)').matches) veld.blur(); else veld.select();
  });
  wis.addEventListener('click', () => { veld.value = ''; toon(); veld.focus(); });
  tas.addEventListener('click', e => { const v = e.target.closest('button.vak'); if (v) { veld.blur(); kies(v.dataset.code); } });
  // Met een los toetsenbord mag je gewoon beginnen typen, ook als het codeveld niet gekozen is.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { veld.value = ''; toon(); }
    else if (e.target !== veld && e.key.length === 1 && netjes(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) veld.focus();
  });
  toon();
  if (matchMedia('(pointer: fine)').matches) veld.focus();
}
