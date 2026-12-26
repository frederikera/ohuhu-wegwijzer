// Controleert de kleuren uit een foto: eerst de regels, dan het verloop in de echte app zonder internet. Uitvoeren met: node controle/foto.mjs
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { openApp, slaap } from './browser.mjs';
import { telKleuren, kiesUitFoto, MAXKLEUREN } from '../docs/foto.js';
import * as K from '../docs/keuze.js';
import * as T from '../docs/tas.js';
const docs = fileURLToPath(new URL('../docs', import.meta.url)), ind = JSON.parse(readFileSync(docs + '/data/indeling.json')), lijst = JSON.parse(readFileSync(docs + '/data/kleuren.json'));
const begin = T.beginStand(ind), kleuren = T.alleKleuren(lijst, begin), tas = begin.raster.filter(Boolean);
let fout = 0; const eis = (ok, t) => { console.log(ok ? 'goed ' : 'FOUT ', t); if (!ok) fout++; };
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), vlak = l => l.flatMap(([hex, n]) => Array.from({ length: n }, () => [...rgb(hex), 255]).flat());
let a; const klok = setTimeout(() => { console.log('FOUT  te lang bezig'); a?.sluit(); process.exit(1); }, 55000);
try {
  // Elke marker als effen foto geeft zichzelf terug. Fluo doet niet mee en bijna wit telt als papier.
  const anders = tas.filter(c => kiesUitFoto(telKleuren(vlak([[kleuren[c].hex, 4]])), 3, tas, kleuren)[0]?.code !== c);
  eis(anders.every(c => c.startsWith('FY') || ['Y00', 'RV01'].includes(c)), 'elke marker vindt zichzelf terug, behalve fluo en bijna wit: ' + anders.join(' '));
  let r = kiesUitFoto(telKleuren(vlak([[kleuren.G312.hex, 900], [kleuren.R016.hex, 30], [kleuren.B111.hex, 300], ['#ffffff', 5000]])), 3, tas, kleuren);
  assert.deepEqual(r.map(x => x.code), ['G312', 'B111', 'R016']); assert.ok(r.every(x => x.afstand < .001)); assert.ok(Math.abs(r[0].deel - 900 / 1230) < .01);
  assert.equal(kiesUitFoto(telKleuren(vlak([[kleuren.G312.hex, 900], [kleuren.R016.hex, 30]])), 8, tas, kleuren).length, 2); // niet meer verzinnen dan er zijn
  assert.deepEqual(telKleuren([255, 255, 255, 255, 10, 20, 30, 0]), []); assert.deepEqual(kiesUitFoto([], 5, tas, kleuren), []); assert.deepEqual(kiesUitFoto(telKleuren(vlak([['#336699', 9]])), 5, [], kleuren), []);
  // Kleine opvallende kleur tussen veel schaduwtinten van een andere kleur: die mag niet wegvallen.
  r = kiesUitFoto(telKleuren(vlak([['#2a0714', 3000], ['#4a0a24', 2500], ['#6b1034', 2500], ['#8f1445', 2000], ['#b41383', 2000], [kleuren.Y29.hex, 300], [kleuren.B27.hex, 300]])), 5, tas, kleuren).map(x => x.code);
  eis(r.includes('Y29') && r.includes('B27'), 'kleine opvallende kleuren vallen niet weg: ' + r.join(' '));
  // Drukke foto's vol toevallige kleuren: altijd verschillende markers uit de tas, telkens hetzelfde antwoord, en snel.
  let z = 7, traagst = 0; const toeval = () => (z = z * 48271 % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    const px = Array.from({ length: 160 * 120 }, () => [toeval() * 256 | 0, toeval() * 256 | 0, toeval() * 256 | 0, 255]).flat(), n = 3 + i % 10, t = performance.now(); r = kiesUitFoto(telKleuren(px), n, tas, kleuren); traagst = Math.max(traagst, performance.now() - t);
    assert.equal(r.length, n); assert.equal(new Set(r.map(x => x.code)).size, n); assert.ok(r.every(x => tas.includes(x.code) && !x.code.startsWith('FY') && x.deel > 0)); if (i < 3) assert.deepEqual(kiesUitFoto(telKleuren(px), n, tas, kleuren), r);
  }
  eis(traagst < 1500, `drukke foto: hoogstens ${Math.round(traagst)} ms`);
  // Bewaren in de geschiedenis: losse stiften, dus geen veelvoud van drie nodig.
  const item = { id: 'a', tijd: 't', boek: null, pagina: null, sfeer: 'alles', manier: 'foto', stiften: ['R15', 'G312', 'B27', 'Y29'], favoriet: false }; assert.deepEqual(K.keurKeuze({ versie: 1, boeken: [], geschiedenis: [item] }).geschiedenis, [item]);
  eis(true, 'regels in orde');

  a = await openApp(docs); const { js, tot } = a, V = "document.getElementById('venster')", q = JSON.stringify;
  const klik = async t => { const x = `[...document.querySelectorAll('button')].find(b=>((b.querySelector('strong')??b).textContent===${q(t)}||b.ariaLabel===${q(t)})&&!b.disabled)`; if (!await tot('!!' + x, 3000)) throw new Error('knop niet gevonden: ' + t); await js(x + '.click()'); await slaap(60); };
  const maak = async (naam, teken, b = 1200, h = 800) => { const d = await js(`(()=>{const c=document.createElement('canvas');c.width=${b};c.height=${h};const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,${b},${h});${teken};return c.toDataURL('image/png').split(',')[1]})()`), pad = join(a.downloads, naam); writeFileSync(pad, Buffer.from(d, 'base64')); return pad; };
  const geef = async pad => { const { root } = await a.cdp('DOM.getDocument'), { nodeId } = await a.cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '#fotoBestand' }); await a.cdp('DOM.setFileInputFiles', { nodeId, files: [pad] }); };
  const codes = () => js(`[...${V}.querySelectorAll('.stiften .dopje')].map(e=>e.textContent)`), plaatsen = () => js(`[...${V}.querySelectorAll('.stiften .waar strong')].map(e=>e.textContent)`), inhoud = () => js(V + '.innerText');
  const juist = async () => { const s = await codes(), p = await plaatsen(); return s.length > 0 && s.every((c, i) => { const w = T.plek(begin.raster.indexOf(c)); return p[i] === `Rij ${w.rij}, kolom ${w.kolom}`; }); };
  const gegevens = () => js(`new Promise(k=>{const o=indexedDB.open('ohuhu-wegwijzer',1);o.onsuccess=()=>{const s=o.result.transaction('gegevens').objectStore('gegevens').getAll();s.onsuccess=()=>{o.result.close();k(JSON.stringify(s.result))}}})`);
  await a.open(); await tot("document.getElementById('stand').textContent.includes('Werkt zonder')");
  a.net(false); await a.open();
  await js("window.verzoeken=[];const f=window.fetch;window.fetch=(...x)=>{verzoeken.push(String(x[0]));return f(...x)};new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.name.startsWith('blob:'))verzoeken.push(e.name)})).observe({type:'resource'})");
  const drie = await maak('drie.png', `x.fillStyle='${kleuren.G312.hex}';x.fillRect(0,0,1200,400);x.fillStyle='${kleuren.R016.hex}';x.fillRect(0,400,300,300);x.fillStyle='${kleuren.B111.hex}';x.fillRect(300,400,500,300)`);
  await klik('Kleurkeuze'); await geef(drie); eis(await tot(`${V}.querySelectorAll('.uitfoto li').length===3`), 'foto met drie kleuren geeft drie markers'); eis(q(await codes()) === q(['G312', 'B111', 'R016']) && await juist(), 'juiste markers met de juiste plaats: ' + (await codes()).join(' '));
  eis((await inhoud()).includes('maar 3 kleuren') && (await inhoud()).includes('niet bewaard'), 'zegt dat er niet meer kleuren zijn en dat de foto niet bewaard wordt');
  const druk = await maak('druk.png', `for(let i=0;i<24;i++){x.fillStyle='hsl('+i*15+' 60% '+(35+i%4*12)+'%)';x.fillRect(i%6*200,Math.floor(i/6)*200,200,200)}`); await geef(druk); eis(await tot(`${V}.querySelectorAll('.uitfoto li').length===6`), 'andere foto: zes kleuren');
  await klik('Eén kleur meer'); eis((await codes()).length === 7 && await juist(), 'een kleur meer'); for (let i = 0; i < 4; i++) await klik('Eén kleur minder'); eis((await codes()).length === 3 && await js(`${V}.querySelector('[aria-label="Eén kleur minder"]').disabled`), 'niet minder dan drie'); for (let i = 3; i < MAXKLEUREN; i++) await klik('Eén kleur meer'); const alle = await codes(); eis(alle.length === MAXKLEUREN && new Set(alle).size === MAXKLEUREN, 'tot twaalf verschillende markers');
  // Geen foto, een kapotte foto en een wit blad.
  const kapot = join(a.downloads, 'kapot.jpg'); writeFileSync(kapot, 'geen foto'); await geef(kapot); eis(await tot(`${V}.innerText.includes('kan niet geopend worden')`), 'kapotte foto: duidelijke melding'); await js(V + '.close()'); await slaap(80);
  await klik('Kleurkeuze'); await geef(await maak('wit.png', '')); eis(await tot(`${V}.innerText.includes('enkel wit')`), 'wit blad: duidelijke melding'); await klik('Terug');
  // Smalle foto, en het venster sluiten terwijl de foto nog opent.
  await geef(await maak('smal.png', `x.fillStyle='${kleuren.B111.hex}';x.fillRect(0,0,20,3000)`, 20, 3000)); eis(await tot(`${V}.querySelectorAll('.uitfoto li').length===1`) && (await codes())[0] === 'B111', 'heel smalle foto'); await klik('Terug');
  await js("window.echt=Image.prototype.decode;Image.prototype.decode=async function(){await new Promise(k=>setTimeout(k,400));return echt.call(this)}"); await geef(druk); eis(await tot(`${V}.innerText.includes('Even kijken')`), 'tijdens het openen: Even kijken'); await js(V + '.close()'); await slaap(700); eis(!await js(V + '.open'), 'gesloten tijdens het openen: blijft dicht'); await js('Image.prototype.decode=echt');
  // Nemen: licht op in de tas, komt in de geschiedenis, en de foto zelf wordt nergens bewaard of verstuurd.
  await klik('Kleurkeuze'); await geef(drie); await tot(`${V}.querySelectorAll('.uitfoto li').length===3`); await klik('Ik neem deze'); eis(await tot(`!${V}.open&&document.getElementById('antwoord').innerText.includes('Foto · 3 stiften')`), 'de markers lichten op in de tas');
  eis(q(await js('verzoeken')) === '[]', 'geen enkel verzoek verstuurd tijdens het werken met foto\'s');
  const db = await gegevens(); eis(db.includes('"foto"') && db.includes('G312') && !/blob|data:|image|drie\.png/.test(db) && db.length < 60000, 'enkel de codes zijn bewaard, de foto niet'); await a.open(); await klik('Kleurkeuze'); await klik('Geschiedenis en favorieten'); eis((await inhoud()).includes('Foto · 3 stiften'), 'staat in de geschiedenis'); await js(`${V}.querySelector('.geschiedenis .keuze').click()`); eis(await juist() && (await inhoud()).includes('uit een foto'), 'later opnieuw te bekijken');
  eis(!a.fouten.length, 'geen fouten in de pagina ' + a.fouten.join(' | '));
  // De code zelf bevat niets dat iets kan versturen.
  eis(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:/.test(readFileSync(docs + '/foto.js', 'utf8') + readFileSync(docs + '/kleurkeuze.js', 'utf8')), 'het fotodeel kan niets versturen');
} catch (f) { eis(false, f.stack); } finally { clearTimeout(klok); a?.sluit(); }
console.log(fout ? 'NIET IN ORDE' : 'ALLES IN ORDE'); process.exit(fout ? 1 : 0);
