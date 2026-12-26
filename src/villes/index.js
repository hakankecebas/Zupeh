// Pour ajouter une ville : un dossier avec ville.json + ville.bin (voir tools/), puis une ligne ici.
// Une seule ville est chargée à la fois.
import { telecharger } from '../ville/donnees.js';

export const VILLES = [
  { id: 'lyon', nom: 'Lyon', texte: 'Toute la ville, de La Duchère à Gerland et de Vaise à Montchat.', sources: ', Métropole de Lyon', monuments: () => import('./lyon/monuments.js') },
];

const url = f => new URL(f, import.meta.url);

export async function configurer(v, D) {
  const config = await (await fetch(url(`./${v.id}/ville.json`), { cache: 'no-cache' })).json();
  const { monuments } = await v.monuments();
  const photos = await Promise.all((config.photos ?? []).map(async p => {
    const [x, z] = projeter(p.centre, config.origine), f = s => url(`./${v.id}/photos/${p.id}-${s}`).href;
    const [plan, arbres, facades, limites] = await Promise.all([telecharger(f('facades.bin')).then(b => new Uint8Array(b)).catch(() => null), ...['arbres.json', 'facades.json', 'limites.json'].map(n => fetch(f(n), { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null))]);
    return { x, z, cote: p.cote, arbres, facades, plan, limites, adresse: taille => f(taille + '.jpg') };
  }));
  return { v, config, monuments, photos };
}
export const adresseDonnees = v => url(`./${v.id}/ville.bin`).href;

export const adresseRecherche = v => url(`./${v.id}/adresses.json`).href;

// Conversion longitude/latitude vers le repère du jeu (même formule que tools/preparer.py).
export function projeter([lon, lat], [lon0, lat0]) {
  const r = Math.PI / 180, s = Math.sin(lat0 * r), w = 1 - .00669438 * s * s;
  return [(lon - lon0) * r * 6378137 / Math.sqrt(w) * Math.cos(lat0 * r), -(lat - lat0) * r * 6378137 * (1 - .00669438) / w ** 1.5];
}
