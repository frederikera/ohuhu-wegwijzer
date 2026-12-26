// Bewaart de gegevens op het toestel zelf. Er gaat niets naar internet.
const vraag = v => new Promise((klaar, mis) => { v.onsuccess = () => klaar(v.result); v.onerror = () => mis(v.error); });

// Voor elke handeling een verse verbinding: een iPad verbreekt ze soms als de app op de achtergrond staat.
async function metOpslag(soort, werk) {
  const open = indexedDB.open('ohuhu-wegwijzer', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('gegevens');
  const db = await vraag(open);
  try {
    const t = db.transaction('gegevens', soort), af = new Promise((klaar, mis) => { t.oncomplete = klaar; t.onabort = t.onerror = () => mis(t.error || new Error('Bewaren is niet gelukt')); });
    af.catch(() => {});
    let uit; try { uit = await werk(t.objectStore('gegevens')); } catch (f) { try { t.abort(); } catch {} throw f; }
    await af; return uit;
  } finally { db.close(); }
}
export const lees = () => metOpslag('readonly', async o => Object.fromEntries(await Promise.all(['nu', 'reserve', 'backup', 'kleurkeuze', 'reserveKeuze'].map(async s => [s, await vraag(o.get(s))]))));

// revisie telt elke wijziging. Zo merkt de app het als een ander venster intussen iets veranderde.
async function volgende(o, sleutel, revisie) {
  if (((await vraag(o.get(sleutel)))?.revisie ?? 0) !== revisie) throw Object.assign(new Error('Je gegevens zijn in een ander venster gewijzigd. Sluit de app en open ze opnieuw.'), { anderVenster: true });
  return revisie + 1;
}
export const bewaar = (stand, revisie) => metOpslag('readwrite', async o => { const r = await volgende(o, 'nu', revisie); o.put({ revisie: r, stand }, 'nu'); return r; });
export const bewaarKeuze = (data, revisie) => metOpslag('readwrite', async o => { const r = await volgende(o, 'kleurkeuze', revisie); o.put({ revisie: r, data }, 'kleurkeuze'); return r; });
// Een back-up terugzetten: de tas en de kleurkeuze samen, of geen van beide. Zonder 'keuze' blijft de kleurkeuze staan.
export const vervangAlles = ({ stand, revisie, reserve, keuze, keuzeRevisie, reserveKeuze }) => metOpslag('readwrite', async o => {
  const uit = { revisie: await volgende(o, 'nu', revisie), keuzeRevisie: keuze ? await volgende(o, 'kleurkeuze', keuzeRevisie) : keuzeRevisie };
  if (reserve) { o.put(reserve, 'reserve'); if (reserveKeuze) o.put(reserveKeuze, 'reserveKeuze'); else o.delete('reserveKeuze'); }
  o.put({ revisie: uit.revisie, stand }, 'nu'); if (keuze) o.put({ revisie: uit.keuzeRevisie, data: keuze }, 'kleurkeuze');
  return uit;
});
export const onthoudBackup = tijd => metOpslag('readwrite', async o => { o.put(tijd, 'backup'); });
