// L'armure de Mefstique. Toutes ses couleurs viennent d'une palette : un costume à débloquer = une palette, un motif et quelques réglages.
import { tete, glVisage } from './visage.js';

const gl = h => `teinte(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) + '.').join(', ')})`;

// Peau de l'armure : cuir écaillé, plaques gravées, filets de couleur, emblème. `motif` : quelques lignes de shader en plus.
export const shader = (P, motif = '') => `
  vec3 cuir = ${gl(P.cuir)}, plaque = ${gl(P.plaque)}, filet = ${gl(P.filet)}, vif = ${gl(P.vif)}; float ax = abs(p.x), devant = step(0., p.z), loin = 1. - smoothstep(.25, .8, fwidth(p.y) * 60.);
  float buste = step(ax, .25) * step(.99, p.y) * step(p.y, 1.5), jambe = step(p.y, .93) * step(ax, .25), bras = step(.2, ax) * step(.9, p.y);
  // cuir : petites écailles
  vec2 e = vec2(p.x + p.z * .8, p.y * 1.1) * 105., ea = mod(e, vec2(1., 1.732)) - vec2(.5, .866), eb = mod(e - vec2(.5, .866), vec2(1., 1.732)) - vec2(.5, .866), eh = abs(dot(ea, ea) < dot(eb, eb) ? ea : eb); float ec = smoothstep(.0, .2, .5 - max(eh.x, dot(eh, vec2(.5, .866))));
  c = cuir * mix(1., .5 + .6 * ec, loin); rug = .52; met = .1; relief = ec * .0005 * loin;
  // plaques : distance signée au bord (m), positive à l'intérieur
  float pl = -1.; vec2 q = vec2(ax, p.y);
  if (buste > .5 && p.z > 0.) {
    pl = max(pl, min(min(ax - .0025, .152 + (p.y - 1.32) * .12 - ax), min(1.445 - ax * .32 - p.y, (p.y - 1.262 - ax * .42) * .92)));      // plastron en deux pans
    for (int i = 0; i < 3; i++) { float y = 1.222 - float(i) * .064; vec2 b = abs(q - vec2(.0355 - float(i) * .002, y - ax * .18)) - vec2(.0325 - float(i) * .003, .0295); pl = max(pl, -max(b.x, b.y)); }      // abdominaux
    vec2 o = q - vec2(.108, 1.17); o = mat2(.94, .34, -.34, .94) * o; float s = fract(o.y * 17.) - .5; pl = max(pl, min(.022 - abs(o.x), min(.1 - abs(o.y), (.42 - abs(s)) / 17.)));      // flancs
  }
  if (buste > .5 && p.z <= 0.) {
    float s = fract(p.y * 15.) - .5; pl = max(pl, min(.019 - ax, (.4 - abs(s)) / 15.));      // colonne
    vec2 a = q - vec2(.098, 1.36); a = mat2(.9, .43, -.43, .9) * a; pl = max(pl, .05 - length(a * vec2(1.05, .62))); a = q - vec2(.085, 1.19); pl = max(pl, .034 - length(a * vec2(.9, .42)));
  }
  if (jambe > .5) { vec2 a = vec2(ax - .1, p.y - .71); if (p.z > .0) { pl = max(pl, .045 - length(a * vec2(.95, .32))); vec2 b = vec2(ax - .147 + (p.y - .7) * .06, p.y - .69); pl = max(pl, .013 - length(b * vec2(1., .11))); } else pl = max(pl, .042 - length(vec2(ax - .105, p.y - .68) * vec2(.9, .28))); }
  float dans = zone(pl), b = smoothstep(0., .006, pl); c = mix(c, plaque * (.85 + .15 * texture2D(uBruit, p.xy * 3.).r), dans); rug = mix(rug, ${P.rug ?? '.3'}, dans); met = mix(met, ${P.met ?? '.6'}, dans); relief = mix(relief, .0045 * b, dans);
  float us = smoothstep(.0035, .0, abs(pl - .002)) * dans; c = mix(c, c * 1.9 + .012, us * .6);      // arête usée, plus claire
  // filets : ils suivent les plaques, les flancs et les jambes
  float l1 = trait(pl + .0065, .0022) * step(1.25 + ax * .4, p.y) * buste * devant, l2 = trait(ax - (.096 + 2.1 * (p.y - 1.15) * (p.y - 1.15)), .0042) * buste * step(p.y, 1.3) * (1. - devant), l3 = trait(p.z + .012 + .02 * sin(p.y * 9.), .0045) * jambe * step(.1, ax) * step(.2, p.y), l4 = trait(pl + .008, .0022) * jambe * step(.45, p.y) * step(p.y, .86) * step(.025, p.z);
  float l5 = trait(pl + .006, .002) * buste * (1. - devant) * step(1.25, p.y), fl = min(1., l1 + l2 + l3 + l4 + l5) * (1. - dans); c = mix(c, filet, fl); met = mix(met, .6, fl); rug = mix(rug, .25, fl); relief += fl * .0016; lueur += fl * filet * ${P.lueur ?? '.16'};
  ${motif}
  // emblème : un moustique, trompe vers le bas
  if (devant > .5 && p.y > 1.2 && p.y < 1.47 && ax < .12) {
    vec2 q = vec2(ax, p.y - 1.352) * 1.18; float m = zone(1. - length((q - vec2(0., .012)) / vec2(.0125, .021))) + zone(1. - length((q - vec2(0., -.034)) / vec2(.0085, .036))) + zone(1. - length((q - vec2(0., .042)) / vec2(.0085, .011)));
    m += trait(q.x, .0016) * step(-.1, q.y) * step(q.y, -.06);
    for (int i = 0; i < 3; i++) { float s = float(i) - 1., y = .012 + s * .012; float g = q.x < .048 ? y + q.x * (.62 + s * .5) : y + .048 * (.62 + s * .5) + (q.x - .048) * (s < -.5 ? -1.9 : s < .5 ? -.75 : .5); m += trait(q.y - g, .0024) * step(.008, q.x) * step(q.x, .088 - .012 * abs(s)); }
    vec2 a = q - vec2(.036, -.018); a = mat2(.8, -.6, .6, .8) * a; m += trait(length(a / vec2(.036, .0125)) - 1., .1); m = min(1., m);
    c = mix(c, vif, m); lueur += m * vif * .55; met = mix(met, .2, m); relief += m * .0015;
  }
  ${glVisage}`;

// piques : taille des piques ; couronne, foulard : pièces réservées à certains costumes.
export const pieces = (P, { piques = 1, couronne = null, foulard = null } = {}) => o => {
  const { J, V, piece, boule, cone, tube, boite, nappe, plaque, gaine, THREE } = o, entre = (a, b, u) => J[a].p.clone().lerp(J[b].p, u);
  const CUIR = { couleur: P.cuir, rug: .5, met: .15 }, PLAQUE = { couleur: P.plaque, rug: +(P.rug ?? .3), met: +(P.met ?? .6) }, FILET = { couleur: P.filet, rug: .22, met: .7, lueur: +(P.lueur ?? .08) * .6 }, VIF = { couleur: P.vif, rug: .3, lueur: 1.4 }, CORNE = { couleur: P.corne ?? P.plaque, rug: .28, met: .5 };
  // pique légèrement courbe : deux tronçons
  const pique = (os, p, d, l, r) => { l *= piques; if (!l) return; const n = d.clone().normalize(), m = p.clone().addScaledVector(n, l * .5), f = p.clone().addScaledVector(n, l * .96).add(V(0, l * .2, 0)); cone(os, p.clone().addScaledVector(n, -.008), m, r, r * .6, CORNE, 7); cone(os, m, f, r * .6, .0006, CORNE, 7); };
  tete(o, { lunettes: P.lunettes ?? '#8a0614', monture: P.cuir });
  for (const c of [1, -1]) {
    // antennes annelées, qui s'affinent
    const A0 = [V(c * .03, 1.795, .035), V(c * .052, 1.89, .06), V(c * .115, 1.965, .085), V(c * .2, 1.945, .115)]; tube('tete', A0, u => .0046 - u * .0026, CORNE); const C = new THREE.CatmullRomCurve3(A0); for (let i = 1; i < 15; i++) boule('tete', C.getPoint(i / 16), .0062 - i * .00024, CORNE, 1); boule('tete', A0[3], .0072, VIF, 2);
    const s = c > 0 ? 'G' : 'D', B = 'bras' + s, A = 'avant' + s, M = 'main' + s, K = 'cuisse' + s, T = 'tibia' + s, F = 'pied' + s, axe = J[M].p.clone().sub(J[A].p).normalize(), haut = J[A].p.clone().sub(J[B].p).normalize(), dehors = V(-axe.y * c, axe.x * c, 0); if (dehors.x * c < 0) dehors.negate();
    // épaulières : trois lames qui se chevauchent
    const e = J[B].p.clone().add(V(c * .004, -.004, 0)), leve = V(c * .62, .78, 0).normalize();
    for (let i = 0; i < 3; i++) { const k = 1 - i * .035, pos = e.clone().addScaledVector(haut, i * .03); plaque(B, pos, V(.083 * k, .088 * k, .083 * k), leve.clone().lerp(V(c, .1, 0), i * .3), haut.clone().negate(), [i ? .62 : .95, 1.25], i === 1 ? FILET : PLAQUE, { pointe: i === 2 ? .75 : .15, ep: .008 }); }
    for (let i = 0; i < 3; i++) pique(B, e.clone().addScaledVector(leve, .082).add(V(c * (i - 1) * .022, (1 - i) * .016, -.012)), V(c * (.35 + i * .35), 1 - i * .3, -.35), .075 - i * .012, .0125);
    // col ouvert
    nappe('torse', (w, v) => { const u = c > 0 ? w : 1 - w, a = .55 + u * 2.35, r = .083 + v * .022; return V(c * Math.sin(a) * r, 1.487 + v * (.052 + .03 * u) - .012 * Math.cos(a), -.012 + Math.cos(a) * r * .95); }, 12, 3, .006, PLAQUE);
    for (let i = 0; i < 4; i++) { const u = i / 3, x = c * (.05 + u * .105); pique('torse', V(x, 1.513 - u * .03, -.052), V(c * (.25 + u * .6), 1, -.55), .07 - u * .012, .0105); }
    // bras : anneau du biceps, brassard à trois lames, piques le long de l'avant-bras
    gaine(B, entre(B, A, .62), entre(B, A, .74), () => .0525, dehors, 3.1, FILET, { ep: .005, nu: 1, nv: 18 });
    gaine(A, entre(A, M, -.02), entre(A, M, .22), u => .0545 - u * .004, dehors, 1.9, PLAQUE, { bas: .02, haut: .03 });
    for (let i = 0; i < 3; i++) gaine(A, entre(A, M, .2 + i * .23), entre(A, M, .47 + i * .23), u => .0535 - i * .006 - u * .004 + (1 - u) * .003, dehors, 2.3, i === 1 ? FILET : PLAQUE, { bas: .025, ep: .007 });
    for (let i = 0; i < 4; i++) pique(A, entre(A, M, .12 + i * .22).addScaledVector(dehors, .049 - i * .004), dehors.clone().multiplyScalar(.9).add(V(0, .5, -.1)), .062 - i * .006, .0115);
    // gant : plaque du dos de la main, phalanges, griffes
    const dos = dehors; plaque(M, J[M].p.clone().addScaledVector(axe, .048).addScaledVector(dos, -.012), V(.036, .05, .036), dos, axe.clone().negate(), [.9, .95], PLAQUE, { pointe: -.1, ep: .004, nu: 6, nv: 6 });
    const L = [.064, .074, .07, .056], Z = [.029, .0105, -.0085, -.027];
    for (let f = 0; f < 4; f++) { const p = J[M].p.clone().addScaledVector(axe, .078).add(V(0, 0, Z[f])), b = p.clone().addScaledVector(axe, L[f] * .5).addScaledVector(dos, -.005); cone(M, p.addScaledVector(dos, .003), b.addScaledVector(dos, .003), .0112, .0104, f % 2 ? FILET : PLAQUE, 7); const q = J[M].p.clone().addScaledVector(axe, .074 + L[f]).add(V(0, 0, Z[f] * 1.04)).addScaledVector(dos, -.017); cone(M, q, q.clone().addScaledVector(axe, .04).addScaledVector(dos, -.014), .0078, .0005, CORNE, 6); }
    // jambes : cuissot, genouillère en pointe, jambière, botte
    for (let i = 0; i < 3; i++) pique(K, entre(K, T, .28 + i * .22).add(V(c * (.079 - i * .009), 0, -.012)), V(c, .75, -.3), .056 - i * .004, .0115);
    const face = V(c * .12, 0, 1), g = J[T].p.clone().add(V(0, .004, .012)); gaine(K, entre(K, T, .72), entre(K, T, .9), u => .069 - u * .004, face, 1.25, PLAQUE, { bas: .02 });
    plaque(T, g, V(.056, .078, .062), face, V(0, 1, 0), [.95, 1.1], PLAQUE, { ep: .008 }); plaque(T, g.clone().add(V(0, .002, .006)), V(.036, .052, .064), face, V(0, 1, 0), [.85, .8], FILET, { ep: .004 }); pique(T, g.clone().add(V(0, .03, .066)), V(0, .9, .7), .038, .01);
    gaine(T, entre(T, F, .13), entre(T, F, .62), u => .064 - u * .006 + Math.sin(u * 3.1) * .004, face, 2.1, PLAQUE, { bas: -.03, haut: .02, nu: 10 }); gaine(T, entre(T, F, .2), entre(T, F, .58), u => .0675 - u * .006 + Math.sin(u * 3.1) * .004, face, .38, FILET, { ep: .004, effile: .6 });
    gaine(T, entre(T, F, .6), entre(T, F, .98), u => .054 - u * .002, face, 3.1, CUIR, { nv: 20 }); for (let i = 0; i < 3; i++) pique(T, entre(T, F, .2 + i * .2).add(V(c * (.064 - i * .004), 0, -.014)), V(c, .7, -.3), .052 - i * .006, .011);
    for (const [z, l] of [[.0, .07], [.055, .055], [.1, .04]]) plaque(F, V(J[F].p.x + c * .004, .03, J[F].p.z + .03 + z), V(.05, .06, l * .95), V(0, 1, .45), V(0, -.45, 1), [.55, 1.25], z === .055 ? FILET : PLAQUE, { ep: .006, nu: 6 });
    // ceinture : cartouches
    for (const [a, r] of [[.42, 0], [.72, 1], [1.05, 0], [1.42, 1], [1.8, 0]]) { const x = Math.sin(a) * .15 * c, z = Math.cos(a) * .115; r ? cone('bassin', V(x, .962, z), V(x, 1.022, z), .0155, .0155, FILET, 10) : boite('bassin', V(x, .99, z), V(.04, .05, .024), PLAQUE, [0, a * c, 0]); }
  }
  gaine('bassin', V(0, .97, 0), V(0, 1.012, 0), (u, t) => .112 + .034 * Math.abs(Math.sin(t)), V(0, 0, 1), 3.14, CUIR, { nu: 1, nv: 36, ep: .01 });
  // boucle : un écusson à pointe
  plaque('bassin', V(0, .988, .098), V(.042, .045, .03), V(0, 0, 1), V(0, 1, 0), [1.1, 1.1], PLAQUE, { pointe: .6, ep: .006 }); boule('bassin', V(0, .992, .128), V(.013, .017, .006), VIF, 2);
  if (couronne) { const O = { couleur: couronne, rug: .2, met: .9 }; gaine('tete', V(0, 1.782, -.012), V(0, 1.806, -.014), () => .088, V(0, 0, 1), 3.14, O, { nu: 1, nv: 30, ep: .005, plat: 1.12 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, p = V(Math.sin(a) * .086, 1.805, -.014 + Math.cos(a) * .097); cone('tete', p, p.clone().add(V(Math.sin(a) * .012, i % 2 ? .03 : .05, Math.cos(a) * .012)), .012, .001, O, 5); if (!(i % 2)) boule('tete', p.clone().add(V(Math.sin(a) * .006, -.011, Math.cos(a) * .006)), .0055, VIF, 1); } }
  if (foulard) { const F = { couleur: foulard, rug: .8 }; for (let k = 0; k < 2; k++) nappe('torse', (u, v) => { const a = u * 6.283, r = .088 + .022 * Math.sin(v * 3.14) - k * .006; return V(Math.sin(a) * r, 1.49 + k * .028 + v * .042 - Math.cos(a) * (.022 - k * .01), -.01 + Math.cos(a) * r); }, 30, 5, .004, F); nappe('torse', (u, v) => V((v - .5) * (.07 + u * .06) + .03, 1.5 - u * .22, .1 + Math.sin(u * 1.8) * .045 + Math.sin(v * 9. + u * 3.) * .005), 10, 8, .003, F); }
  // dard de la main droite : socle, réservoir de sang, aiguille annelée
  const m = J.mainD.p, d = m.clone().sub(J.avantD.p).normalize(), p = u => m.clone().addScaledVector(d, u).add(V(-.008, 0, .05));
  cone('mainD', p(-.05), p(.03), .012, .021, PLAQUE, 12); cone('mainD', p(.03), p(.09), .0165, .0165, { couleur: P.vif, rug: .08, met: .1, lueur: .5 }, 12); cone('mainD', p(.09), p(.13), .022, .014, PLAQUE, 12); cone('mainD', p(.13), p(.43), .0105, .0008, FILET, 12); for (let i = 0; i < 4; i++) cone('mainD', p(.15 + i * .045), p(.158 + i * .045), .0125 - i * .0018, .0118 - i * .0018, PLAQUE, 10); boule('mainD', p(.425), V(.0045, .007, .0045), VIF, 1);
};

export const morphologie = {
  fin: true, epaules: 1.14, hanches: .9, muscle: 1.17,
  volumes({ J, V, T, cone, oeuf }) {
    for (const [s, c] of [['G', 1], ['D', -1]]) {
      const K = J['cuisse' + s].p, G = J['tibia' + s].p, F = J['pied' + s].p;
      oeuf('bras' + s, J['bras' + s].p.clone().add(V(c * .03, -.03, .004)), V(.05, .07, .056), .03); oeuf('cuisse' + s, K.clone().lerp(G, .62).add(V(c * .026, 0, .026)), V(.032, .1, .034), .02); oeuf('cuisse' + s, K.clone().lerp(G, .78).add(V(-c * .022, 0, .026)), V(.028, .06, .03), .02);
      // bottes : tige, coque et semelle
      cone('tibia' + s, F.clone().add(V(0, .13, .002)), .05, F.clone().add(V(0, .0, .005)), .046); cone('pied' + s, V(F.x, .045, F.z - .02), .046, V(F.x + c * .01, .036, F.z + .145), .038); oeuf('pied' + s, V(F.x + c * .006, .012, F.z + .065), V(.05, .016, .14), .008);
    }
  },
};
