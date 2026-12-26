// Icônes propres au jeu, au trait de Lumen (24 px, épaisseur 2).
const I = {
  saut: '<path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/>',
  fil: '<path d="M20 3C9 4 5 10 6 17"/><circle cx="6" cy="19" r="2.2"/><path d="M20 3v5M20 3h-5"/>',
  cible: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  vent: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6"/>',
  eclair: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
  mur: '<path d="M3 5h18v14H3zM3 12h18M9 5v7M15 12v7"/>',
  fleche: '<path d="M12 21V4M6 10l6-6 6 6"/>',
  lampe: '<path d="M8 21h8M9 17h6l1-9H8zM12 8V4M10 4h4"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  coche: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
export const icone = n => `<svg class="lm-icon" viewBox="0 0 24 24" aria-hidden="true">${I[n] ?? I.eclair}</svg>`;
