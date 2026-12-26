// Grimper et courir sur les façades. Pouvoir permanent : il suffit de pousser vers un mur.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

export class Escalade extends Pouvoir {
  static nom = 'Escalade'; static icone = 'mur'; static geste = 'Avance contre un mur pour y grimper, Saut pour t’en détacher.';
  static options = { vitesse: 8.5 };

  veille(dt) {
    const h = this.h; this.pause = Math.max(0, (this.pause ?? 0) - dt);
    if (h.controle || this.pause || !h.mur || !h.contreMur() || h.eau && !h.mur) return;
    this.saisir(h.mur);
  }
  saisir(mur) {
    const h = this.h, n = this.sonder(mur); if (!n) return false;
    this.n = n; this.phase = 0; this.bloque = 0; this.hisse = null; this.prendre(); h.v.multiplyScalar(.2); h.v.y = Math.max(h.v.y, 3); return true;
  }

  sonder(n, y = 1.05) {
    const h = this.h, r = this.jeu.monde.collisions.rayon({ x: h.p.x + n.x * .3, y: h.p.y + y, z: h.p.z + n.z * .3 }, { x: -n.x, y: 0, z: -n.z }, 1.35, false);
    if (!r || Math.abs(r.ny) > .5) return null;
    const l = Math.hypot(r.nx, r.nz); this.dist = r.t - .3;
    return { x: r.nx / l, z: r.nz / l };
  }

  // Cherche une surface où se hisser au-dessus de la tête (corniche, rebord, toit).
  rebord() {
    const h = this.h, W = this.jeu.monde.collisions;
    for (const k of [.75, 1.1]) {
      const x = h.p.x - this.n.x * k, z = h.p.z - this.n.z * k, r = W.rayon({ x, y: h.p.y + 4.4, z }, { x: 0, y: -1, z: 0 }, 4.1, false);
      if (r && r.ny > .4 && !W.rayon({ x, y: r.y + .2, z }, { x: 0, y: 1, z: 0 }, 1.6, false)) return new THREE.Vector3(x, r.y + .03, z);
    }
    return null;
  }

  sauter() {
    const h = this.h, haut = h.envie.dot(new THREE.Vector3(-this.n.x, 0, -this.n.z)) > .3;
    h.v.set(this.n.x * 7, haut ? 13 : 9, this.n.z * 7); h.angleVers(this.n.x, this.n.z, 1); this.pause = .35; this.rendre();
  }

  piloter(dt) {
    const h = this.h;
    if (this.hisse) {
      const H = this.hisse; H.t = Math.min(1, H.t + dt / .32); const a = Math.min(1, H.t * 1.5), b = Math.max(0, H.t * 1.8 - .8);
      h.p.set(H.de.x + (H.a.x - H.de.x) * b, H.de.y + (H.a.y - H.de.y) * a, H.de.z + (H.a.z - H.de.z) * b); h.v.set(0, 0, 0);
      if (H.t >= 1) { h.v.set(-this.n.x * 3, 0, -this.n.z * 3); this.pause = .25; this.rendre(); }
      return;
    }
    const n = this.sonder(this.n) ?? this.sonder(this.n, .4) ?? this.sonder(this.n, 1.6);
    const monte = -(h.envie.x * this.n.x + h.envie.z * this.n.z), cote = h.envie.x * this.n.z - h.envie.z * this.n.x;
    if (!n || (monte > .3 && this.bloque > .12)) {
      const r = monte > 0 ? this.rebord() : null;
      if (r && r.y > h.p.y + .2) { this.hisse = { t: 0, de: h.p.clone(), a: r }; return; }
      if (!n) { this.pause = .3; if (monte > 0) h.v.y = 7; this.rendre(); return; }
      this.bloque = 0;
    }
    this.n = n; const V = this.o.vitesse, y0 = h.p.y;
    h.v.set(this.n.z * cote * V - n.x * (this.dist - .42) * 9, monte * V, -this.n.x * cote * V - n.z * (this.dist - .42) * 9);
    h.angleVers(-n.x, -n.z, dt * 14); h.bouger(dt);
    this.vitesse = Math.hypot(monte, cote) * V; this.phase += this.vitesse * dt * 2.1;
    this.bloque = monte > .3 && h.p.y - y0 < monte * V * dt * .3 ? this.bloque + dt : 0;
    // vraiment coincé (angle, surplomb) : il s'écarte d'un bond
    this.coince = Math.hypot(monte, cote) > .3 && Math.hypot(h.p.x - (this.px ?? 0), h.p.y - y0, h.p.z - (this.pz ?? 0)) < dt ? (this.coince ?? 0) + dt : 0; this.px = h.p.x; this.pz = h.p.z;
    if (this.coince > .7) { this.coince = 0; return this.sauter(); }
    if (h.sol && monte < -.2) { this.pause = .3; this.rendre(); }
  }
  pose() { return this.hisse ? ['accroupi', {}] : ['mur', { phase: this.phase, vitesse: this.vitesse ?? 0 }]; }
}
