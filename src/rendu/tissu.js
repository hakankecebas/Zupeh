// Écharpe ou cape : petite simulation de tissu (Verlet) accrochée dans le dos.
import * as THREE from 'three';

export class Tissu {
  constructor(corps, o) {
    this.c = corps; this.o = o; const C = o.colonnes, R = o.rangs, n = C * R;
    this.p = new Float32Array(n * 3); this.a = new Float32Array(n * 3); this.t = 0;
    const g = new THREE.PlaneGeometry(1, 1, C - 1, R - 1); this.maille = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: o.couleur, side: THREE.DoubleSide, roughness: o.rugosite ?? .6 })); this.maille.frustumCulled = false; this.maille.castShadow = true;
    this.recaler();
  }
  attache(i, v) { const o = this.o, A = o.ancrage, u = o.colonnes > 1 ? i / (o.colonnes - 1) - .5 : 0; return v.set(A[0] + u * o.haut, A[1], A[2] + Math.abs(u) * .03).applyMatrix4(this.c.os.torse.matrixWorld); }
  recaler() { const v = new THREE.Vector3(), { colonnes: C, rangs: R, long } = this.o; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { this.attache(i, v); v.y -= j * long / (R - 1); v.toArray(this.p, (j * C + i) * 3); v.toArray(this.a, (j * C + i) * 3); } }
  actualiser(dt, vit) {
    dt = Math.min(dt, 1 / 30); this.t += dt; const { colonnes: C, rangs: R, long, haut, bas } = this.o, { p, a } = this, v = new THREE.Vector3(), T = this.c.os.torse.matrixWorld, dos = new THREE.Vector3(0, 0, -1).transformDirection(T), ori = new THREE.Vector3(0, 0, -.1).applyMatrix4(T);
    this.attache(0, v); if (Math.hypot(v.x - p[0], v.y - p[1], v.z - p[2]) > 4) this.recaler();
    const pasV = long / (R - 1), e = vit.length();
    for (let k = C; k < C * R; k++) {
      const q = k * 3, j = k / C | 0, w = Math.sin(this.t * (5 + e * .35) + j * .9 + (k % C) * .5) * (1.2 + e * .5);
      const F = [-vit.x * 3.2 + dos.x * w, -9.8 - vit.y * 3.2 + w * .3, -vit.z * 3.2 + dos.z * w];
      for (let c = 0; c < 3; c++) { const x = p[q + c]; let d = (x - a[q + c]) * .94; d = Math.max(-1, Math.min(1, d)); a[q + c] = x; p[q + c] = x + d + F[c] * dt * dt; }
    }
    const lien = (i, j, L) => { i *= 3; j *= 3; const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.hypot(dx, dy, dz) || 1e-6, s = (l - L) / l, m = i < C * 3 ? 0 : .5, n = m ? .5 : 1; p[i] += dx * s * m; p[i + 1] += dy * s * m; p[i + 2] += dz * s * m; p[j] -= dx * s * n; p[j + 1] -= dy * s * n; p[j + 2] -= dz * s * n; };
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < C; i++) this.attache(i, v).toArray(p, i * 3);
      for (let j = 1; j < R; j++) for (let i = 0; i < C; i++) { lien((j - 1) * C + i, j * C + i, pasV); if (i) lien(j * C + i - 1, j * C + i, (haut + (bas - haut) * j / (R - 1)) / (C - 1)); }
      for (let k = C; k < C * R; k++) { const q = k * 3, d = (p[q] - ori.x) * dos.x + (p[q + 1] - ori.y) * dos.y + (p[q + 2] - ori.z) * dos.z; if (d < 0) { p[q] -= dos.x * d; p[q + 1] -= dos.y * d; p[q + 2] -= dos.z * d; } }
    }
    this.maille.geometry.attributes.position.array.set(p); this.maille.geometry.attributes.position.needsUpdate = true; this.maille.geometry.computeVertexNormals();
  }
}
