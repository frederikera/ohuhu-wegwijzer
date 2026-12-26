// Hulp voor de controles: opent de app in Chrome met een leeg profiel, met een server die uit kan.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const type = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' };
export const slaap = ms => new Promise(k => setTimeout(k, ms));
export async function openApp(docs) {
  let aan = true; const pad = '/ohuhu-wegwijzer/';
  const server = createServer((q, a) => { if (!aan) return q.socket.destroy(); const p = new URL(q.url, 'http://x').pathname, f = docs + '/' + (p.slice(pad.length) || 'index.html');
    if (!p.startsWith(pad) || !existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': type[f.split('.').pop()] }); a.end(readFileSync(f)); });
  await new Promise(k => server.listen(0, '127.0.0.1', k)); const adres = `http://localhost:${server.address().port}${pad}`, downloads = mkdtempSync(join(tmpdir(), 'wegwijzer-down-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--window-size=1180,820', '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'wegwijzer-chrome-')), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const poort = await new Promise(k => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) k(m[1]); }); });
  const doel = (await (await fetch(`http://127.0.0.1:${poort}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(doel.webSocketDebuggerUrl); await new Promise(k => ws.onopen = k); let id = 0; const wacht = new Map(), fouten = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wacht.get(m.id)(m); if (m.method === 'Runtime.exceptionThrown') fouten.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const cdp = (method, params = {}) => new Promise((k, mis) => { wacht.set(++id, m => m.error ? mis(new Error(method + ': ' + m.error.message)) : k(m.result)); ws.send(JSON.stringify({ id, method, params })); });
  const js = async expression => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'fout in pagina'); return r.result.value; };
  const tot = async (x, ms = 8000) => { for (let t = 0; t < ms; t += 50) { if (await js(x).catch(() => 0)) return true; await slaap(50); } return false; };
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('DOM.enable'); await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
  return { cdp, js, tot, fouten, downloads, adres, net: x => { aan = x; if (!x) server.closeAllConnections(); },
    open: async () => { await cdp('Page.navigate', { url: 'about:blank' }); await cdp('Page.navigate', { url: adres }); if (!await tot("document.querySelectorAll('.vak').length===294")) throw new Error('de app opent niet'); },
    sluit: () => { chrome.kill(); server.closeAllConnections(); server.close(); } };
}
