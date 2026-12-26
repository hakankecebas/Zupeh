// Une poussée d'air brutale dans la direction visée.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

export class Rafale extends Pouvoir {
  static nom = 'Rafale'; static icone = 'eclair'; static geste = 'Un coup de vent te projette en avant.';
  static options = { force: 34, recharge: .9 };
  veille(dt) { this.attente = Math.max(0, (this.attente ?? 0) - dt); }
  debut() {
    if (this.attente > 0) return; this.attente = this.o.recharge;
    const h = this.h, f = this.jeu.camera.getWorldDirection(new THREE.Vector3()); if (h.sol) f.y = Math.max(f.y, .22);
    h.v.copy(f.normalize().multiplyScalar(this.o.force)); h.sol = null; h.angleVers(f.x, f.z, 1);
    this.jeu.fils.onde(h.p.clone().add(new THREE.Vector3(0, 1, 0)), f); this.jeu.son.souffle(1.6);
  }
}
