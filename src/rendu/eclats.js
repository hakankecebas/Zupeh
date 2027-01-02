// Petits éclats projetés : gouttes, poussière, étincelles, moustiques. Une seule maille pour tous.
import * as THREE from 'three';

const N = 240, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color();
export class Eclats {
  constructor(scene) {
    this.l = Array.from({ length: N }, () => ({ vie: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); this.i = 0;
    this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), N); this.m.frustumCulled = false; this.m.visible = false; M.makeScale(0, 0, 0); for (let i = 0; i < N; i++) { this.m.setMatrixAt(i, M); this.m.setColorAt(i, C.set('#fff')); } scene.add(this.m);
  }
  // p : départ ; d : direction moyenne ; force en m/s ; poids : 1 tombe, 0 flotte, -1 monte
  jaillir(p, { nb = 14, couleur = '#ff3038', force = 6, taille = .06, duree = .7, poids = 1, d = null, large = 1 } = {}) {
    for (let k = 0; k < nb; k++) {
      const e = this.l[this.i = (this.i + 1) % N], a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), f = force * (.35 + Math.random() * .65);
      e.p.copy(p); e.v.set(Math.cos(a) * r * large, u, Math.sin(a) * r * large).multiplyScalar(f); if (d) e.v.addScaledVector(d, force * .8); e.vie = e.duree = duree * (.6 + Math.random() * .6); e.t = taille * (.6 + Math.random() * .8); e.g = poids * 14; this.m.setColorAt(this.i, C.set(couleur));
    }
    this.m.instanceColor.needsUpdate = true;
  }
  actualiser(dt) {
    let vivant = false;
    this.l.forEach((e, i) => { if (e.vie <= 0) { if (e.pose) { M.makeScale(0, 0, 0); this.m.setMatrixAt(i, M); e.pose = false; } return; } vivant = e.pose = true; e.vie -= dt; e.v.y -= e.g * dt; e.v.multiplyScalar(Math.exp(-dt * 1.8)); e.p.addScaledVector(e.v, dt); this.m.setMatrixAt(i, M.compose(e.p, Q, S.setScalar(Math.max(0, e.t * e.vie / e.duree)))); });
    if (vivant || this.m.visible) this.m.instanceMatrix.needsUpdate = true; this.m.visible = vivant;
  }
}
