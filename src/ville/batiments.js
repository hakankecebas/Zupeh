// Construit le maillage d'un bâtiment réel : murs, corniches, acrotères, toit, cheminées.
import { Batisseur, STYLE, TYPE, TRAVEE } from './batisseur.js';

const PIERRE = [214, 204, 184];

export function poserBatiment(B, D, b, detail, releve) {
  const { x: X, z: Z } = D.contours, A = D.t.aretes, haut = b.base + b.h, bas = b.hMin ? b.base + b.hMin : b.bas;
  const hEtage = (b.h - b.hMin) / b.etages, ancien = b.style <= 2, plat = b.plat, base = b.base + b.hMin;
  const acrotere = plat && detail && b.h > 5 && !b.hMin ? .7 : 0;
  const relevee = releve?.teinte(b.contour), coul = relevee ?? b.facade, pierre = relevee?.map((v, i) => (v + PIERRE[i]) / 2) ?? PIERRE;
  const o = { coul, graine: b.graine, style: b.style, base, hEtage, etages: b.etages };
  let k = b.contour;
  for (let r = 0; r < b.nbAnneaux; r++) {
    const n = D.t.anneaux[b.anneau + r];
    for (let i = 0; i < n; i++) {
      const e = A[k + i];
      if (e === 2) continue;                       // mur entièrement caché par le voisin
      const p = k + i, q = k + (i + 1) % n;
      const ax = X[p] / D.q, az = Z[p] / D.q, bx = X[q] / D.q, bz = Z[q] / D.q, L = Math.hypot(bx - ax, bz - az);
      if (L < .05) continue;
      const vitre = b.style === STYLE.bureau, uni = e === 1 || (L < 1.5 && !vitre);
      B.mur(ax, az, bx, bz, bas, bas, haut + acrotere, haut + acrotere, {
        ...o, plan: releve?.mur(p), pied: b.base, type: uni ? TYPE.uni : TYPE.facade, travees: vitre ? Math.max(.34, Math.round(L / TRAVEE[4] * 3) / 3) : undefined,
      });
      const nx = (bz - az) / L, nz = -(bx - ax) / L;
      for (const [d, f, y, t] of detail && releve?.balcons(p) || []) balcon(B, [bx + (ax - bx) * d / L, bz + (az - bz) * d / L], [bx + (ax - bx) * f / L, bz + (az - bz) * f / L], nx * t, nz * t, b.base + y, coul, pierre, ancien, b.graine);
      if (acrotere) {                               // muret de toit-terrasse, avec son épaisseur
        const t = .28, y = haut + acrotere, ia = [ax - nx * t, az - nz * t], ib = [bx - nx * t, bz - nz * t];
        B.quad([ax, y, az], [ia[0], y, ia[1]], [ib[0], y, ib[1]], [bx, y, bz], [0, 1, 0], [[0, 0], [0, .1], [1, .1], [1, 0]], pierre, b.graine);
        B.mur(ib[0], ib[1], ia[0], ia[1], haut, haut, y, y, { coul, graine: b.graine, style: 6 });
      } else if (!plat && detail && e === 0 && L > 1.2) {   // corniche / avant-toit
        const t = ancien ? .45 : .35, y1 = haut + .02, y0 = haut - (ancien ? .42 : .16);
        const oa = [ax + nx * t, az + nz * t], ob = [bx + nx * t, bz + nz * t], c = ancien ? pierre : relevee ? pierre.map(v => v * .8) : [150, 120, 95];
        B.mur(oa[0], oa[1], ob[0], ob[1], y0, y0, y1, y1, { coul: c, style: 6 });
        B.quad([bx, y0, bz], [ax, y0, az], [oa[0], y0, oa[1]], [ob[0], y0, ob[1]], [0, -1, 0], [[0, 0], [1, 0], [1, .1], [0, .1]], c);
        B.quad([ob[0], y1, ob[1]], [oa[0], y1, oa[1]], [ax, y1 + .12, az], [bx, y1 + .12, bz], [nx * .26, .96, nz * .26], [[0, 0], [1, 0], [1, .1], [0, .1]], b.toit, b.graine, 6, TYPE.tuile);
      }
    }
    k += n;
  }
  // toit
  const { x: RX, z: RZ, y: RY } = D.toitS, T = D.t.toitT, type = plat ? (b.style === STYLE.bureau ? TYPE.zinc : TYPE.terrasse) : TYPE.tuile;
  for (let t = b.rt; t < b.rt + b.nt; t++) {
    const P = j => { const v = b.rs + T[t * 3 + j]; return [RX[v] / D.q, haut + RY[v] / 20, RZ[v] / D.q]; };
    const a = P(0), c = P(1), d = P(2);
    if (plat) {
      const s = B.nb;
      for (const p of [a, c, d]) B.sommet(p[0], p[1], p[2], 0, 1, 0, 0, 0, b.toit, b.graine, 6, type, 1);
      B.i.push(s, s + 1, s + 2);
    } else B.tri(a, c, d, b.toit, b.graine, 6, type);
  }
  if (!plat && detail && ancien && b.ns) cheminees(B, D, b, haut);
}

// Balcon de D à F le long du mur : dalle et garde-corps, en fer forgé en ville ancienne, plein ailleurs.
function balcon(B, d, f, x, z, y, coul, pierre, ancien, graine) {
  const D = [d[0] + x, d[1] + z], F = [f[0] + x, f[1] + z], P = (p, h) => [p[0], h, p[1]], c = ancien ? pierre : coul.map(v => v * .92), uv = [[0, 0], [1, 0], [1, .3], [0, .3]];
  B.quad(P(d, y), P(D, y), P(F, y), P(f, y), [0, 1, 0], uv, c); B.quad(P(f, y - .18), P(F, y - .18), P(D, y - .18), P(d, y - .18), [0, -1, 0], uv, c.map(v => v * .8));
  const g = ancien ? { coul: [22, 23, 25], type: TYPE.grille } : { coul: graine % 3 ? c : [96, 110, 116], style: 3 };
  const bas = g.coul === c ? y - .18 : y;      // garde-corps plein : d'un seul tenant avec la dalle
  for (const [a, b] of [[f, F], [F, D], [D, d]]) { if (bas === y) B.mur(...a, ...b, y - .18, y - .18, y, y, { coul: c, style: 6 }); B.mur(...a, ...b, bas, bas, y + 1, y + 1, g); B.mur(...b, ...a, y, y, y + 1, y + 1, g); }
}

// Souches de cheminées sur les points hauts du toit, typiques des immeubles lyonnais.
function cheminees(B, D, b, haut) {
  const { x: RX, z: RZ, y: RY } = D.toitS, pics = [];
  for (let v = b.rs; v < b.rs + b.ns; v++) if (RY[v] > 24) pics.push(v);
  const n = Math.min(3, pics.length);
  for (let i = 0; i < n; i++) {
    const v = pics[(b.graine + i * 7) % pics.length], x = RX[v] / D.q, z = RZ[v] / D.q, y = haut + RY[v] / 20;
    const p0 = b.contour, a = Math.atan2(D.contours.z[p0 + 1] - D.contours.z[p0], D.contours.x[p0 + 1] - D.contours.x[p0]);
    B.boite(x, z, .95, .3, a, y - .8, y + 1.1, { coul: [186, 150, 122], coulToit: [120, 90, 75], graine: b.graine });
    for (const d of [-.55, 0, .55]) B.boite(x + Math.cos(a) * d, z + Math.sin(a) * d, .12, .12, a, y + 1.1, y + 1.55, { coul: [176, 92, 60], coulToit: [40, 34, 30] });
  }
}
