// Accumule des surfaces texturées dans un seul maillage. Sert aux bâtiments, monuments, quais et ponts.
// Chaque sommet porte : position, normale, uv (travées, étages), teinte + graine, et (couche, type, étages, _).
import * as THREE from 'three';

export const STYLE = { vieux: 0, presquile: 1, canut: 2, moderne: 3, bureau: 4, industrie: 5, monument: 6, maison: 7 };
export const TYPE = { facade: 0, uni: 1, tuile: 2, terrasse: 3, zinc: 4, metal: 5, or: 6, route: 7, haie: 8, grille: 9 };
export const TRAVEE = [2.6, 2.7, 2.5, 3.2, 3, 5, 5, 3.4];

export const teinte = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

export class Batisseur {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.s = []; this.i = []; this.nb = 0; this.plans = []; }

  sommet(x, y, z, nx, ny, nz, u, v, c, graine, style, type, etages) {
    this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.uv.push(u, v);
    this.c.push(c[0], c[1], c[2], graine); this.s.push(style, type, etages, 0);
    return this.nb++;
  }

  // Quadrilatère a b c d, anti-horaire vu de l'extérieur. uv : [[u,v] x 4]
  quad(a, b, c, d, n, uv, coul, graine = 0, style = 6, type = TYPE.uni, etages = 1) {
    const k = this.nb;
    [a, b, c, d].forEach((p, i) => this.sommet(p[0], p[1], p[2], n[0], n[1], n[2], uv[i][0], uv[i][1], coul, graine, style, type, etages));
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  tri(a, b, c, coul, graine = 0, style = 6, type = TYPE.uni) {
    const n = normale(a, b, c), k = this.nb;
    for (const p of [a, b, c]) this.sommet(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, coul, graine, style, type, 1);
    this.i.push(k, k + 1, k + 2);
  }

  // Mur vertical de A vers B, extérieur à droite de la marche (contours anti-horaires dans le plan x,z).
  mur(ax, az, bx, bz, y0a, y0b, y1a, y1b, o = {}) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L < .01) return;
    const n = [dz / L, 0, -dx / L];
    const { coul = [210, 200, 180], graine = 0, style = 6, type = TYPE.uni, base = y0a, hEtage = 3, etages = 1, plan } = o;
    if (plan) this.plans.push([this.nb, plan, L, y0a - o.pied, y0b - o.pied, y1a - o.pied, y1b - o.pied]);      // sommets dans l'ordre du quadrilatère ci-dessous
    const nb = type === TYPE.facade ? (o.travees ?? Math.max(1, Math.round(L / TRAVEE[style]))) : L / 3;
    const v = y => (y - base) / hEtage;
    this.quad([bx, y0b, bz], [ax, y0a, az], [ax, y1a, az], [bx, y1b, bz], n, [[0, v(y0b)], [nb, v(y0a)], [nb, v(y1a)], [0, v(y1b)]], coul, graine, style, type, etages);
  }

  // Contour fermé extrudé. pts : [[x,z],…] ; le sens est corrigé.
  prisme(pts, y0, y1, o = {}) {
    pts = anti(pts);
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; this.mur(a[0], a[1], b[0], b[1], y0, y0, y1, y1, { base: y0, ...o }); });
    if (o.dessus !== false) this.dalle(pts, y1, { ...o, type: o.typeToit ?? TYPE.terrasse, coul: o.coulToit ?? o.coul });
    return pts;
  }

  dalle(pts, y, o = {}) {
    const f = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []);
    for (const [a, b, c] of f) this.tri([pts[a][0], y, pts[a][1]], ...haut(pts, a, b, c, y), o.coul ?? [150, 150, 145], o.graine ?? 0, o.style ?? 6, o.type ?? TYPE.terrasse);
  }

  // Pointe au-dessus d'un contour (flèche, pyramide, cône).
  pointe(pts, y0, cx, cz, y1, o = {}) {
    pts = anti(pts);
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; this.tri([b[0], y0, b[1]], [a[0], y0, a[1]], [cx, y1, cz], o.coul ?? [180, 95, 60], o.graine ?? 0, 6, o.type ?? TYPE.tuile); });
  }

  // Boîte orientée : centre, demi-tailles, angle (rad) autour de y.
  boite(cx, cz, lx, lz, angle, y0, y1, o = {}) { this.prisme(rect(cx, cz, lx, lz, angle), y0, y1, o); }

  // Toit à deux pans sur un rectangle orienté, faîtage selon lx.
  deuxPans(cx, cz, lx, lz, angle, y0, y1, o = {}) {
    const [a, b, c, d] = rect(cx, cz, lx, lz, angle), e = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], f = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    const P = (q, y) => [q[0], y, q[1]], co = o.coul ?? [175, 95, 65], t = o.type ?? TYPE.tuile;
    const face = (...q) => { for (let i = 1; i < q.length - 1; i++) this.triHaut(q[0], q[i], q[i + 1], co, t); };
    face(P(a, y0), P(b, y0), P(f, y1), P(e, y1)); face(P(c, y0), P(d, y0), P(e, y1), P(f, y1));
    const pi = o.pignon ?? [215, 205, 185];
    this.triVers(P(a, y0), P(d, y0), P(e, y1), [cx, y0, cz], pi); this.triVers(P(b, y0), P(c, y0), P(f, y1), [cx, y0, cz], pi);
  }

  triHaut(a, b, c, coul, type, graine = 0) { normale(a, b, c)[1] > 0 ? this.tri(a, b, c, coul, graine, 6, type) : this.tri(a, c, b, coul, graine, 6, type); }

  // Triangle dont la normale fuit un point intérieur.
  triVers(a, b, c, dedans, coul, type = TYPE.uni) {
    const n = normale(a, b, c), s = n[0] * (a[0] - dedans[0]) + n[1] * (a[1] - dedans[1]) + n[2] * (a[2] - dedans[2]);
    s > 0 ? this.tri(a, b, c, coul, 0, 6, type) : this.tri(a, c, b, coul, 0, 6, type);
  }

  // Surface de révolution : profil [[rayon, y],…] du bas vers le haut.
  tour(cx, cz, profil, cotes = 16, o = {}) {
    for (let k = 0; k < profil.length - 1; k++) {
      const [r0, y0] = profil[k], [r1, y1] = profil[k + 1], L = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / L, nr = (y1 - y0) / L;
      for (let i = 0; i < cotes; i++) {
        const a = i / cotes * Math.PI * 2 + (o.angle ?? 0), b = (i + 1) / cotes * Math.PI * 2 + (o.angle ?? 0), m = (a + b) / 2;
        const p = (t, r, y) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
        const n = [Math.cos(m) * nr, ny, Math.sin(m) * nr], C = o.coul ?? [210, 200, 180];
        this.quad(p(b, r0, y0), p(a, r0, y0), p(a, r1, y1), p(b, r1, y1), n, [[0, y0 / 3], [1, y0 / 3], [1, y1 / 3], [0, y1 / 3]], C, 0, 6, o.type ?? TYPE.uni);
      }
    }
  }

  // Barre à section carrée entre deux points (treillis, haubans).
  barre(a, b, e, o = {}) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize();
    const v = d.clone().cross(u), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => u.clone().multiplyScalar(i * e).addScaledVector(v, j * e));
    for (let k = 0; k < 4; k++) {
      const c = C[k], f = C[(k + 1) % 4], q = (p, w) => [p[0] + w.x, p[1] + w.y, p[2] + w.z], n = c.clone().add(f).normalize();
      this.quad(q(a, c), q(a, f), q(b, f), q(b, c), [n.x, n.y, n.z], [[0, 0], [1, 0], [1, 1], [0, 1]], o.coul ?? [120, 125, 130], 0, 6, o.type ?? TYPE.metal);
    }
  }

  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('teinte', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true));
    g.setAttribute('genre', new THREE.BufferAttribute(new Uint8Array(this.s), 4, false));
    const f = new Float32Array(this.nb * 3);      // façade relevée : mètres depuis la fin du mur, hauteur depuis le pied, place du plan (0 = façade générique)
    for (const [k, plan, L, a0, b0, a1, b1] of this.plans) f.set([0, b0, plan, L, a0, plan, L, a1, plan, 0, b1, plan], k * 3);
    g.setAttribute('plan', new THREE.BufferAttribute(f, 3));
    g.setIndex(new THREE.BufferAttribute(this.nb > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

export function normale(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}
const aire = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
export const anti = p => aire(p) < 0 ? [...p].reverse() : p;
function haut(p, a, b, c, y) {
  const s = (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
  const B = [p[b][0], y, p[b][1]], C = [p[c][0], y, p[c][1]];
  return s < 0 ? [B, C] : [C, B];
}
export function rect(cx, cz, lx, lz, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [[-lx, -lz], [lx, -lz], [lx, lz], [-lx, lz]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
}
export const rond = (cx, cz, r, n = 16, a0 = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos(a0 + i / n * Math.PI * 2) * r, cz + Math.sin(a0 + i / n * Math.PI * 2) * r]);
