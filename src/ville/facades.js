// Relevé des vraies façades : hauteur, rythme et couleurs mesurés par tools/facades.py, dessinés par src/rendu/facades.js.
// Un mur sans relevé garde sa façade générique, à la couleur de son immeuble si elle est connue.
import * as THREE from 'three';
import { LARGEUR_PLAN } from '../rendu/facades.js';

export class Facades {
  constructor(D, zones) {
    this.murs = new Map(); this.teintes = new Map(); this.saillies = new Map(); const plans = []; let place = 1;      // case 0 : aucun relevé
    for (const { facades: F, plan } of zones) {
      if (!F || !plan || F.contours !== D.contours.x.length) continue;      // relevé fait pour une autre version de la ville
      for (let i = 0; i < F.murs.length; i += 2) this.murs.set(F.murs[i], F.murs[i + 1] + place);
      for (let i = 0; i < F.teintes.length; i += 4) this.teintes.set(F.teintes[i], F.teintes.slice(i + 1, i + 4));
      for (let i = 0; i < F.balcons.length; i += 5) { const k = F.balcons[i]; (this.saillies.get(k) ?? this.saillies.set(k, []).get(k)).push(F.balcons.slice(i + 1, i + 5).map(v => v * .05)); }
      plans.push([place, plan]); place += plan.length / 4;
    }
    const h = Math.ceil(place / LARGEUR_PLAN), t = new Uint8Array(LARGEUR_PLAN * h * 4); for (const [o, p] of plans) t.set(p, o * 4);
    const x = this.texture = new THREE.DataTexture(t, LARGEUR_PLAN, h, THREE.RGBAIntegerFormat, THREE.UnsignedByteType);
    x.internalFormat = 'RGBA8UI'; x.minFilter = x.magFilter = THREE.NearestFilter; x.unpackAlignment = 1; x.needsUpdate = true;
  }

  mur(k) { return this.murs.get(k); }                      // place du plan d'un mur, repéré par son premier sommet
  teinte(k) { return this.teintes.get(k); }                // couleur d'un bâtiment, repéré par le premier sommet de son contour
  balcons(k) { return this.saillies.get(k) ?? []; }        // [début, fin, dessus de dalle, saillie] en mètres, comptés depuis la fin du mur et le pied du bâtiment
}
