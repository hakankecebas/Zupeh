// Monuments modélisés à la main, posés sur leur emprise réelle (contours OSM).
// Les hauteurs viennent des dimensions publiées ; les formes sont simplifiées.
import { TYPE, STYLE, rond, rect, teinte } from '../../ville/batisseur.js';

const PIERRE = teinte('#ddd3bd'), CLAIR = teinte('#ebe5d6'), ACIER = teinte('#8f979c'), TUILE = teinte('#a85f42'), CUIVRE = teinte('#6fa08d'), OR = [255, 190, 80];
const FEN = { type: TYPE.facade, style: STYLE.monument };

export function monuments(D) {
  const R = D.remplaces, L = [], un = n => R[n]?.[0];
  const ajouter = (nom, f) => { const m = un(nom); if (m) L.push({ nom, x: m.x, z: m.z, construire: (B, D) => f(B, m, D) }); };

  ajouter('La Tour Part-Dieu', (B, m) => {          // le Crayon : 165 m
    const c = teinte('#b9805f'), s = m.sol, P = rond(m.x, m.z, 22.3, 40);
    B.prisme(rond(m.x, m.z, 25, 40), s - 2, s + 7, { coul: teinte('#9a6a50'), style: STYLE.bureau, type: TYPE.facade, hEtage: 7, etages: 1, base: s });
    B.prisme(P, s + 7, s + 140, { coul: c, style: STYLE.moderne, type: TYPE.facade, hEtage: 3.3, etages: 40, base: s + 7, graine: 40, travees: 1 });
    B.prisme(rond(m.x, m.z, 22.9, 40), s + 139, s + 142, { coul: c });
    B.pointe(rect(m.x, m.z, 15.4, 15.4, .3), s + 142, m.x, m.z, s + 165, { coul: teinte('#a87357'), type: TYPE.zinc });
  });

  ajouter('Basilique Notre-Dame de Fourvière', (B, m) => {
    const t = ['Tour de la Justice', 'Tour de la Force', 'Tour de la Tempérance', 'Tour de la Prudence'].map(un), s = m.sol;
    const o = [(t[0].x + t[1].x) / 2, (t[0].z + t[1].z) / 2], e = [(t[2].x + t[3].x) / 2, (t[2].z + t[3].z) / 2], a = Math.atan2(e[1] - o[1], e[0] - o[0]), l = Math.hypot(e[0] - o[0], e[1] - o[1]);
    const c = [(o[0] + e[0]) / 2, (o[1] + e[1]) / 2], P = (u, v) => [c[0] + Math.cos(a) * u - Math.sin(a) * v, c[1] + Math.sin(a) * u + Math.cos(a) * v];
    B.prisme(rect(...c, l / 2, 12.4, a), s - 6, s + 27, { ...FEN, coul: CLAIR, base: s, hEtage: 13, etages: 2 });
    for (let i = 0; i < 9; i++) for (const v of [-13.1, 13.1]) B.boite(...P(-l / 2 + 7 + i * (l - 14) / 8, v), .9, .9, a, s - 5, s + 30, { coul: CLAIR });
    B.prisme(rect(...c, l / 2 + .4, 13, a), s + 27, s + 29, { coul: CLAIR });          // mâchicoulis
    for (let i = 0; i < 16; i++) for (const v of [-12.6, 12.6]) B.boite(...P(-l / 2 + 3 + i * (l - 6) / 15, v), .8, .35, a, s + 29, s + 30.8, { coul: CLAIR });
    B.deuxPans(...c, l / 2, 11.5, a, s + 28.5, s + 36, { coul: teinte('#7f8a90'), type: TYPE.zinc, pignon: CLAIR });
    const ab = P(l / 2 + 5, 0); B.prisme(rond(...ab, 11, 14), s - 6, s + 24, { ...FEN, coul: CLAIR, base: s, hEtage: 12, etages: 2, travees: 1 }); B.pointe(rond(...ab, 11.5, 14), s + 24, ...ab, s + 31, { coul: teinte('#7f8a90'), type: TYPE.zinc });
    B.tour(...P(l / 2 + 13, 0), [[1.1, s + 24], [1, s + 27], [.9, s + 29.5], [.45, s + 31.2], [.35, s + 32.2], [0, s + 32.6]], 10, { type: TYPE.or, coul: OR });   // saint Michel
    const f = P(-l / 2 - 4, 0); B.boite(...f, 4.5, 11, a, s - 4, s + 20, { coul: CLAIR }); B.deuxPans(...P(-l / 2 - 4, 0), 4.6, 11.4, a, s + 20, s + 26, { coul: teinte('#7f8a90'), type: TYPE.zinc, pignon: CLAIR });
    for (let i = 0; i < 4; i++) { const p = P(-l / 2 - 10, -6.6 + i * 4.4); B.tour(...p, [[1, s - 3], [.75, s], [.7, s + 10], [1.1, s + 11.4]], 10, { coul: CLAIR }); } B.boite(...P(-l / 2 - 9.5, 0), 2.2, 9, a, s + 11.4, s + 14, { coul: CLAIR });
    t.forEach((q, i) => {                              // les quatre tours crénelées, 48 m
      const r = 4.55, O = rond(q.x, q.z, r, 8, a + Math.PI / 8), h = s + (i < 2 ? 46 : 48) - (s - q.sol);
      B.prisme(O, q.sol - 6, s + 30, { coul: CLAIR }); B.prisme(rond(q.x, q.z, r - .35, 8, a + Math.PI / 8), s + 30, h - 6, { ...FEN, coul: CLAIR, base: s + 30, hEtage: h - s - 36, etages: 2, travees: 1 });
      B.prisme(rond(q.x, q.z, r + .5, 8, a + Math.PI / 8), h - 6, h - 3.6, { coul: CLAIR }); for (let k = 0; k < 8; k++) { const g = a + k * Math.PI / 4; B.boite(q.x + Math.cos(g) * r, q.z + Math.sin(g) * r, .35, .95, g, h - 3.6, h - 1.4, { coul: CLAIR }); }
      B.pointe(rond(q.x, q.z, 1.8, 8), h - 3.6, q.x, q.z, h + .6, { coul: CLAIR, type: TYPE.uni });
    });
  });

  ajouter('Tour métallique de Fourvière', (B, m) => {   // 85,9 m
    const s = m.sol, H = 85.9, a0 = .13 + Math.PI / 4, larg = y => 1.1 + 8.6 * Math.pow(1 - y / 78, 1.7), P = (k, y) => { const r = larg(Math.min(y, 78)) * 1.2; return [m.x + Math.cos(a0 + k * Math.PI / 2) * r, s + y, m.z + Math.sin(a0 + k * Math.PI / 2) * r]; };
    const Y = [-1, 11, 21, 30, 38, 45, 51, 57, 62, 67, 72, 76];
    for (let i = 0; i < Y.length - 1; i++) for (let k = 0; k < 4; k++) {
      const e = i < 4 ? .32 : .2; B.barre(P(k, Y[i]), P(k, Y[i + 1]), e, { coul: ACIER }); B.barre(P(k, Y[i + 1]), P(k + 1, Y[i + 1]), .13, { coul: ACIER });
      B.barre(P(k, Y[i]), P(k + 1, Y[i + 1]), .1, { coul: ACIER }); B.barre(P(k + 1, Y[i]), P(k, Y[i + 1]), .1, { coul: ACIER });
    }
    B.prisme(rond(m.x, m.z, 3.4, 8, a0), s + 57, s + 60, { coul: ACIER, type: TYPE.metal, typeToit: TYPE.metal }); B.prisme(rond(m.x, m.z, 2.6, 8, a0), s + 76, s + 78, { coul: ACIER, type: TYPE.metal, typeToit: TYPE.metal });
    B.barre([m.x, s + 77, m.z], [m.x, s + H, m.z], .22, { coul: teinte('#b8433c') });
  });

  ajouter('Cathédrale Saint-Jean', (B, m) => {
    const s = m.sol, a = Math.atan2(26, 57), P = (u, v) => [m.x + 2 + Math.cos(a) * u - Math.sin(a) * v, m.z + 1 + Math.sin(a) * u + Math.cos(a) * v];
    // façade à l'ouest (u négatif), abside à l'est, le long de la Saône
    if (m.contour) B.prisme(m.contour, s - 2, s + 14, { ...FEN, coul: PIERRE, base: s, hEtage: 7, etages: 2, typeToit: TYPE.tuile, coulToit: TUILE });
    B.prisme(rect(...P(-2, 0), 34, 7, a), s + 13, s + 27, { ...FEN, coul: PIERRE, base: s + 13, hEtage: 14, etages: 1 }); B.deuxPans(...P(-2, 0), 34, 7.6, a, s + 27, s + 33.5, { coul: TUILE, pignon: PIERRE });
    B.prisme(rect(...P(18, 0), 5.5, 16, a), s + 12, s + 26, { ...FEN, coul: PIERRE, base: s + 12, hEtage: 14, etages: 1 });
    const T = (u, v, r, h) => { const p = P(u, v); B.prisme(rect(...p, r, r, a), s - 1, s + h - 4, { ...FEN, coul: PIERRE, base: s, hEtage: (h - 4) / 3, etages: 3, travees: 1 }); B.prisme(rect(...p, r + .3, r + .3, a), s + h - 4, s + h - 3, { coul: PIERRE }); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [p[0] + Math.cos(a) * i * (r - .4) - Math.sin(a) * j * (r - .4), p[1] + Math.sin(a) * i * (r - .4) + Math.cos(a) * j * (r - .4)]; B.pointe(rect(...q, .6, .6, a), s + h - 3, ...q, s + h, { coul: PIERRE, type: TYPE.uni }); } };
    for (const v of [-10, 10]) { T(-36, v, 3.7, 44); T(18, v * 1.5, 4.4, 44); }
    const f = P(-37.5, 0); B.boite(...f, 1.6, 8, a, s - 1, s + 28, { coul: PIERRE }); B.deuxPans(...f, 8, 1.6, a + Math.PI / 2, s + 28, s + 36, { coul: PIERRE, type: TYPE.uni, pignon: PIERRE });
    for (let i = 0; i < 6; i++) for (const c of [-1, 1]) { const p = P(-24 + i * 8, c * 12.6), q = P(-24 + i * 8, c * 7.2); B.barre([p[0], s + 17, p[1]], [q[0], s + 23.5, q[1]], .4, { coul: PIERRE, type: TYPE.uni }); B.boite(...p, .7, .9, a, s + 12, s + 18.5, { coul: PIERRE }); }
  });

  ajouter('Opéra de Lyon', (B, m) => {               // la halle de 1831 coiffée de la verrière de Jean Nouvel
    const s = m.sol, a = Math.atan2(-1130.4 + 1125.4, 367.7 - 329.3) + 0, lx = 27, lz = 17.5, noir = teinte('#23272b'), h0 = s + 19, r = lz - .8;
    B.prisme(rect(m.x, m.z, lx, lz, a), s - 1, h0, { ...FEN, coul: PIERRE, base: s, hEtage: 9.5, etages: 2 });
    const P = (u, v, y) => [m.x + Math.cos(a) * u - Math.sin(a) * v, y, m.z + Math.sin(a) * u + Math.cos(a) * v], N = 14, hv = 42 - 19;
    for (let i = 0; i < N; i++) {
      const g = i / N * Math.PI, k = (i + 1) / N * Math.PI, A = [-Math.cos(g) * r, h0 + Math.sin(g) * hv], C = [-Math.cos(k) * r, h0 + Math.sin(k) * hv], mi = (g + k) / 2, n = [Math.sin(a) * Math.cos(mi), Math.sin(mi), -Math.cos(a) * Math.cos(mi)];
      const e = lx - 1; B.quad(P(-e, A[0], A[1]), P(e, A[0], A[1]), P(e, C[0], C[1]), P(-e, C[0], C[1]), n, [[0, i + 1], [18, i + 1], [18, i + 2], [0, i + 2]], noir, 9, STYLE.bureau, TYPE.facade, 30);
      for (const f of [-1, 1]) B.triVers(P(f * e, A[0], A[1]), P(f * e, C[0], C[1]), P(f * e, 0, h0), P(0, 0, h0), noir);
      for (let u = -e; u <= e; u += e / 4) B.barre(P(u, A[0] * 1.01, A[1]), P(u, C[0] * 1.01, C[1]), .16, { coul: ACIER });
    }
    for (let i = 0; i < 8; i++) { const p = P(-lx - .2, -lz + 2.5 + i * (2 * lz - 5) / 7, 0); B.tour(p[0], p[2], [[.55, h0], [.5, h0 + .6], [.42, h0 + 2.4], [.2, h0 + 2.9], [.17, h0 + 3.3], [0, h0 + 3.45]], 8, { coul: PIERRE }); }   // muses
  });

  ajouter('Musée des Confluences', (B, m) => {        // le « Nuage » : volumes d'inox et de verre
    const s = m.sol, inox = teinte('#b9c0c5'), a = -1.05, P = (u, v) => [m.x + Math.cos(a) * u - Math.sin(a) * v, m.z + Math.sin(a) * u + Math.cos(a) * v];
    for (const [u, v] of [[-34, -14], [-34, 14], [0, -17], [0, 17], [34, -12], [34, 12], [58, 0]]) B.boite(...P(u, v), 2.2, 2.2, a, s - 3, s + 9, { coul: teinte('#9d9f9f') });
    const bas = [[-52, -16], [-20, -30], [30, -26], [72, -9], [74, 8], [28, 25], [-24, 29], [-50, 18]], haut = [[-46, -10], [-14, -22], [26, -30], [60, -14], [66, 4], [34, 19], [-18, 22], [-44, 12]], Y0 = [10, 8, 9, 14, 15, 9, 8, 11], Y1 = [25, 31, 36, 30, 27, 39, 34, 24];
    const p = (T, Y, i) => { i %= 8; const q = P(...T[i]); return [q[0], s + Y[i], q[1]]; }, ci = [m.x, s + 20, m.z], mil = P(8, 0), sommet = [mil[0], s + 41, mil[1]], ventre = [mil[0], s + 7.5, mil[1]];
    for (let i = 0; i < 8; i++) { const A = p(bas, Y0, i), C = p(bas, Y0, i + 1), E = p(haut, Y1, i), F = p(haut, Y1, i + 1); B.triVers(A, C, F, ci, inox, TYPE.metal); B.triVers(A, F, E, ci, inox, TYPE.metal); B.triVers(E, F, sommet, ci, inox, TYPE.metal); B.triVers(A, C, ventre, ci, inox, TYPE.metal); }
    const g = P(-64, 0); B.pointe(rect(...g, 15, 15, a), s, ...P(-56, 0), s + 33, { coul: teinte('#5d747f'), type: TYPE.metal });   // le Cristal
  });

  // Flèche de la tour Incity (200 m avec le mât)
  const incity = D.noms.find(n => n[0] === 'Tour Incity');
  if (incity) L.push({ nom: 'Tour Incity', x: incity[1], z: incity[2], construire: B => { const [, x, z, y] = incity; B.pointe(rect(x, z, 9, 9, .15), y, x, z, y + 14, { coul: teinte('#a9b8bf'), type: TYPE.zinc }); B.barre([x, y + 8, z], [x, y + 42, z], .5, { coul: CLAIR }); } });

  // Place Bellecour : statue équestre de Louis XIV
  L.push({ nom: 'Louis XIV', x: -229.4, z: 262.5, construire(B, D) {
    const x = -229.4, z = 262.5, s = D.sol(x, z), a = 1.22, br = teinte('#4f6457'), P = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v], b = (u, v, y, U, V, Y, e) => { const p = P(u, v), q = P(U, V); B.barre([p[0], s + y, p[1]], [q[0], s + Y, q[1]], e, { coul: br, type: TYPE.metal }); };
    B.boite(x, z, 4.2, 3, a, s - .5, s + .5, { coul: PIERRE }); B.boite(x, z, 2.9, 1.5, a, s + .5, s + 5.4, { coul: CLAIR }); B.boite(x, z, 3.2, 1.8, a, s + 5.4, s + 5.9, { coul: CLAIR });
    b(-1.3, 0, 8.1, 1.3, 0, 8.3, .55); b(1.2, 0, 8.4, 2.1, 0, 9.9, .3); b(2, 0, 9.9, 2.8, 0, 9.4, .22); b(-1.6, 0, 8.3, -2.3, 0, 6.6, .13);
    b(-1.2, .3, 8, -1.3, .3, 5.9, .16); b(-1.2, -.3, 8, -.9, -.3, 5.9, .16); b(1.2, .3, 8, 1.1, .3, 5.9, .15); b(1.2, -.3, 8, 1.9, -.3, 7.2, .15); b(1.9, -.3, 7.2, 1.7, -.3, 6.5, .12);
    b(0, 0, 8.6, .05, 0, 10.1, .34); b(.05, 0, 10.2, .1, 0, 10.8, .2); b(.05, .3, 9.9, .9, .55, 9.4, .12); b(0, .5, 8.8, .35, .62, 7.5, .16); b(0, -.5, 8.8, .35, -.62, 7.5, .16);
  } });
  return L;
}
