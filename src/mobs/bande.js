// Fait naître les bandes de petits ennemis autour du joueur, les anime et les dessine. Une maille par genre, quel que soit leur nombre.
import * as THREE from 'three';
import { MOBS } from './index.js';
import { matiere } from './forme.js';

export const PLACES = 10, GROUPES = 2, LOIN = 190, VU = 20, PERDU = 48, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
export class Bande {
  constructor(jeu) {
    this.jeu = jeu; this.groupes = Array.from({ length: GROUPES }, (_, i) => ({ l: [], attente: i * 3 })); const m = matiere();
    this.mailles = new Map(MOBS.map(T => { const g = T.forme(), i = new THREE.InstancedMesh(g, m, PLACES); i.phase = new THREE.InstancedBufferAttribute(new Float32Array(PLACES), 1); g.setAttribute('aPhase', i.phase); i.setColorAt(0, C.set('#fff')); i.frustumCulled = false; i.castShadow = true; i.count = 0; i.visible = false; jeu.scene.add(i); return [T, i]; }));
  }
  get niveau() { return this.jeu.niveau.n; }
  get tours() { return this.l.filter(m => m.tour).length; }
  get l() { return this.groupes.flatMap(g => g.l); }
  montrer(oui) { this.visible = oui; if (!oui) this.vider(); }
  vider(attente = 3) { this.groupes.forEach((g, i) => { g.l = []; g.alerte = false; g.attente = attente + i * 3; }); this.dessiner(); }

  // Une bande se forme sur un trottoir ou une place, hors de la vue immédiate et loin des boss.
  naitre(g, h) {
    const W = this.jeu.monde, a = Math.random() * 6.28, d = 34 + Math.random() * 60, x = h.p.x + Math.sin(a) * d, z = h.p.z + Math.cos(a) * d, L = []; if (!this.libre(x, z)) return; if (this.jeu.combat.l.some(r => this.jeu.combat.present(r) && Math.hypot(r.x - x, r.z - z) < 60) || this.groupes.some(o => o !== g && o.l[0] && Math.hypot(o.x - x, o.z - z) < 40)) return;
    const choix = MOBS.filter(T => T.des <= this.niveau), n = Math.min(5, 3 + (this.niveau > 2) + (this.niveau > 6));
    for (let i = 0; i < 20 && L.length < n; i++) { const u = x + Math.random() * 8 - 4, v = z + Math.random() * 8 - 4; if (!this.libre(u, v) || L.some(p => Math.hypot(p.x - u, p.z - v) < 1.3)) continue; L.push({ x: u, z: v, y: W.D.sol(u, v) }); } if (L.length < 3) return;
    Object.assign(g, { x, z, alerte: false, perdu: 0, total: 0 }); g.l = L.map((p, i) => new (i === 0 ? choix.at(-1) : choix[Math.random() * choix.length | 0])(this, g, p.x, p.y + .05, p.z));
  }
  libre(x, z) { const { D, collisions: W } = this.jeu.monde; return D.dedans(x, z, 20) && W.grilles.has(W.cle(x, z)) && D.distance(x, z, 0) < -.3 && D.distance(x, z, 3) < -2 && Math.abs(W.appui(x, z) - D.sol(x, z)) < .4; }
  tombe(m) {
    const T = m.constructor, g = m.groupe, xp = Math.round(T.xp * (1 + .06 * (this.niveau - 1))); this.jeu.eclats.jaillir(m.cible.p, { nb: 20, couleur: T.sang, force: 9, taille: .12 }); this.jeu.son.impact(.35); g.total += xp;
    const fini = g.l.every(o => o.etat === 'mort'), prime = fini ? Math.round(g.total * .3) : 0; this.jeu.gagnerXp(xp + prime, m.cible.p, fini ? 'Bande vaincue' : ''); if (fini) { g.alerte = false; this.jeu.acteur.soigner(.25); }
  }

  actualiser(t, dt, h) {
    if (!this.visible) return; const calme = this.jeu.combat.actif; if (calme) { if (this.l.length) this.vider(6); return; } let essais = 2;
    for (const g of this.groupes) {
      if (!g.l.length) { if ((g.attente -= dt) < 0 && essais-- > 0 && Math.hypot(h.v.x, h.v.z) < 45) this.naitre(g, h); continue; }
      let pres = 1e9; for (const m of g.l) if (m.etat !== 'mort') pres = Math.min(pres, m.ecart(h));
      if (!g.alerte && !h.civil && pres < VU) { g.alerte = true; g.perdu = 0; this.jeu.son.zap(.5); } else if (g.alerte) { g.perdu = pres > PERDU || h.civil ? g.perdu + dt : 0; if (g.perdu > (h.civil ? .5 : 2)) g.alerte = false; }
      if (pres > LOIN && pres < 1e9) { g.l = []; g.attente = 1; continue; }
      g.l = g.l.filter(m => m.actualiser(t, dt, h)); if (!g.l.length) g.attente = 9 + Math.random() * 6;
    }
    this.dessiner();
  }
  dessiner() {
    const L = this.l; if (this.jeu.cibles) this.jeu.cibles.mobs = L.map(m => m.cible); for (const i of this.mailles.values()) i.count = 0;
    for (const m of L) {
      const T = m.constructor, i = this.mailles.get(T), n = i.count++, e = m.gonfle, k = m.k * T.taille * 1.15, sol = T.vole ? 0 : Math.abs(Math.sin(m.phase)) * .03; E.set(m.tangage, m.angle, T.vole ? 0 : Math.sin(m.phase) * .06);
      i.setMatrixAt(n, M.compose(P.copy(m.p).setY(m.p.y + sol), Q.setFromEuler(E), S.set(k * (1 - e * .4), k * (1 + e), k * (1 - e * .4)))); i.setColorAt(n, C.setScalar(1 + m.eclair * 3)); i.phase.setX(n, m.phase);
    }
    for (const i of this.mailles.values()) if (i.visible = i.count > 0) { i.instanceMatrix.needsUpdate = i.instanceColor.needsUpdate = i.phase.needsUpdate = true; }
  }
}
