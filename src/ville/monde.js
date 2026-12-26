// Assemble la ville : charge et décharge les tuiles autour du joueur, côté image et côté collisions.
import * as THREE from 'three';
import { Batisseur } from './batisseur.js';
import { poserBatiment } from './batiments.js';
import { tuileSol, ouvrages, eau } from './sol.js';
import { Marquages, materiauMarquage } from './marquages.js';
import { Decor } from './decor.js';
import { Trafic } from './trafic.js';
import { Collisions, GrilleTriangles } from '../moteur/collisions.js';
import { atlas, bruit, feuillage } from '../rendu/textures.js';
import { materiauVille, materiauSol, materiauEau, commun } from '../rendu/materiaux.js';

export class Monde {
  static async creer(scene, D, ville, qualite, progres) {
    commun.uBruit.value ??= bruit();
    const m = new Monde(); Object.assign(m, { scene, D, ville, q: qualite, tuiles: new Map(), file: [] });
    m.groupe = new THREE.Group(); scene.add(m.groupe);
    m.mVille = materiauVille(await atlas(qualite.texture, progres));
    const carte = new THREE.DataTexture(D.carteSol, D.sw, D.sh, THREE.RGBAFormat);
    carte.minFilter = THREE.LinearMipmapLinearFilter; carte.magFilter = THREE.LinearFilter; carte.generateMipmaps = true; carte.needsUpdate = true;
    m.mSol = materiauSol(carte, D, ville.config.solRouge); m.mMarq = materiauMarquage();
    m.ouvrages = ouvrages(D); m.marquages = new Marquages(D); m.decor = new Decor(D, feuillage(), qualite);
    m.groupe.add(eau(D, materiauEau()));
    m.collisions = new Collisions(D); m.collisions.lacs = D.lacs;
    m.monuments = ville.monuments?.(D) ?? [];   // [{x, z, construire(B)}]
    m.trafic = new Trafic(m);
    return m;
  }

  geometrie(i, j) {
    const B = new Batisseur(), D = this.D, t = j * D.nx + i, cle = j * 1000 + i, T = D.t.tuiles;
    for (let k = T[t]; k < T[t + 1]; k++) poserBatiment(B, D, D.bat[k], this.q.details);
    for (const f of this.ouvrages.get(cle) ?? []) f(B);
    for (const m of this.monuments) if (Math.floor((m.x - D.x0) / 256) === i && Math.floor((m.z - D.z0) / 256) === j) m.construire(B, D);
    return B.nb ? B.geometrie() : null;
  }

  creerTuile(i, j) {
    const cle = j * 1000 + i, t = { i, j, cle, cx: this.D.x0 + i * 256 + 128, cz: this.D.z0 + j * 256 + 128, groupe: new THREE.Group(), decor: null, niveau: 0 };
    const sol = new THREE.Mesh(tuileSol(this.D, i, j), this.mSol); sol.receiveShadow = true; t.groupe.add(sol);
    const g = this.geometrie(i, j);
    if (g) { const m = t.bati = new THREE.Mesh(g, this.mVille); m.castShadow = m.receiveShadow = true; t.groupe.add(m); }
    const q = this.marquages.geometrie(cle);
    if (q) { t.marq = new THREE.Mesh(q, this.mMarq); t.marq.receiveShadow = true; t.marq.renderOrder = 1; t.groupe.add(t.marq); }
    this.groupe.add(t.groupe); this.tuiles.set(cle, t);
    return t;
  }

  retirer(t) {
    t.groupe.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh) m.geometry.dispose(); });
    this.groupe.remove(t.groupe); this.tuiles.delete(t.cle); this.collisions.grilles.delete(t.cle);
  }

  physique(t) {
    if (this.collisions.grilles.has(t.cle)) return false;
    let p = [], idx = [];
    if (t.bati) { p = Array.from(t.bati.geometry.attributes.position.array); idx = Array.from(t.bati.geometry.index.array); }
    this.decor.collisions(t.cle, p, idx);
    this.collisions.grilles.set(t.cle, GrilleTriangles.pour(p, idx));
    return true;
  }

  // Une petite quantité de travail par image. Renvoie le nombre de tuiles encore à faire.
  actualiser(x, z, budget = 5) {
    const D = this.D, R = this.q.portee, debut = performance.now(), ici = (a, b) => Math.hypot(Math.max(0, Math.abs(a - x) - 128), Math.max(0, Math.abs(b - z) - 128));
    if (!this.derniere || Math.hypot(x - this.derniere.x, z - this.derniere.z) > 40) {
      this.derniere = { x, z }; this.file = [];
      for (let j = 0; j < D.nz; j++) for (let i = 0; i < D.nx; i++) {
        const d = ici(D.x0 + i * 256 + 128, D.z0 + j * 256 + 128);
        if (d < R && !this.tuiles.has(j * 1000 + i)) this.file.push([d, i, j]);
      }
      this.file.sort((a, b) => b[0] - a[0]);
      for (const t of [...this.tuiles.values()]) if (ici(t.cx, t.cz) > R + 200) this.retirer(t);
    }
    while (this.file.length && performance.now() - debut < budget) { const [, i, j] = this.file.pop(); this.creerTuile(i, j); }
    let reste = this.file.length;
    for (const t of this.tuiles.values()) {
      const d = ici(t.cx, t.cz), n = d < this.q.decorPres ? 2 : d < this.q.decorLoin ? 1 : 0;
      if (t.marq) t.marq.visible = d < 420;
      if (d < 130) { if (performance.now() - debut < budget || d < 5) this.physique(t); else reste++; }
      else if (d > 260) this.collisions.grilles.delete(t.cle);
      if (n !== t.niveau) {
        if (performance.now() - debut > budget) { reste++; continue; }
        if (t.decor) { t.groupe.remove(t.decor); t.decor.traverse(m => m.isInstancedMesh && m.dispose()); t.decor = null; }
        if (n) t.groupe.add(t.decor = this.decor.tuile(t.cle, n)); t.niveau = n;
      }
    }
    return reste;
  }

  quartier(x, z) {
    for (const q of this.ville.config.quartiers) { let d = false; const P = q.xz; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; if (d) return q.nom; }
    return this.ville.config.nom;
  }
}
