// Êtres vivants dessinés en nombre : une seule géométrie, un seul appel de dessin. Les membres se plient dans le shader, pas dans le code.
//   pièce : [géométrie, couleur ou zone, { membre, cote, y, z, genou, option }]
//   zone : 0 à 3, teinte propre à chaque individu (pour un passant : peau, haut, bas, cheveux)
//   membre : 1 jambe, 2 bras, 3 aile, 4 tête, 5 queue ; y, z : articulation ; genou : hauteur du genou ou du coude, pour la moitié basse du membre
//   option : pièce facultative, montrée si ce bit figure dans les options de l'individu
import * as THREE from 'three';

export const MEMBRE = { jambe: 1, bras: 2, aile: 3, tete: 4, queue: 5 };
export const GESTE = { rien: 0, salut: 1, peur: 2, telephone: 3, parle: 4, baisse: 5 };

export function assembler(pieces) {
  const P = [], N = [], C = [], I = [], M = [], idx = [], c = new THREE.Color();
  for (const [g, teinte, { membre = 0, cote = 0, y = 0, z = 0, genou = -9, option = -1, nuance = 1 } = {}] of pieces) {
    const k = P.length / 3, p = g.attributes.position, n = g.attributes.normal, zone = typeof teinte === 'number' ? teinte : -1; if (zone < 0) c.set(teinte); else c.setScalar(nuance);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); I.push(zone, option, membre); M.push(cote, y, z, genou); }
    for (let i = 0, l = g.index?.count ?? p.count; i < l; i++) idx.push(k + (g.index ? g.index.getX(i) : i));
  }
  const g = new THREE.BufferGeometry(); for (const [nom, t, l] of [['position', P, 3], ['normal', N, 3], ['aCouleur', C, 3], ['aInfo', I, 3], ['aMembre', M, 4]]) g.setAttribute(nom, new THREE.Float32BufferAttribute(t, l)); return g.setIndex(idx);
}

// iAllure : phase du pas, ampleur (0 arrêté, 1 marche), geste, options (bits)
const PLIER = `
attribute vec3 aCouleur, aInfo, iT0, iT1, iT2, iT3; attribute vec4 aMembre, iAllure; varying vec3 vTeinte;
void tourner(inout vec3 p, inout vec3 n, float y, float z, float a){ float c = cos(a), s = sin(a); vec2 q = p.yz - vec2(y, z); p.yz = vec2(q.x * c - q.y * s, q.x * s + q.y * c) + vec2(y, z); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
void plier(inout vec3 p, inout vec3 n){
  float zone = aInfo.x, m = aInfo.z, c = aMembre.x, f = iAllure.x, k = iAllure.y, g = iAllure.z;
  vTeinte = aCouleur * (zone < -.5 ? vec3(1.) : zone < .5 ? iT0 : zone < 1.5 ? iT1 : zone < 2.5 ? iT2 : iT3);
  if (aInfo.y > -.5 && mod(floor(iAllure.w / exp2(aInfo.y) + .001), 2.) < .5) { p = vec3(0.); return; }
  if (m > .5 && m < 1.5) { if (aMembre.w > 0.) tourner(p, n, aMembre.w, aMembre.z, max(0., cos(f) * c) * k * .95); tourner(p, n, aMembre.y, aMembre.z, -sin(f) * c * .52 * k); }
  else if (m > 1.5 && m < 2.5) {
    float e = sin(f) * c * .5 * k, o = -.18 - .4 * k; bool droit = c < 0.;
    if (g > .5 && g < 1.5 && droit) { e = -2.75; o = -.25 + sin(f * 3.) * .45; } else if (g > 1.5 && g < 2.5) { e = -2.5 + sin(f * 2. + c) * .25; o = -.5; }
    else if (g > 2.5 && g < 3.5 && droit) { e = -.75; o = -1.75; } else if (g > 3.5 && g < 4.5) { e = -.35 + .2 * sin(f * 1.3 + c * 2.); o = -1.1 + .35 * sin(f * 1.7 + c); }
    if (aMembre.w > 0.) tourner(p, n, aMembre.w, aMembre.z, o); tourner(p, n, aMembre.y, aMembre.z, e);
  }
  else if (m > 2.5 && m < 3.5) { float a = sin(f) * .95 * c * k, x = p.x - c * aMembre.z, s = sin(a), q = cos(a); x *= mix(.12, 1., k); p.z -= (1. - k) * abs(p.x) * .35; p.x = c * aMembre.z + x * q; p.y += x * s; }
  else if (m > 3.5 && m < 4.5) { if (g > 4.5) tourner(p, n, aMembre.y, aMembre.z, .95 + .35 * sin(f * 5.)); else p.z += sin(f * 2.) * .025 * k * aMembre.x; }
  else if (m > 4.5) p.x += sin(f * 2.6) * (aMembre.z - p.z) * .35 * c;
}`;

export function matiere(rugosite = .82) {
  const m = new THREE.MeshStandardMaterial({ roughness: rugosite }), d = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => 'vivant'; d.customProgramCacheKey = () => 'vivant-ombre';
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PLIER}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, place = position; plier(place, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = place;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTeinte;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vTeinte;');
  };
  d.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PLIER}`).replace('#include <begin_vertex>', 'vec3 transformed = position, droite = vec3(0., 1., 0.); plier(transformed, droite);'); };
  return { m, d };
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3();
// Tous les individus d'un genre. Chaque image : vider(), poser() pour chacun de ceux qu'on voit, puis finir().
export class Troupe {
  constructor(scene, geo, max, { ombre = true, matieres = matiere() } = {}) {
    this.max = max; this.n = 0; const i = this.maille = new THREE.InstancedMesh(geo, matieres.m, max); i.customDepthMaterial = matieres.d; i.castShadow = ombre; i.receiveShadow = true; i.frustumCulled = false; i.visible = false; i.count = 0;
    this.allure = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); geo.setAttribute('iAllure', this.allure); this.teintes = [0, 1, 2, 3].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); geo.setAttribute('iT' + k, a); return a; }); scene.add(i);
  }
  vider() { this.n = 0; }
  // teintes : 4 THREE.Color
  poser(x, y, z, angle, taille, teintes, phase = 0, ampleur = 0, geste = 0, options = 0, tangage = 0, roulis = 0) {
    if (this.n >= this.max) return; const i = this.n++; this.maille.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(tangage, angle, roulis)), S.setScalar(taille))); this.allure.setXYZW(i, phase % 62.8319, ampleur, geste, options); for (let k = 0; k < 4; k++) teintes[k].toArray(this.teintes[k].array, i * 3);
  }
  finir() { const m = this.maille; m.count = this.n; if (m.visible = this.n > 0) { m.instanceMatrix.needsUpdate = this.allure.needsUpdate = true; for (const t of this.teintes) t.needsUpdate = true; } }
}
