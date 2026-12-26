// Mefstique, l'homme moustique. « Quand le mystère devient puissance. »
import { VolInsecte } from '../pouvoirs/volinsecte.js';
import { Piqure } from '../pouvoirs/piqure.js';
import { Essaim } from '../pouvoirs/essaim.js';
import { VisionSang } from '../pouvoirs/visionsang.js';
import { Supersonique } from '../pouvoirs/supersonique.js';
import { Accroche } from '../pouvoirs/accroche.js';

const NOIR = { couleur: '#17131a', rug: .3, met: .55 }, ROUGE = { couleur: '#a80f1c', rug: .22, met: .75, lueur: .06 }, VIF = { couleur: '#ff2a35', rug: .3, lueur: 1.5 }, PEAU = { couleur: '#b98062', rug: .55 }, CHEVEUX = { couleur: '#1c1412', rug: .75 };

function pieces({ J, V, piece, boule, cone, tube, boite, THREE }) {
  let g = 7; const hasard = () => (g = (g * 16807) % 2147483647) / 2147483647, entre = (a, b, u) => J[a].p.clone().lerp(J[b].p, u);
  // cheveux bouclés
  for (let i = 0; i < 330; i++) {
    const y = 1 - i / 330 * 1.25, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > .35 && y < .62 || z > -.1 && y < .12) continue;
    const e = 1 + hasard() * .12; const b = new THREE.TorusGeometry(.0105 + hasard() * .005, .0046, 4, 9); b.rotateX(hasard() * 6); b.rotateY(hasard() * 6); b.translate(x * .084 * e, 1.712 + y * .106 * e, .004 + z * .1 * e); piece('tete', b, CHEVEUX);
  }
  for (const c of [1, -1]) {
    boule('tete', V(c * .08, 1.69, .004), V(.01, .027, .017), PEAU);
    // lunettes
    const v = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2); v.rotateX(Math.PI / 2); v.scale(.035, .0185, .013); v.rotateZ(c * .17); v.rotateY(c * .3); v.translate(c * .037, 1.7215, .099); piece('tete', v, { couleur: '#7d0512', rug: .06, met: .3, lueur: .55 });
    const m = new THREE.TorusGeometry(1, .11, 5, 22); m.scale(.036, .0195, .03); m.rotateZ(c * .17); m.rotateY(c * .3); m.translate(c * .037, 1.7215, .099); piece('tete', m, NOIR);
    cone('tete', V(c * .069, 1.728, .087), V(c * .083, 1.715, 0), .004, .003, NOIR, 5);
    // antennes annelées
    const P = [V(c * .03, 1.79, .03), V(c * .06, 1.9, .05), V(c * .13, 1.975, .08), V(c * .22, 1.93, .11)]; tube('tete', P, u => .0052 - u * .0028, NOIR); const C = new THREE.CatmullRomCurve3(P); for (let i = 1; i < 13; i++) boule('tete', C.getPoint(i / 14), .0068 - i * .00025, NOIR, 0); boule('tete', P[3], .0085, VIF, 1);
    // col et piques des épaules
    for (let i = 0; i < 6; i++) { const u = i / 5, x = c * (.045 + u * .15), y = 1.525 - u * .05; cone('torse', V(x, y - .015, -.03), V(x + c * (.012 + u * .025), y + .055 + (i % 2) * .02, -.05), .011, .0008, NOIR, 5); }
    const s = c > 0 ? 'G' : 'D', B = 'bras' + s, A = 'avant' + s, M = 'main' + s, K = 'cuisse' + s, T = 'tibia' + s, F = 'pied' + s, axe = J[M].p.clone().sub(J[A].p).normalize(), dehors = V(axe.y * -c, axe.x * c, 0).multiplyScalar(-c * Math.sign(axe.y * -c) || 1); if (dehors.x * c < 0) dehors.negate();
    boule(B, J[B].p.clone().add(V(c * .02, .012, 0)), V(.078, .066, .078), NOIR); boule(B, J[B].p.clone().add(V(c * .034, -.036, .004)), V(.068, .02, .074), ROUGE);
    for (let i = 0; i < 4; i++) { const p = entre(B, A, .12 + i * .25).addScaledVector(dehors, .045); cone(B, p, p.clone().addScaledVector(dehors, .05).add(V(0, .025, -.012)), .012, .0008, NOIR, 5); }
    // brassards : plaques, tubes rouges et piques
    for (let i = 0; i < 4; i++) { const p = entre(A, M, .1 + i * .22); cone(A, p, entre(A, M, .29 + i * .22), .05 - i * .003, .043 - i * .003, NOIR, 9); const q = p.addScaledVector(dehors, .042); cone(A, q, q.clone().addScaledVector(dehors, .055).add(V(0, .035, 0)), .013, .0008, NOIR, 5); }
    for (const z of [-.026, .026]) { const d = V(0, 0, z).addScaledVector(dehors, .036); cone(A, entre(A, M, .2).add(d), entre(A, M, .92).add(d), .013, .009, ROUGE); }
    // griffes
    for (let f = 0; f < 4; f++) { const p = J[M].p.clone().add(V(0, 0, (f - 1.5) * .019)).addScaledVector(axe, .125 - Math.abs(f - 1.3) * .009); cone(M, p, p.clone().addScaledVector(axe, .05).add(V(-c * .02, 0, 0)), .0095, .0006, i4(f), 6); }
    boule(M, J[M].p.clone().addScaledVector(axe, .055).addScaledVector(dehors, .017), V(.026, .034, .036), NOIR);
    // jambes : plaques, genouillères, piques
    for (let i = 0; i < 4; i++) { const p = entre(K, T, .22 + i * .2).add(V(c * (.078 - i * .008), 0, -.01)); cone(K, p, p.clone().add(V(c * .045, .04, -.015)), .013, .0008, NOIR, 5); }
    boule(T, J[T].p.clone().add(V(0, .012, .042)), V(.043, .06, .03), ROUGE); boule(T, J[T].p.clone().add(V(0, .012, .056)), V(.028, .042, .026), NOIR);
    cone(T, entre(T, F, .16).add(V(0, 0, .022)), entre(T, F, .85).add(V(0, 0, .02)), .042, .033, NOIR, 7); for (let i = 0; i < 4; i++) { const p = entre(T, F, .15 + i * .2).add(V(c * .042, 0, -.01)); cone(T, p, p.clone().add(V(c * .045, .035, -.01)), .012, .0008, NOIR, 5); }
    // ceinture : cartouches
    for (const [a, r] of [[.42, 0], [.72, 1], [1.05, 0], [1.42, 1], [1.8, 0]]) { const x = Math.sin(a) * .147 * c, z = Math.cos(a) * .112; r ? cone('bassin', V(x, .955, z), V(x, 1.03, z), .017, .017, ROUGE) : boite('bassin', V(x, .99, z), V(.042, .062, .03), NOIR, [0, a * c, 0]); }
  }
  function i4(f) { return f % 2 ? ROUGE : NOIR; }
  cone('torse', V(0, 1.475, -.012), V(0, 1.565, -.004), .076, .068, NOIR, 14);
  boite('bassin', V(0, .99, .112), V(.06, .042, .016), ROUGE);
  // dard de la main droite
  const m = J.mainD.p, d = m.clone().sub(J.avantD.p).normalize(), p = u => m.clone().addScaledVector(d, u).add(V(0, 0, .045));
  cone('mainD', p(-.02), p(.09), .017, .02, ROUGE, 10); cone('mainD', p(.09), p(.16), .024, .016, NOIR, 10); cone('mainD', p(.16), p(.42), .014, .0012, ROUGE, 10); boule('mainD', p(.42), V(.008, .013, .008), VIF, 1);
}

export default {
  id: 'mefstique',
  nom: 'Mefstique',
  texte: 'L’homme moustique. Il vole, pique et boit l’énergie.',
  morphologie: { epaules: 1.12, hanches: .96, muscle: 1.16 },
  mouvement: { marche: 3.2, course: 11, saut: 11, gravite: 21 },
  energie: .5,
  pouvoirs: [
    { classe: VolInsecte, bouton: 'a' },
    { classe: Piqure, bouton: 'b', options: { enchaine: VolInsecte } },
    { classe: Essaim, bouton: 'c', options: { enchaine: VolInsecte } },
    { classe: VisionSang, bouton: 'd' },
    { classe: Supersonique, bouton: 'e', options: { enchaine: VolInsecte } },
    { classe: Accroche, bouton: null },
  ],
  accessoires: {
    pieces,
    ailes: { veine: '#ff3038', voile: '#5a0a12', paires: [
      { racine: [.05, 1.42, -.1], attaque: [[0, 0], [.3, .2], [.7, .38], [1.12, .46]], fuite: [[0, -.14], [.3, -.2], [.42, -.08], [.66, -.04], [.76, .1], [.95, .2], [1.12, .46]] },
      { racine: [.045, 1.3, -.1], decalage: .8, attaque: [[0, 0], [.26, -.12], [.5, -.42], [.62, -.82]], fuite: [[0, -.12], [.1, -.34], [.2, -.4], [.3, -.62], [.42, -.66], [.62, -.82]] },
    ] },
  },
  costume: {
    vernis: .6, couleurs: ['#17131a', '#b0121f', '#ff3038'],
    glsl: `
  vec3 noir = teinte(27., 23., 28.), rouge = teinte(176., 14., 28.), vif = teinte(255., 40., 52.);
  // cuir écaillé
  vec2 e = vec2(p.x + p.z * .8, p.y) * vec2(34., 26.); e.x += .5 * mod(floor(e.y), 2.); vec2 f = fract(e) - vec2(.5, 1.); float ec = length(f * vec2(1., .9)); float loin = 1. - smoothstep(.2, .7, fwidth(e.y));
  c = noir * mix(1., .3 + 2.2 * smoothstep(.98, .1, ec), loin); rug = mix(.4, .26 + .3 * ec, loin); met = .35;
  float corps = step(abs(p.x), .235) * step(p.y, 1.5) * step(.98, p.y), devant = step(0., p.z);
  // pectoraux et abdominaux gravés
  float gr = trait(p.x, .003) * step(p.y, 1.22) + trait(sin((p.y - 1.02) * 48.), .06) * step(abs(p.x), .07) * step(p.y, 1.22); c *= 1. - .7 * min(1., gr) * devant * corps;
  // bandes rouges : flancs, dos, jambes
  float ax = abs(p.x), b1 = trait(ax - (.082 + 2.1 * (p.y - 1.17) * (p.y - 1.17)), .009) * corps, b2 = trait(p.y - 1.13 - ax * .55, .008) * step(.085, ax) * corps, b3 = trait(ax - .105 - .1 * sin(p.y * 7.), .010) * step(p.y, .93) * step(.12, p.y) * step(.0, p.z), b4 = trait(p.z + .01 + .02 * sin(p.y * 9.), .009) * step(p.y, .93) * step(.12, ax);
  float b = min(1., b1 + b2 + b3 + b4); c = mix(c, rouge, b); met = mix(met, .7, b); rug = mix(rug, .22, b); lueur += b * rouge * .12;
  float dos = trait(ax, .007) * (1. - devant) * corps; c = mix(c, rouge, dos);
  // emblème : un moustique, trompe vers le bas, dans un écu ouvert
  if (p.z > 0. && p.y > 1.14 && p.y < 1.47 && ax < .16) {
    vec2 q = vec2(ax, p.y - 1.33); float m = zone(1. - length((q - vec2(0., .012)) / vec2(.0125, .021))) + zone(1. - length((q - vec2(0., -.034)) / vec2(.0085, .036))) + zone(1. - length((q - vec2(0., .042)) / vec2(.0085, .011)));
    m += trait(q.x, .0016) * step(.045, q.y) * step(q.y, .088);
    for (int i = 0; i < 3; i++) { float s = float(i) - 1., y = .012 + s * .012; float g = q.x < .048 ? y + q.x * (.62 + s * .5) : y + .048 * (.62 + s * .5) + (q.x - .048) * (s < -.5 ? -1.9 : s < .5 ? -.75 : .5); m += trait(q.y - g, .0022) * step(.008, q.x) * step(q.x, .088 - .012 * abs(s)); }
    vec2 a = q - vec2(.036, -.018); a = mat2(.8, -.6, .6, .8) * a; float ai = length(a / vec2(.036, .0125)) - 1.; m += trait(ai, .1);
    float ecu = trait(q.y + .135 - q.x * 1.05, .0045) * step(q.x, .118); m += ecu; m = min(1., m);
    c = mix(c, vif, m); lueur += m * vif * .45; met = mix(met, .2, m);
  }
  if (p.y > 1.553) {   // visage découvert
    vec3 peau = teinte(196., 146., 116.); c = peau; rug = .5; met = 0.;
    vec2 q = vec2(ax, p.y); float face = step(.03, p.z), n = fract(sin(dot(floor(p.xy * 900.), vec2(12.9, 78.2))) * 43758.);
    c = mix(c, peau * vec3(1.05, .86, .82), .5 * zone(1. - length((q - vec2(.045, 1.675)) / vec2(.022, .02))) * face);
    vec3 poil = teinte(28., 19., 17.);
    float ombre = smoothstep(1.68, 1.645, p.y + ax * -.25) * smoothstep(-.01, .03, p.z); c = mix(c, c * vec3(.68, .64, .64), ombre * .6);
    float mo = zone(.0052 - abs(q.y - (1.6605 - q.x * q.x * 7. ))) * step(q.x, .031) * step(.003, q.x); float bc = zone(1. - length((q - vec2(0., 1.612)) / vec2(.017, .0135))) + trait(q.x - .033 + (q.y - 1.63) * .12, .0028) * step(1.612, q.y) * step(q.y, 1.655) + trait(q.y - 1.604 - q.x * q.x * 9., .0035) * step(q.x, .032);
    c = mix(c, poil, min(1., mo + bc) * face * (.75 + .25 * n));
    float so = q.y - (1.6385 + q.x * q.x * 9.); c = mix(c, teinte(150., 82., 74.), zone(.006 - abs(so + .002)) * step(q.x, .024) * face); c = mix(c, vec3(.82, .8, .76), zone(.0021 - abs(so)) * step(q.x, .019) * face);
    float so2 = trait(q.y - 1.7455 - q.x * .16 + max(0., q.x - .045) * 1.1, .0042) * step(.013, q.x) * step(q.x, .062); c = mix(c, poil, so2 * face);
    c = mix(c, poil, zone(1. - length((p - vec3(0., 1.722, -.005)) / vec3(.2, .06, .05))) * step(p.z, .02) * step(1.67, p.y)); c = mix(c, poil, step(1.768, p.y));
  }`,
  },
};
