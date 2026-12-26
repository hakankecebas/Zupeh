// Fils tendus (balancier, traction) et ondes de choc.
import * as THREE from 'three';

const G = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, .5, 0), Y = new THREE.Vector3(0, 1, 0);

export class Fils {
  constructor(scene) { this.scene = scene; this.actifs = new Map(); this.morts = []; this.ondes = []; }
  tendre(cle, mains, but, couleur) {
    this.lacher(cle);
    this.actifs.set(cle, mains.map(main => { const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ color: couleur, emissive: couleur, emissiveIntensity: .35, roughness: .4, transparent: true })); m.frustumCulled = false; this.scene.add(m); return { m, main, but: but.clone(), t: 0 }; }));
  }
  lacher(cle) { const f = this.actifs.get(cle); if (!f) return; this.actifs.delete(cle); for (const x of f) { x.a = x.main(); x.vie = .7; this.morts.push(x); } }
  onde(p, d, couleur = '#dff6ff', taille = 1) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 28), new THREE.MeshBasicMaterial({ color: couleur, transparent: true })); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()); this.scene.add(m); this.ondes.push({ m, t: 0, taille }); }
  poser(m, a, b, r) { const d = b.clone().sub(a), l = d.length() || .01; m.position.copy(a); m.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); m.scale.set(r, l, r); }
  actualiser(dt, oeil) {
    const ep = (a, b) => Math.max(.012, Math.min(a.distanceTo(oeil), b.distanceTo(oeil)) * .0016);
    for (const f of this.actifs.values()) for (const x of f) { x.t += dt * 9; const a = x.main(), b = a.clone().lerp(x.but, Math.min(1, x.t)); this.poser(x.m, a, b, ep(a, b)); }
    this.morts = this.morts.filter(x => { x.vie -= dt; x.a.y -= dt * 5; this.poser(x.m, x.a, x.but, .014 * Math.max(.1, x.vie)); x.m.material.opacity = Math.max(0, x.vie / .7); if (x.vie <= 0) { this.scene.remove(x.m); x.m.material.dispose(); } return x.vie > 0; });
    this.ondes = this.ondes.filter(o => { o.t += dt * 2.6; o.m.scale.setScalar((.5 + o.t * 3.5) * o.taille); o.m.material.opacity = Math.max(0, 1 - o.t); if (o.t > 1) { this.scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); } return o.t <= 1; });
  }
}
