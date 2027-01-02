// Mefstique sans costume : un garçon comme les autres, qui choisit ses vêtements.
// Une tenue = { haut, hautC, motif, bas, basC, chaussures, chaussuresC, tete, teteC, lunettes }. La coupe change le corps, les couleurs passent par des uniformes.
import * as THREE from 'three';
import { tete, glVisage } from './visage.js';

const COULEURS = [['#16171b', 'Noir'], ['#f1eee7', 'Blanc'], ['#7d828b', 'Gris'], ['#22345e', 'Marine'], ['#2f6fd0', 'Bleu'], ['#a5121f', 'Rouge'], ['#f08a1c', 'Orange'], ['#efc53a', 'Jaune'], ['#2f7d4a', 'Vert'], ['#6a3fa0', 'Violet'], ['#e58fb0', 'Rose'], ['#8a5a36', 'Marron']];
const OPTIONS = [
  { cle: 'haut', nom: 'Haut', couleur: 'hautC', choix: [['tshirt', 'T-shirt'], ['sweat', 'Sweat à capuche'], ['blouson', 'Blouson'], ['chemise', 'Chemise'], ['doudoune', 'Doudoune']] },
  { cle: 'motif', nom: 'Motif du haut', choix: [['uni', 'Uni'], ['rayures', 'Rayures'], ['bande', 'Bande'], ['moustique', 'Moustique']] },
  { cle: 'bas', nom: 'Bas', couleur: 'basC', choix: [['jean', 'Jean'], ['jogging', 'Jogging'], ['cargo', 'Cargo'], ['short', 'Short']] },
  { cle: 'chaussures', nom: 'Chaussures', couleur: 'chaussuresC', choix: [['baskets', 'Baskets'], ['montantes', 'Montantes'], ['bottines', 'Bottines']] },
  { cle: 'tete', nom: 'Sur la tête', couleur: 'teteC', choix: [['rien', 'Rien'], ['casquette', 'Casquette'], ['bonnet', 'Bonnet']] },
  { cle: 'lunettes', nom: 'Lunettes', choix: [['rouges', 'Rouges'], ['soleil', 'Soleil'], ['aucune', 'Aucune']] },
];
const DEFAUT = [
  { haut: 'sweat', hautC: '#a5121f', motif: 'uni', bas: 'jean', basC: '#22345e', chaussures: 'baskets', chaussuresC: '#f1eee7', tete: 'rien', teteC: '#16171b', lunettes: 'rouges' },
  { haut: 'tshirt', hautC: '#f1eee7', motif: 'moustique', bas: 'short', basC: '#16171b', chaussures: 'montantes', chaussuresC: '#a5121f', tete: 'casquette', teteC: '#a5121f', lunettes: 'soleil' },
  { haut: 'doudoune', hautC: '#efc53a', motif: 'uni', bas: 'cargo', basC: '#7d828b', chaussures: 'bottines', chaussuresC: '#8a5a36', tete: 'bonnet', teteC: '#22345e', lunettes: 'aucune' },
];

const rang = (cle, v) => OPTIONS.find(o => o.cle === cle).choix.findIndex(c => c[0] === v);
const U = { uHaut: { value: new THREE.Color() }, uBas: { value: new THREE.Color() }, uPieds: { value: new THREE.Color() }, uCoupe: { value: new THREE.Vector4() } };      // coupe : haut, motif, bas, chaussures

const glsl = `
  float ax = abs(p.x), devant = step(0., p.z), loin = 1. - smoothstep(.3, 1., fwidth(p.y) * 900.); vec3 peau = teinte(192., 140., 108.);
  float H = uCoupe.x, Mo = uCoupe.y, B = uCoupe.z, C = uCoupe.w, tb = dot(vec2(ax - .2, p.y - 1.435), vec2(.665, -.747)) / .556, bras = step(.2, ax) * step(.9, p.y);
  float pli = texture2D(uBruit, vec2(p.x * 1.1 + p.z, p.y * 2.6)).r + .5 * texture2D(uBruit, vec2(p.x * 3. - p.z * 2., p.y * 5.)).g; vec2 tr = vec2(p.x + p.z, p.y) * 1700.; float trame = (sin(tr.x) * sin(tr.y)) * loin;
  met = 0.; c = peau; rug = .5;
  float cou = H > 3.5 ? length(p.xz + vec2(0., .01)) : length(vec3(p.x, (p.y - 1.515) * 1.05, (p.z + .004) * .95)), taille = H < .5 ? .915 : H < 1.5 ? .945 : H < 2.5 ? .955 : H < 3.5 ? .935 : .94, manche = H < .5 ? .36 : .965;
  float estHaut = step(taille, p.y) * mix(1., step(tb, manche), bras) * step(H > 3.5 ? .067 : .078, cou) * step(p.y, H > 3.5 ? 1.553 : 1.54);
  if (estHaut > .5) {
    c = uHaut; rug = .88; relief += pli * .006 + trame * .00005; c *= .9 + .1 * trame + (pli - .75) * .25;
    float corps = 1. - bras;
    if (Mo > .5 && Mo < 1.5) c = mix(c, mix(vec3(.86), vec3(.03), step(.45, dot(uHaut, vec3(.33)))), step(.5, fract(p.y * 17.)) * mix(1., step(.02, tb), bras) * (1. - bras));
    if (Mo > 1.5 && Mo < 2.5) { float y = p.y - 1.29; c = mix(c, mix(vec3(.86), vec3(.03), step(.45, dot(uHaut, vec3(.33)))), step(abs(y), .045) * corps); c = mix(c, uBas, step(abs(y), .018) * corps); }
    if (H > .5 && H < 1.5) {      // sweat : poche, bord-côte, cordons
      float cote = max(step(p.y, taille + .05) * corps, bras * step(.89, tb)); relief += cote * sin((p.x + p.z * 1.2 + p.y * bras) * 620.) * .0006 * loin; c *= 1. - .1 * cote;
      vec2 q = vec2(ax, p.y - 1.085); float po = min(min(.062 - abs(q.y), .125 - q.x), .135 - q.x - q.y * .55); po *= 1.; relief += smoothstep(0., .005, po) * .004 * devant * corps; c *= 1. - .3 * trait(po - .008, .0009) * devant * corps;
    }
    if (H > 1.5 && H < 2.5) {     // blouson ouvert sur un t-shirt
      float ou = .02 + max(0., p.y - .98) * .085 - ax; float dd = devant * corps; vec3 tee = mix(vec3(.82, .8, .77), vec3(.05), step(.5, dot(uHaut, vec3(.33)))); c = mix(c, tee * (.9 + .15 * pli), zone(ou) * dd); relief += smoothstep(.003, -.004, ou) * .008 * dd;
      c = mix(c, vec3(.65), trait(ou + .004, .0016) * dd); met = trait(ou + .004, .0016) * dd; float cote = max(step(p.y, taille + .05) * corps, bras * step(.89, tb)); relief += cote * sin((p.x + p.z * 1.2 + p.y * bras) * 620.) * .0007 * loin; c *= 1. - .35 * cote; rug = mix(.42, .9, max(cote, zone(ou) * dd));
      c *= 1. - .6 * trait(length(max(abs(vec2(ax - .1, p.y - 1.08) * mat2(.9, .4, -.4, .9)) - vec2(.002, .045), 0.)), .002) * dd;
    }
    if (H > 2.5 && H < 3.5) {     // chemise : patte, boutons, carreaux si rayures
      float dd = devant * corps; relief += smoothstep(.019, .016, ax) * .0018 * dd; c *= 1. - .3 * trait(ax - .017, .0008) * dd; float bo = zone(.0052 - length(vec2(p.x, fract((p.y - .96) * 11.5) / 11.5 - .043))); c = mix(c, vec3(.8), bo * dd); relief += bo * .002 * dd; rug = .7;
      if (Mo > .5 && Mo < 1.5) { vec2 k = abs(fract(vec2(p.x + p.z * .6, p.y) * 14.) - .5); c = mix(uHaut, uHaut * .25, .5 * (step(.25, k.x) + step(.25, k.y))); c = mix(c, vec3(.75), .5 * max(step(.47, k.x), step(.47, k.y))); }
      relief += smoothstep(.0, .004, min(.034 - abs(ax - .085), .04 - abs(p.y - 1.33))) * .002 * step(0., p.x) * dd;
    }
    if (H > 3.5) {                // doudoune : boudins
      float y = mix(p.y * 15.5, tb * 8.5, bras), b = abs(fract(y) - .5) * 2.; relief += (1. - b * b * b) * .016; c *= 1. - .4 * smoothstep(.88, 1., b); rug = .34; float z = trait(ax, .005) * devant * corps; c = mix(c, vec3(.02), z); met = z * .5;
    }
    if (Mo > 2.5 && devant > .5 && corps > .5 && abs(p.y - 1.32) < .12 && ax < .11) {
      vec2 q = vec2(ax, p.y - 1.325) * 1.15; float m = zone(1. - length((q - vec2(0., .012)) / vec2(.0125, .021))) + zone(1. - length((q - vec2(0., -.034)) / vec2(.0085, .036))) + zone(1. - length((q - vec2(0., .042)) / vec2(.0085, .011)));
      for (int i = 0; i < 3; i++) { float s = float(i) - 1., y = .012 + s * .012; float g = q.x < .048 ? y + q.x * (.62 + s * .5) : y + .048 * (.62 + s * .5) + (q.x - .048) * (s < -.5 ? -1.9 : s < .5 ? -.75 : .5); m += trait(q.y - g, .0026) * step(.008, q.x) * step(q.x, .088 - .012 * abs(s)); }
      vec2 a = q - vec2(.036, -.018); a = mat2(.8, -.6, .6, .8) * a; m += trait(length(a / vec2(.036, .0125)) - 1., .1); c = mix(c, mix(vec3(.9), teinte(176., 14., 28.), step(.3, dot(uHaut, vec3(.33)))), min(1., m));
    }
    c *= 1. - .3 * trait(p.y - taille - .012, .0012) * corps; if (H < 1.5 || H > 3.5) { relief += smoothstep(.1, .094, cou) * .002; c *= 1. - .2 * trait(cou - .098, .0012); }
    c *= mix(1., .55, smoothstep(.012, .0, p.y - taille) * corps);
  } else if (p.y < taille + .02 && ax < .26) {
    float bord = B > 2.5 ? .545 : .1, cheville = C > .5 ? .2 : .115; float cote = abs(p.z + .01);
    if (p.y > bord) {
      c = uBas; rug = .9; relief += pli * .006; float gen = exp(-pow((p.y - .5) * 9., 2.)); relief += gen * sin(p.y * 190. + p.x * 50. + pli * 6.) * .0012;
      if (B < .5) { relief += trame * .0001; c = mix(c, c * 1.5 + .05, .45 * smoothstep(.06, .0, abs(ax - .1)) * smoothstep(.3, .55, p.y) * smoothstep(.85, .65, p.y) * devant) * (.85 + .25 * trame + .2 * (pli - .7)); vec3 fil = teinte(196., 130., 54.); float co = trait(cote - .006, .0007) * step(.1, ax) * step(.35, fract(p.y * 90.)); float po = trait(length(vec2(ax - .165, p.y - .935)) - .07, .0008) * devant + trait(max(abs(ax - .078) * 1.1, abs(p.y - .855)) - .05, .0008) * (1. - devant); c = mix(c, fil, (co + po) * .7 * loin); }
      else if (B < 1.5) { float ba = step(cote, .016) * step(.1, ax); c = mix(c, vec3(.85), ba); float ct = step(p.y, .16); relief += ct * sin((p.x + p.z) * 620.) * .0006 * loin; }
      else if (B < 2.5) { float po = min(.05 - abs(p.z), .07 - abs(p.y - .63)) * step(.1, ax); relief += smoothstep(0., .006, po) * .006; c *= 1. - .35 * trait(po - .004, .0008) - .35 * trait(p.y - .67, .001) * step(0., po); }
      else { c *= 1. - .3 * trait(p.y - bord - .018, .001); c = mix(c, vec3(.8), step(cote, .006) * step(.1, ax)); }
      c *= 1. - .35 * trait(ax - .012, .006) * step(p.y, .9) * 0.; c *= mix(.6, 1., smoothstep(0., .01, p.y - bord));
    } else if (p.y < .2 && p.y < cheville) {
      c = uPieds; rug = .55; float sem = step(p.y, .034), av = smoothstep(.06, .065, p.z);
      vec3 gomme = C > 1.5 ? vec3(.03) : vec3(.84, .82, .78); relief += sem * .004; if (C < 1.5) { float bt = step(p.y, .062) * av * step(.5, C); c = mix(c, gomme, max(sem, bt)); float la = step(ax, .135) * step(.095, ax) * step(.045, p.y) * step(-.01, p.z) * step(.3, fract((p.z - p.y * .6) * 60.)); c = mix(c, vec3(.88), la * .9); relief += la * .002; float vi = trait((p.z - .01) * .8 + (p.y - .06) * 1.2, .006) * step(p.y, .085) * step(.5, 1. - C) * (1. - sem); c = mix(c, mix(vec3(.05), vec3(.9), step(dot(uPieds, vec3(.33)), .3)), vi); } else { c = mix(c, gomme, sem); rug = .38; relief += smoothstep(.0, .004, .13 - p.y) * .002; }
    } else if (p.y < .24) { c = vec3(.82); relief += sin(p.y * 800.) * .0004 * loin; rug = .95; }      // chaussettes
    else { float g = texture2D(uBruit, p.xy * 9.).r; c = peau * (.92 + .14 * g); }
  }
  ${glVisage}`;

function volumes(t) {
  const H = t.haut, a = { tshirt: 1, sweat: 1.1, blouson: 1.1, chemise: 1, doudoune: 1.3 }[H], long = H !== 'tshirt';
  return ({ J, V, T, cone, oeuf, creux }) => {
    oeuf('torse', T(0, 1.315, 0), V(.19 * Math.sqrt(a), .17, .13 * a), .05); oeuf('dos', T(0, 1.13, .004), V(.158 * a, .16, .122 * a), .06); oeuf('bassin', T(0, 1.0, .002), V(.158 * a, H === 'doudoune' ? .075 : .085, .124 * a), .04);
    if (H === 'sweat') { oeuf('torse', T(0, 1.5, -.085), V(.1, .05, .06), .03); cone('torse', T(.07, 1.52, -.04), .028, T(.045, 1.47, .075), .018, .02); cone('torse', T(-.07, 1.52, -.04), .028, T(-.045, 1.47, .075), .018, .02); }
    if (H === 'doudoune') for (let i = 0; i < 12; i++) { const u = i / 12 * 6.283, w = (i + 1) / 12 * 6.283, P = u => T(Math.sin(u) * .088, 1.498 - Math.cos(u) * .016, -.01 + Math.cos(u) * .088); cone('torse', P(u), .028, P(w), .028, .02); }
    for (const [s, c] of [['G', 1], ['D', -1]]) {
      const B = J['bras' + s].p, A = J['avant' + s].p, M = J['main' + s].p, K = J['cuisse' + s].p, G = J['tibia' + s].p, F = J['pied' + s].p, l = (a, b, u) => a.clone().lerp(b, u);
      cone('bras' + s, l(B, A, 0), .071 * a, l(B, A, long ? 1 : .68), (long ? .056 : .068) * a, .03); if (long) { cone('avant' + s, l(A, M, 0), .056 * a, l(A, M, .8), .05 * a, .02); cone('avant' + s, l(A, M, .84), .041 * a, l(A, M, .96), .037 * a, .008); }
      const b = { jean: 1, jogging: 1.08, cargo: 1.14, short: 1.16 }[t.bas];
      cone('cuisse' + s, l(K, G, -.02), .094 * b, l(K, G, t.bas === 'short' ? .74 : 1), (t.bas === 'short' ? .09 : .07) * b, .03);
      if (t.bas !== 'short') { cone('tibia' + s, l(G, F, 0), .069 * b, l(G, F, t.bas === 'jogging' ? .8 : .92), (t.bas === 'jogging' ? .058 : .063) * b, .02); if (t.bas === 'cargo') oeuf('cuisse' + s, l(K, G, .68).add(V(c * .07, 0, 0)), V(.03, .07, .05), .02); }
      if (t.chaussures !== 'baskets') cone('tibia' + s, F.clone().add(V(0, .11, .0)), .05, F.clone().add(V(0, 0, .005)), .05);
      cone('pied' + s, V(F.x, .05, F.z - .02), .047, V(F.x + c * .01, .036, F.z + .145), .039); oeuf('pied' + s, V(F.x + c * .006, .012, F.z + .065), V(.054, .019, .148), .006); cone('pied' + s, V(F.x, .085, F.z + .005), .04, V(F.x + c * .006, .05, F.z + .1), .034);
    }
  };
}

const pieces = t => o => {
  const { V, nappe, cone, boule, gaine, piece, THREE } = o, T = { couleur: t.teteC, rug: .85 }, H = { couleur: t.hautC, rug: .85 };
  tete(o, { couvert: t.tete !== 'rien', lunettes: { rouges: '#8a0614', soleil: '#0a0b0e', aucune: null }[t.lunettes], monture: t.lunettes === 'soleil' ? '#0c0c0e' : '#17131a', verre: t.lunettes === 'rouges' ? .35 : 0 });
  const dome = (r, y, f, m) => { const g = new THREE.SphereGeometry(1, 26, 12, 0, 6.2832, 0, f); g.scale(r.x, r.y, r.z); g.translate(0, y, -.008); piece('tete', g, m); };
  if (t.tete === 'casquette') { dome(V(.094, .084, .111), 1.752, 1.6, T); nappe('tete', (u, v) => { const a = (u - .5) * 2.1, r = .1 + v * .075 * Math.cos(a * .9); return V(Math.sin(a) * (.093 + v * .012), 1.757 - Math.abs(u - .5) ** 2 * .05 - v * .012, -.01 + Math.cos(a) * r + .004); }, 16, 5, .005, T); boule('tete', V(0, 1.838, -.008), .007, T, 1); gaine('tete', V(0, 1.747, -.008), V(0, 1.762, -.008), () => .0955, V(0, 0, 1), 3.14, T, { nu: 1, nv: 28, plat: 1.18, ep: .004 }); }
  if (t.tete === 'bonnet') { dome(V(.097, .108, .113), 1.75, 1.62, T); for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283, P = y => V(Math.sin(a) * .1, y, -.008 + Math.cos(a) * .116); cone('tete', P(1.737), P(1.782), .0072, .0072, T, 5); } boule('tete', V(0, 1.868, -.008), .026, { couleur: t.hautC, rug: 1 }, 2); }
  if (t.haut === 'sweat') for (const c of [1, -1]) { cone('torse', V(c * .036, 1.478, .108), V(c * .042, 1.36, .142), .0035, .0035, { couleur: '#e9e6df', rug: .8 }, 5); cone('torse', V(c * .042, 1.36, .142), V(c * .0425, 1.34, .143), .0045, .0045, { couleur: '#8d9096', rug: .3, met: .8 }, 6); }
  const col = (c, f) => nappe('torse', (w, v) => f(c > 0 ? w : 1 - w, v, c), 14, 4, .004, H);
  if (t.haut === 'chemise') for (const c of [1, -1]) col(c, (u, v) => { const a = .28 + u * 2.87, r = .08 + v * .026; return V(c * Math.sin(a) * r, 1.535 - .03 * Math.cos(a) * (1 - u * .4) - v * (.045 - u * .01), -.008 + Math.cos(a) * r * 1.02); });
  if (t.haut === 'blouson') for (const c of [1, -1]) col(c, (u, v) => { const a = .32 + u * 2.83, r = .084 + v * .004; return V(c * Math.sin(a) * r, 1.468 + .022 * u + v * .05, -.014 + Math.cos(a) * r * 1.05); });
};

const complet = t => ({ ...DEFAUT[0], ...t });
export const CIVIL = {
  nom: 'Mode normal', options: OPTIONS, couleurs: COULEURS, defaut: DEFAUT, complet,
  mouvement: { marche: 2.4, course: 6.6, saut: 6.6, gravite: 19 },
  // `forme` : tant qu'elle ne change pas, le moteur garde le même corps.
  habiller(tenue) {
    const t = complet(tenue); U.uHaut.value.set(t.hautC); U.uBas.value.set(t.basC); U.uPieds.value.set(t.chaussuresC); U.uCoupe.value.set(rang('haut', t.haut), rang('motif', t.motif), rang('bas', t.bas), rang('chaussures', t.chaussures));
    return {
      id: 'mefstique-civil', forme: [t.haut, t.bas, t.chaussures].join(), details: [t.tete, t.teteC, t.lunettes, t.haut, t.hautC].join(), morphologie: { fin: true, epaules: 1.03, hanches: .95, muscle: 1, volumes: volumes(t) },
      accessoires: { pieces: pieces(t), vernis: .05 }, costume: { vernis: .0, uniformes: U, declarations: 'uniform vec3 uHaut, uBas, uPieds; uniform vec4 uCoupe;', glsl },
    };
  },
};
