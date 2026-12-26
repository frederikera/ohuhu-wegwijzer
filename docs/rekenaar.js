// Berekent de hele cirkel opnieuw, los van het scherm, zodat de app niet blokkeert.
import { berekenVolledig } from './cirkel.js';
self.onmessage = ({ data }) => { try { self.postMessage({ raster: berekenVolledig(data.codes, data.kleuren, data.families) }); } catch (f) { self.postMessage({ fout: f.message }); } };
