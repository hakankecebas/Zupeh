// Vues aériennes de quartiers : une photo, calée sur les données, colore le sol et les toits.
// Elle n'est chargée qu'à l'approche du quartier et libérée quand on s'en éloigne.
import * as THREE from 'three';
import { commun } from '../rendu/materiaux.js';

const ecart = (z, x, y) => Math.hypot(Math.max(0, Math.abs(x - z.x) - z.cote / 2), Math.max(0, Math.abs(y - z.z) - z.cote / 2));

export class Photos {
  // zones : [{ x, z, cote, adresse(taille) }], en mètres dans le repère du jeu
  constructor(zones, qualite) { this.zones = zones; this.q = qualite; this.zone = null; this.etat = 'vide'; }

  // Renvoie vrai tant qu'une photo proche est en route.
  actualiser(x, z) {
    let mieux = null, d = this.q.portee + 300;
    for (const p of this.zones) { const e = ecart(p, x, z); if (e < d) { d = e; mieux = p; } }
    if (this.zone && this.zone !== mieux && (mieux || ecart(this.zone, x, z) > this.q.portee + 700)) this.liberer();
    if (mieux && !this.zone) this.charger(mieux);
    return this.etat === 'charge';
  }

  async charger(zone) {
    this.zone = zone; this.etat = 'charge';
    try {
      const r = await fetch(zone.adresse(this.q.photo), { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
      const image = await createImageBitmap(await r.blob());
      if (this.zone !== zone) return image.close();
      const t = new THREE.Texture(image); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
      t.onUpdate = () => { image.close(); t.onUpdate = null; };      // l'image reste dans la carte graphique seulement
      commun.uPhoto.value = t; commun.uZone.value.set(zone.x - zone.cote / 2, zone.z - zone.cote / 2, zone.cote, 1); this.etat = 'pret';
    } catch (e) { console.warn('photo aérienne', e); if (this.zone === zone) this.etat = 'absente'; }      // la ville dessinée reste en place
  }

  liberer() { commun.uZone.value.w = 0; commun.uPhoto.value?.dispose(); commun.uPhoto.value = null; this.zone = null; this.etat = 'vide'; }
}
