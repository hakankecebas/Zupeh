// Murets, clôtures et haies relevés dans les quartiers photographiés. Fabriqués par tools/limites.py.
// Construits avec les bâtiments de leur tuile : ils arrêtent donc le héros comme n'importe quel mur.
import { TYPE } from './batisseur.js';

const GENRE = { mur: 0, cloture: 1, haie: 2 }, EPAISSEUR = [.3, .06, .9];

// Range chaque segment dans sa tuile. Renvoie { taches, panneaux } : fonctions de construction et clôtures pleines pour les collisions, par tuile.
export function limites(D, zones, details) {
  const taches = new Map(), panneaux = new Map(), ranger = (m, k, v) => (m.get(k) ?? m.set(k, []).get(k)).push(v);
  for (const { x, z, cote, limites: L } of zones) {
    const x0 = x - cote / 2, z0 = z - cote / 2;
    for (const [genre, r, v, b, ...p] of L ?? []) {
      const P = []; for (let i = 0; i < p.length; i += 3) { const a = x0 + p[i] / 10, c = z0 + p[i + 1] / 10, sol = D.sol(a, c); P.push({ x: a, z: c, sol, haut: sol + p[i + 2] / 10 }); }
      const e = EPAISSEUR[genre] / 2, C = P.map((q, i) => onglet(P, i, e));
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], c = P[i + 1], mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2;
        if (D.distance(mx, mz, 0) > .5 || D.distance(mx, mz, 3) > -.5) continue;      // jamais en travers d'une rue ni dans l'eau
        const k = Math.floor((mz - D.z0) / D.tuile) * 1000 + Math.floor((mx - D.x0) / D.tuile), bouts = [i === 0, i === P.length - 2];
        if (genre === GENRE.cloture) ranger(panneaux, k, [a, c]);
        ranger(taches, k, B => genre === GENRE.cloture ? grille(B, a, c, [r, v, b], details) : plein(B, a, c, C[i], C[i + 1], bouts, genre, [r, v, b]));
      }
    }
  }
  return { taches, panneaux };
}

// Entre les barreaux, le héros lancé à pleine vitesse passerait : la clôture est donc pleine côté collisions.
export function panneauxPleins(L, p, idx) {
  for (const [a, c] of L ?? []) { const k = p.length / 3; p.push(a.x, a.sol, a.z, c.x, c.sol, c.z, c.x, c.haut, c.z, a.x, a.haut, a.z); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
}

// Décalage des faces au point i, en onglet pour que les segments se raccordent dans les angles.
function onglet(P, i, e) {
  const n = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; };
  const u = n(P[Math.max(0, i - 1)], P[Math.max(1, i)]), v = n(P[Math.min(P.length - 2, i)], P[Math.min(P.length - 1, i + 1)]);
  const s = 1 + u[0] * v[0] + u[1] * v[1], k = e / Math.max(.5, s); return [(u[0] + v[0]) * k, (u[1] + v[1]) * k];
}

// Mur ou haie : deux faces, un dessus, et les bouts.
function plein(B, a, c, da, dc, bouts, genre, coul) {
  const haie = genre === GENRE.haie, type = haie ? TYPE.haie : TYPE.uni, o = { coul, type, style: 6 }, pa = a.sol - .6, pc = c.sol - .6;
  const A = [a.x + da[0], a.z + da[1]], C = [c.x + dc[0], c.z + dc[1]], a2 = [a.x - da[0], a.z - da[1]], c2 = [c.x - dc[0], c.z - dc[1]];
  B.mur(...A, ...C, pa, pc, a.haut, c.haut, o); B.mur(...c2, ...a2, pc, pa, c.haut, a.haut, o);
  if (bouts[0]) B.mur(...a2, ...A, pa, pa, a.haut, a.haut, o); if (bouts[1]) B.mur(...C, ...c2, pc, pc, c.haut, c.haut, o);
  const clair = haie ? coul : coul.map(v => Math.min(255, v * 1.12));      // couvertine
  B.quad([A[0], a.haut, A[1]], [a2[0], a.haut, a2[1]], [c2[0], c.haut, c2[1]], [C[0], c.haut, C[1]], [0, 1, 0], [[0, 0], [0, .1], [1, .1], [1, 0]], clair, 0, 6, type);
}

// Clôture à barreaux : poteaux, deux lisses et barreaux plats, vus des deux côtés.
function grille(B, a, c, coul, details) {
  const L = Math.hypot(c.x - a.x, c.z - a.z), n = Math.max(1, Math.round(L / (details ? .18 : .4))), o = { coul, type: TYPE.metal }, P = t => ({ x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t, bas: a.sol + (c.sol - a.sol) * t, haut: a.haut + (c.haut - a.haut) * t });
  B.barre([a.x, a.sol - .3, a.z], [a.x, a.haut + .05, a.z], .035, o);
  for (const [ya, yc] of [[a.sol + .12, c.sol + .12], [a.haut - .1, c.haut - .1]]) B.barre([a.x, ya, a.z], [c.x, yc, c.z], .02, o);
  const e = .013 / L * (details ? 1 : 2);
  for (let i = 1; i < n; i++) { const p = P(i / n - e), q = P(i / n + e); B.mur(p.x, p.z, q.x, q.z, p.bas + .05, q.bas + .05, p.haut, q.haut, o); B.mur(q.x, q.z, p.x, p.z, q.bas + .05, p.bas + .05, q.haut, p.haut, o); }
}
