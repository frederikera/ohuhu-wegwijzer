// Zoeken in de tas. Geen scherm, enkel het opzoekwerk, zodat het apart gecontroleerd kan worden.

// Maakt van wat er getypt wordt een nette code: hoofdletters, geen spaties, en de letter O wordt het cijfer 0.
export const netjes = tekst => tekst.toUpperCase().replace(/O/g, '0').replace(/[^A-Z0-9]/g, '');

// R15 en R015 hebben dezelfde kern: enkel de nul na de letters verschilt.
const kern = code => code.replace(/^([A-Z]+)0+(?=\d)/, '$1');

export function maakZoeker(indeling, kleuren) {
  const kleur = new Map(kleuren.map(k => [k.code, k])), plaats = new Map();
  indeling.raster.forEach((rij, r) => rij.forEach((code, k) => {
    if (code) plaats.set(code, { code, rij: r + 1, kolom: k + 1, hex: kleur.get(code).hex, familie: kleur.get(code).familie });
  }));
  const codes = [...plaats.keys()].sort((a, b) => a.localeCompare(b, 'nl', { numeric: true }));
  return {
    codes, plaats,
    zoek(tekst) {
      const code = netjes(tekst);
      if (!code) return { code, soort: 'leeg', begint: [], lijktOp: [] };
      const lijktOp = codes.filter(c => c !== code && kern(c) === kern(code));
      const begint = codes.filter(c => c !== code && c.startsWith(code));
      const soort = plaats.has(code) ? 'gevonden' : begint.length ? 'deel' : kleur.has(code) ? 'nietInTas' : 'onbekend';
      return { code, soort, plek: plaats.get(code), begint, lijktOp };
    }
  };
}
