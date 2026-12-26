// Voler : second appui sur Saut pour décoller, Saut pour monter, Descendre pour se poser.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

export class Vol extends Pouvoir {
  static nom = 'Vol'; static libelle = 'Descendre'; static icone = 'descente'; static geste = 'Saute, puis appuie encore sur Saut pour voler. Garde Saut pour monter. Descendre te pose au sol.';
  static options = { croisiere: 28, montee: 14, descente: 13 };

  // Second saut en l'air.
  decoller() { const h = this.h; h.sol = null; h.v.y = Math.max(h.v.y, 8); this.temps = 0; this.descend = false; this.prendre(); this.jeu.son.souffle(1); }
  // Bouton Descendre : une touche suffit, il descend jusqu'au sol. Saut annule.
  debut() { if (this.h.controle === this) this.descend = true; }
  piloter(dt) {
    const h = this.h, e = this.jeu.entrees, but = new THREE.Vector3(h.envie.x, 0, h.envie.z).multiplyScalar(this.o.croisiere); this.temps += dt;
    if (e.saut.bas) { this.descend = false; but.y = this.o.montee; }
    else if (this.descend) { const bas = this.jeu.monde.collisions.rayon({ x: h.p.x, y: h.p.y + .5, z: h.p.z }, { x: 0, y: -1, z: 0 }, 9); but.y = bas ? -Math.max(3.5, bas.t * 1.4) : -this.o.descente; }
    if (this.temps < .3) but.y = Math.max(but.y, 8);
    h.v.lerp(but, 1 - Math.exp(-dt * 3.2)); h.bouger(dt);
    if (Math.hypot(h.v.x, h.v.z) > 2) h.angleVers(h.v.x, h.v.z, dt * 7);
    if (h.sol && this.temps > .5 && h.v.y <= .5 && !e.saut.bas) { this.descend = false; this.rendre(); }
  }
  pose() { return ['vol', { vitesse: Math.hypot(this.h.v.x, this.h.v.z) }]; }
}
