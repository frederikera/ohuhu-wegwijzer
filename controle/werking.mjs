// Doorloopt toevoegen, verhuizen, ongedaan maken en back-up in de echte app. Uitvoeren met: node controle/werking.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { isDeepStrictEqual as gelijk } from 'node:util';
import { openApp, slaap } from './browser.mjs';
import { voegRustigToe } from '../docs/cirkel.js';
import * as T from '../docs/tas.js';
const docs = fileURLToPath(new URL('../docs', import.meta.url)), ind = JSON.parse(readFileSync(docs + '/data/indeling.json')), lijst = JSON.parse(readFileSync(docs + '/data/kleuren.json')), begin = T.beginStand(ind);
let fout = 0; const eis = (ok, t) => { console.log(ok ? 'goed ' : 'FOUT ', t); if (!ok) fout++; };
const a = await openApp(docs), { js, tot } = a; const klok = setTimeout(() => { console.log('FOUT  te lang bezig'); a.sluit(); process.exit(1); }, 58000);
const q = JSON.stringify, venster = "document.getElementById('venster')", antwoord = "document.getElementById('antwoord').innerText";
const klik = async (tekst, binnen = venster) => { const x = `[...${binnen}.querySelectorAll('button')].find(b=>(b.querySelector('strong')??b).textContent===${q(tekst)}&&!b.disabled&&!b.hidden)`; if (!await tot('!!' + x, 3000)) throw new Error('knop niet gevonden: ' + tekst + ' in ' + await js(venster + '.innerText')); await js(x + '.click()'); };
const typ = (id, t, soort = 'input') => js(`(()=>{const v=document.getElementById(${q(id)});v.value=${q(t)};v.dispatchEvent(new Event(${q(soort)},{bubbles:true}))})()`);
const titel = t => tot(`${venster}.open&&${venster}.querySelector('h2').textContent===${q(t)}`);
const db = werk => js(`new Promise((k,m)=>{const o=indexedDB.open('ohuhu-wegwijzer',1);o.onupgradeneeded=()=>o.result.createObjectStore('gegevens');o.onsuccess=()=>{const t=o.result.transaction('gegevens','readwrite'),s=t.objectStore('gegevens');let r;(${werk})(s,v=>r=v);t.oncomplete=()=>{o.result.close();k(r)};t.onerror=()=>m(t.error)}})`);
const nu = () => db('(s,z)=>{s.get("nu").onsuccess=e=>z(e.target.result??null)}'); const beheer = () => js("document.getElementById('beheer').click()"); const dicht = () => js(venster + '.close()');
const terugzetten = async bestand => { const { root } = await a.cdp('DOM.getDocument'); const { nodeId } = await a.cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '#backupBestand' }); await a.cdp('DOM.setFileInputFiles', { nodeId, files: [bestand] }); };
const maakBestand = (naam, inhoud) => { const p = join(a.downloads, naam); writeFileSync(p, inhoud); return p; };
try {
  await a.open(); await tot("document.getElementById('stand').textContent.includes('Werkt zonder')"); a.net(false); await a.open();
  await typ('zoekveld', 'b03'); eis((await js(antwoord)).includes('B03 zit niet in deze tas'), 'B03 zit nog niet in de tas');
  await klik('B03 toevoegen', 'document'); eis(await titel('Kleur toevoegen') && await js("document.getElementById('nieuweFamilie').value") === 'Blauw' && await js("document.getElementById('nieuweKleur').value") === '#c8dce3', 'kleur en familie zijn ingevuld');
  await klik('Toon de plaats'); eis(await titel('B03 toevoegen') && await nu() === null, 'voorbeeld getoond, nog niets bewaard');
  await klik('Toevoegen'); eis(await titel('Verhuislijst'), 'verhuislijst verschijnt'); let s = (await nu()).stand; const eerste = s;
  eis(s.raster.includes('B03') && s.stappen.length >= 1, `B03 bewaard, ${s.stappen.length} stap(pen)`); await dicht(); eis((await js(antwoord)).includes('Nog niet in de tas'), 'zoeken zegt dat B03 nog niet gestoken is');
  await a.open(); await typ('zoekveld', 'B03'); const i = s.raster.indexOf('B03'), pl = T.plek(i); eis((await js(antwoord)).includes(`Rij ${pl.rij}, kolom ${pl.kolom}`), 'na opnieuw openen staat B03 er nog');
  eis(await js("document.getElementById('beheer').dataset.open") === String(s.stappen.length), 'teller bij Beheer');
  await beheer(); await klik('Verhuislijst'); await titel('Verhuislijst'); await js(`${venster}.querySelectorAll('input[type=checkbox]')[${s.stappen.length - 1}].click()`); await slaap(200); s = (await nu()).stand;
  eis(s.stappen.every(x => x.klaar) && (await js(venster + '.innerText')).includes('Klaar.'), 'laatste stap aanvinken vinkt alles af'); await dicht(); eis(!(await js(antwoord)).includes('Nog niet'), 'zoeken klopt na afvinken');
  await beheer(); await klik('Ongedaan maken'); await klik('Terugdraaien'); await titel('Verhuislijst'); s = (await nu()).stand; eis(gelijk(s.raster, begin.raster) && s.stappen.length >= eerste.stappen.length, 'ongedaan maken: oude indeling terug, met verhuislijst'); await js(`[...${venster}.querySelectorAll('input[type=checkbox]')].at(-1).click()`); await slaap(150); await dicht();
  // Verwijderen en een nieuwe van dezelfde kleur terugsteken.
  const inhoud = () => js(venster + '.innerText'), uit = t => js(`[...${venster}.querySelectorAll('button')].find(b=>b.textContent===${q(t)}).disabled`), voor = (await nu()).stand;
  await typ('zoekveld', 'b27'); await beheer(); await klik('Kleur verwijderen'); eis(await titel('Kleur verwijderen') && await js("document.getElementById('wegStift').value") === 'B27' && (await inhoud()).includes('Rij 10, kolom 8'), 'gezochte marker staat al ingevuld');
  await typ('wegStift', 'r210'); eis(await uit('Verwijderen') && (await inhoud()).includes('vaste plaats'), 'R210 kan niet weg'); await typ('wegStift', 'b03'); eis(await uit('Verwijderen') && (await inhoud()).includes('B03 zit niet in de tas'), 'wat niet in de tas zit, kan niet weg');
  await typ('wegStift', 'y34'); eis((await inhoud()).includes('Geel ligt daarna in twee stukken'), 'waarschuwing als een familie breekt'); await klik('Annuleren'); eis(gelijk((await nu()).stand, voor), 'annuleren verandert niets');
  await klik('Kleur verwijderen'); await klik('Verwijderen'); eis(await titel('B27 is verwijderd'), 'B27 verwijderd'); s = (await nu()).stand; eis(gelijk(s.raster, voor.raster.map(c => c === 'B27' ? null : c)) && T.nogTeDoen(s) === 0, 'enkel dat vakje is vrij, niets te verhuizen'); await dicht();
  await a.open(); await typ('zoekveld', 'b27'); eis((await js(antwoord)).includes('B27 zit niet in deze tas') && await js("document.querySelectorAll('.vak[data-code]').length") === 247, 'na opnieuw openen is B27 weg');
  await klik('B27 toevoegen', 'document'); await klik('Toon de plaats'); await titel('B27 toevoegen'); eis((await inhoud()).includes('Rij 10, kolom 8') && (await inhoud()).includes('Geen enkele andere marker'), 'een nieuwe B27 gaat naar hetzelfde vakje'); await dicht();
  await beheer(); await klik('Ongedaan maken'); await klik('Terugdraaien'); await titel('Verhuislijst'); s = (await nu()).stand; eis(gelijk(s.raster, begin.raster) && (await inhoud()).includes('In de tas steken: rij 10, kolom 8'), 'verwijderen kan ongedaan'); await js(`[...${venster}.querySelectorAll('input[type=checkbox]')].at(-1).click()`); await slaap(150); await dicht();
  // Ander merk, met eigen kleur.
  await beheer(); await klik('Kleur toevoegen'); await typ('nieuweStift', 'xb12'); eis(await js(`[...${venster}.querySelectorAll('button')].find(b=>b.textContent==='Toon de plaats').disabled`), 'onbekende code: eerst een kleur kiezen');
  await typ('nieuweKleur', '#2f6fb5'); eis(await js("document.getElementById('nieuweFamilie').value") === 'Blauw', 'familie wordt voorgesteld'); await typ('nieuweStift', 'b27'); eis((await js(venster + '.innerText')).includes('dubbele'), 'dubbele marker wordt gemeld');
  await typ('nieuweStift', 'xb12'); await typ('nieuweKleur', '#2f6fb5'); await klik('Toon de plaats'); await titel('XB12 toevoegen');
  await klik('Terug'); await titel('Kleur toevoegen'); await typ('nieuweFamilie', 'Turquoise', 'change'); await klik('Toon de plaats'); await titel('XB12 toevoegen'); await klik('Terug'); eis(await js("document.getElementById('nieuweKleur').value+document.getElementById('nieuweFamilie').value") === '#2f6fb5Turquoise', 'Terug onthoudt de gekozen kleur en familie');
  await typ('nieuweFamilie', 'Blauw', 'change'); await klik('Toon de plaats'); await titel('XB12 toevoegen');
  await klik('Liever de hele tas opnieuw laten berekenen'); await klik('Voorbeeld berekenen'); eis(await titel('XB12 toevoegen') && /\d{2,} andere markers verhuizen/.test(await js(venster + '.innerText')), 'volledig herberekenen, zonder internet: ' + (await js(venster + '.innerText')).match(/\d+ andere[^,]*/)); await klik('Toevoegen'); await titel('Verhuislijst');
  await js(`${venster}.querySelectorAll('input[type=checkbox]')[9].click()`); await slaap(200); s = (await nu()).stand; eis(s.stappen.filter(x => x.klaar).length === 10 && s.kleuren.XB12.hex === '#2f6fb5', 'halverwege de lange verhuislijst'); await dicht();
  // Back-up, wissen, terugzetten.
  await beheer(); await klik('Back-up opslaan'); eis(await titel('Back-up gemaakt'), 'back-up gemaakt'); let bestand; for (let t = 0; t < 40 && !bestand; t++) { await slaap(100); bestand = readdirSync(a.downloads).find(f => f.endsWith('.json')); }
  const pad = join(a.downloads, bestand); eis(gelijk(JSON.parse(readFileSync(pad)).stand, s), 'bestand bevat precies de bewaarde gegevens');
  await beheer(); await klik('Kleur verwijderen'); await typ('wegStift', s.stappen.at(-1).code); await klik('Verwijderen'); await titel(s.stappen.at(-1).code + ' is verwijderd'); eis((await inhoud()).includes('verhuislijst is nog niet af'), 'verwijderen midden in een verhuislijst'); await dicht();
  await db('(s)=>{s.clear()}'); await a.open(); await typ('zoekveld', 'XB12'); eis((await js(antwoord)).includes('niet in de lijst'), 'na wissen: oorspronkelijke tas');
  await terugzetten(pad); eis(await titel('Terugzetten?') && await nu() === null, 'terugzetten vraagt eerst bevestiging'); await klik('Terugzetten'); await titel('Teruggezet'); eis(JSON.stringify((await nu()).stand) === JSON.stringify(s), 'terugzetten geeft exact hetzelfde resultaat'); await dicht();
  await terugzetten(maakBestand('stuk.txt.json', readFileSync(pad, 'utf8').replace('"XB12"', '"R15"'))); eis(await titel('Dat is niet gelukt') && gelijk((await nu()).stand, s), 'beschadigde back-up geweigerd, niets gewijzigd'); await dicht();
  await beheer(); await klik('Terugzetten ongedaan maken'); await klik('Terugzetten'); await titel('Teruggezet'); eis(gelijk((await nu()).stand, begin), 'terugzetten kan ongedaan'); await dicht();
  // Een ander venster wijzigde intussen iets.
  await db('(s)=>{s.get("nu").onsuccess=e=>s.put({...e.target.result,revisie:99},"nu")}'); await beheer(); await klik('Kleur toevoegen'); await typ('nieuweStift', 'B21'); await klik('Toon de plaats'); await klik('Toevoegen'); eis(await titel('Dat is niet gelukt') && gelijk((await nu()).stand, begin), 'wijziging in ander venster wordt niet overschreven'); await dicht();
  // Bijna volle tas waar Rustig geen plaats meer vindt, en daarna vol.
  let z = 7919; const kans = () => (z = z * 48271 % 2147483647) / 2147483647, reeks = lijst.filter(k => !k.inTas).map(k => [kans(), k]).sort((x, y) => x[0] - y[0]).map(x => x[1]); let t = begin, lastig;
  for (const k of reeks) { const K = T.alleKleuren(lijst, t), r = voegRustigToe(t.raster, k.code, K); if (!r) { lastig = k; break; } t = T.vinkAf(T.voegToe(t, k.code, k, r, '2026-01-01T12:00:00.000Z'), 999); }
  await a.open(); await terugzetten(maakBestand('bijna.json', T.maakBackup(t, '2026-01-01T12:00:00.000Z'))); await titel('Terugzetten?'); await klik('Terugzetten'); await titel('Teruggezet'); await dicht();
  await typ('zoekveld', lastig.code); await klik(lastig.code + ' toevoegen', 'document'); await klik('Toon de plaats'); eis(await titel('Geen eenvoudige plaats'), `${lastig.code}: uitleg dat enkel Volledig nog kan`); await klik('Volledig herberekenen'); await titel(lastig.code + ' toevoegen'); await klik('Toevoegen'); await titel('Verhuislijst'); await klik('Alles is verhuisd'); await slaap(150); await dicht();
  s = (await nu()).stand; while (s.raster.includes(null)) { const k = reeks.find(k => !s.raster.includes(k.code) && voegRustigToe(s.raster, k.code, T.alleKleuren(lijst, s))); s = T.vinkAf(T.voegToe(s, k.code, k, voegRustigToe(s.raster, k.code, T.alleKleuren(lijst, s)), '2026-01-01T12:00:00.000Z'), 999); }
  await terugzetten(maakBestand('vol.json', T.maakBackup(s, '2026-01-01T12:00:00.000Z'))); await titel('Terugzetten?'); await klik('Terugzetten'); await titel('Teruggezet'); await dicht(); await beheer(); await klik('Kleur toevoegen'); eis(await titel('De tas is vol'), 'melding bij 294 markers'); await dicht();
  // Onleesbare gegevens: niets overschrijven, wel uitleg.
  await db('(s)=>{s.put({revisie:5,stand:{versie:1,raster:[]}},"nu")}'); await a.open(); eis((await js(antwoord)).includes('konden niet gelezen worden') && await js("document.querySelectorAll('.vak[data-code]').length") === 248, 'onleesbare gegevens: melding en oorspronkelijke tas'); eis((await nu()).stand.raster.length === 0, 'onleesbare gegevens worden niet overschreven');
  eis(!a.fouten.length, 'geen fouten in de pagina ' + a.fouten.join(' | '));
} catch (f) { eis(false, f.message); } finally { clearTimeout(klok); a.sluit(); }
console.log(fout ? 'NIET IN ORDE' : 'ALLES IN ORDE'); process.exit(fout ? 1 : 0);
