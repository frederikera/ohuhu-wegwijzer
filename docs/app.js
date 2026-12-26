import { maakZoeker, netjes } from './zoeken.js';
import { KOL } from './cirkel.js';
import { MAXCODE, plek, beginStand, alleKleuren, keurStand, nuInTas, nogTeDoen, vinkje } from './tas.js';
import { legeKeuze, keurKeuze } from './keuze.js';
import { lees, bewaar, bewaarKeuze, vervangAlles } from './opslag.js';
import { maakBeheer } from './beheer.js';
import { maakKleurkeuze } from './kleurkeuze.js';
import { el, verf } from './scherm.js';

const $ = id => document.getElementById(id), veld = $('zoekveld'), vak = $('tas'), antwoord = $('antwoord'), wis = $('wis'), balk = $('balk'), beheerKnop = $('beheer');
const haal = async pad => { const a = await fetch(pad); if (!a.ok) throw new Error(pad); return a.json(); };

try {
  const [indeling, lijst] = await Promise.all([haal('data/indeling.json'), haal('data/kleuren.json')]);
  let bewaard = {}, fout = null, stand = beginStand(indeling);
  try {
    bewaard = await lees();
    if (bewaard.nu) stand = keurStand(bewaard.nu.stand, lijst, indeling.families);
  } catch (f) { console.error(f); fout = new Error('Je eigen gegevens konden niet gelezen worden. Je ziet nu de oorspronkelijke indeling. Zet een back-up terug via Beheer.'); }
  start(indeling, lijst, stand, bewaard, fout);
} catch (fout) {
  console.error(fout);
  antwoord.replaceChildren(el('p', { textContent: 'De gegevens van de tas konden niet geladen worden. Sluit de app en open ze opnieuw.' }));
}

function start(indeling, lijst, stand, bewaard, fout) {
  let zoeker, ligging, vakken, alle, nummers, revisie = bewaard.nu?.revisie ?? 0, rij = Promise.resolve(), enkel = false, getypt = false;
  let keuze = legeKeuze(), keuzeRevisie = bewaard.kleurkeuze?.revisie ?? 0, keuzeFout = null, groep = null; // groep = de gekozen stiften die nu oplichten in de tas
  if (bewaard.kleurkeuze) try { keuze = keurKeuze(bewaard.kleurkeuze.data); } catch (f) { console.error(f); keuzeFout = new Error('Je kleurboeken en geschiedenis konden niet gelezen worden. Zet een back-up terug via Beheer.'); }

  // Alles wat de tas wijzigt, loopt langs hier: eerst bewaren op het toestel, dan pas tonen.
  const naElkaar = werk => { const p = rij.then(werk); rij = p.catch(() => {}); return p; };
  const tas = {
    get stand() { return stand; }, fout, backup: bewaard.backup, reserve: bewaard.reserve ? keurReserve(bewaard.reserve) : null, reserveKeuze: keurReserveKeuze(bewaard.reserveKeuze),
    oudeKleur: code => stand.vorige.map(v => v.kleuren[code]?.hex).findLast(Boolean),
    wijzig: maak => naElkaar(async () => { const nieuw = maak(stand); revisie = await bewaar(nieuw, revisie); stand = nieuw; bouw(); }),
    vervang: (nieuw, k) => naElkaar(async () => {
      const oud = tas.fout ? null : stand, oudeKeuze = k && !keuzeFout ? keuze : null;
      ({ revisie, keuzeRevisie } = await vervangAlles({ stand: nieuw, revisie, reserve: oud, keuze: k, keuzeRevisie, reserveKeuze: oudeKeuze }));
      if (oud) { tas.reserve = oud; tas.reserveKeuze = oudeKeuze; } if (k) { keuze = k; keuzeFout = null; }
      tas.fout = null; stand = nieuw; groep = null; bouw();
    })
  };
  const kleur = { get data() { return keuze; }, get fout() { return keuzeFout; }, wijzig: maak => naElkaar(async () => { const nieuw = maak(keuze); keuzeRevisie = await bewaarKeuze(nieuw, keuzeRevisie); keuze = nieuw; }) };
  function keurReserveKeuze(k) { try { return k ? keurKeuze(k) : null; } catch { return null; } }
  function keurReserve(r) { try { return keurStand(r, lijst, indeling.families); } catch { return null; } }
  const kies = code => { getypt = false; veld.value = code; toon(); };
  const beheer = maakBeheer({ lijst, families: indeling.families, tas, kleur, kies, gezocht: () => netjes(veld.value) });
  const kleurkeuze = maakKleurkeuze({ lijst, families: indeling.families, tas, kleur, toonInTas: (titel, codes) => { groep = { titel, codes }; kies(''); } });

  // Zet de tas op het scherm volgens de huidige stand.
  function bouw() {
    const kleuren = alleKleuren(lijst, stand), rijen = Array.from({ length: indeling.rijen }, (_, r) => stand.raster.slice(r * KOL, (r + 1) * KOL));
    zoeker = maakZoeker({ raster: rijen }, Object.entries(kleuren).map(([code, k]) => ({ code, ...k })));
    ligging = nuInTas(stand); vakken = new Map(); alle = []; nummers = [];
    const nummer = (n, soort) => { const e = el('span', { className: 'nr', textContent: n }); nummers.push({ e, soort, n }); return e; }, uit = [el('span')];
    for (let k = 1; k <= KOL; k++) uit.push(nummer(k, 'kolom'));
    rijen.forEach((codes, r) => {
      uit.push(nummer(r + 1, 'rij'));
      codes.forEach((code, k) => {
        const mist = stand.ontbreekt.includes(code), e = el(code ? 'button' : 'div', { className: mist ? 'vak ontbreekt' : 'vak' });
        if (code) {
          const p = zoeker.plaats.get(code);
          e.type = 'button'; e.dataset.code = code; e.ariaLabel = `${code}, rij ${r + 1}, kolom ${k + 1}, ${p.familie}${mist ? ', ontbreekt nog' : ''}`;
          e.append(verf(el('b', { className: code.length > 5 ? 'erglang' : code.length > 4 ? 'lang' : '', textContent: code }), p.hex));
          vakken.set(code, e);
        }
        alle.push({ e, rij: r + 1, kolom: k + 1 }); uit.push(e);
      });
    });
    vak.replaceChildren(...uit);
    const open = nogTeDoen(stand);
    beheerKnop.dataset.open = open || ''; beheerKnop.ariaLabel = open ? `Beheer, nog ${open} te verhuizen` : 'Beheer';
    toon();
  }

  const knop = code => { const b = verf(el('button', { className: 'kies', type: 'button', textContent: code }), zoeker.plaats.get(code).hex); b.onclick = () => { veld.blur(); kies(code); }; return b; };
  const erbij = code => el('button', { type: 'button', className: 'kies erbij', textContent: `${code} toevoegen`, onclick: () => { veld.blur(); beheer.toevoegen(code); } });
  const lijstje = (tekst, knoppen) => el('div', { className: 'lijst' }, el('p', { textContent: tekst }), el('div', { className: 'reeks' }, ...knoppen));

  // Moet een marker nog verhuizen, zeg dan waar hij nu ligt.
  function nogNiet(p) {
    const nu = ligging[p.code]; if (nu === (p.rij - 1) * KOL + p.kolom - 1) return null;
    return nu === undefined ? 'Nog niet in de tas gestoken' : nu === null ? 'Ligt nu nog opzij' : `Ligt nu nog op rij ${plek(nu).rij}, kolom ${plek(nu).kolom}`;
  }
  function teken({ code, soort, plek: p, begint, lijktOp, bekend }, samen) {
    if (samen.length) return [lijstje(groep.titel, samen.map(knop)), el('button', { type: 'button', className: 'knop klaar', textContent: 'Klaar', onclick: () => { groep = null; toon(); } })];
    if (soort === 'leeg') return [el('p', { className: 'uitleg', textContent: tas.fout ? tas.fout.message : 'Typ een code of tik op een dop om de plaats te zien.' })];
    if (soort === 'deel') return [lijstje(begint.length === 1 ? `1 code begint met ${code}` : `${begint.length} codes beginnen met ${code}`, [...begint.map(knop), ...(bekend ? [erbij(code)] : [])])];
    if (soort !== 'gevonden') {
      const tekst = soort === 'nietInTas' ? `${code} zit niet in deze tas.` : `${code} staat niet in de lijst. Kijk de code na.`;
      return [lijstje(tekst + (lijktOp.length ? ' Bedoel je deze?' : ''), [...lijktOp.map(knop), ...(code.length <= MAXCODE ? [erbij(code)] : [])])];
    }
    const nog = nogNiet(p), info = el('div', { className: 'plek' }, el('strong', { textContent: `Rij ${p.rij}, kolom ${p.kolom}` }), el('span', { textContent: p.familie }));
    if (nog) info.append(el('span', { className: 'nog', textContent: nog }));
    const uit = [verf(el('div', { className: 'dop' + (code.length > 5 ? ' erglang' : ''), textContent: code }), p.hex), info];
    if (lijktOp.length) uit.push(el('div', { className: 'extra let-op' }, el('p', { textContent: 'Niet verwarren met' }), ...lijktOp.map(knop)));
    else if (begint.length) uit.push(el('div', { className: 'extra' }, el('p', { textContent: 'Of bedoel je:' }), ...begint.map(knop)));
    return uit;
  }

  // De balk met vinkjes: enkel zichtbaar zolang er markers ontbreken.
  async function vink(code, aan) {
    if (aan) { veld.value = ''; if (getypt) veld.focus(); } // klaar voor de volgende code
    try { await tas.wijzig(nu => vinkje(nu, code, aan)); if (!stand.ontbreekt.length) beheer.allesGeplaatst(); } catch (f) { beheer.mis(f); }
  }
  function tekenBalk(p) {
    const mist = stand.ontbreekt.length, n = stand.raster.filter(Boolean).length, open = nogTeDoen(stand);
    balk.hidden = !mist; document.body.classList.toggle('vult', !!mist); vak.classList.toggle('enkel', enkel && !!mist);
    if (!mist) { enkel = false; return balk.replaceChildren(); }
    const knopje = (tekst, doe, klas = '') => el('button', { type: 'button', className: 'knop ' + klas, textContent: tekst, onclick: doe });
    const uit = [el('div', { className: 'teller' }, el('strong', { textContent: `${n - mist} van ${n} in de tas` }), el('progress', { max: n, value: n - mist, ariaLabel: 'Hoeveel er al in de tas zit' }))];
    if (open) uit.push(el('p', { textContent: 'Werk eerst je verhuislijst af. Daarna kun je verder met de vinkjes.' }), knopje('Verhuislijst', beheer.verhuislijst, 'hoofd'));
    else if (!p) uit.push(el('p', { textContent: 'Zoek een marker en zet zijn vinkje aan zodra hij in de tas zit. Holle doppen ontbreken nog.' }));
    else if (stand.ontbreekt.includes(p.code)) uit.push(el('p', { textContent: `Steek ${p.code} op zijn plaats.` }), knopje(`✓ ${p.code} zit erin`, () => vink(p.code, true), 'hoofd'));
    else uit.push(el('p', { textContent: `${p.code} zit al in de tas. Heb je er nog een in je hand, dan is dat een dubbele: leg hem apart.` }), knopje('Vinkje uit', () => vink(p.code, false)));
    const filter = knopje(enkel ? 'Toon alles' : 'Enkel wat ontbreekt', () => { enkel = !enkel; toon(); });
    balk.replaceChildren(...uit, filter);
  }

  function toon() {
    const uitslag = zoeker.zoek(veld.value), { plek: p } = uitslag, samen = uitslag.soort === 'leeg' && groep ? groep.codes.filter(c => zoeker.plaats.has(c)) : [];
    wis.hidden = !veld.value; tekenBalk(p);
    antwoord.replaceChildren(...teken(uitslag, samen));
    vak.classList.toggle('zoekt', !!p || uitslag.soort === 'deel' || samen.length > 0);
    vakken.forEach((e, code) => { e.classList.toggle('past', samen.includes(code) || (!p && uitslag.begint.includes(code))); e.setAttribute('aria-pressed', code === p?.code); });
    alle.forEach(v => {
      const zelfdeRij = v.rij === p?.rij, zelfdeKolom = v.kolom === p?.kolom;
      v.e.classList.toggle('hier', zelfdeRij && zelfdeKolom);
      // Het spoor loopt van de nummers aan de rand tot aan de marker.
      v.e.classList.toggle('spoor', !!p && ((zelfdeRij && v.kolom <= p.kolom) || (zelfdeKolom && v.rij <= p.rij)));
    });
    nummers.forEach(({ e, soort, n }) => e.classList.toggle('aan', p?.[soort] === n));
    if (p) vakken.get(p.code).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return uitslag;
  }

  veld.addEventListener('input', e => {
    getypt = true;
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
  beheerKnop.addEventListener('click', beheer.menu); beheerKnop.disabled = false;
  $('kleurkeuze').addEventListener('click', kleurkeuze.start); $('kleurkeuze').disabled = false;
  // Een tweede tik op dezelfde marker maakt de selectie ongedaan, net als een tik naast de tas.
  const gekozen = () => zoeker.zoek(veld.value).plek?.code;
  vak.addEventListener('click', e => { const v = e.target.closest('button.vak'); if (v) { veld.blur(); kies(v.dataset.code === gekozen() ? '' : v.dataset.code); } });
  document.addEventListener('click', e => { if (gekozen() && !e.target.closest('#tas, #zoekform, #antwoord, #balk, #melding, #venster, button')) { veld.blur(); kies(''); } });
  // Met een los toetsenbord mag je gewoon beginnen typen, ook als het codeveld niet gekozen is.
  document.addEventListener('keydown', e => {
    if ($('venster').open) return;
    if (e.key === 'Escape') { if (!veld.value) groep = null; veld.value = ''; toon(); }
    else if (e.target !== veld && e.key.length === 1 && netjes(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) veld.focus();
  });
  bouw();
  if (matchMedia('(pointer: fine)').matches) veld.focus();
}
