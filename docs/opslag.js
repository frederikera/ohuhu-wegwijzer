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
export const lees = () => metOpslag('readonly', async o => ({ nu: await vraag(o.get('nu')), reserve: await vraag(o.get('reserve')), backup: await vraag(o.get('backup')) }));

// revisie telt elke wijziging. Zo merkt de app het als een ander venster intussen iets veranderde.
export const bewaar = (stand, revisie, reserve) => metOpslag('readwrite', async o => {
  const nu = await vraag(o.get('nu'));
  if ((nu?.revisie ?? 0) !== revisie) throw Object.assign(new Error('De tas is in een ander venster gewijzigd. Sluit de app en open ze opnieuw.'), { anderVenster: true });
  if (reserve !== undefined) o.put(reserve, 'reserve');
  o.put({ revisie: revisie + 1, stand }, 'nu');
  return revisie + 1;
});
export const onthoudBackup = tijd => metOpslag('readwrite', async o => { o.put(tijd, 'backup'); });
