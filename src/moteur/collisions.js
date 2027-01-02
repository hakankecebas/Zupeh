// Moteur de collisions maison : le monde est un ensemble de triangles (les mêmes que ceux affichés)
// rangés dans des grilles par tuile, plus le relief et l'eau. Capsule contre triangles, et lancers de rayon.
const CASE = 8;

export class GrilleTriangles {
  // Grille ajustée à la boîte englobante (certains bâtiments débordent largement de leur tuile).
  static pour(p, idx) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
    if (!p.length) x0 = z0 = x1 = z1 = 0;
    return new GrilleTriangles(x0 - 1, z0 - 1, Math.max(x1 - x0, z1 - z0) + 2, new Float32Array(p), new Uint32Array(idx));
  }

  // positions : Float32Array (x,y,z), index : tableau d'indices
  constructor(x0, z0, taille, positions, index) {
    this.x0 = x0; this.z0 = z0; this.n = Math.ceil(taille / CASE); this.p = positions; this.i = index;
    const nt = index.length / 3, n = this.n, compte = new Uint32Array(n * n + 1), borne = (v, o) => Math.min(n - 1, Math.max(0, ((v - o) / CASE) | 0));
    const B = this.bornes = new Float32Array(nt * 2), cases = new Int16Array(nt * 4);
    for (let t = 0; t < nt; t++) {
      const a = index[t * 3] * 3, b = index[t * 3 + 1] * 3, c = index[t * 3 + 2] * 3, p = positions;
      cases[t * 4] = borne(Math.min(p[a], p[b], p[c]) - .05, x0); cases[t * 4 + 1] = borne(Math.max(p[a], p[b], p[c]) + .05, x0);
      cases[t * 4 + 2] = borne(Math.min(p[a + 2], p[b + 2], p[c + 2]) - .05, z0); cases[t * 4 + 3] = borne(Math.max(p[a + 2], p[b + 2], p[c + 2]) + .05, z0);
      B[t * 2] = Math.min(p[a + 1], p[b + 1], p[c + 1]); B[t * 2 + 1] = Math.max(p[a + 1], p[b + 1], p[c + 1]);
      for (let j = cases[t * 4 + 2]; j <= cases[t * 4 + 3]; j++) for (let i = cases[t * 4]; i <= cases[t * 4 + 1]; i++) compte[j * n + i + 1]++;
    }
    for (let k = 0; k < n * n; k++) compte[k + 1] += compte[k];
    this.debut = compte; this.liste = new Uint32Array(compte[n * n]);
    const pos = compte.slice();
    for (let t = 0; t < nt; t++) for (let j = cases[t * 4 + 2]; j <= cases[t * 4 + 3]; j++) for (let i = cases[t * 4]; i <= cases[t * 4 + 1]; i++) this.liste[pos[j * n + i]++] = t;
    this.vu = new Uint32Array(nt); this.passe = 0;
  }
}

const cp = [0, 0, 0];
// Point du triangle le plus proche de P (Ericson, Real-Time Collision Detection).
function plusProche(p, a, b, c, x, y, z) {
  const ax = p[a], ay = p[a + 1], az = p[a + 2], abx = p[b] - ax, aby = p[b + 1] - ay, abz = p[b + 2] - az, acx = p[c] - ax, acy = p[c + 1] - ay, acz = p[c + 2] - az;
  const apx = x - ax, apy = y - ay, apz = z - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  const sur = (u, v) => { cp[0] = ax + abx * u + acx * v; cp[1] = ay + aby * u + acy * v; cp[2] = az + abz * u + acz * v; };
  if (d1 <= 0 && d2 <= 0) return sur(0, 0);
  const bpx = x - p[b], bpy = y - p[b + 1], bpz = z - p[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return sur(1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return sur(d1 / (d1 - d3), 0);
  const cx = x - p[c], cy = y - p[c + 1], cz = z - p[c + 2], d5 = abx * cx + aby * cy + abz * cz, d6 = acx * cx + acy * cy + acz * cz;
  if (d6 >= 0 && d5 <= d6) return sur(0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return sur(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return sur(1 - w, w); }
  const k = 1 / (va + vb + vc); sur(vb * k, vc * k);
}

export class Collisions {
  constructor(donnees) { this.D = donnees; this.grilles = new Map(); this.mobiles = []; }   // mobiles : boîtes {x,z,y0,y1,lx,lz,c,s,vx,vz}

  cle(x, z) { return Math.floor((z - this.D.z0) / 256) * 1000 + Math.floor((x - this.D.x0) / 256); }

  // Appelle f(grille, triangle) pour les triangles dont la case touche la zone.
  autour(x0, z0, x1, z1, y0, y1, f) {
    // les bâtiments débordent un peu de leur tuile : on regarde les tuiles voisines
    const D = this.D, a = Math.floor((x0 - 200 - D.x0) / 256), b = Math.floor((x1 + 200 - D.x0) / 256), c = Math.floor((z0 - 200 - D.z0) / 256), d = Math.floor((z1 + 200 - D.z0) / 256);
    for (let v = c; v <= d; v++) for (let u = a; u <= b; u++) {
      const g = this.grilles.get(v * 1000 + u); if (!g) continue;
      const i0 = Math.floor((x0 - g.x0) / CASE), i1 = Math.floor((x1 - g.x0) / CASE), j0 = Math.floor((z0 - g.z0) / CASE), j1 = Math.floor((z1 - g.z0) / CASE);
      if (i1 < 0 || j1 < 0 || i0 >= g.n || j0 >= g.n) continue;
      const passe = ++g.passe;
      for (let j = Math.max(0, j0); j <= Math.min(g.n - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(g.n - 1, i1); i++) {
        const k = j * g.n + i;
        for (let q = g.debut[k]; q < g.debut[k + 1]; q++) {
          const t = g.liste[q];
          if (g.vu[t] === passe || g.bornes[t * 2] > y1 || g.bornes[t * 2 + 1] < y0) continue;
          g.vu[t] = passe; f(g, t);
        }
      }
    }
  }

  // Repousse une capsule verticale hors des solides. corps : {p, v, rayon, taille}. Remplit corps.sol / corps.mur.
  resoudre(corps) {
    const { p, v, rayon: R, taille: H } = corps, haut = [R, H / 2, H - R];
    corps.sol = null; corps.mur = null; corps.eau = false;
    for (let it = 0; it < 3; it++) {
      let touche = false;
      this.autour(p.x - R, p.z - R, p.x + R, p.z + R, p.y, p.y + H, (g, t) => {
        const a = g.i[t * 3] * 3, b = g.i[t * 3 + 1] * 3, c = g.i[t * 3 + 2] * 3;
        for (const h of haut) {
          const cx = p.x, cy = p.y + h, cz = p.z;
          plusProche(g.p, a, b, c, cx, cy, cz);
          const dx = cx - cp[0], dy = cy - cp[1], dz = cz - cp[2], d2 = dx * dx + dy * dy + dz * dz;
          if (!(d2 < R * R && d2 > 1e-9)) continue;     // écarte aussi les triangles dégénérés (NaN)
          const d = Math.sqrt(d2), e = R - d; this.contact(corps, dx / d, dy / d, dz / d, e); touche = true;
        }
      });
      if (!touche) break;
    }
    for (const m of this.mobiles) this.boite(corps, m);
    // relief et eau
    const D = this.D, prof = D.distance(p.x, p.z, 3);
    if (prof < 0 || p.y > D.sol(p.x, p.z) - .6 && prof < .3) {
      const y = D.sol(p.x, p.z);
      if (p.y < y) {
        if (y - p.y > 1.5 && corps.precedent && D.distance(corps.precedent.x, corps.precedent.z, 3) > 0) { p.x = corps.precedent.x; p.z = corps.precedent.z; }   // sous la rive : mur de quai
        else { p.y = y; const e = 1.5, nx = (D.sol(p.x - e, p.z) - D.sol(p.x + e, p.z)) / (2 * e), nz = (D.sol(p.x, p.z - e) - D.sol(p.x, p.z + e)) / (2 * e), l = Math.hypot(nx, 1, nz); if (v.y < 0) v.y = 0; corps.sol = { x: nx / l, y: 1 / l, z: nz / l }; }
      }
    } else {
      const niveau = this.niveauEau(p.x, p.z) - .9;
      if (p.y < niveau) { p.y = niveau; if (v.y < 0) v.y = 0; corps.sol = { x: 0, y: 1, z: 0 }; corps.eau = true; }
    }
    corps.precedent = { x: p.x, z: p.z };
    const m = 6; p.x = Math.min(D.x0 + D.largeur - m, Math.max(D.x0 + m, p.x)); p.z = Math.min(D.z0 + D.hauteur - m, Math.max(D.z0 + m, p.z));
  }

  contact(corps, nx, ny, nz, e) {
    const { p, v } = corps;
    p.x += nx * e; p.y += ny * e; p.z += nz * e;
    const vn = v.x * nx + v.y * ny + v.z * nz;
    if (vn < 0) { v.x -= vn * nx; v.y -= vn * ny; v.z -= vn * nz; corps.choc = Math.max(corps.choc ?? 0, -vn); }
    if (ny > .5) { if (!corps.sol || ny > corps.sol.y) corps.sol = { x: nx, y: ny, z: nz }; }
    else if (Math.abs(ny) < .35) corps.mur = { x: nx, y: 0, z: nz };
  }

  boite(corps, m) {
    const { p, rayon: R, taille: H } = corps;
    if (p.y > m.y1 || p.y + H < m.y0) return;
    const dx = p.x - m.x, dz = p.z - m.z;
    if (Math.hypot(dx, dz) > m.lx + m.lz + R) return;
    const u = dx * m.c + dz * m.s, w = -dx * m.s + dz * m.c, ex = m.lx + R - Math.abs(u), ez = m.lz + R - Math.abs(w);
    if (ex <= 0 || ez <= 0) return;
    if (m.y1 - p.y < .45 && corps.v.y <= 0) { p.y = m.y1; corps.v.y = 0; corps.sol = { x: 0, y: 1, z: 0 }; return; }
    const sx = Math.sign(u) || 1, sz = Math.sign(w) || 1;
    if (ex < ez) this.contact(corps, m.c * sx, 0, m.s * sx, ex); else this.contact(corps, -m.s * sz, 0, m.c * sz, ez);
  }

  niveauEau(x, z) { for (const l of this.lacs ?? []) if (Math.hypot(x - l.x, z - l.z) < l.r) return l.y; return 0; }

  // Déplacement découpé en petits pas : aucune traversée de mur, même à 60 m/s.
  avancer(corps, dt) {
    const v = corps.v, n = Math.min(24, Math.max(1, Math.ceil(Math.hypot(v.x, v.y, v.z) * dt / .22))), h = dt / n;
    corps.choc = 0; let sol = null, mur = null;
    for (let i = 0; i < n; i++) {
      corps.p.x += v.x * h; corps.p.y += v.y * h; corps.p.z += v.z * h;
      this.resoudre(corps); sol = corps.sol ?? sol; mur = corps.mur ?? mur;
    }
    corps.sol = corps.sol ?? (v.y <= .1 ? sol : null); corps.mur = corps.mur ?? mur;
  }

  // Rayon : renvoie {t, x, y, z, nx, ny, nz, type} ou null. o et d : {x,y,z}, d normalisé.
  rayon(o, d, max, relief = true) {
    let t = max, hit = null;
    if (relief) {
      let avant = 0;
      for (let s = 0; s <= max; s += Math.max(.6, Math.min(6, avant * .5 + .6))) {
        const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (!this.D.dedans(x, z)) break;
        const eau = this.D.distance(x, z, 3) > 0, sol = eau ? this.niveauEau(x, z) : this.D.sol(x, z);
        avant = y - sol; if (avant < 0) { t = s; hit = { t, x, y: sol, z, nx: 0, ny: 1, nz: 0, type: eau ? 'eau' : 'sol' }; break; }
      }
    }
    // parcours par tronçons de 8 m : on s'arrête au premier tronçon touché
    for (let s = 0; s < t; s += CASE) {
      const e = Math.min(t, s + CASE), ax = o.x + d.x * s, az = o.z + d.z * s, bx = o.x + d.x * e, bz = o.z + d.z * e, ay = o.y + d.y * s, by = o.y + d.y * e;
      let mieux = t + 1e-6, G = null, T = 0;
      this.autour(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), Math.min(ay, by), Math.max(ay, by), (g, k) => {
        const p = g.p, a = g.i[k * 3] * 3, b = g.i[k * 3 + 1] * 3, c = g.i[k * 3 + 2] * 3;
        const e1x = p[b] - p[a], e1y = p[b + 1] - p[a + 1], e1z = p[b + 2] - p[a + 2], e2x = p[c] - p[a], e2y = p[c + 1] - p[a + 1], e2z = p[c + 2] - p[a + 2];
        const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-9) return;
        const i = 1 / det, tx = o.x - p[a], ty = o.y - p[a + 1], tz = o.z - p[a + 2], u = (tx * px + ty * py + tz * pz) * i; if (u < 0 || u > 1) return;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (d.x * qx + d.y * qy + d.z * qz) * i; if (w < 0 || u + w > 1) return;
        const r = (e2x * qx + e2y * qy + e2z * qz) * i;
        if (r > 1e-4 && r < mieux) { mieux = r; G = g; T = k; }
      });
      if (G && mieux <= t) {
        const p = G.p, a = G.i[T * 3] * 3, b = G.i[T * 3 + 1] * 3, c = G.i[T * 3 + 2] * 3;
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) * (nx * d.x + ny * d.y + nz * d.z > 0 ? -1 : 1);
        return { t: mieux, x: o.x + d.x * mieux, y: o.y + d.y * mieux, z: o.z + d.z * mieux, nx: nx / l, ny: ny / l, nz: nz / l, type: 'bati' };
      }
    }
    return hit;
  }

  // Altitude du premier appui sous un point.
  appui(x, z, y = 400) { const r = this.rayon({ x, y, z }, { x: 0, y: -1, z: 0 }, y + 5); return r ? r.y : 0; }
}
