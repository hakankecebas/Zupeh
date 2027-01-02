// Pour ajouter une ville : un dossier avec ville.json + ville.bin (voir tools/), puis une ligne ici.
// Une seule ville est chargée à la fois.

export const VILLES = [
  { id: 'lyon', nom: 'Lyon', texte: 'Toute la ville, de La Duchère à Gerland et de Vaise à Montchat.', sources: ', Métropole de Lyon', monuments: () => import('./lyon/monuments.js') },
];

const url = f => new URL(f, import.meta.url);

export async function configurer(v, D) {
  const config = await (await fetch(url(`./${v.id}/ville.json`), { cache: 'no-cache' })).json();
  const { monuments } = await v.monuments();
  if (!config.releves) return { v, config, monuments };
  const releves = f => url(`./${v.id}/releves/${f}`).href, H = await fetch(releves('hauteurs.json'), { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  for (let i = 2; i < (H?.hauteurs.length ?? 0); i += 2) H.hauteurs[i] += H.hauteurs[i - 2];      // sommets enregistrés en différences
  return { v, config, monuments, releves, hauteurs: H };
}
export const adresseDonnees = v => url(`./${v.id}/ville.bin`).href;

export const adresseRecherche = v => url(`./${v.id}/adresses.json`).href;

// Conversion longitude/latitude vers le repère du jeu (même formule que tools/preparer.py).
export function projeter([lon, lat], [lon0, lat0]) {
  const r = Math.PI / 180, s = Math.sin(lat0 * r), w = 1 - .00669438 * s * s;
  return [(lon - lon0) * r * 6378137 / Math.sqrt(w) * Math.cos(lat0 * r), -(lat - lat0) * r * 6378137 * (1 - .00669438) / w ** 1.5];
}
