// De vensters om de tas te wijzigen: kleur toevoegen, kleur verwijderen, verhuislijst, ongedaan maken en back-up.
import { N, VAST, voegRustigToe, stelFamilieVoor, gesplitst } from './cirkel.js';
import { netjes } from './zoeken.js';
import { MAXCODE, plek, alleKleuren, voegToe, verwijder, opOudePlaats, maakOngedaan, vinkAf, nogTeDoen, nuInTas, maakBackup, leesBackup, zetOntbreekt } from './tas.js';
import { onthoudBackup } from './opslag.js';
import { magBewaren, opAppleTablet, uitleg } from './toestel.js';
import { el, verf } from './scherm.js';

const waar = i => { const p = plek(i); return `rij ${p.rij}, kolom ${p.kolom}`; };
const datum = tijd => { const d = new Date(tijd); return isNaN(d) ? 'onbekende datum' : d.toLocaleString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;

export function maakBeheer({ lijst, families, tas, kies, gezocht }) {
  const venster = document.getElementById('venster');
  let werker = null; // loopt enkel tijdens Volledig herberekenen
  const stopWerker = () => { werker?.terminate(); werker = null; };
  // 'close' komt iets later binnen. Is er intussen een nieuw venster open, laat dat dan met rust.
  venster.addEventListener('close', () => { if (!venster.open) { stopWerker(); venster.replaceChildren(); } });

  const knop = (tekst, doe, klas = '') => el('button', { type: 'button', className: 'knop ' + klas, textContent: tekst, onclick: doe });
  const sluit = () => venster.close();
  function toon(titel, inhoud, knoppen = []) {
    stopWerker();
    const kop = el('h2', { textContent: titel, tabIndex: -1 });
    venster.replaceChildren(el('div', { className: 'kop' }, kop, el('button', { type: 'button', className: 'sluit', ariaLabel: 'Sluiten', textContent: '×', onclick: sluit })),
      el('div', { className: 'inhoud' }, ...inhoud.filter(Boolean)), knoppen.length ? el('div', { className: 'knoppen' }, ...knoppen) : '');
    if (!venster.open) venster.showModal();
    kop.focus();
  }
  const p = (tekst, klas = '') => el('p', { textContent: tekst, className: klas });
  const mis = fout => { console.error(fout); toon('Dat is niet gelukt', [p(fout.message), p('Er is niets gewijzigd.')], [knop('Sluiten', sluit, 'hoofd')]); };
  const dop = (code, hex) => verf(el('span', { className: 'dopje' + (code.length > 5 ? ' erglang' : ''), textContent: code }), hex);

  // Klein overzicht van de tas, met de plaatsen die veranderen.
  function kaart(raster, kleuren, anders) {
    const k = el('div', { className: 'kaart', role: 'img', ariaLabel: 'Overzicht van de tas. De plaatsen die veranderen zijn omrand.' });
    raster.forEach((c, i) => { const v = el('i', { className: (c ? '' : 'leeg ') + (anders.has(i) ? 'anders' : '') }); if (c) v.style.background = kleuren[c].hex; k.append(v); });
    return k;
  }
  function stapTekst(s, nieuw) {
    if (s.soort === 'uit') return `Uit de tas nemen, van ${waar(s.van)}`;
    if (s.soort === 'opzij') return `Leg even opzij, van ${waar(s.van)}`;
    return s.van === null ? `${nieuw ? 'In de tas steken' : 'Van opzij'}: ${waar(s.naar)}` : `Van ${waar(s.van)} naar ${waar(s.naar)}`;
  }
  const kleurVan = (stand, code) => alleKleuren(lijst, stand)[code]?.hex ?? tas.oudeKleur(code) ?? '#888888';
  function stappenLijst(stand, hex) {
    return el('ol', { className: 'stappen' }, ...stand.stappen.filter(s => !s.klaar).map(s => el('li', {}, dop(s.code, hex(s.code)), el('span', { textContent: stapTekst(s, !(s.code in stand.ligging)) }))));
  }

  // Invoerveld voor een code, met dezelfde nette schrijfwijze als het zoekveld.
  function codeVeld(id, begin, kijk, naEnter = () => {}) {
    const v = el('input', { id, className: 'codeveld', type: 'text', value: netjes(begin).slice(0, MAXCODE), maxLength: MAXCODE, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done', placeholder: 'bv. B03' });
    v.setAttribute('autocorrect', 'off'); v.setAttribute('autocapitalize', 'characters');
    v.oninput = e => { if (!e.isComposing) { const n = netjes(v.value).slice(0, MAXCODE); if (n !== v.value) v.value = n; } kijk(); };
    v.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); v.blur(); naEnter(); } };
    return v;
  }
  // R15 en R015 lijken op elkaar: enkel de nul na de letters verschilt.
  const kern = c => c.replace(/^([A-Z]+)0+(?=\d)/, '$1');
  const lijktOp = (raster, c) => raster.filter(x => x && x !== c && kern(x) === kern(c));
  const zelfdeStand = (stand, nieuw) => nu => { if (nu !== stand) throw new Error('De tas is intussen gewijzigd. Probeer het opnieuw.'); return nieuw; };

  // ---- Kleur toevoegen ----
  function toevoegen(begin = '', eerder = null) {
    if (!magBewaren) { sluit(); uitleg('Kleuren toevoegen kan in de app op je beginscherm, zodat je gegevens goed bewaard blijven.'); return; }
    if (tas.fout) return mis(tas.fout);
    const stand = tas.stand;
    if (!stand.raster.includes(null)) return toon('De tas is vol', [p(`Er zitten ${N} markers in de tas en er is geen vakje meer vrij. Je kunt geen kleur meer toevoegen.`)], [knop('Sluiten', sluit, 'hoofd')]);
    const kleuren = alleKleuren(lijst, stand), bron = new Map(lijst.map(k => [k.code, k]));
    let gekozenKleur = false, gekozenFamilie = false, vorigeCode = null;
    const code = codeVeld('nieuweStift', begin, kijk, () => { if (!verder.disabled) verder.click(); });
    const kleur = el('input', { id: 'nieuweKleur', type: 'color', value: '#808080' });
    const familie = el('select', { id: 'nieuweFamilie' }, el('option', { value: '', textContent: 'Kies een familie' }), ...families.map(f => el('option', { value: f, textContent: f })));
    const bericht = p('', 'bericht'), kleurUitleg = p('', 'klein'), familieUitleg = p('', 'klein'), voorbeeld = el('span', { className: 'dopje groot' });
    const details = el('div', { className: 'velden' }, voorbeeld,
      el('div', {}, el('label', { htmlFor: 'nieuweKleur', textContent: 'Kleur' }), kleur, kleurUitleg),
      el('div', {}, el('label', { htmlFor: 'nieuweFamilie', textContent: 'Familie' }), familie, familieUitleg));
    const verder = knop('Toon de plaats', () => voorstel(code.value, { hex: kleur.value, familie: familie.value }), 'hoofd');
    function kijk() {
      const c = code.value, bekend = kleuren[c], zit = stand.raster.indexOf(c);
      if (c !== vorigeCode) { // andere code: begin opnieuw met wat de app erover weet
        vorigeCode = c; gekozenFamilie = false; gekozenKleur = false;
        if (bekend) { kleur.value = bekend.hex; familie.value = bekend.familie; } else { kleur.value = '#808080'; familie.value = ''; }
      }
      if (!bekend && gekozenKleur && !gekozenFamilie) familie.value = stelFamilieVoor(kleur.value, kleuren);
      const lijkt = lijktOp(stand.raster, c), kaartKleur = bron.get(c)?.hex;
      bericht.textContent = !c ? 'Typ de code die op de dop staat.' : stand.ontbreekt.includes(c) ? `${c} heeft al een plaats: ${waar(zit)}. Zet zijn vinkje aan zodra hij in de tas zit.` : zit >= 0 ? `${c} zit al in de tas: ${waar(zit)}. Heb je er nog een, dan is dat een dubbele. Leg hem apart.`
        : (bekend ? `${bron.has(c) ? 'Deze kleur staat in de lijst.' : 'Deze kleur gebruikte je al eerder.'} Kijk kleur en familie na.` : `${c} staat niet in de lijst. Kijk de code na. Is het een nieuwe kleur of een ander merk, kies dan zelf de kleur.`) + (lijkt.length ? ` Let op: ${lijkt.join(' en ')} zit al in de tas en is een andere marker.` : '');
      details.hidden = !c || zit >= 0;
      kleurUitleg.textContent = bekend && !gekozenKleur ? `${bekend.hex === kaartKleur ? 'Volgens de kleurenkaart' : 'Zoals je eerder koos'}. Tik om aan te passen.` : gekozenKleur ? 'Zelf gekozen.' : 'Tik op het vakje en kies de kleur.';
      familieUitleg.textContent = gekozenFamilie ? 'Zelf gekozen.' : !familie.value ? 'Volgt zodra je een kleur kiest.' : bron.get(c)?.familieBron === 'vastgelegd' ? '' : 'Dit is een voorstel. Je mag het aanpassen.';
      verf(voorbeeld, kleur.value).textContent = c; voorbeeld.classList.toggle('erglang', c.length > 5);
      verder.disabled = !c || zit >= 0 || !familie.value || !(bekend || gekozenKleur);
    }
    kleur.oninput = () => { gekozenKleur = true; kijk(); };
    familie.onchange = () => { gekozenFamilie = true; kijk(); };
    toon('Kleur toevoegen', [el('label', { htmlFor: 'nieuweStift', textContent: 'Code op de dop' }), code, bericht, details], [knop('Annuleren', sluit), verder]);
    kijk();
    if (eerder) { // terug uit het voorbeeld: hou vast wat ze zelf koos
      const b = kleuren[code.value]; gekozenKleur = eerder.hex !== b?.hex; gekozenFamilie = eerder.familie !== (b?.familie ?? stelFamilieVoor(eerder.hex, kleuren));
      kleur.value = eerder.hex; familie.value = eerder.familie; kijk();
    }
    if (!code.value) code.focus();
  }

  function voorstel(code, kleur) {
    const stand = tas.stand, kleuren = { ...alleKleuren(lijst, stand), [code]: kleur };
    let raster; try { raster = opOudePlaats(stand, code, kleuren) ?? voegRustigToe(stand.raster, code, kleuren); } catch (f) { return mis(f); }
    if (raster) return bevestig(code, kleur, raster, false);
    toon('Geen eenvoudige plaats', [p(`Voor ${code} is er geen plaats zonder dat een familie in twee stukken valt. De app kan wel de hele tas opnieuw berekenen.`), p('Let op: dan kunnen meer dan honderd markers verhuizen.', 'waarschuwing')],
      [knop('Terug', () => toevoegen(code, kleur)), knop('Volledig herberekenen', () => volledig(code, kleur), 'hoofd')]);
  }

  function volledig(code, kleur) {
    const stand = tas.stand, kleuren = { ...alleKleuren(lijst, stand), [code]: kleur };
    toon('Bezig met berekenen', [p('De app zoekt een nieuwe plaats voor alle markers. Dit duurt enkele seconden.'), el('progress', { ariaLabel: 'Bezig met berekenen' })], [knop('Annuleren', sluit)]);
    werker = new Worker('rekenaar.js', { type: 'module' });
    werker.onmessage = ({ data }) => { stopWerker(); if (data.fout) mis(new Error(data.fout)); else bevestig(code, kleur, data.raster, true); };
    werker.onerror = () => { stopWerker(); mis(new Error('De berekening kon niet starten.')); };
    werker.postMessage({ codes: [...stand.raster.filter(Boolean), code], kleuren, families });
  }

  function bevestig(code, kleur, raster, isVolledig) {
    const stand = tas.stand, nieuw = voegToe(stand, code, kleur, raster, new Date().toISOString()), kleuren = alleKleuren(lijst, nieuw);
    const anders = new Set(raster.flatMap((c, i) => c !== stand.raster[i] ? [i] : [])), verhuist = raster.filter((c, i) => c && c !== code && stand.raster[i] !== c && !stand.ontbreekt.includes(c)).length, open = nogTeDoen(stand);
    const stuk = gesplitst(raster, kleuren);
    toon(`${code} toevoegen`, [
      el('p', { className: 'plaats' }, dop(code, kleur.hex), el('strong', { textContent: waar(raster.indexOf(code)).replace('rij', 'Rij') })),
      p(verhuist ? `${aantal(verhuist, 'andere marker verhuist', 'andere markers verhuizen')} mee, zodat de kleuren mooi aansluiten.` : 'Geen enkele andere marker moet verhuizen.', isVolledig ? 'waarschuwing' : ''),
      open ? p(`Je vorige verhuislijst is nog niet af (${open} te gaan). Die stappen zitten hieronder mee in de nieuwe lijst.`) : null,
      stuk.length ? p(`Let op: ${stuk.join(' en ')} komt in twee stukken te liggen.`, 'waarschuwing') : null,
      kaart(raster, kleuren, anders), el('h3', { textContent: 'Wat je straks doet' }), stappenLijst(nieuw, c => kleuren[c]?.hex ?? kleurVan(stand, c)),
      isVolledig ? null : el('button', { type: 'button', className: 'tekstknop', textContent: 'Liever de hele tas opnieuw laten berekenen', onclick: () => vraagVolledig(code, kleur) })],
    [knop('Terug', () => toevoegen(code, kleur)), knop('Toevoegen', async e => {
      e.target.disabled = true;
      try { await tas.wijzig(zelfdeStand(stand, nieuw)); navigator.storage?.persist?.().catch(() => {}); kies(code); verhuislijst(); } catch (f) { mis(f); }
    }, 'hoofd')]);
  }
  const vraagVolledig = (code, kleur) => toon('Hele tas opnieuw berekenen?', [p('De app zoekt dan voor elke marker de beste plaats. Dat geeft de mooiste overgangen, maar meer dan honderd markers kunnen verhuizen.', 'waarschuwing'), p('Je ziet eerst een voorbeeld. Er verandert nog niets.')],
    [knop('Terug', () => voorstel(code, kleur)), knop('Voorbeeld berekenen', () => volledig(code, kleur), 'hoofd')]);

  // ---- Kleur verwijderen ----
  function verwijderen(begin = '') {
    if (!magBewaren) { sluit(); uitleg('Kleuren verwijderen kan in de app op je beginscherm, zodat je gegevens goed bewaard blijven.'); return; }
    if (tas.fout) return mis(tas.fout);
    const { stand } = tas, kleuren = alleKleuren(lijst, stand), nu = nuInTas(stand), stukken = gesplitst(stand.raster, kleuren);
    const code = codeVeld('wegStift', begin, kijk), bericht = p('', 'bericht'), plaats = el('div', { className: 'plaats' }), letOp = p('', 'waarschuwing');
    const weg = knop('Verwijderen', async () => {
      weg.disabled = true;
      const c = code.value, i = stand.raster.indexOf(c);
      try {
        await tas.wijzig(zelfdeStand(stand, verwijder(stand, c, new Date().toISOString()))); navigator.storage?.persist?.().catch(() => {}); kies('');
        const open = nogTeDoen(tas.stand);
        toon(`${c} is verwijderd`, [p(`Het vakje op ${waar(i)} is nu vrij.`), open ? p(`Je verhuislijst is nog niet af: ${aantal(open, 'stap', 'stappen')} te gaan.`) : null, p('Vergist? Kies Beheer en dan Ongedaan maken.')],
          [open ? knop('Verhuislijst', verhuislijst) : knop('Back-up opslaan', bewaarBackup), knop('Sluiten', sluit, 'hoofd')]);
      } catch (f) { mis(f); }
    }, 'hoofd');
    function kijk() {
      const c = code.value, i = stand.raster.indexOf(c), vast = c in VAST, lijkt = c ? lijktOp(stand.raster, c) : [];
      const breekt = i >= 0 && !vast ? gesplitst(stand.raster.with(i, null), kleuren).filter(f => !stukken.includes(f)) : [];
      const ligt = nu[c] === undefined ? 'Je hebt deze marker nog niet in de tas gestoken. De app haalt hem uit de lijst.' : nu[c] === null ? 'Deze marker ligt nu opzij. Steek hem niet terug in de tas.' : `Neem de marker uit de tas${nu[c] === i ? '' : `. Hij ligt nu nog op ${waar(nu[c])}`}.`;
      bericht.textContent = !c ? 'Typ de code van de marker die weg mag.' : vast ? `${c} heeft een vaste plaats in de tas en kan niet weg. Heb je een nieuwe ${c}, steek die dan in hetzelfde vakje.`
        : i >= 0 ? `${ligt} Het vakje komt vrij en alle andere markers blijven staan.` : stand.raster.some(x => x?.startsWith(c)) ? 'Typ de volledige code.' : `${c} zit niet in de tas.`;
      if (lijkt.length && !vast) bericht.textContent += ` Let op: ${lijkt.join(' en ')} is een andere marker.`;
      plaats.hidden = i < 0; if (i >= 0) plaats.replaceChildren(dop(c, kleuren[c].hex), el('strong', { textContent: waar(i).replace('rij', 'Rij') }));
      letOp.hidden = !breekt.length; letOp.textContent = `${breekt.join(' en ')} ligt daarna in twee stukken. Zoeken blijft gewoon werken, maar voor een nieuwe kleur kan de app dan de hele tas moeten herberekenen.`;
      weg.disabled = i < 0 || vast;
    }
    toon('Kleur verwijderen', [el('label', { htmlFor: 'wegStift', textContent: 'Code op de dop' }), code, plaats, bericht, letOp], [knop('Annuleren', menu), weg]);
    kijk(); if (!code.value) code.focus();
  }

  // ---- Vinkjes ----
  // Wijzigt de vinkjes van alle markers samen, telkens na een vraag.
  const zetAlles = (codes, daarna) => async e => { e.currentTarget.disabled = true; const { stand } = tas; try { await tas.wijzig(zelfdeStand(stand, zetOntbreekt(stand, codes))); navigator.storage?.persist?.().catch(() => {}); daarna(); } catch (f) { mis(f); } };
  const allesGeplaatst = () => toon('Alles zit in de tas', [p('Alle vinkjes staan aan. Je kunt weer gewoon zoeken.')], [knop('Back-up opslaan', bewaarBackup), knop('Sluiten', sluit, 'hoofd')]);
  function vinkjes() {
    if (!magBewaren) { sluit(); uitleg('Vinkjes zetten kan in de app op je beginscherm, zodat je gegevens goed bewaard blijven.'); return; }
    if (tas.fout) return mis(tas.fout);
    const { stand } = tas, codes = stand.raster.filter(Boolean), mist = stand.ontbreekt.length, c = gezocht(), begin = () => { kies(''); sluit(); };
    if (nogTeDoen(stand)) return toon('Vinkjes', [p('Werk eerst je verhuislijst af. Daarna kun je verder met de vinkjes.')], [knop('Terug', menu), knop('Verhuislijst', verhuislijst, 'hoofd')]);
    toon('Vinkjes', [p('Een vinkje betekent dat de marker in de tas zit. Handig als je de tas leegmaakt en opnieuw vult.'), p(mist ? `${codes.length - mist} van de ${codes.length} markers zitten in de tas.` : `Alle ${codes.length} markers zitten in de tas.`),
      mist ? keuze('Alles zit al in de tas', 'Zet alle vinkjes aan', () => toon('Zit alles in de tas?', [p(`Er ${mist === 1 ? 'ontbreekt' : 'ontbreken'} nog ${aantal(mist, 'marker', 'markers')}. De app zet hun vinkjes aan.`), p('Welke er nu ontbreken, wordt niet bewaard.')], [knop('Terug', vinkjes), knop('Alles zit erin', zetAlles([], allesGeplaatst), 'hoofd')])) : null,
      stand.raster.includes(c) && !stand.ontbreekt.includes(c) ? keuze(`${c} zit niet in de tas`, `Zet enkel het vinkje van ${c} uit`, zetAlles([...stand.ontbreekt, c], begin)) : null,
      mist < codes.length ? keuze('Ik begin met een lege tas', 'Zet alle vinkjes uit', () => toon('Beginnen met een lege tas?', [p('De app zet alle vinkjes uit. Daarna steek je de markers één voor één terug en zet je telkens het vinkje aan.'), p('De indeling verandert niet. Zit alles toch al in de tas, dan zet je alle vinkjes in één keer weer aan.')], [knop('Terug', vinkjes), knop('Alle vinkjes uit', zetAlles(codes, begin), 'hoofd')])) : null],
    [knop('Terug', menu)]);
  }

  // ---- Verhuislijst ----
  function verhuislijst() {
    const { stand } = tas;
    if (!stand.stappen.length) return toon('Verhuislijst', [p('Er moet niets verhuizen. De tas klopt met de app.')], [knop('Sluiten', sluit, 'hoofd')]);
    const stand0 = p('', 'bericht'), vakjes = [];
    const rijen = stand.stappen.map((s, i) => {
      const v = el('input', { type: 'checkbox', checked: s.klaar, onchange: () => vink(v.checked ? i + 1 : i) }); vakjes.push(v);
      return el('li', {}, el('label', {}, v, dop(s.code, kleurVan(stand, s.code)), el('span', { textContent: stapTekst(s, !(s.code in stand.ligging)) })));
    });
    const alles = knop('Alles is verhuisd', () => vink(stand.stappen.length)), backup = knop('Back-up opslaan', bewaarBackup), klaar = knop('Sluiten', sluit, 'hoofd');
    const werkBij = () => {
      const n = nogTeDoen(tas.stand);
      tas.stand.stappen.forEach((s, i) => { vakjes[i].checked = s.klaar; });
      stand0.textContent = n ? `Nog ${aantal(n, 'stap', 'stappen')} te gaan. Werk van boven naar onder, dan is er telkens een vakje vrij.` : 'Klaar. De tas klopt weer met de app. Bewaar nu best een back-up.';
      alles.hidden = !n || stand.stappen.length < 2; backup.hidden = !!n;
    };
    const vink = async n => { try { await tas.wijzig(nu => vinkAf(nu, n)); werkBij(); } catch (f) { mis(f); } };
    toon('Verhuislijst', [stand0, el('ol', { className: 'stappen' }, ...rijen)], [alles, backup, klaar]); werkBij();
    (vakjes.find(v => !v.checked) ?? klaar).scrollIntoView({ block: 'nearest' });
  }

  // ---- Ongedaan maken ----
  function ongedaan() {
    const { stand } = tas, v = stand.vorige.at(-1); if (!v) return;
    const nieuw = maakOngedaan(stand);
    toon('Ongedaan maken', [p(`Dit draait terug: ${v.tekst} op ${datum(v.tijd)}.`), p(nieuw.stappen.length ? 'De indeling van daarvoor komt terug. Deze markers moeten dan verhuizen:' : 'Er moet niets verhuizen.'), nieuw.stappen.length ? stappenLijst(nieuw, c => kleurVan(stand, c)) : null],
      [knop('Annuleren', menu), knop('Terugdraaien', async () => { try { await tas.wijzig(zelfdeStand(stand, nieuw)); kies(''); if (nieuw.stappen.length) verhuislijst(); else menu(); } catch (f) { mis(f); } }, 'hoofd')]);
  }

  // ---- Back-up ----
  async function bewaarBackup() {
    const tijd = new Date().toISOString(), naam = `wegwijzer-back-up-${tijd.slice(0, 10)}.json`, bestand = new File([maakBackup(tas.stand, tijd)], naam, { type: 'application/json' });
    try {
      if (opAppleTablet && navigator.canShare?.({ files: [bestand] })) await navigator.share({ files: [bestand] });
      else { const a = el('a', { href: URL.createObjectURL(bestand), download: naam }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    } catch (f) { if (f.name === 'AbortError') return; return mis(f); }
    tas.backup = tijd; onthoudBackup(tijd).catch(console.error);
    toon('Back-up gemaakt', [p(`Het bestand heet ${naam}.`), p(opAppleTablet ? 'Koos je Bewaar in Bestanden, dan vind je het terug in de app Bestanden.' : 'Je vindt het bij je downloads.'), p('Je kunt het ook op een ander toestel terugzetten.')], [knop('Sluiten', sluit, 'hoofd')]);
  }
  const kiesBestand = el('input', { type: 'file', accept: '.json,application/json', hidden: true, id: 'backupBestand' }); document.body.append(kiesBestand);
  kiesBestand.onchange = async () => {
    const [f] = kiesBestand.files; if (!f) return;
    try { if (f.size > 5e6) throw new Error('Dit is geen back-up van Wegwijzer.'); const b = leesBackup(await f.text(), lijst, families); vraagTerug(b.stand, `De back-up van ${datum(b.gemaakt)}`); } catch (x) { mis(x); } finally { kiesBestand.value = ''; }
  };
  function vraagTerug(nieuw, wat) {
    const tel = s => s.raster.filter(Boolean).length, a = nuInTas(tas.stand), b = nuInTas(nieuw), elders = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(c => a[c] !== b[c]);
    toon('Terugzetten?', [p(`${wat} bevat ${tel(nieuw)} markers. Dit vervangt wat nu in de app staat (${tas.fout ? 'onleesbaar' : aantal(tel(tas.stand), 'marker', 'markers')}).`),
      !tas.fout && elders.length ? p(`Let op: ${aantal(elders.length, 'marker zit', 'markers zitten')} daarin op een andere plaats dan nu, of niet in de tas: ${elders.slice(0, 12).join(', ')}${elders.length > 12 ? ' en andere' : ''}. Kijk na of dat klopt met je tas.`, 'waarschuwing') : null,
      p('Je kunt dit nadien nog terugdraaien via Beheer.')],
    [knop('Annuleren', menu), knop('Terugzetten', async () => { try { await tas.vervang(nieuw); kies(''); toon('Teruggezet', [p(`De app toont nu ${tel(nieuw)} markers.`)], [knop('Sluiten', sluit, 'hoofd')]); } catch (f) { mis(f); } }, 'hoofd')]);
  }

  // ---- Beheer ----
  const keuze = (titel, onder, doe, uit) => el('button', { type: 'button', className: 'keuze', onclick: doe, disabled: !!uit }, el('strong', { textContent: titel }), el('span', { textContent: onder }));
  function menu() {
    const { stand } = tas, open = nogTeDoen(stand), n = stand.raster.filter(Boolean).length, zoekt = gezocht(), weg = stand.raster.includes(zoekt) ? zoekt : '';
    const mist = stand.ontbreekt.length, rij = keuze;
    toon('Beheer', [p(tas.fout ? tas.fout.message : mist ? `${n} markers hebben een plaats, ${n - mist} ervan zitten in de tas.` : `${n} markers in de tas, ${aantal(N - n, 'vakje', 'vakjes')} vrij.`, tas.fout ? 'waarschuwing' : ''),
      rij('Kleur toevoegen', 'De app zoekt een plaats en toont wat er verhuist', () => toevoegen(), tas.fout),
      rij('Kleur verwijderen', weg ? `${weg} uit de tas halen, of een andere marker` : 'Het vakje komt vrij, de rest blijft staan', () => verwijderen(weg), tas.fout),
      rij('Vinkjes', mist ? `Nog ${aantal(mist, 'marker', 'markers')} te plaatsen` : 'Bijhouden wat in de tas zit als je ze opnieuw vult', vinkjes, tas.fout),
      rij('Verhuislijst', open ? `Nog ${aantal(open, 'stap', 'stappen')} te gaan` : 'Alles ligt op zijn plaats', verhuislijst, !stand.stappen.length),
      rij('Ongedaan maken', stand.vorige.length ? `Laatste wijziging: ${stand.vorige.at(-1).tekst}` : 'Er is nog niets gewijzigd', ongedaan, !stand.vorige.length),
      rij('Back-up opslaan', tas.backup ? `Laatste back-up: ${datum(tas.backup)}` : 'Nog geen back-up gemaakt op dit toestel', bewaarBackup, tas.fout),
      rij('Back-up terugzetten', magBewaren ? 'Kies een eerder bewaard bestand' : 'Kan in de app op je beginscherm', () => { if (magBewaren) kiesBestand.click(); else { sluit(); uitleg(); } }),
      tas.reserve ? rij('Terugzetten ongedaan maken', 'Terug naar wat er stond voor je een back-up terugzette', () => vraagTerug(tas.reserve, 'De bewaarde toestand van daarvoor')) : null]);
  }
  return { menu, toevoegen, verhuislijst, allesGeplaatst, mis };
}
