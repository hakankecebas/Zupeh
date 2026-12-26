// Réglages graphiques. `auto` choisit selon l'appareil ; le jeu baisse aussi la résolution s'il rame.
const N = {
  basse: { nom: 'Fluide', texture: 128, photo: 2048, facades: 0, portee: 900, decorPres: 130, decorLoin: 350, ombre: 1024, champOmbre: 45, details: false, feuilles: 16, voitures: 12, pixels: 1.25, peau: .017 },
  moyenne: { nom: 'Équilibrée', texture: 256, photo: 2048, facades: 130, portee: 1500, decorPres: 200, decorLoin: 600, ombre: 2048, champOmbre: 70, details: true, feuilles: 24, voitures: 24, pixels: 1.6, peau: .015 },
  haute: { nom: 'Belle', texture: 512, photo: 4096, facades: 400, portee: 2600, decorPres: 340, decorLoin: 1100, ombre: 4096, champOmbre: 110, details: true, feuilles: 34, voitures: 40, pixels: 2, peau: .0125 },
};
export const NIVEAUX = N;
export function choisir(id) {
  if (!N[id]) id = matchMedia('(pointer:coarse)').matches ? ((navigator.hardwareConcurrency ?? 4) >= 4 ? 'moyenne' : 'basse') : 'haute';
  return { id, ...N[id] };
}
