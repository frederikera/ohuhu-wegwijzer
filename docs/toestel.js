// Alles wat met het toestel te maken heeft: werken zonder internet, vernieuwen en de uitleg voor het beginscherm.
const $ = id => document.getElementById(id), melding = $('melding'), stand = $('stand');
export const opBeginscherm = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const opAppleTablet = /iPad|iPhone|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

// Op een iPad heeft de app op het beginscherm een eigen opslag, die niet zomaar gewist wordt. Enkel daar mag ze gegevens invoeren.
export const magBewaren = !opAppleTablet || opBeginscherm;

function meld(tekst, ...knoppen) {
  const p = document.createElement('p'); p.textContent = tekst;
  melding.replaceChildren(p, ...knoppen.map(([naam, doe, hoofd]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = naam; if (hoofd) b.className = 'hoofd'; b.onclick = doe; return b;
  }));
  melding.hidden = false;
}
const sluit = () => { melding.hidden = true; };

export const uitleg = (vooraf = '') => meld((vooraf && vooraf + ' ') + 'Zet deze app op je beginscherm: tik in Safari op de deelknop (vierkant met pijl omhoog), dan op Toon meer en Zet op beginscherm. Laat Open als webapp aan staan en tik op Voeg toe.',
  ['Sluiten', () => { sluit(); try { sessionStorage.setItem('uitleg', 'gezien'); } catch {} }]);

if (opAppleTablet && !opBeginscherm) {
  $('hoe').hidden = false; $('hoe').onclick = () => uitleg();
  let gezien = false; try { gezien = !!sessionStorage.getItem('uitleg'); } catch {}
  if (!gezien) uitleg();
}

const vraagVersie = werker => new Promise(klaar => { const k = new MessageChannel(); k.port1.onmessage = e => klaar(e.data); werker.postMessage('versie', [k.port2]); });
const toonStand = async werker => { stand.textContent = `Werkt zonder internet · versie ${(await vraagVersie(werker)).split('-')[0]}`; };

function nieuweVersie(werker) {
  meld('Nieuwe versie beschikbaar.', ['Later', sluit], ['Vernieuwen', () => {
    // De nieuwe versie kan intussen al actief zijn, of zelfs vervangen door een nog nieuwere. Dan volstaat herladen.
    const kijk = () => { if (werker.state === 'activated' || werker.state === 'redundant') location.reload(); };
    werker.addEventListener('statechange', kijk);
    werker.postMessage('vernieuw');
    kijk();
  }, true]);
}

async function bewaarOpToestel() {
  if (!('serviceWorker' in navigator)) { stand.textContent = 'Heeft internet nodig in deze browser'; return; }
  const app = await navigator.serviceWorker.register('sw.js');
  if (app.active) toonStand(app.active);
  const volg = werker => {
    const eerste = !app.active;
    const kijk = () => {
      if (werker.state === 'installed' && !eerste) nieuweVersie(werker);
      if (werker.state === 'activated' && eerste) toonStand(werker);
      if (werker.state === 'redundant' && eerste && !app.active) stand.textContent = 'Nog niet bewaard op dit toestel';
    };
    werker.addEventListener('statechange', kijk); kijk();
  };
  if (app.waiting && app.active) nieuweVersie(app.waiting); else if (app.installing) volg(app.installing);
  app.addEventListener('updatefound', () => volg(app.installing));
  // Een app op het beginscherm blijft soms dagen open. Kijk daarom bij elk gebruik of er iets nieuws is.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) app.update().catch(() => {}); });
}
bewaarOpToestel().catch(fout => { console.error(fout); stand.textContent = 'Nog niet bewaard op dit toestel'; });
