// Circulation : des voitures suivent les vraies rues autour du joueur.
import * as THREE from 'three';
import { TEINTES } from './decor.js';

export class Trafic {
  constructor(monde) {
    this.m = monde; const D = monde.D, L = D.lignes.trafic, q = 1 / D.q; this.rues = []; this.noeuds = new Map(); this.cases = new Map(); this.autos = [];
    let o = 0; const cle = (x, z) => Math.round(x) + ',' + Math.round(z);
    for (let r = 0; r < L.n.length; r++) {
      const p = []; for (let k = o; k < o + L.n[r]; k++) p.push([L.x[k] * q, L.z[k] * q]); o += L.n[r];
      const rue = { p, l: L.l[r] / 10, id: r }; this.rues.push(rue);
      rue.a = cle(...p[0]); rue.b = cle(...p.at(-1));
      for (const n of [rue.a, rue.b]) (this.noeuds.get(n) ?? this.noeuds.set(n, []).get(n)).push(rue);
      const m = p[p.length >> 1], c = Math.floor(m[0] / 128) + ',' + Math.floor(m[1] / 128); (this.cases.get(c) ?? this.cases.set(c, []).get(c)).push(rue);
    }
    const N = monde.q.voitures;
    this.mesh = new THREE.InstancedMesh(monde.decor.gAuto, monde.decor.mAuto, N); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0;
    const C = new THREE.Color(); for (let i = 0; i < N; i++) this.mesh.setColorAt(i, C.set(TEINTES[i % TEINTES.length]));
    monde.groupe.add(this.mesh);
  }

  naissance(x, z) {
    const a = Math.random() * 6.28, d = 70 + Math.random() * 170, c = this.cases.get(Math.floor((x + Math.cos(a) * d) / 128) + ',' + Math.floor((z + Math.sin(a) * d) / 128));
    if (!c) return null; const rue = c[Math.random() * c.length | 0], sens = Math.random() < .5 ? 1 : -1;
    return { rue, sens, k: sens > 0 ? 0 : rue.p.length - 1, s: 0, v: 0, cible: 7 + Math.random() * 6, x: 0, z: 0, a: 0, y: 0, boite: { lx: 2.1, lz: .86 } };
  }

  actualiser(dt, joueur) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), D = this.m.D;
    const { x: jx, y: jy, z: jz } = joueur;
    if (this.autos.length < this.mesh.instanceMatrix.count) { const n = this.naissance(jx, jz); if (n) this.autos.push(n); }
    this.m.collisions.mobiles.length = 0;
    this.autos = this.autos.filter(o => {
      const P = o.rue.p, a = P[o.k], b = P[o.k + o.sens];
      if (!b) return false;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, w = o.rue.l > 7.5 ? o.rue.l / 4 : .4;
      const x = a[0] + ux * o.s - uz * w, z = a[1] + uz * o.s + ux * w;
      if (!D.dedans(x, z, 8)) return false;
      const lisse = o.ne ? Math.min(1, dt * 6) : 1; o.ne = true;
      const da = Math.atan2(Math.sin(Math.atan2(uz, ux) - o.a), Math.cos(Math.atan2(uz, ux) - o.a));
      o.x += (x - o.x) * lisse; o.z += (z - o.z) * lisse; o.a += da * lisse;
      const y = D.distance(o.x, o.z, 3) > -8 ? Math.max(D.sol(o.x, o.z), D.tablier(o.x, o.z)) : D.sol(o.x, o.z); o.y = y;
      // freine devant le joueur ou une autre voiture
      let cible = o.cible * (Math.abs(da) > .3 ? .5 : 1);
      const devant = (px, pz) => { const dx = px - o.x, dz = pz - o.z, f = dx * Math.cos(o.a) + dz * Math.sin(o.a), c = Math.abs(-dx * Math.sin(o.a) + dz * Math.cos(o.a)); return f > 0 && f < 11 && c < 1.6; };
      if (Math.abs(jy - y) < 2 && devant(jx, jz)) cible = 0;
      for (const p of this.autos) if (p !== o && devant(p.x, p.z) && Math.cos(p.a - o.a) > .2) { cible = 0; break; }
      o.v += Math.max(-14 * dt, Math.min(4 * dt, cible - o.v)); o.s += o.v * dt;
      while (o.s > l) {
        o.s -= l; o.k += o.sens;
        if (!P[o.k + o.sens]) {
          const n = o.sens > 0 ? o.rue.b : o.rue.a, suite = this.noeuds.get(n).filter(r => r !== o.rue); if (!suite.length) return false;
          const r = suite[Math.random() * suite.length | 0]; o.rue = r; o.sens = r.a === n ? 1 : -1; o.k = o.sens > 0 ? 0 : r.p.length - 1;
        }
        break;
      }
      const d = Math.hypot(o.x - jx, o.z - jz);
      if (d < 12) this.m.collisions.mobiles.push({ x: o.x, z: o.z, y0: y, y1: y + 1.4, c: Math.cos(o.a), s: Math.sin(o.a), ...o.boite });
      return d < 330;
    });
    this.autos.forEach((o, i) => {
      const f = 1.3, pente = Math.atan2(D.sol(o.x + Math.cos(o.a) * f, o.z + Math.sin(o.a) * f) - D.sol(o.x - Math.cos(o.a) * f, o.z - Math.sin(o.a) * f), 2 * f);
      M.compose(V.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, -o.a, pente, 'YXZ')), S); this.mesh.setMatrixAt(i, M);
    });
    this.mesh.count = this.autos.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
