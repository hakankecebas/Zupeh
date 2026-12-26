// Se défaire en nuée : plus rapide, plus mince, et chaque drone traversé est piqué.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

const N = 260;
export class Essaim extends Pouvoir {
  static nom = 'Essaim'; static icone = 'essaim'; static geste = 'Change-toi en nuée. Elle pique tous les drones qu’elle traverse et coûte un peu d’énergie.';
  static options = { duree: 1.5, vitesse: 40, cout: .2, gain: .2, enchaine: null };

  debut() {
    const h = this.h; if (h.controle === this) return; if (h.energie < this.o.cout) return this.jeu.ui.aide('Pas assez d’énergie. Pique un drone.', 2200);
    h.depenser(this.o.cout); this.temps = 0; h.sol = null; this.prendre(); this.rayon0 = h.rayon; h.rayon = .22; h.racine.visible = false; this.nuee(); this.jeu.son.souffle(1.2);
  }
  nuee() {
    if (!this.m) {
      const g = new THREE.BufferGeometry(), t = [0, 0, .09, .018, .012, -.05, -.018, .012, -.05, 0, 0, .05, .1, .05, -.02, .03, .01, -.04, 0, 0, .05, -.03, .01, -.04, -.1, .05, -.02]; g.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); g.computeVertexNormals();
      this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#2a0c10', emissive: '#c0121f', emissiveIntensity: .8, side: THREE.DoubleSide }), N); this.m.frustumCulled = false; this.m.castShadow = true;
      this.g = Array.from({ length: N }, () => { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = Math.cbrt(Math.random()); return { x: Math.cos(a) * r * .8, y: u * .95, z: Math.sin(a) * r * .8, f: Math.random() * 6.28, v: 6 + Math.random() * 9 }; });
    }
    this.jeu.scene.add(this.m);
  }
  liberer() { const h = this.h; h.rayon = this.rayon0 ?? h.rayon; h.racine.visible = true; if (this.m) this.jeu.scene.remove(this.m); }
  detruire() { this.m?.geometry.dispose(); this.m?.material.dispose(); }
  piloter(dt) {
    const h = this.h, d = this.jeu.camera.getWorldDirection(new THREE.Vector3()); this.temps += dt;
    h.v.lerp(d.multiplyScalar(this.o.vitesse), 1 - Math.exp(-dt * 7)); h.angleVers(h.v.x, h.v.z, dt * 10); h.bouger(dt);
    for (const c of this.jeu.cibles.autour(h.p, 2.6)) { this.jeu.cibles.piquer(c); h.gagner(this.o.gain); this.jeu.son.piqure(); }
    if (this.temps > this.o.duree) { const s = this.o.enchaine && h.pouvoirs.find(p => p instanceof this.o.enchaine); h.v.multiplyScalar(.6); s ? s.reprendre() : this.rendre(); }
  }
  animer() {
    if (this.h.controle !== this) return; const h = this.h, t = this.temps, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), E = new THREE.Euler(), k = Math.min(1, t * 5, (this.o.duree - t) * 5) * 1.25 + .25, r = Math.min(1.1, h.v.length() / 40);
    this.g.forEach((g, i) => { const w = t * g.v + g.f; P.set(g.x * k + Math.sin(w) * .22, 1 + g.y * k + Math.sin(w * 1.3) * .2, g.z * k + Math.cos(w * .9) * .22); P.x -= h.v.x * .018 * r * (i % 7) / 2; P.y -= h.v.y * .018 * r * (i % 7) / 2; P.z -= h.v.z * .018 * r * (i % 7) / 2; this.m.setMatrixAt(i, M.compose(P.add(h.p), Q.setFromEuler(E.set(Math.sin(w) * .6, h.angle + Math.sin(w * .7) * .8, Math.sin(w * 5) * .8)), S)); }); this.m.instanceMatrix.needsUpdate = true;
  }
  pose() { return ['insecte', { vitesse: 30 }]; }
}
