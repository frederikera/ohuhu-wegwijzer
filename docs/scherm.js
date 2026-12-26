// Kleine hulpjes om onderdelen op het scherm te zetten. Tekst komt altijd als gewone tekst binnen, nooit als code.
export function el(soort, eigen = {}, ...kinderen) { const e = Object.assign(document.createElement(soort), eigen); e.append(...kinderen); return e; }

// Zwarte of witte letters, naargelang wat het best leesbaar is op de kleur.
export const letters = hex => {
  const [r, g, b] = [1, 3, 5].map(p => { const v = parseInt(hex.slice(p, p + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b > .179 ? '#000' : '#fff';
};
export const verf = (e, hex) => { e.style.setProperty('--k', hex); e.style.setProperty('--t', letters(hex)); return e; };
