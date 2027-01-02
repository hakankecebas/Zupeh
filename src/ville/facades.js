// Vraies façades : hauteur, rythme et couleurs mesurés par tools/facades.py, dessinés par src/rendu/facades.js.
// Un mur sans relevé garde sa façade générique, à la couleur de son immeuble si elle est connue.
import * as THREE from 'three';
import { LARGEUR_PLAN } from '../rendu/facades.js';
import { commun } from '../rendu/materiaux.js';

const LIGNE = LARGEUR_PLAN * 4;      // octets par ligne de texture

// Plans des façades affichées, réunis dans une seule texture. Chaque tuile y occupe des lignes entières, rendues quand elle disparaît.
export class Plans {
  constructor(lignes = 1024) { this.libres = [[1, lignes - 1]]; this.donnees = new Uint8Array(LIGNE * lignes); this.texture(lignes); }      // ligne 0 : aucun relevé

  texture(lignes) {
    const x = new THREE.DataTexture(this.donnees, LARGEUR_PLAN, lignes, THREE.RGBAIntegerFormat, THREE.UnsignedByteType);
    x.internalFormat = 'RGBA8UI'; x.minFilter = x.magFilter = THREE.NearestFilter; x.unpackAlignment = 1; x.needsUpdate = true; x.onUpdate = () => { x.entiere = true; };
    commun.uPlan.value?.dispose(); this.t = commun.uPlan.value = x; this.lignes = lignes;
  }

  reserver(n) {
    const k = this.libres.findIndex(l => l[1] >= n); if (k < 0) { this.agrandir(n); return this.reserver(n); }
    const l = this.libres[k], y = l[0]; l[0] += n; l[1] -= n; if (!l[1]) this.libres.splice(k, 1); return y;
  }

  agrandir(n) {
    const avant = this.lignes, lignes = Math.max(avant * 2, avant + n), d = new Uint8Array(LIGNE * lignes); d.set(this.donnees); this.donnees = d; this.texture(lignes); this.rendre(avant, lignes - avant);
  }

  rendre(y, n) {
    this.libres.push([y, n]); this.libres.sort((a, b) => a[0] - b[0]);
    for (let i = this.libres.length - 1; i > 0; i--) { const a = this.libres[i - 1], b = this.libres[i]; if (a[0] + a[1] === b[0]) { a[1] += b[1]; this.libres.splice(i, 1); } }
  }

  poser({ plan, murs, teintes, balcons }) {
    const n = Math.ceil(plan.length / LIGNE), f = new Facades(murs, teintes, balcons); if (!n) return f;
    const y = this.reserver(n); this.donnees.set(plan, y * LIGNE); f.debut = y * LARGEUR_PLAN; f.liberer = () => this.rendre(y, n);
    if (this.t.entiere) for (let i = 0; i < n; i++) this.t.addUpdateRange((y + i) * LIGNE, LIGNE); this.t.needsUpdate = true;      // après un premier envoi complet, seules ces lignes partent vers la carte graphique
    return f;
  }
}

// Façades d'une tuile.
class Facades {
  constructor(M, T, B) {
    this.debut = 0; this.murs = new Map(); this.teintes = new Map(); this.saillies = new Map();
    for (let i = 0, o = 0; i < M.length; i += 2) { this.murs.set(M[i], o); o += M[i + 1]; }
    for (let i = 0; i < T.length; i += 4) this.teintes.set(T[i], T.slice(i + 1, i + 4));
    for (let i = 0; i < B.length; i += 5) { const k = B[i]; (this.saillies.get(k) ?? this.saillies.set(k, []).get(k)).push(B.slice(i + 1, i + 5).map(v => v * .05)); }
  }

  liberer() {}
  mur(k) { const o = this.murs.get(k); return o === undefined ? undefined : this.debut + o; }      // place du plan d'un mur, repéré par son premier sommet
  teinte(k) { return this.teintes.get(k); }                // couleur d'un bâtiment, repéré par le premier sommet de son contour
  balcons(k) { return this.saillies.get(k) ?? []; }        // [début, fin, dessus de dalle, saillie] en mètres, comptés depuis la fin du mur et le pied du bâtiment
}
