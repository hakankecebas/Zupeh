// Se tirer vers un point visé (façade ou rebord de toit).
import * as THREE from 'three';
import { Pouvoir } from './base.js';

export class Traction extends Pouvoir {
  static nom = 'Traction'; static icone = 'cible'; static geste = 'Vise un toit ou un mur : tu t’y tires d’un coup.';
  static options = { portee: 95, vitesse: 46, couleur: '#ffffff' };

  veille() {
    // viseur : recalculé 10 fois par seconde
    if (this.h.controle === this || (this.n = (this.n ?? 0) + 1) % 12) return;
    this.cible = this.viser(); this.jeu.viseur = this.cible;
  }

  viser() {
    const cam = this.jeu.camera, o = cam.position, f = cam.getWorldDirection(new THREE.Vector3()), W = this.jeu.monde.collisions, avance = o.distanceTo(this.h.p) + .5;
    const droite = new THREE.Vector3().crossVectors(f, cam.up).normalize(), haut = new THREE.Vector3().crossVectors(droite, f), d = new THREE.Vector3();
    for (const [a, b] of [[0, .06], [0, .16], [0, -.03], [.08, .08], [-.08, .08], [0, .27], [.16, .14], [-.16, .14]]) {
      d.copy(f).addScaledVector(droite, a).addScaledVector(haut, b).normalize();
      const dep = o.clone().addScaledVector(d, avance), r = W.rayon(dep, d, this.o.portee, false);
      if (!r || Math.hypot(r.x - this.h.p.x, r.y - this.h.p.y, r.z - this.h.p.z) < 6) continue;
      if (Math.abs(r.ny) < .4) {   // mur : si le rebord est proche, on vise le toit
        const s = W.rayon({ x: r.x - r.nx * 1.1, y: r.y + 7, z: r.z - r.nz * 1.1 }, { x: 0, y: -1, z: 0 }, 6.9, false);
        if (s && s.ny > .4) return { ...s, rebord: true };
      }
      return { ...r, rebord: r.ny > .4 };
    }
    return null;
  }

  debut() {
    const c = this.viser(); if (!c) return this.jeu.signaler('vide');
    const h = this.h; this.but = new THREE.Vector3(c.x, c.y, c.z); this.rebord = c.rebord; this.temps = 0; this.n0 = new THREE.Vector3(c.nx, c.ny, c.nz);
    this.arrivee = this.rebord ? this.but.clone().add(new THREE.Vector3(0, .15, 0)) : this.but.clone().addScaledVector(this.n0, .5).add(new THREE.Vector3(0, -1.1, 0));
    h.sol = null; this.prendre(); this.jeu.fils.tendre(this, [h.main('G'), h.main('D')], this.but, this.o.couleur); this.jeu.son.fil(1.2);
  }
  liberer() { this.jeu.fils.lacher(this); }

  piloter(dt) {
    const h = this.h, d = this.arrivee.clone().sub(h.p); this.temps += dt;
    if (this.rebord && d.y > -1) d.y += Math.min(3.2, Math.hypot(d.x, d.z) * .5);      // passe au-dessus du rebord
    const L = d.length(), v = Math.min(this.o.vitesse, 12 + this.temps * 110);
    h.v.lerp(d.divideScalar(L || 1).multiplyScalar(v), 1 - Math.exp(-dt * 16)); h.angleVers(d.x, d.z);
    h.bouger(dt);
    if (L < 1.3 || this.temps > 3.2 || (h.mur && this.temps > .25 && !this.rebord) || (h.sol && this.temps > .35) || (this.rebord && h.mur && this.temps > .3)) {
      h.v.multiplyScalar(this.rebord ? .22 : .1); if (this.rebord) h.v.y = h.mur && h.p.y < this.but.y ? 9 : 2.5;
      this.rendre();
    }
  }
  pose() {
    const h = this.h, a = h.versLocal(this.but.clone().sub(h.epaule('G')).normalize()), b = h.versLocal(this.but.clone().sub(h.epaule('D')).normalize());
    return ['traction', { viser: { brasG: a, avantG: a, brasD: b, avantD: b } }];
  }
}
