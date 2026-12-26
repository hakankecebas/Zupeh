// Voler : garder appuyé pour s'élever puis filer dans la direction regardée.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

export class Vol extends Pouvoir {
  static nom = 'Vol'; static icone = 'vent'; static geste = 'Touche pour t’envoler, regarde où tu veux aller, touche encore pour te laisser tomber.';
  static options = { vitesse: 38, croisiere: 24 };

  debut() {
    const h = this.h; if (h.controle === this) return this.rendre();
    h.sol = null; h.v.y = Math.max(h.v.y, 9); this.temps = 0; this.prendre(); this.jeu.son.souffle(1);
  }
  piloter(dt) {
    const h = this.h, e = this.jeu.entrees, f = this.jeu.camera.getWorldDirection(new THREE.Vector3()), a = e.axe, but = new THREE.Vector3(); this.temps += dt;
    const V = e.saut.bas ? this.o.vitesse : this.o.croisiere;
    if (Math.hypot(a.x, a.y) > .1) { const d = new THREE.Vector3(-f.z, 0, f.x).normalize(); but.copy(f); but.y += .12; but.multiplyScalar(a.y * V).addScaledVector(d, a.x * V * .8); }
    else if (e.saut.bas) but.y = 10;
    if (this.temps < .45) but.y = Math.max(but.y, 10);
    h.v.lerp(but, 1 - Math.exp(-dt * 2.6)); h.bouger(dt);
    if (Math.hypot(h.v.x, h.v.z) > 2) h.angleVers(h.v.x, h.v.z, dt * 7);
    if (h.sol && this.temps > .6 && h.v.y <= .5 && but.y < 1) this.rendre();
  }
  pose() { return ['vol', { vitesse: Math.hypot(this.h.v.x, this.h.v.z) + Math.max(0, this.h.v.y) }]; }
}
