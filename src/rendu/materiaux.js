// Matériaux de la ville : le shader standard de three.js (PBR) enrichi par nos textures en couches.
import * as THREE from 'three';
import { FACADE } from './facades.js';

export const commun = {           // valeurs partagées par tous les shaders
  uTemps: { value: 0 }, uNuit: { value: 0 }, uBruit: { value: null },
  uPlan: { value: null },                                                            // plans des façades, voir src/ville/facades.js
  // vue aérienne, voir src/ville/photos.js : photo fine (coin x, coin z, côté, présence), fenêtre où elle est juste (centre x, centre z, -, présence de la vue d'ensemble), ville (coin x, coin z, largeur, hauteur)
  uPhoto: { value: null }, uZone: { value: new THREE.Vector4(0, 0, 1, 0) }, uFenetre: { value: new THREE.Vector4() }, uLoin: { value: null }, uVille: { value: new THREE.Vector4(0, 0, 1, 1) },
};

const remplacer = (s, paires) => { for (const [a, b] of paires) { if (!s.includes(a)) throw new Error('shader : ' + a); s = s.replace(a, b); } return s; };
const VERT_MONDE = `#include <begin_vertex>
  vMonde = (modelMatrix * vec4(position, 1.)).xyz;`;
const HASH = `float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 lin(vec3 c){ return c * c * (c * .305306 + .682171) + c * .012523; }`;

// Vue aérienne : rgb = couleur, a = part de la photo. La photo fine se fond dans la vue d'ensemble au bord de la fenêtre.
const PHOTO = `uniform sampler2D uPhoto, uLoin; uniform vec4 uZone, uFenetre, uVille;
vec4 photo(vec2 p, float flou){
  vec2 b = uZone.z * .5 - abs(p - uFenetre.xy);
  vec4 l = vec4(texture2D(uLoin, (p - uVille.xy) / uVille.zw, flou - 2.).rgb, uFenetre.w), c = texture2D(uPhoto, (p - uZone.xy) / uZone.z, flou);
  float a = uZone.w * c.a * smoothstep(0., 70., min(b.x, b.y)); return vec4(mix(l.rgb, c.rgb / max(c.a, .01), a), max(a, l.a));
}`;

export function materiauVille(atlas) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.FrontSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, commun, { uAlbedo: { value: atlas.albedo }, uRelief: { value: atlas.relief } });
    s.vertexShader = remplacer(s.vertexShader, [
      ['#include <common>', `#include <common>
attribute vec4 teinte; attribute vec4 genre; attribute vec3 plan; varying vec2 vPlan; flat varying float vPlace;
varying vec2 vUvF; varying vec3 vMonde, vNorm; varying vec4 vTeinte; flat varying vec4 vGenre;`],
      ['#include <begin_vertex>', VERT_MONDE + ' vUvF = uv; vNorm = normal; vTeinte = teinte; vGenre = genre; vPlan = plan.xy; vPlace = plan.z;'],
    ]);
    s.fragmentShader = remplacer(s.fragmentShader, [
      ['#include <common>', `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray uAlbedo, uRelief; uniform sampler2D uBruit; uniform float uNuit;
varying vec2 vUvF, vPlan; flat varying float vPlace; varying vec3 vMonde, vNorm; varying vec4 vTeinte; flat varying vec4 vGenre;
vec4 gRel; vec3 gT, gB, gN; float gLum, gMetal;
${HASH}
${PHOTO}
${FACADE}`],
      ['#include <map_fragment>', `
  gN = normalize(vNorm); int releve = int(vPlace + .5); vec3 oeil = normalize(cameraPosition - vMonde); float finesse = max(length(dFdx(vPlan)), length(dFdy(vPlan)));
  gT = abs(gN.y) > .995 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), gN));
  gB = cross(gN, gT);
  int type = int(vGenre.y + .5); float style = vGenre.x, graine = floor(vTeinte.a * 255. + .5);
  vec2 st = vec2(dot(vMonde, gT), dot(vMonde, gB)), cle = vec2(0.); float couche; bool fenetre = false;
  if (releve > 0) { type = 1; couche = style * 4. + 3.; st /= style == 6. ? 1.7 : 3.; }
  else if (type == 0) {
    vec2 f = floor(vUvF); cle = f + graine;
    if (vUvF.y < 0. || vUvF.y >= vGenre.z) { couche = style * 4. + 3.; st /= 3.; }
    else { fenetre = true; st = vUvF; couche = style * 4. + (f.y < .5 && vGenre.z > 1.5 ? 0. : hash(cle * 1.7) < .62 ? 1. : 2.); }
  }
  else if (type == 1) { couche = style * 4. + 3.; st /= 3.; }
  else if (type == 2) { couche = 32.; st /= 2.2; }
  else if (type == 3) { couche = 33.; st /= 3.; }
  else if (type == 4) { couche = 34.; st /= 2.6; }
  else if (type == 7) { couche = 36.; st /= 2.5; }
  else { couche = 35.; st /= 3.; }
  vec2 dx = dFdx(type == 0 && fenetre ? vUvF : st), dy = dFdy(type == 0 && fenetre ? vUvF : st);
  vec3 uvc = vec3(st, couche);
  vec4 alb = textureGrad(uAlbedo, uvc, dx, dy); gRel = textureGrad(uRelief, uvc, dx, dy);
  vec3 coul = releve > 0 ? lin(vec3(plan(releve + (vPlan.y < float(plan(releve + 1).x | plan(releve + 1).y << 8u) * .02 ? 3 : 2)).rgb) / 255.) : lin(vTeinte.rgb);
  if (releve > 0 && style == 6.) { alb.rgb = mix(alb.rgb, vec3(.8), .6); gRel.rg = mix(gRel.rg, vec2(.5), .6); }      // pierre de taille, joints fins
  vec3 c = alb.rgb * mix(vec3(1.), coul, alb.a);
  // salissures, coulures et variations d'enduit
  vec2 w = vec2(dot(vMonde, gT), vMonde.y);
  float n1 = texture2D(uBruit, w / 41.).r, n2 = texture2D(uBruit, vec2(w.x / 5., w.y / 38.)).g, n3 = texture2D(uBruit, w / 3.1).a;
  float mur = 1. - step(.7, abs(gN.y));
  c *= mix(1., .80 + .34 * n1, .85) * mix(1., .86 + .24 * n2, mur * (1. - gRel.a)) * (.94 + .12 * n3);
  if (type == 0) c *= mix(.62, 1., smoothstep(-.4, .35, vUvF.y));
  if (type == 2 || type == 3) { float mousse = smoothstep(.55, .8, texture2D(uBruit, vMonde.xz / 23.).b); c = mix(c, c * vec3(.62, .66, .5), mousse * .6); }
  if (type == 2) c = mix(vec3(dot(c, vec3(.35, .5, .15))), c, .84) * vec3(1.12, 1.08, .98);
  gLum = 0.; gMetal = type == 5 ? .55 : type == 6 ? .9 : type == 4 ? .35 : 0.;
  if (type == 9) {   // garde-corps ajouré
    float l = dot(vMonde, gT), h = vUvF.y * 3., px = max(fwidth(l), .002); bool lisse = h > .93 || (h > .07 && h < .12);
    if (!lisse && (px > .05 ? hash(floor(gl_FragCoord.xy)) > .22 : abs(fract(l / .12) - .5) > .11)) discard; c = coul; gRel = vec4(.5, .5, .5, 0.);
  }
  if (type == 8) {   // haie taillée : feuillage en touffes
    vec2 f = abs(gN.y) > .7 ? vMonde.xz : w; vec4 t1 = texture2D(uBruit, f / 1.3), t2 = texture2D(uBruit, f * 1.7); float t = t1.r * .45 + t1.a * .2 + t2.a * .35;
    c = coul * mix(.35, 1.7, t) * vec3(.95 + .2 * n1, 1., .9); gRel = vec4(t1.g * .7 + .15, t2.b * .7 + .15, .95, 0.);
  }
  if (type == 6) { c = vec3(1., .71, .26); gRel = vec4(.5, .5, .28, 0.); }
  if (type >= 2 && type <= 4 && gN.y > .5) {   // vrais toits
    vec4 ph = photo(vMonde.xz, 0.); c = mix(c, ph.rgb * (.86 + .28 * n3), ph.a); gMetal *= 1. - ph.a; gRel.b = mix(gRel.b, .9, ph.a);
  }
  if (fenetre && gRel.a > .01) {
    float h = hash(cle * 3.1 + 7.), h2 = hash(cle + 19.);
    c = mix(c, mix(vec3(.02, .025, .03), vec3(.32, .29, .24), step(.72, h2) * .5), gRel.a * .75);
    gLum = gRel.a * step(1. - .55 * uNuit, h) * (.35 + h2); gMetal = gRel.a * .55 * (style == 4. ? 1.25 : 1.);
    if (style == 4.) c = mix(c, coul * .35, gRel.a * .6);
  }
  if (releve > 0) {
    float brut = gRel.b; vec2 bosse = gRel.rg; Baie ba = facade(releve, vPlan.xy, vec3(dot(oeil, gT), oeil.y, dot(oeil, gN)), finesse, graine, coul, c, finesse < .4);
    c = mix(c, ba.c * (.92 + .16 * n3), ba.part); gRel = vec4(mix(bosse, vec2(.5), ba.part), mix(brut, ba.rugueux, ba.part), 0.); gMetal = ba.metal * ba.part;
    gLum = ba.lueur * ba.part * uNuit; if (ba.part > .5) gN = normalize(gT * ba.n.x + vec3(0., ba.n.y, 0.) + gN * ba.n.z);
  }
  diffuseColor.rgb = c;`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRel.b, .06, 1.);'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;'],
      ['#include <normal_fragment_maps>', `vec3 nt = vec3(gRel.rg * 2. - 1., 0.); nt.z = sqrt(max(.05, 1. - dot(nt.xy, nt.xy)));
  normal = normalize((viewMatrix * vec4(gT * nt.x + gB * nt.y + gN * nt.z, 0.)).xyz);`],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += gLum * uNuit * mix(vec3(1., .62, .28), vec3(1., .85, .62), hash(cle_())) * 1.6;'],
    ]).replace('void main() {', 'vec2 cle_(){ return floor(vUvF) + 3.; }\nvoid main() {');
  };
  return m;
}

export function materiauSol(carte, D, solRouge) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, commun, {
      uCarte: { value: carte }, uOrig: { value: new THREE.Vector4(D.x0, D.z0, D.largeur, D.hauteur) },
      uRouge: { value: (solRouge ?? [[0, 0], [0, 0], [0, 0], [0, 0]]).map(p => new THREE.Vector2(...p)) },
    });
    s.vertexShader = remplacer(s.vertexShader, [['#include <common>', '#include <common>\nvarying vec3 vMonde;'], ['#include <begin_vertex>', VERT_MONDE]]);
    s.fragmentShader = remplacer(s.fragmentShader, [
      ['#include <common>', `#include <common>
uniform sampler2D uCarte, uBruit; uniform vec4 uOrig; uniform vec2 uRouge[4]; varying vec3 vMonde; float gR; vec3 gNs;
${HASH}
${PHOTO}
float cote(vec2 p, vec2 a, vec2 b){ vec2 d = normalize(b - a); return dot(p - a, vec2(-d.y, d.x)); }`],
      ['#include <map_fragment>', `
  vec2 p = vMonde.xz;
  vec4 sd = (texture2D(uCarte, (p - uOrig.xy) / uOrig.zw) * 255. - 128.) / 10.;
  if (sd.a > 0.) discard;
  float flou = max(fwidth(p.x) + fwidth(p.y), .04), pres = 1. - smoothstep(.02, .12, flou);
  vec4 g1 = texture2D(uBruit, p / 37.), g2 = texture2D(uBruit, p / 7.3), g3 = texture2D(uBruit, p / 1.7);
  vec4 g4 = texture2D(uBruit, p * 1.9); float grain = mix(g3.a, g4.a * .6 + g4.b * .4, pres), large = g1.r * .6 + g1.g * .4;
  gNs = vec3(0., 1., 0.); gR = .95;
  // trottoir : bitume clair et joints
  vec3 trot = vec3(.262, .245, .218) * (.72 + .5 * large) * (.78 + .44 * grain);
  vec2 dl = abs(fract(p * vec2(.83, .83) + .5) - .5); trot *= 1. - .22 * (1. - smoothstep(.006, .016, min(dl.x, dl.y))) * pres;
  // chaussée
  float route = smoothstep(-flou, flou, sd.r);
  vec3 bit = vec3(.075, .077, .082) * (.75 + .5 * large) * (.8 + .4 * grain);
  bit *= 1. - .25 * smoothstep(.62, .7, g2.b) * pres;
  // herbe
  float vert = smoothstep(-flou - .15 * g3.r, flou, sd.g + (g3.g - .5) * .35);
  vec3 herbe = mix(vec3(.075, .115, .028), vec3(.15, .17, .052), g2.r * .6 + large * .4) * (.62 + .76 * mix(.5, grain, pres));
  // pavés
  vec2 q = p * vec2(5.2, 5.2); q.x += mod(floor(q.y), 2.) * .5; vec2 f = abs(fract(q) - .5);
  float joint = smoothstep(.36, .49, max(f.x, f.y)) * pres;
  vec3 pave = vec3(.30, .275, .24) * (.72 + .5 * mix(.5, hash(floor(q)), pres)) * (1. - .55 * joint) * (.85 + .3 * large);
  float pv = smoothstep(-flou, flou, sd.b);
  vec3 c = mix(trot, pave, pv); c = mix(c, herbe, vert); c = mix(c, bit, route);
  // vrai sol : la photo de loin ; de près, où elle serait floue, sa teinte sur une matière dessinée
  vec4 ph = photo(p, 0.);
  if (ph.a > 0.) {      // pelouse connue de la carte mais grise sur la photo, car à l'ombre
    float terne = 1. - smoothstep(.1, .3, (max(ph.r, max(ph.g, ph.b)) - min(ph.r, min(ph.g, ph.b))) / max(ph.g, .01));
    ph.rgb = mix(ph.rgb, dot(ph.rgb, vec3(.33)) * vec3(.85, 1.2, .4), vert * terne * .75);
    vec3 t = photo(p, 2.5).rgb; float lt = dot(t, vec3(.3, .6, .1)), proche = 1. - smoothstep(12., 55., length(vMonde - cameraPosition));
    float plante = smoothstep(.0, .12, (t.g - max(t.r, t.b)) / lt); plante = max(plante, vert * .85) * (1. - route);
    vec3 dur = mix(trot / vec3(.262, .245, .218), pave / vec3(.30, .275, .24), pv); dur = mix(dur, bit / vec3(.075, .077, .082), route);
    vec3 net = mix(mix(trot, pave, pv), bit, route), sol = mix(mix(ph.rgb, t, .75) * dur, net, mix(.5, .8, route));      // moitié teinte réelle, moitié matière
    vec3 matiere = mix(sol, mix(t * 1.1, herbe, .7) * (.7 + .6 * grain), plante);
    c = mix(c, mix(ph.rgb * mix(1., .72 + .56 * grain, pres), matiere, proche), ph.a);
    vert = mix(vert, plante, ph.a);
  }
  // bordure de trottoir et caniveau
  float bord = smoothstep(-.32, -.26, sd.r) * (1. - smoothstep(-.06, 0., sd.r)) * (1. - vert * .7) * (1. - smoothstep(.1, .5, flou));
  c = mix(c, vec3(.42, .41, .38), bord); c *= 1. - .4 * smoothstep(.0, .05, sd.r) * (1. - smoothstep(.05, .4, sd.r)) * (1. - smoothstep(.1, .5, flou));
  // sable rouge (place Bellecour)
  float r = min(min(cote(p, uRouge[1], uRouge[0]), cote(p, uRouge[2], uRouge[1])), min(cote(p, uRouge[3], uRouge[2]), cote(p, uRouge[0], uRouge[3])));
  r = max(r, -max(max(cote(p, uRouge[1], uRouge[0]), cote(p, uRouge[2], uRouge[1])), max(cote(p, uRouge[3], uRouge[2]), cote(p, uRouge[0], uRouge[3]))));
  c = mix(c, vec3(.40, .205, .12) * (.8 + .3 * large) * (.85 + .3 * grain), smoothstep(9., 9. + flou, r) * (1. - route) * (1. - vert));
  gNs.xz = ((g3.rg - .5) * .25 + (vec2(grain, g3.b) - .5) * .35 * (vert + .4)) * pres;
  gR = mix(.93, .82, route);
  diffuseColor.rgb = c;`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = gR;'],
      ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(gNs.x, 0., gNs.z, 0.)).xyz);'],
    ]);
  };
  return m;
}

export function materiauEau() {
  const m = new THREE.MeshStandardMaterial({ color: 0x24382f, roughness: .07, metalness: .35 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, commun);
    s.vertexShader = remplacer(s.vertexShader, [['#include <common>', '#include <common>\nvarying vec3 vMonde;'], ['#include <begin_vertex>', VERT_MONDE]]);
    s.fragmentShader = remplacer(s.fragmentShader, [
      ['#include <common>', '#include <common>\nuniform sampler2D uBruit; uniform float uTemps; varying vec3 vMonde;'],
      ['#include <normal_fragment_maps>', `vec2 p = vMonde.xz; float t = uTemps, d = length(vViewPosition);
  vec3 a = texture2D(uBruit, p / 31. + vec2(t * .012, t * .02)).rgb + texture2D(uBruit, p.yx / 11. - vec2(t * .03, t * .011)).gbr + texture2D(uBruit, p / 3.7 + vec2(-t * .05, t * .06)).brg;
  vec2 o = (a.xy - 1.5) * .2 / (1. + d * .003);
  normal = normalize((viewMatrix * vec4(o.x, 1., o.y, 0.)).xyz);`],
    ]);
  };
  return m;
}
