// Assemble la ville : charge et décharge les tuiles autour du joueur, côté image et côté collisions.
import * as THREE from 'three';
import { Batisseur } from './batisseur.js';
import { poserBatiment } from './batiments.js';
import { tuileSol, ouvrages, eau } from './sol.js';
import { Marquages, materiauMarquage } from './marquages.js';
import { Decor } from './decor.js';
import { Trafic } from './trafic.js';
import { Photos } from './photos.js';
import { Facades } from './facades.js';
import { limites, panneauxPleins } from './limites.js';
import { Collisions, GrilleTriangles } from '../moteur/collisions.js';
import { atlas, bruit, feuillage } from '../rendu/textures.js';
import { materiauVille, materiauSol, materiauEau, commun } from '../rendu/materiaux.js';

export class Monde {
  static async creer(scene, D, ville, qualite, progres) {
    commun.uBruit.value ??= bruit();
    const m = new Monde(); Object.assign(m, { scene, D, ville, q: qualite, tuiles: new Map(), file: [] });
    m.groupe = new THREE.Group(); scene.add(m.groupe);
    m.atlas = await atlas(qualite.texture, progres); m.mVille = materiauVille(m.atlas); m.facades = new Facades(D, ville.photos ?? [], qualite);
    const carte = new THREE.DataTexture(D.carteSol, D.sw, D.sh, THREE.RGBAFormat);
    carte.minFilter = THREE.LinearMipmapLinearFilter; carte.magFilter = THREE.LinearFilter; carte.generateMipmaps = true; carte.needsUpdate = true;
    m.mSol = materiauSol(carte, D, ville.config.solRouge); m.mMarq = materiauMarquage();
    m.ouvrages = ouvrages(D); m.limites = limites(D, ville.photos ?? [], qualite.details); m.marquages = new Marquages(D); m.decor = new Decor(D, feuillage(), qualite, ville.photos);
    m.groupe.add(eau(D, materiauEau()));
    m.collisions = new Collisions(D); m.collisions.lacs = D.lacs;
    m.monuments = ville.monuments?.(D) ?? [];   // [{x, z, construire(B)}]
    m.photos = new Photos(ville.photos ?? [], qualite); m.trafic = new Trafic(m); m.sommet(0, 0);
    return m;
  }

  geometrie(i, j) {
    const B = new Batisseur(), D = this.D, t = j * D.nx + i, cle = j * 1000 + i, T = D.t.tuiles;
    for (let k = T[t]; k < T[t + 1]; k++) poserBatiment(B, D, D.bat[k], this.q.details, this.facades);
    for (const f of [...this.ouvrages.get(cle) ?? [], ...this.limites.taches.get(cle) ?? []]) f(B);
    for (const m of this.monuments) if (Math.floor((m.x - D.x0) / 256) === i && Math.floor((m.z - D.z0) / 256) === j) m.construire(B, D);
    return B.nb ? B.geometrie() : null;
  }

  creerTuile(i, j) {
    const cle = j * 1000 + i, t = { i, j, cle, cx: this.D.x0 + i * 256 + 128, cz: this.D.z0 + j * 256 + 128, groupe: new THREE.Group(), decor: null, niveau: 0 };
    const sol = new THREE.Mesh(tuileSol(this.D, i, j), this.mSol); sol.receiveShadow = true; t.groupe.add(sol);
    const g = this.geometrie(i, j);
    if (g) { const m = t.bati = new THREE.Mesh(g, g.attributes.photo ? materiauVille(this.atlas) : this.mVille); m.castShadow = m.receiveShadow = true; t.groupe.add(m); }
    const q = this.marquages.geometrie(cle);
    if (q) { t.marq = new THREE.Mesh(q, this.mMarq); t.marq.receiveShadow = true; t.marq.renderOrder = 1; t.groupe.add(t.marq); }
    this.groupe.add(t.groupe); this.tuiles.set(cle, t);
    return t;
  }

  // Altitude à dépasser pour ne rien toucher autour d'un point, même là où la ville n'est pas encore construite. Cases de 32 m.
  sommet(x, z) {
    const D = this.D, C = 32, L = D.largeur / C, H = D.hauteur / C;
    if (!this.sommets) {
      const S = this.sommets = new Float32Array(L * H), lever = (x0, z0, x1, z1, y) => { for (let j = Math.max(0, Math.floor((z0 - D.z0) / C)); j <= Math.min(H - 1, Math.floor((z1 - D.z0) / C)); j++) for (let i = Math.max(0, Math.floor((x0 - D.x0) / C)); i <= Math.min(L - 1, Math.floor((x1 - D.x0) / C)); i++) S[j * L + i] = Math.max(S[j * L + i], y); };
      for (let j = 0; j < D.rh; j++) for (let i = 0; i < D.rw; i++) { const a = D.x0 + i * D.pas, b = D.z0 + j * D.pas; lever(a, b, a, b, Math.max(0, D.relief[j * D.rw + i]) + 18); }      // 18 m : la cime des arbres
      const { x: X, z: Z } = D.contours, q = 1 / D.q;
      for (const b of D.bat) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y = b.base + b.h; for (let k = b.contour; k < b.fin; k++) { x0 = Math.min(x0, X[k] * q); x1 = Math.max(x1, X[k] * q); z0 = Math.min(z0, Z[k] * q); z1 = Math.max(z1, Z[k] * q); } lever(x0, z0, x1, z1, y + (b.plat ? 2 : 9)); }
      for (const L of this.decor.arbres.values()) for (const [x, z, h] of L) if (h) { const y = D.sol(x, z) + h + 2; lever(x - 4, z - 4, x + 4, z + 4, y); }
      for (const m of this.monuments) { const B = new Batisseur(); m.construire(B, D); for (let k = 0; k < B.p.length; k += 3) lever(B.p[k], B.p[k + 2], B.p[k], B.p[k + 2], B.p[k + 1] + 2); }
    }
    const i = Math.min(L - 1, Math.max(0, Math.floor((x - D.x0) / C))), j = Math.min(H - 1, Math.max(0, Math.floor((z - D.z0) / C))); return this.sommets[j * L + i];
  }

  // L'endroit dégagé le plus proche, au sol, où faire apparaître le héros. La zone doit être chargée.
  degage(x, z) {
    const D = this.D, W = this.collisions;
    for (let r = 0; r < 90; r += 1.5) for (let k = 0, n = Math.max(1, Math.round(r * 2.2)); k < n; k++) {
      const a = k / n * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!D.dedans(px, pz, 12) || D.distance(px, pz, 3) > -1) continue; const y = D.sol(px, pz); if (Math.abs(W.appui(px, pz) - y) > .5) continue;
      let libre = true; for (let i = 0; i < 8 && libre; i++) libre = !W.rayon({ x: px, y: y + 1, z: pz }, { x: Math.cos(i * .785), y: 0, z: Math.sin(i * .785) }, 1.1, false); if (libre) return { x: px, y, z: pz };
    }
    return { x, y: W.appui(x, z), z };
  }

  retirer(t) {
    t.groupe.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh) m.geometry.dispose(); });
    this.facades.liberer(t); this.groupe.remove(t.groupe); this.tuiles.delete(t.cle); this.collisions.grilles.delete(t.cle);
  }

  physique(t) {
    if (this.collisions.grilles.has(t.cle)) return false;
    let p = [], idx = [];
    if (t.bati) { p = Array.from(t.bati.geometry.attributes.position.array); idx = Array.from(t.bati.geometry.index.array); }
    this.decor.collisions(t.cle, p, idx); panneauxPleins(this.limites.panneaux.get(t.cle), p, idx);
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
    let reste = this.file.length + (this.photos.actualiser(x, z) ? 1 : 0);
    for (const t of this.tuiles.values()) {
      const d = ici(t.cx, t.cz), n = d < this.q.decorPres ? 2 : d < this.q.decorLoin ? 1 : 0;
      if (this.facades.actualiser(t, d)) reste++;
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
    const L = this.ville.config.quartiers;
    for (const q of L) { if (!q.xz) continue; let d = false; const P = q.xz; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; if (d) return q.nom; }
    let mieux = this.ville.config.nom, m = 1e9; for (const q of L) if (q.xzCentre) { const d = Math.hypot(q.xzCentre[0] - x, q.xzCentre[1] - z); if (d < m) { m = d; mieux = q.nom; } }
    return mieux;
  }
}
