// De schermen van de kleurkeuze: laten kiezen, het keuzerad, kleuren uit een foto, markers die op zijn, kleurboeken, geschiedenis en favorieten.
import { MAXSTIFTEN, MAXTITEL, SFEREN, MANIEREN, isLos, inSfeer, kiesStiften, drietallen, kiesReeks, kiesSamen, reeksNaam, kiesPagina, kiesBoek, vrijePaginas, voegBoekToe, wijzigBoek, verwijderBoek, zetPagina, onthoudKeuze, zetOp, zetFavoriet, verwijderKeuze } from './keuze.js';
import { MINKLEUREN, MAXKLEUREN, telKleuren, kiesUitFoto, bestePassend, oordeel } from './foto.js';
import { maakRad } from './rad.js';
import { oklab } from './cirkel.js';
import { netjes } from './zoeken.js';
import { alleKleuren, nuInTas } from './tas.js';
import { magBewaren, uitleg } from './toestel.js';
import { el } from './scherm.js';
import { toon, sluit, sluitNaarBoven, mis, p, knop, tekstknop, keuze as regel, dop, waar, datum, aantal, alsHetWisselt } from './venster.js';

const nieuwId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
const titelVan = g => [g.manier === 'foto' && 'Foto', g.boek?.titel, g.pagina && `pagina ${g.pagina}`, g.stiften.length ? aantal(g.stiften.length, 'stift', 'stiften') : null].filter(Boolean).join(' · ');

export function maakKleurkeuze({ lijst, families, tas, kleur, toonInTas }) {
  const wens = { boek: 'willekeurig', pagina: true, aantal: 5, sfeer: 'alles', manier: 'verrassing', reeksen: 2, uitFoto: 6 }; // blijft staan zolang de app open is
  let enkelFavoriet = false;
  const vanOhuhu = new Set(lijst.map(k => k.code));
  const kleuren = () => alleKleuren(lijst, tas.stand);
  // Een marker die op is, blijft in de tas staan maar wordt niet voorgesteld. Kan de app niets bewaren, dan geldt dat tot ze sluit.
  const evenOp = new Set(), opNu = () => [...new Set([...kleur.data.op, ...evenOp])];
  const meldOp = (code, leeg, daarna) => { if (magBewaren && !kleur.fout) return bewaar(nu => zetOp(nu, code, leeg), daarna); if (leeg) evenOp.add(code); else evenOp.delete(code); daarna(); };
  const inDeTas = () => { const nu = nuInTas(tas.stand), op = opNu(); return tas.stand.raster.filter(c => c && typeof nu[c] === 'number' && !op.includes(c)); };
  const boekVan = id => kleur.data.boeken.find(b => b.id === id);
  const kanBewaren = () => {
    if (!magBewaren) { sluit(); uitleg('Kleurboeken bewaren kan in de app op je beginscherm, zodat je gegevens goed bewaard blijven.'); return false; }
    if (kleur.fout) { mis(kleur.fout); return false; }
    return true;
  };
  const bewaar = async (maak, daarna) => { try { await kleur.wijzig(maak); navigator.storage?.persist?.().catch(() => {}); daarna?.(); } catch (f) { mis(f); } };

  // ---- Laten kiezen ----
  const WIJZE = {
    verrassing: ['Verrassing', 'Loting: elke combinatie kan.'],
    rad: ['Keuzerad', 'Je draait zelf aan het rad: eerst voor een kleurfamilie, dan voor een stift.'],
    reeks: ['Licht, midden, donker', 'Drie tinten van dezelfde kleur, volgens de codes van Ohuhu. Handig om schaduw te kleuren.'],
    samen: ['Mooi samen', 'Twee of drie reeksen die bij elkaar passen op de kleurencirkel. Elke reeks heeft een lichte, een middelste en een donkere stift.']
  };
  const inReeksen = sfeer => drietallen(inDeTas(), kleuren(), sfeer, c => vanOhuhu.has(c));
  function start() {
    const { boeken } = kleur.data, K = kleuren(), tasCodes = inDeTas();
    if (wens.boek !== 'willekeurig' && wens.boek !== 'geen' && !boekVan(wens.boek)) wens.boek = 'willekeurig';
    const boek = el('select', { id: 'keuzeBoek' }, el('option', { value: 'willekeurig', textContent: 'Kies een boek voor mij' }), ...boeken.map(b => el('option', { value: b.id, textContent: b.titel })), el('option', { value: 'geen', textContent: 'Geen kleurboek, enkel stiften' }));
    boek.value = wens.boek;
    const pagina = el('input', { type: 'checkbox', id: 'keuzePagina', checked: wens.pagina }), paginaRij = el('label', { className: 'aanvink' }, pagina, el('span', { textContent: 'Kies ook een pagina die nog niet klaar is' }));
    const getal = el('output', { id: 'keuzeAantal' }), stap = n => { if (wens.manier === 'samen') wens.reeksen = Math.min(3, Math.max(2, wens.reeksen + n)); else wens.aantal = Math.min(MAXSTIFTEN, Math.max(0, wens.aantal + n)); kijk(); };
    const min = el('button', { type: 'button', className: 'knop', textContent: '−', ariaLabel: 'Eén minder', onclick: () => stap(-1) }), plus = el('button', { type: 'button', className: 'knop', textContent: '+', ariaLabel: 'Eén meer', onclick: () => stap(1) });
    const chips = Object.entries(SFEREN).map(([naam, s]) => {
      const l = inSfeer(tasCodes, K, naam), staal = kiesStiften(l, K, 3, () => .37).map(c => { const i = el('i'); i.style.background = K[c].hex; return i; });
      return el('button', { type: 'button', className: 'sfeer', onclick: () => { wens.sfeer = naam; kijk(); } }, el('span', { className: 'staal' }, ...staal), s.naam);
    });
    const wijzen = Object.entries(WIJZE).map(([naam, [tekst]]) => el('button', { type: 'button', className: 'sfeer', textContent: tekst, onclick: () => { wens.manier = naam; kijk(); } })), wijzeUitleg = p('', 'klein');
    const telKop = el('h3'), telRij = el('div', { className: 'teller' }, min, getal, plus), bericht = p('', 'klein'), ga = knop('Kies voor mij', kiesAlles, 'hoofd');
    boek.onchange = () => { wens.boek = boek.value; kijk(); }; pagina.onchange = () => { wens.pagina = pagina.checked; kijk(); };
    const metBoek = () => boeken.length && wens.boek !== 'geen';
    function kijk() {
      const vrij = wens.manier === 'verrassing', samen = wens.manier === 'samen', rad = wens.manier === 'rad'; ga.textContent = rad ? 'Naar het rad' : 'Kies voor mij';
      wijzen.forEach((w, i) => w.setAttribute('aria-pressed', Object.keys(WIJZE)[i] === wens.manier)); wijzeUitleg.textContent = WIJZE[wens.manier][1];
      telKop.textContent = samen ? 'Hoeveel reeksen?' : 'Hoeveel stiften?'; telKop.hidden = telRij.hidden = !vrij && !samen;
      getal.textContent = samen ? `${wens.reeksen} (${wens.reeksen * 3} stiften)` : wens.aantal ? aantal(wens.aantal, 'stift', 'stiften') : 'Geen stiften';
      min.disabled = samen ? wens.reeksen <= 2 : !wens.aantal; plus.disabled = samen ? wens.reeksen >= 3 : wens.aantal >= MAXSTIFTEN;
      paginaRij.hidden = !metBoek(); chips.forEach((c, i) => c.setAttribute('aria-pressed', Object.keys(SFEREN)[i] === wens.sfeer));
      sferen.hidden = vrij && !wens.aantal;
      if (!vrij && !rad) {
        const n = new Set(inReeksen(wens.sfeer).map(r => r.naam)).size;
        bericht.textContent = n ? `${aantal(n, 'reeks', 'reeksen')} in je tas ${n === 1 ? 'past' : 'passen'} bij deze sfeer.` : 'Er zit geen volledige reeks in je tas voor deze sfeer.';
        ga.disabled = !n; return;
      }
      const past = inSfeer(tasCodes, K, wens.sfeer).length; bericht.textContent = wens.aantal || rad ? `${aantal(past, 'marker', 'markers')} in je tas ${past === 1 ? 'past' : 'passen'} bij deze sfeer.` : '';
      ga.disabled = rad ? !past : !metBoek() && !wens.aantal || (wens.aantal > 0 && !past);
    }
    const sferen = el('div', {}, el('h3', { textContent: 'Sfeer' }), el('div', { className: 'sferen', role: 'group', ariaLabel: 'Sfeer' }, ...chips), bericht);
    toon('Kleurkeuze', [
      kleur.fout ? p(kleur.fout.message, 'waarschuwing') : null,
      boeken.length ? el('label', { htmlFor: 'keuzeBoek', textContent: 'Kleurboek' }) : null, boeken.length ? boek : p('Voeg je kleurboeken toe, dan kiest de app ook een boek en een pagina.'), paginaRij,
      el('h3', { textContent: 'Hoe combineren?' }), el('div', { className: 'sferen', role: 'group', ariaLabel: 'Hoe combineren' }, ...wijzen), wijzeUitleg, telKop, telRij, sferen,
      el('div', { className: 'onderaan' }, regel('Kleuren uit een foto', 'Zoekt markers in je tas die bij een foto passen', () => fotoBestand.click()),
        regel('Mijn kleurboeken', boeken.length ? aantal(boeken.length, 'kleurboek', 'kleurboeken') : 'Nog geen kleurboek toegevoegd', boekenLijst),
        regel('Markers die op zijn', opNu().length ? opNu().join(', ') : 'Nog geen enkele', opLijst),
        regel('Geschiedenis en favorieten', kleur.data.geschiedenis.length ? `${aantal(kleur.data.geschiedenis.length, 'keuze', 'keuzes')} bewaard` : 'Nog niets gekozen', geschiedenis))], [ga]);
    kijk();
  }

  const lootStiften = (n, al = [], niet = []) => kiesStiften(inSfeer(inDeTas(), kleuren(), wens.sfeer).filter(c => !niet.includes(c)), kleuren(), n, Math.random, al);
  // Kiest de stiften volgens de gekozen manier. Geeft null als er geen combinatie te vinden is.
  function kiesKleuren(niet = null) {
    if (wens.manier === 'verrassing') return { manier: 'verrassing', stiften: lootStiften(wens.aantal) };
    const l = inReeksen(wens.sfeer);
    if (wens.manier === 'reeks') { const r = kiesReeks(l, Math.random, niet); return r && { manier: 'reeks', stiften: r.codes }; }
    const s = kiesSamen(l, wens.reeksen); return s && { manier: s.manier, stiften: s.reeksen.flatMap(r => r.codes) };
  }
  function kiesAlles() {
    const { boeken } = kleur.data; let boek = null, pagina = null;
    if (boeken.length && wens.boek !== 'geen') {
      boek = wens.boek === 'willekeurig' ? kiesBoek(boeken, wens.pagina) : boekVan(wens.boek);
      if (wens.pagina && boek) pagina = kiesPagina(boek);
      if (!boek || (wens.pagina && !pagina)) return toon('Alles is klaar', [p(boek ? `In ${boek.titel} zijn alle pagina's al klaar.` : 'In al je kleurboeken zijn alle pagina\'s al klaar.'), p('Kies een ander boek, of zet bij Mijn kleurboeken een pagina terug op niet klaar.')], [knop('Terug', start, 'hoofd')]);
    }
    if (wens.manier === 'rad') return radScherm({ boek: boek && { id: boek.id, titel: boek.titel }, pagina, sfeer: wens.sfeer, manier: 'rad' });
    const kleurig = kiesKleuren();
    if (!kleurig) return toon('Geen combinatie gevonden', [p(`Met de markers in je tas vindt de app geen ${wens.reeksen} reeksen die samen passen bij deze sfeer.`), p('Kies minder reeksen of een andere sfeer.')], [knop('Terug', start, 'hoofd')]);
    uitslag({ boek: boek && { id: boek.id, titel: boek.titel }, pagina, sfeer: wens.sfeer, ...kleurig });
  }

  // Een marker met zijn plaats in de tas, zoals hij daar nu echt zit.
  function stiftRij(code, extra, tint) {
    const nu = nuInTas(tas.stand)[code], K = kleuren()[code];
    return el('li', {}, dop(code, K?.hex ?? tas.oudeKleur(code) ?? '#888888'), el('span', { className: 'waar' }, el('strong', { textContent: typeof nu === 'number' ? waar(nu).replace('rij', 'Rij') : 'Niet in de tas' }), el('span', { textContent: [tint, K?.familie, opNu().includes(code) && 'is op'].filter(Boolean).join(' · ') })), extra ?? '');
  }
  const reeksVan = codes => { const n = codes.map(reeksNaam); return n.find((x, i) => x && n.indexOf(x) !== i) ?? n[1] ?? ''; }; // na een vervanging telt de meerderheid
  // Reeksen staan apart, telkens van licht naar donker.
  function stiftLijst(k, extra = () => null) {
    if (isLos(k.manier)) return [el('ol', { className: 'stappen stiften' }, ...k.stiften.map(c => stiftRij(c, extra(c))))];
    return Array.from({ length: k.stiften.length / 3 }, (_, i) => k.stiften.slice(i * 3, i * 3 + 3)).flatMap(r => [el('h4', { textContent: `Reeks ${reeksVan(r)}` }), el('ol', { className: 'stappen stiften' }, ...r.map((c, i) => stiftRij(c, extra(c), ['Licht', 'Midden', 'Donker'][i])))]);
  }
  const kopVan = k => aantal(k.stiften.length, 'stift', 'stiften') + (k.sfeer === 'alles' ? '' : ` · ${SFEREN[k.sfeer].naam.toLowerCase()}`) + (k.manier === 'verrassing' ? '' : ` · ${MANIEREN[k.manier].toLowerCase()}`);
  const boekBlok = (k, ...knoppen) => el('div', { className: 'boekblok' }, el('div', {}, el('strong', { textContent: k.boek.titel }), k.pagina ? el('span', { textContent: `Pagina ${k.pagina}` }) : ''), ...knoppen);

  // Elke gekozen stift kan vervangen worden, of gemeld als leeg.
  const rijKnoppen = (code, anders, leeg) => el('span', { className: 'rijknoppen' }, anders ? el('button', { type: 'button', className: 'knop', textContent: 'Andere', ariaLabel: `Andere stift dan ${code}`, onclick: anders }) : '', el('button', { type: 'button', className: 'knop', textContent: 'Op', ariaLabel: `${code} is op`, onclick: leeg }));
  // Markers die op deze stift lijken. In een reeks moet licht, midden, donker blijven kloppen.
  function lijktOp(k, code) {
    const K = kleuren(), L = c => oklab(K[c].hex)[0], i = k.stiften.indexOf(code), pot = inDeTas().filter(c => !k.stiften.includes(c)); let past = pot;
    if (!isLos(k.manier)) { const boven = i % 3 ? L(k.stiften[i - 1]) - .03 : 2, onder = i % 3 < 2 ? L(k.stiften[i + 1]) + .03 : -1; past = pot.filter(c => L(c) < boven && L(c) > onder); }
    return bestePassend(K[code].hex, past, K, 5);
  }
  function kiesAndere(code, opties, terug, neemDeze, tekst = o => oordeel(o.afstand)) {
    toon(`Andere stift dan ${code}`, [p(opties.length ? 'Deze markers uit je tas komen het dichtst in de buurt.' : 'Er zit geen andere marker in je tas die hier past.'), el('ol', { className: 'stappen stiften' }, ...opties.map(o => stiftRij(o.code, el('button', { type: 'button', className: 'knop', textContent: 'Neem', ariaLabel: `Neem ${o.code}`, onclick: () => neemDeze(o) }), tekst(o))))], [knop('Terug', terug)]);
  }
  function opLijst() {
    const l = opNu();
    toon('Markers die op zijn', [p(l.length ? 'De app stelt deze markers niet voor. Heb je een nieuwe of een vulling, tik dan op Aangevuld.' : 'Is een gekozen stift leeg, tik er dan naast op Op. Ze komt dan in deze lijst en de app stelt ze niet meer voor.'),
      el('ol', { className: 'stappen stiften' }, ...l.map(c => stiftRij(c, el('button', { type: 'button', className: 'knop', textContent: 'Aangevuld', ariaLabel: `${c} is aangevuld`, onclick: () => meldOp(c, false, opLijst) }))))], [knop('Terug', start)]);
  }
  function boekKnoppen(k, opnieuw) {
    const knoppen = [];
    if (k.boek) {
      const b = boekVan(k.boek.id), ander = () => { const n = kiesBoek(kleur.data.boeken, wens.pagina, Math.random, k.boek.id); opnieuw({ boek: { id: n.id, titel: n.titel }, pagina: wens.pagina ? kiesPagina(n) : null }); };
      if (wens.boek === 'willekeurig' && kleur.data.boeken.filter(x => !wens.pagina || vrijePaginas(x).length).length > 1) knoppen.push(knop('Ander boek', ander));
      if (k.pagina && vrijePaginas(b).length > 1) knoppen.push(knop('Andere pagina', () => opnieuw({ pagina: kiesPagina(b, Math.random, k.pagina) })));
    }
    return knoppen;
  }

  function uitslag(k) {
    const opnieuw = anders => uitslag({ ...k, ...anders }), knoppen = boekKnoppen(k, opnieuw), ruil = (c, n) => opnieuw({ stiften: k.stiften.map(x => x === c ? n : x) });
    const vrij = k.manier === 'verrassing', pot = vrij ? inSfeer(inDeTas(), kleuren(), k.sfeer).length : 0;
    const anders = vrij ? pot > k.stiften.length && tekstknop('Andere stiften', () => opnieuw({ stiften: lootStiften(k.stiften.length) })) : tekstknop(k.manier === 'reeks' ? 'Andere reeks' : 'Andere combinatie', () => opnieuw(kiesKleuren(reeksNaam(k.stiften[0])) ?? {}));
    toon('Dit is je keuze', [
      k.boek ? boekBlok(k, ...knoppen) : null,
      k.stiften.length ? el('div', { className: 'tussenkop' }, el('h3', { textContent: kopVan(k) }), anders || '') : null,
      vrij && k.stiften.length && k.stiften.length < wens.aantal ? p(`Er passen maar ${pot} markers uit je tas bij deze sfeer.`, 'klein') : null,
      ...stiftLijst(k, c => { const loot = () => lootStiften(1, k.stiften.filter(x => x !== c), [c])[0];
        return rijKnoppen(c, vrij ? pot > k.stiften.filter(x => inDeTas().includes(x)).length && (() => ruil(c, loot())) : () => kiesAndere(c, lijktOp(k, c), () => uitslag(k), o => ruil(c, o.code)),
          () => meldOp(c, true, () => { const n = vrij ? loot() : lijktOp(k, c)[0]?.code; if (n) ruil(c, n); else if (vrij && k.stiften.length > 1) opnieuw({ stiften: k.stiften.filter(x => x !== c) }); else start(); })); }),
      magBewaren ? null : p('De geschiedenis onthoudt je keuzes enkel in de app op je beginscherm.', 'klein')
    ], [knop('Terug', start), knop('Ik neem deze', () => neem(k), 'hoofd')]);
  }
  async function neem(k) {
    const item = { id: nieuwId(), tijd: new Date().toISOString(), ...k, favoriet: false }, klaar = () => { if (!k.stiften.length && kleur.data.geschiedenis.some(g => g.id === item.id)) return bekijk(item.id); sluitNaarBoven(); if (k.stiften.length) toonInTas(titelVan(item), k.stiften); };
    if (!magBewaren || kleur.fout) return klaar(); // kiezen kan altijd, onthouden niet
    await bewaar(nu => onthoudKeuze(nu, item), klaar);
  }

  // ---- Het keuzerad ----
  // Eerst draaien voor een kleurfamilie, dan voor een stift uit die familie, tot alle plaatsen gevuld zijn.
  function radScherm(k) {
    const K = kleuren(), pot = () => inSfeer(inDeTas(), K, k.sfeer), licht = c => oklab(K[c].hex)[0], volgorde = [...families, ...new Set(Object.values(K).map(x => x.familie))].filter((f, i, l) => l.indexOf(f) === i);
    let vakken = Array(Math.min(Math.max(1, wens.aantal || 5), pot().length)).fill(null), nu = 0, stap = 'familie', familie = null, vak = null, bezig = false;
    const pennen = f => pot().filter(c => K[c].familie === f && !vakken.includes(c)).sort((a, b) => licht(b) - licht(a));
    const rad = maakRad({ bijDraaien: () => { bezig = true; vak = null; knoppen(); }, bijRust: v => { bezig = false; vak = v; knoppen(); } });
    const onder = el('div', { className: 'radknoppen' }), zeg = el('p', { className: 'verborgen', role: 'status' }), lijstje = el('ol', { className: 'stappen stiften' }), getal = el('output'), boekje = el('div');
    const min = el('button', { type: 'button', className: 'knop', textContent: '−', ariaLabel: 'Eén stift minder', onclick: () => { vakken.pop(); wens.aantal = vakken.length; if (nu >= vakken.length || nu < 0) volgende(); else werkBij(); } });
    const plus = el('button', { type: 'button', className: 'knop', textContent: '+', ariaLabel: 'Eén stift meer', onclick: () => { vakken.push(null); wens.aantal = vakken.length; if (nu < 0) volgende(); else werkBij(); } });
    const neemAlles = knop('Ik neem deze', () => neem({ ...k, stiften: vakken.filter(Boolean) }), 'hoofd');
    function naar(soort, f = null) {
      if (soort === 'familie' && !volgorde.some(x => pennen(x).length)) { vakken = vakken.filter(Boolean); return volgende(); } // alles is al gekozen of op
      stap = soort; familie = f; vak = null; bezig = false; const knip = t => t.split(/ (?=en )/);
      rad.zet(soort === 'familie' ? volgorde.map(x => [x, pennen(x)]).filter(([, l]) => l.length).map(([x, l]) => { const n = Math.min(6, l.length); return { naam: x, regels: knip(x), groot: knip(x), onder: aantal(l.length, 'marker', 'markers'), kleuren: Array.from({ length: n }, (_, i) => K[l[Math.round(i * (l.length - 1) / Math.max(1, n - 1))]].hex) }; })
        : pennen(f).map(c => ({ naam: c, regels: [c], onder: waar(nuInTas(tas.stand)[c]).replace('rij', 'Rij'), hex: K[c].hex, kleuren: [K[c].hex] })), soort === 'familie' ? 'voor een kleurfamilie' : 'voor een stift');
      werkBij();
    }
    // Naar de eerste lege plaats, of klaar.
    function volgende() { nu = vakken.indexOf(null); if (nu >= 0) return naar('familie'); stap = 'klaar'; rad.stop(); werkBij(); }
    // Opnieuw draaien voor één plaats, binnen dezelfde familie als daar nog iets over is.
    function weer(i) { const f = K[vakken[i]].familie; vakken[i] = null; nu = i; return f; }
    function knoppen() {
      rad.svg.classList.toggle('klaar', stap === 'klaar'); const kn = (t, doe, hoofd) => { const b = knop(t, doe, hoofd ? 'hoofd' : ''); b.disabled = bezig; return b; };
      if (stap === 'klaar') { onder.replaceChildren(p('Al je stiften zijn gekozen. Met Andere draai je opnieuw voor één stift.', 'klein')); zeg.textContent = 'Al je stiften zijn gekozen.'; return; }
      if (!bezig && vak) zeg.textContent = `Het rad staat op ${vak.naam}.`;
      onder.replaceChildren(...(vak ? [kn('Nog eens', rad.draai), kn(stap === 'familie' ? `Verder met ${vak.naam.toLowerCase()}` : `Neem ${vak.naam}`, () => { if (stap === 'familie') return naar('stift', vak.naam); vakken[nu] = vak.naam; volgende(); }, true)] : [kn('Draai', rad.draai, true)]), stap === 'stift' ? kn('Andere familie', () => naar('familie')) : '');
    }
    function werkBij() {
      getal.textContent = aantal(vakken.length, 'stift', 'stiften'); min.disabled = vakken.length < 2; plus.disabled = vakken.length >= Math.min(MAXSTIFTEN, pot().length); neemAlles.disabled = !vakken.some(Boolean); neemAlles.classList.toggle('hoofd', stap === 'klaar');
      lijstje.replaceChildren(...vakken.map((c, i) => {
        if (c) return stiftRij(c, rijKnoppen(c, () => { const f = weer(i); if (pennen(f).length > 1) naar('stift', f); else naar('familie'); }, () => meldOp(c, true, () => { const f = weer(i); if (pennen(f).length) naar('stift', f); else naar('familie'); })));
        return el('li', { className: i === nu ? 'nu' : '' }, el('span', { className: 'dopje leeg', textContent: i + 1 }), el('span', { className: 'waar' }, el('strong', { textContent: i !== nu ? 'Nog te kiezen' : stap === 'familie' ? 'Draai voor een kleurfamilie' : 'Draai voor een stift' }), el('span', { textContent: i === nu && familie ? familie : '' })));
      }));
      boekje.replaceChildren(k.boek ? boekBlok(k, ...boekKnoppen(k, anders => { Object.assign(k, anders); werkBij(); })) : ''); knoppen();
    }
    toon('Keuzerad', [el('div', { className: 'radscherm' }, el('div', { className: 'radkant' }, rad.svg, onder, zeg), el('div', {}, boekje, el('div', { className: 'tussenkop' }, el('h3', { textContent: 'Jouw stiften' + (k.sfeer === 'alles' ? '' : ` · ${SFEREN[k.sfeer].naam.toLowerCase()}`) }), el('div', { className: 'teller' }, min, getal, plus)), lijstje,
      magBewaren ? '' : p('De geschiedenis onthoudt je keuzes enkel in de app op je beginscherm.', 'klein')))], [knop('Terug', start), neemAlles]);
    alsHetWisselt(rad.stop); volgende();
  }

  // ---- Kleuren uit een foto ----
  // De foto wordt enkel hier op het scherm verkleind en bekeken. Ze wordt nergens bewaard of verstuurd.
  const fotoBestand = el('input', { type: 'file', accept: 'image/*', hidden: true, id: 'fotoBestand' }); document.body.append(fotoBestand);
  fotoBestand.onchange = async () => {
    const [f] = fotoBestand.files; if (!f) return; fotoBestand.value = '';
    let geldig = true; toon('Kleuren uit een foto', [p('Even kijken naar je foto…')]); alsHetWisselt(() => { geldig = false; });
    const adres = URL.createObjectURL(f);
    try {
      const beeld = new Image(); beeld.src = adres;
      try { await beeld.decode(); } catch { throw new Error('Deze foto kan niet geopend worden. Kies een andere foto.'); }
      const klein = (bron, b, h, max, zacht) => { const s = Math.min(1, max / Math.max(b, h)), c = el('canvas', { width: Math.max(1, Math.round(b * s)), height: Math.max(1, Math.round(h * s)) }), x = c.getContext('2d'); x.imageSmoothingEnabled = zacht; x.imageSmoothingQuality = 'high'; x.drawImage(bron, 0, 0, c.width, c.height); return [c, x]; };
      // Voor het tellen niet verzachten: dat mengt buurkleuren tot tinten die niet in de foto zitten.
      const [voorbeeld] = klein(beeld, beeld.naturalWidth, beeld.naturalHeight, 900, true), [c, x] = klein(voorbeeld, voorbeeld.width, voorbeeld.height, 180, false); voorbeeld.className = 'foto'; voorbeeld.setAttribute('role', 'img'); voorbeeld.setAttribute('aria-label', 'Je foto');
      const punten = telKleuren(x.getImageData(0, 0, c.width, c.height).data);
      if (geldig) fotoUitslag({ voorbeeld, punten });
    } catch (x) { if (geldig) mis(x); } finally { URL.revokeObjectURL(adres); }
  };
  function fotoUitslag(foto, gevonden = kiesUitFoto(foto.punten, wens.uitFoto, inDeTas(), kleuren())) {
    const opties = g => bestePassend(g.hex, inDeTas().filter(c => !gevonden.some(x => x.code === c)), kleuren(), 5), ruil = (g, o) => fotoUitslag(foto, o ? gevonden.map(x => x === g ? { ...g, ...o } : x) : gevonden.filter(x => x !== g));
    const stap = n => { wens.uitFoto += n; fotoUitslag(foto); }, ander = () => fotoBestand.click();
    if (!gevonden.length) return toon('Kleuren uit een foto', [foto.voorbeeld, p(foto.punten.length ? 'Er zitten geen markers in je tas om mee te vergelijken.' : 'In deze foto vindt de app enkel wit.')], [knop('Terug', start), knop('Andere foto', ander, 'hoofd')]);
    const teller = (tekst, ariaLabel, n, uit) => el('button', { type: 'button', className: 'knop', textContent: tekst, ariaLabel, disabled: uit, onclick: () => { stap(n); document.querySelector(`#venster [aria-label="${ariaLabel}"]:not(:disabled)`)?.focus(); } });
    toon('Kleuren uit een foto', [foto.voorbeeld, p('De foto blijft op je toestel en wordt niet bewaard.', 'klein'),
      el('div', { className: 'tussenkop' }, el('h3', { textContent: 'Hoeveel kleuren?' }), tekstknop('Andere foto', ander)),
      el('div', { className: 'teller' }, teller('−', 'Eén kleur minder', -1, wens.uitFoto <= MINKLEUREN), el('output', { textContent: aantal(wens.uitFoto, 'kleur', 'kleuren') }), teller('+', 'Eén kleur meer', 1, wens.uitFoto >= MAXKLEUREN)),
      gevonden.length < wens.uitFoto ? p(`De app vindt in deze foto maar ${aantal(gevonden.length, 'kleur', 'kleuren')} waarvoor je een andere marker nodig hebt.`, 'klein') : null,
      el('ol', { className: 'stappen stiften uitfoto' }, ...gevonden.map(g => { const li = stiftRij(g.code, rijKnoppen(g.code, () => kiesAndere(g.code, opties(g), () => fotoUitslag(foto, gevonden), o => ruil(g, o)), () => meldOp(g.code, true, () => ruil(g, opties(g)[0]))), oordeel(g.afstand)), staal = el('i', { className: 'fotokleur' }); staal.style.background = g.hex; li.prepend(staal); return li; })),
      p('Links de kleur uit je foto, daarnaast de marker. Fluo markers doen niet mee, omdat die in het echt feller zijn dan op het scherm.', 'klein')
    ], [knop('Terug', start), knop('Ik neem deze', () => neem({ boek: null, pagina: null, sfeer: 'alles', manier: 'foto', stiften: gevonden.map(g => g.code) }), 'hoofd')]);
  }

  // ---- Geschiedenis en favorieten ----
  const ster = (g, daarna) => el('button', { type: 'button', className: 'ster', textContent: g.favoriet ? '★' : '☆', ariaLabel: g.favoriet ? 'Geen favoriet meer' : 'Maak favoriet', ariaPressed: String(g.favoriet), onclick: () => bewaar(nu => zetFavoriet(nu, g.id, !g.favoriet), daarna) });
  function geschiedenis() {
    const alle = kleur.data.geschiedenis, l = enkelFavoriet ? alle.filter(g => g.favoriet) : alle, K = kleuren();
    toon('Geschiedenis', [
      alle.length ? el('div', { className: 'sferen', role: 'group', ariaLabel: 'Tonen' }, ...[['Alles', false], ['★ Favorieten', true]].map(([t, w]) => el('button', { type: 'button', className: 'sfeer', ariaPressed: String(enkelFavoriet === w), textContent: t, onclick: () => { enkelFavoriet = w; geschiedenis(); } }))) : p('Hier komen de keuzes die je neemt. Tik op de ster om er een te bewaren als favoriet.'),
      alle.length && !l.length ? p('Je hebt nog geen favorieten. Tik op de ster naast een keuze.') : null,
      el('ul', { className: 'geschiedenis' }, ...l.map(g => el('li', {}, el('button', { type: 'button', className: 'keuze', onclick: () => bekijk(g.id) }, el('strong', { textContent: titelVan(g) }), el('span', { textContent: datum(g.tijd) }),
        el('span', { className: 'staal' }, ...g.stiften.map(c => { const i = el('i'); i.style.background = K[c]?.hex ?? tas.oudeKleur(c) ?? '#888888'; return i; }))), ster(g, geschiedenis))))
    ], [knop('Terug', start)]);
  }
  function bekijk(id) {
    const g = kleur.data.geschiedenis.find(x => x.id === id); if (!g) return geschiedenis();
    const b = g.boek && boekVan(g.boek.id), inTas = g.stiften.filter(c => tas.stand.raster.includes(c)); let vink = null;
    if (b && g.pagina && g.pagina <= b.paginas) { const v = el('input', { type: 'checkbox', id: 'paginaKlaar', checked: b.klaar.includes(g.pagina), onchange: () => bewaar(nu => zetPagina(nu, b.id, g.pagina, v.checked)) }); vink = el('label', { className: 'aanvink' }, v, el('span', { textContent: `Pagina ${g.pagina} is klaar` })); }
    toon(g.boek ? 'Keuze' : titelVan(g), [g.boek ? boekBlok(g, ster(g, () => bekijk(id))) : el('div', { className: 'tussenkop' }, p(datum(g.tijd), 'klein'), ster(g, () => bekijk(id))), g.boek ? p(datum(g.tijd), 'klein') : null, vink,
      g.stiften.length ? el('h3', { textContent: kopVan(g) }) : null, ...stiftLijst(g), tekstknop('Uit de geschiedenis halen', () => { const weg = () => bewaar(nu => verwijderKeuze(nu, id), geschiedenis); if (!g.favoriet) return weg(); toon('Favoriet verwijderen?', [p('Deze keuze is een favoriet. Ze verdwijnt uit je geschiedenis.')], [knop('Annuleren', () => bekijk(id)), knop('Verwijderen', weg, 'hoofd')]); })],
    [knop('Terug', geschiedenis), inTas.length ? knop('Toon in de tas', () => { sluitNaarBoven(); toonInTas(titelVan(g), inTas); }, 'hoofd') : null]);
  }

  // ---- Kleurboeken ----
  function boekenLijst() {
    const { boeken } = kleur.data;
    toon('Mijn kleurboeken', [boeken.length ? null : p('Voeg een kleurboek toe met zijn titel en het aantal pagina\'s. De app kiest dan een pagina die nog niet klaar is.'),
      ...boeken.map(b => regel(b.titel, `${b.klaar.length} van ${b.paginas} pagina's klaar`, () => boekScherm(b.id)))], [knop('Terug', start), knop('Kleurboek toevoegen', () => { if (kanBewaren()) boekInvoer(); }, 'hoofd')]);
  }
  function boekInvoer(b = null) {
    const titel = el('input', { id: 'boekTitel', className: 'invoer', type: 'text', maxLength: MAXTITEL, value: b?.titel ?? '', autocomplete: 'off', enterKeyHint: 'next' }), paginas = el('input', { id: 'boekPaginas', className: 'invoer kort', type: 'text', inputMode: 'numeric', maxLength: 3, value: b?.paginas ?? '', autocomplete: 'off', enterKeyHint: 'done' });
    const fout = p('', 'waarschuwing'); fout.hidden = true; fout.setAttribute('role', 'alert');
    const klaar = async () => {
      const id = b?.id ?? nieuwId(), n = Number(paginas.value.trim() || NaN), maak = nu => b ? wijzigBoek(nu, id, titel.value, n) : voegBoekToe(nu, id, titel.value, n);
      try { maak(kleur.data); } catch (f) { fout.textContent = f.message; fout.hidden = false; return; }
      await bewaar(maak, b ? () => boekScherm(id) : boekenLijst);
    };
    titel.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); paginas.focus(); } }; paginas.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); klaar(); } };
    paginas.oninput = () => { const n = netjes(paginas.value).replace(/\D/g, ''); if (n !== paginas.value) paginas.value = n; };
    toon(b ? 'Kleurboek wijzigen' : 'Kleurboek toevoegen', [el('label', { htmlFor: 'boekTitel', textContent: 'Titel' }), titel, el('label', { htmlFor: 'boekPaginas', textContent: 'Aantal pagina\'s om te kleuren' }), paginas, fout,
      b?.klaar.length ? p('Maak je het aantal kleiner, dan vervallen de vinkjes van de pagina\'s die wegvallen.', 'klein') : null], [knop('Annuleren', b ? () => boekScherm(b.id) : boekenLijst), knop('Bewaren', klaar, 'hoofd')]);
    titel.focus();
  }
  function boekScherm(id) {
    const b = boekVan(id); if (!b) return boekenLijst();
    const tel = p('', 'bericht'), werkBij = () => { const nu = boekVan(id); tel.textContent = `${nu.klaar.length} van ${nu.paginas} pagina's klaar. Tik op een pagina als ze klaar is.`; };
    const vakjes = Array.from({ length: b.paginas }, (_, i) => { const n = i + 1, k = el('button', { type: 'button', className: 'pagina', textContent: n, ariaLabel: `Pagina ${n} klaar`, ariaPressed: String(b.klaar.includes(n)), onclick: () => { if (!kanBewaren()) return; const aan = k.ariaPressed !== 'true'; bewaar(nu => zetPagina(nu, id, n, aan), () => { k.ariaPressed = String(aan); werkBij(); }); } }); return k; });
    toon(b.titel, [tel, el('div', { className: 'paginas' }, ...vakjes), el('div', { className: 'acties' }, tekstknop('Titel of aantal wijzigen', () => { if (kanBewaren()) boekInvoer(boekVan(id)); }),
      tekstknop('Kleurboek verwijderen', () => toon('Kleurboek verwijderen?', [p(`${b.titel} verdwijnt uit de lijst, samen met de vinkjes van de pagina's.`), p('Keuzes in je geschiedenis blijven staan. Dit kun je niet ongedaan maken, behalve met een back-up.')], [knop('Annuleren', () => boekScherm(id)), knop('Verwijderen', () => bewaar(nu => verwijderBoek(nu, id), boekenLijst), 'hoofd')])))], [knop('Terug', boekenLijst)]);
    werkBij();
  }
  return { start };
}
