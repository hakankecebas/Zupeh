// Lignes blanches, passages piétons et voies ferrées, posés sur le sol tuile par tuile.
import * as THREE from 'three';
import { commun } from '../rendu/materiaux.js';

export function materiauMarquage() {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, commun);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float genre; varying vec2 vq; flat varying float vg; varying vec3 vMonde;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvq = uv; vg = genre; vMonde = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vq; flat varying float vg; varying vec3 vMonde; uniform sampler2D uBruit;')
      .replace('#include <map_fragment>', `
  float us = texture2D(uBruit, vMonde.xz / 2.3).a * .5 + texture2D(uBruit, vMonde.xz / 9.).g * .5, a; vec3 c = vec3(.62); float fw = fwidth(vq.x) + .001;
  if (vg < .5) a = smoothstep(.5, .5 + fw, fract(vq.x / 6.) * 2. - .02) ;                    // axe : 3 m peints, 3 m vides
  else if (vg < 1.5) a = smoothstep(0., .1, abs(fract(vq.x) - .5) - .24);                 // passage piéton
  else {                                                                                     // rails
    float r = abs(abs(vq.y) - .72); a = 1. - smoothstep(.045, .07, r); c = vec3(.34, .33, .33);
    if (vg < 2.5) { float b = step(abs(vq.y), 1.3) * step(.55, fract(vq.x / .6)); vec3 bal = vec3(.17, .15, .13) * (.6 + us); c = mix(mix(bal, vec3(.24, .22, .2), b), c, a); a = 1. - smoothstep(1.7, 2., abs(vq.y)); }
  }
  diffuseColor = vec4(c * (.75 + .4 * us), a * (vg < 1.5 ? .55 + .5 * us : 1.));`);
  };
  return m;
}

export class Marquages {
  constructor(D) {
    this.D = D; this.t = new Map(); const q = 1 / D.q;
    const ajouter = (x, z, v) => { const k = Math.floor((z - D.z0) / D.tuile) * 1000 + Math.floor((x - D.x0) / D.tuile); (this.t.get(k) ?? this.t.set(k, []).get(k)).push(v); };
    for (const [nom, genre, large] of [['marquage', 0, .07], ['rail', 2, 2.1]]) {
      const L = D.lignes[nom]; let o = 0;
      for (let r = 0; r < L.n.length; r++) {
        let s = 0;
        for (let k = o; k < o + L.n[r] - 1; k++) {
          const ax = L.x[k] * q, az = L.z[k] * q, bx = L.x[k + 1] * q, bz = L.z[k + 1] * q, l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 7));
          for (let i = 0; i < n; i++) ajouter(ax + (bx - ax) * (i + .5) / n, az + (bz - az) * (i + .5) / n, [ax + (bx - ax) * i / n, az + (bz - az) * i / n, ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n, genre ? genre + L.l[r] : 0, large, s + l * i / n, s + l * (i + 1) / n]);
          s += l;
        }
        o += L.n[r];
      }
    }
    const P = D.passages;
    for (let i = 0; i < P.x.length; i++) {
      const x = P.x[i] * q, z = P.z[i] * q, a = P.a[i] / 10 * Math.PI / 180, w = P.l[i] / 20 - .3, nx = -Math.sin(a), nz = Math.cos(a);
      for (const f of [-1, 1]) ajouter(x, z, [f < 0 ? x - nx * w : x, f < 0 ? z - nz * w : z, f < 0 ? x : x + nx * w, f < 0 ? z : z + nz * w, 1, 1.5, f < 0 ? 0 : Math.round(w), f < 0 ? Math.round(w) : Math.round(w) * 2]);
    }
  }

  geometrie(cle) {
    const L = this.t.get(cle); if (!L) return null;
    const p = [], u = [], g = [], no = [], idx = [], D = this.D, y = (x, z) => (D.distance(x, z, 3) > -6 ? Math.max(D.sol(x, z), D.tablier(x, z)) : D.sol(x, z)) + .03;
    for (const [ax, az, bx, bz, genre, w, s0, s1] of L) {
      const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * w, nz = (bx - ax) / l * w, k = p.length / 3;
      for (const [x, z, a, b] of [[ax + nx, az + nz, s0, w], [ax - nx, az - nz, s0, -w], [bx - nx, bz - nz, s1, -w], [bx + nx, bz + nz, s1, w]]) { p.push(x, y(x, z), z); u.push(a, b); g.push(genre); no.push(0, 1, 0); }
      idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('genre', new THREE.Float32BufferAttribute(g, 1)); G.setIndex(idx);
    return G;
  }
}
