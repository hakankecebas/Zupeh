// Se défaire en nuée, sans rien changer aux commandes. Second appui : forme normale. Les cibles frôlées sont piquées.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

const N = 260;
export class Essaim extends Pouvoir {
  static nom = 'Essaim'; static icone = 'essaim'; static geste = 'Change-toi en nuée, puis appuie encore pour reprendre ta forme. La nuée pique ceux qu’elle frôle.';
  static options = { gain: .2 }; static cibles = true;

  debut() { this.changer(!this.active); this.jeu.son.souffle(1.2); }
  changer(oui) {
    if (oui === !!this.active) return; const h = this.h; this.active = oui; this.temps = 0; h.racine.visible = !oui;
    if (oui) { this.rayon0 = h.rayon; h.rayon = .24; this.nuee(); } else { h.rayon = this.rayon0; this.jeu.scene.remove(this.m); this.jeu.fils.onde(h.p.clone().setY(h.p.y + 1), new THREE.Vector3(0, 1, 0), '#ff3038'); }
  }
  nuee() {
    if (!this.m) {
      const g = new THREE.BufferGeometry(), t = [0, 0, .09, .018, .012, -.05, -.018, .012, -.05, 0, 0, .05, .1, .05, -.02, .03, .01, -.04, 0, 0, .05, -.03, .01, -.04, -.1, .05, -.02]; g.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); g.computeVertexNormals();
      this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#2a0c10', emissive: '#c0121f', emissiveIntensity: .8, side: THREE.DoubleSide }), N); this.m.frustumCulled = false; this.m.castShadow = true;
      this.g = Array.from({ length: N }, () => { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = Math.cbrt(Math.random()); return { x: Math.cos(a) * r * .8, y: u * .95, z: Math.sin(a) * r * .8, f: Math.random() * 6.28, v: 6 + Math.random() * 9 }; });
    }
    this.jeu.scene.add(this.m);
  }
  detruire() { this.changer(false); this.m?.geometry.dispose(); this.m?.material.dispose(); }
  veille(dt) {
    if (!this.active) return; this.temps += dt; if ((this.n = (this.n ?? 0) + 1) % 8) return;
    for (const c of this.jeu.cibles.autour(this.h.p, 2)) { this.jeu.cibles.piquer(c, this.h.v); this.h.gagner(this.o.gain); this.jeu.son.piqure(); }
  }
  animer() {
    if (!this.active) return; const h = this.h, t = this.temps, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), E = new THREE.Euler(), k = Math.min(1, t * 5) * .75 + .25, r = Math.min(1.1, h.v.length() / 40);
    this.g.forEach((g, i) => { const w = t * g.v + g.f; P.set(g.x * k + Math.sin(w) * .22, 1 + g.y * k + Math.sin(w * 1.3) * .2, g.z * k + Math.cos(w * .9) * .22); P.x -= h.v.x * .018 * r * (i % 7) / 2; P.y -= h.v.y * .018 * r * (i % 7) / 2; P.z -= h.v.z * .018 * r * (i % 7) / 2; this.m.setMatrixAt(i, M.compose(P.add(h.p), Q.setFromEuler(E.set(Math.sin(w) * .6, h.angle + Math.sin(w * .7) * .8, Math.sin(w * 5) * .8)), S)); }); this.m.instanceMatrix.needsUpdate = true;
  }
}
