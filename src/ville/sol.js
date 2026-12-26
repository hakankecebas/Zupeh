// Relief, eau, quais, ponts et marquages.
import * as THREE from 'three';
import { TYPE, STYLE } from './batisseur.js';

const QUAI = [196, 186, 165], BETON = [188, 184, 176];

export function tuileSol(D, i, j, pasX = 1) {
  const n = D.tuile / D.pas / pasX, x0 = D.x0 + i * D.tuile, z0 = D.z0 + j * D.tuile, p = [], no = [], idx = [], e = D.pas * pasX;
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
    const x = x0 + a * e, z = z0 + b * e, h = (u, v) => D.sol(u, v);
    p.push(x, h(x, z), z);
    const nx = h(x - 8, z) - h(x + 8, z), nz = h(x, z - 8) - h(x, z + 8), l = Math.hypot(nx, 16, nz); no.push(nx / l, 16 / l, nz / l);
    if (a < n && b < n) { const k = b * (n + 1) + a; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// Répartit quais et ponts dans les tuiles : renvoie Map(tuile → [fonctions de construction]).
export function ouvrages(D) {
  const taches = new Map(), q = 1 / D.q;
  const ajouter = (x, z, f) => { const k = Math.floor((z - D.z0) / D.tuile) * 1000 + Math.floor((x - D.x0) / D.tuile); (taches.get(k) ?? taches.set(k, []).get(k)).push(f); };
  let o = 0;
  const E = D.lignes.eau;
  D.lacs = [];
  for (let r = 0; r < E.n.length; r++) {
    const n = E.n[r], y = E.y[r] / 20; let cx = 0, cz = 0, R = 0;
    if (y > 0) { for (let k = 0; k < n; k++) { cx += E.x[o + k] * q / n; cz += E.z[o + k] * q / n; } for (let k = 0; k < n; k++) R = Math.max(R, Math.hypot(E.x[o + k] * q - cx, E.z[o + k] * q - cz)); D.lacs.push({ x: cx, z: cz, r: R + 2, y, debut: o, n }); }
    for (let k = 0; k < n - 1; k++) {
      let ax = E.x[o + k] * q, az = E.z[o + k] * q, bx = E.x[o + k + 1] * q, bz = E.z[o + k + 1] * q; const L = Math.hypot(bx - ax, bz - az); if (L < .1) continue;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, ux = (bz - az) / L, uz = -(bx - ax) / L;
      if (!D.dedans(mx, mz, 4)) continue;
      if (D.distance(mx + ux * 2, mz + uz * 2, 3) < D.distance(mx - ux * 2, mz - uz * 2, 3)) [ax, az, bx, bz] = [bx, bz, ax, az];
      const m = Math.ceil(L / 8);
      for (let s = 0; s < m; s++) {
        const p = [ax + (bx - ax) * s / m, az + (bz - az) * s / m], f = [ax + (bx - ax) * (s + 1) / m, az + (bz - az) * (s + 1) / m];
        ajouter((p[0] + f[0]) / 2, (p[1] + f[1]) / 2, B => {
          const d = [(f[1] - p[1]), -(f[0] - p[0])], l = Math.hypot(...d), e = y > 0 ? .7 : 1.4, a = [p[0] + d[0] / l * .3, p[1] + d[1] / l * .3], b = [f[0] + d[0] / l * .3, f[1] + d[1] / l * .3];
          const ya = D.sol(...p) + .05, yb = D.sol(...f) + .05;
          B.mur(a[0], a[1], b[0], b[1], y - 1.5, y - 1.5, ya, yb, { coul: QUAI, style: 6 });
          const ia = [a[0] - d[0] / l * e, a[1] - d[1] / l * e], ib = [b[0] - d[0] / l * e, b[1] - d[1] / l * e];   // couronnement
          B.quad([a[0], ya, a[1]], [ia[0], ya, ia[1]], [ib[0], yb, ib[1]], [b[0], yb, b[1]], [0, 1, 0], [[0, 0], [0, .2], [1, .2], [1, 0]], QUAI);
        });
      }
    }
    o += n;
  }
  // tabliers
  const T = D.pontTriangles;
  for (let t = 0; t < T.x.length; t += 3) {
    const P = k => [T.x[t + k] * q, T.z[t + k] * q], a = P(0), b = P(1), c = P(2);
    ajouter((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, B => {
      const s = B.nb, y = p => D.tablier(...p);
      for (const p of [a, b, c]) B.sommet(p[0], y(p), p[1], 0, 1, 0, 0, 0, [104, 104, 106], 0, 6, TYPE.route, 1);
      for (const p of [a, c, b]) B.sommet(p[0], y(p) - 1.3, p[1], 0, -1, 0, 0, 0, BETON, 0, STYLE.moderne, TYPE.uni, 1);
      B.i.push(s, s + 1, s + 2, s + 3, s + 4, s + 5);
    });
  }
  o = 0;
  const C = D.lignes.pont;
  for (let r = 0; r < C.n.length; r++) {
    const n = C.n[r]; let depuis = 20;
    for (let k = 0; k < n - 1; k++) {
      const a = [C.x[o + k] * q, C.z[o + k] * q], b = [C.x[o + k + 1] * q, C.z[o + k + 1] * q], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < .1) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, eau = D.distance(...m, 3);
      const route = D.distance(m[0] - nx * 1.5, m[1] - nz * 1.5, 0);
      const pile = eau > 14 && (depuis += L) > 32; if (pile) depuis = 0;
      ajouter(...m, B => {
        const ya = D.tablier(...a), yb = D.tablier(...b);
        B.mur(a[0], a[1], b[0], b[1], ya - 1.3, yb - 1.3, ya, yb, { coul: BETON, style: 6 });
        if (eau > -1) {   // parapet
          const t = .22, h = 1.02, ia = [a[0] - nx * t, a[1] - nz * t], ib = [b[0] - nx * t, b[1] - nz * t], o_ = { coul: QUAI, style: 6 };
          B.mur(a[0], a[1], b[0], b[1], ya, yb, ya + h, yb + h, o_); B.mur(ib[0], ib[1], ia[0], ia[1], yb, ya, yb + h, ya + h, o_);
          B.quad([a[0], ya + h, a[1]], [ia[0], ya + h, ia[1]], [ib[0], yb + h, ib[1]], [b[0], yb + h, b[1]], [0, 1, 0], [[0, 0], [0, .1], [1, .1], [1, 0]], QUAI);
        }
        if (pile) B.boite(m[0] - nx * 2.6, m[1] - nz * 2.6, 1.6, 2.4, Math.atan2(b[1] - a[1], b[0] - a[0]), -3, ya - 1.2, { coul: QUAI, dessus: false });
      });
    }
    o += n;
  }
  return taches;
}

export function eau(D, materiau) {
  const g = new THREE.Group(), cote = 2 * Math.max(D.largeur, D.hauteur);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(cote, cote, 24, 24).rotateX(-Math.PI / 2), materiau);
  p.position.set(D.x0 + D.largeur / 2, 0, D.z0 + D.hauteur / 2); g.add(p);
  for (const l of D.lacs) {
    const f = []; for (let k = 0; k < l.n - 1; k++) f.push(new THREE.Vector2(D.lignes.eau.x[l.debut + k] / D.q, -D.lignes.eau.z[l.debut + k] / D.q));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(f)).rotateX(-Math.PI / 2), materiau); m.position.y = l.y; g.add(m);
  }
  g.traverse(m => { m.receiveShadow = true; });
  return g;
}
