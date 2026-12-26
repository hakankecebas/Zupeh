// Icônes propres au jeu, au trait de Lumen (24 px, épaisseur 2).
const I = {
  saut: '<path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/>',
  fil: '<path d="M20 3C9 4 5 10 6 17"/><circle cx="6" cy="19" r="2.2"/><path d="M20 3v5M20 3h-5"/>',
  cible: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  vent: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6"/>',
  eclair: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
  aile: '<path d="M12 5v15M12 10C9 4 4 3 2.6 5.2S6 12.6 12 12M12 10c3-6 8-7 9.4-4.8S18 12.6 12 12M12 13.5c-4 0-7 2.6-6 4.8s5 .6 6-2.8M12 13.5c4 0 7 2.6 6 4.8s-5 .6-6-2.8"/>',
  descente: '<path d="M12 4v12M5.5 9.5 12 16l6.5-6.5M5 20h14"/>',
  mach: '<path d="m3 6 6 6-6 6M10 6l6 6-6 6M20.5 5v14"/>',
  loupe: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/>',
  dard: '<path d="m3 21 9-9M10 9l5 5M12 7l5 5 4-9z"/>',
  essaim: '<circle cx="6" cy="7" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="18" cy="10" r="1.6"/><circle cx="10" cy="12" r="1.6"/><circle cx="5" cy="17" r="1.6"/><circle cx="15" cy="17" r="1.6"/>',
  oeil: '<path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>',
  mur: '<path d="M3 5h18v14H3zM3 12h18M9 5v7M15 12v7"/>',
  fleche: '<path d="M12 21V4M6 10l6-6 6 6"/>',
  lampe: '<path d="M8 21h8M9 17h6l1-9H8zM12 8V4M10 4h4"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  croix: '<path d="M6 6l12 12M18 6 6 18"/>',
  coche: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
export const icone = n => `<svg class="lm-icon" viewBox="0 0 24 24" aria-hidden="true">${I[n] ?? I.eclair}</svg>`;
