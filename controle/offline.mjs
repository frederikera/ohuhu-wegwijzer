// Test openen zonder internet en vernieuwen, in Chrome met een leeg profiel. Uitvoeren met: node controle/offline.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, cpSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const basis = join(tmpdir(), 'wegwijzer-'), project = fileURLToPath(new URL('../', import.meta.url));
const map = mkdtempSync(basis + 'site-'); cpSync(project + 'docs', map + '/docs', { recursive: true }); cpSync(project + 'controle', map + '/controle', { recursive: true });
const type = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' };
const eerst = +readFileSync(map + '/docs/sw.js', 'utf8').match(/VERSIE = '(\d+)/)[1];
let aan = true, stuk = null, verzoeken = 0;
const server = createServer((q, a) => { verzoeken++; if (!aan) return q.socket.destroy();
  let p = new URL(q.url, 'http://x').pathname; if (!p.startsWith('/ohuhu-wegwijzer/')) { a.writeHead(404); return a.end(); }
  p = p.slice(17) || 'index.html'; const f = map + '/docs/' + p; if (!existsSync(f) || p === stuk) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'content-type': type[p.split('.').pop()], 'cache-control': 'max-age=600' }); a.end(readFileSync(f)); });
await new Promise(k => server.listen(0, '127.0.0.1', k)); const U = `http://localhost:${server.address().port}/ohuhu-wegwijzer/`;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--user-data-dir=' + mkdtempSync(basis + 'chrome-'), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const slaap = ms => new Promise(k => setTimeout(k, ms)); let fout = 0; const eis = (ok, t) => { console.log(ok ? 'goed ' : 'FOUT ', t); if (!ok) fout++; };
setTimeout(() => { console.log('FOUT  te lang bezig'); chrome.kill(); process.exit(1); }, 55000).unref();
try {
  const poort = await new Promise(k => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) k(m[1]); }); });
  const doel = (await (await fetch(`http://127.0.0.1:${poort}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(doel.webSocketDebuggerUrl); await new Promise(k => ws.onopen = k); let id = 0; const wacht = new Map(), pagina = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wacht.get(m.id)(m); if (m.method === 'Runtime.exceptionThrown') pagina.push(m.params.exceptionDetails.text); };
  const cdp = (method, params = {}) => new Promise(k => { wacht.set(++id, m => k(m.result ?? m)); ws.send(JSON.stringify({ id, method, params })); });
  const js = async expression => (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
  const tot = async (x, ms = 6000) => { for (let t = 0; t < ms; t += 100) { if (await js(x).catch(() => 0)) return true; await slaap(100); } return false; };
  const ga = async () => { await cdp('Page.navigate', { url: U }); await slaap(300); };
  await cdp('Page.enable'); await cdp('Runtime.enable');
  const stand = "document.getElementById('stand')?.textContent", alle = `(async()=>{const r=(await(await fetch('data/indeling.json')).json()).raster,v=document.getElementById('zoekveld');let n=0;r.forEach((x,i)=>x.forEach((c,k)=>{if(!c)return;v.value=c;v.dispatchEvent(new Event('input'));if(document.querySelector('.plek strong')?.textContent==='Rij '+(i+1)+', kolom '+(k+1))n++}));return n})()`;
  // Eerste keer openen en meteen een nieuwe versie, zonder herladen. Daarna alles wissen voor de rest van de test.
  const nieuw = () => { appendFileSync(map + '/docs/app.js', '\nwindow.VROEG = (window.VROEG || 0) + 1;\n'); execFileSync('node', [map + '/controle/versie.mjs', '--zet']); };
  const kopie = readFileSync(map + '/docs/app.js'), kopieSw = readFileSync(map + '/docs/sw.js');
  await ga(); await tot(`${stand}?.includes('versie')`); nieuw(); await js("navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1)");
  eis(await tot("!document.getElementById('melding').hidden"), 'update tijdens eerste gebruik: melding'); eis(!(await js(stand)).includes('niet'), 'update tijdens eerste gebruik: ' + await js(stand));
  await js("[...document.querySelectorAll('#melding button')].find(b=>b.textContent==='Vernieuwen').click()"); eis(await tot('window.VROEG===1'), 'update tijdens eerste gebruik: Vernieuwen werkt');
  await js("navigator.serviceWorker.getRegistration().then(r=>r.unregister()).then(()=>caches.keys()).then(k=>Promise.all(k.map(n=>caches.delete(n)))).then(()=>1)"); writeFileSync(map + '/docs/app.js', kopie); writeFileSync(map + '/docs/sw.js', kopieSw); await cdp('Page.navigate', { url: 'about:blank' }); await slaap(300);
  const manifest = await (await fetch(U + 'manifest.json')).json(); eis(manifest.display === 'standalone' && manifest.short_name === 'Wegwijzer', 'manifest');
  await ga(); eis(await tot(`${stand}?.endsWith('versie ${eerst}')`), 'eerste keer openen: ' + await js(stand));
  aan = false; server.closeAllConnections(); await ga();
  eis(await tot("document.querySelectorAll('.vak').length===294"), 'zonder internet: tas zichtbaar'); eis(await js(alle) === 248, 'zonder internet: 248 codes juist');
  eis(await js("(async()=>{const i=new Image();i.src='iconen/icoon-512.png';await i.decode();return i.naturalWidth})()") === 512, 'zonder internet: icoon');
  aan = true; await js("caches.open('andere-app-1').then(()=>1)");
  appendFileSync(map + '/docs/app.js', '\nwindow.PROEF = 2;\n'); execFileSync('node', [map + '/controle/versie.mjs', '--zet']);
  stuk = 'zoeken.js'; await ga(); await slaap(1500); eis(await js("document.querySelectorAll('.vak').length===294 && document.getElementById('melding').hidden && !window.PROEF"), 'mislukte update: oude versie blijft werken'); stuk = null;
  await ga(); eis(await tot("document.getElementById('melding').textContent.includes('Nieuwe versie beschikbaar')"), 'melding nieuwe versie'); eis(!(await js('window.PROEF')), 'oude versie blijft tot ze zelf vernieuwt');
  await js("[...document.querySelectorAll('#melding button')].find(b=>b.textContent==='Vernieuwen').click()");
  eis(await tot("window.PROEF===2"), 'na Vernieuwen draait de nieuwe versie'); eis(await tot(`${stand}?.endsWith('versie ${eerst + 1}')`), 'stand: ' + await js(stand)); eis(await js("document.getElementById('melding').hidden"), 'melding is weg');
  eis((await js("caches.keys().then(k=>k.sort().join())")).match(new RegExp(`^andere-app-1,wegwijzer-${eerst + 1}-\\w+$`)), 'enkel eigen oude opslag opgeruimd');
  aan = false; server.closeAllConnections(); await ga(); eis(await tot("window.PROEF===2&&document.querySelectorAll('.vak').length===294"), 'nieuwe versie werkt ook zonder internet');
  eis(!pagina.length, 'geen fouten in de pagina ' + pagina.join());
} finally { chrome.kill(); server.closeAllConnections(); server.close(); }
console.log(fout ? 'NIET IN ORDE' : 'ALLES IN ORDE'); process.exit(fout ? 1 : 0);
