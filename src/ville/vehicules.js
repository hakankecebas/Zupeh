// Formes des véhicules, tournées vers x et posées sur y = 0. Ce qui est blanc prend la couleur de chaque exemplaire.
import * as THREE from 'three';
import { commun } from '../rendu/materiaux.js';
import { fusion } from '../rendu/fusion.js';

export const TEINTES = ['#d9dadb', '#d9dadb', '#1a1c1f', '#1a1c1f', '#6f7478', '#6f7478', '#24344f', '#7a1717', '#3c4a40', '#b9ad96', '#1f4e79', '#a84b1e'];

const profil = (pts, l, bord = true) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: l, bevelEnabled: bord, bevelSize: .06, bevelThickness: .07, bevelSegments: 1, curveSegments: 1 }); return g.translate(0, 0, -l / 2); };
const boite = (x, y, z, a, b, c) => new THREE.BoxGeometry(x, y, z).translate(a, b, c);
const CAISSE = [[-2.05, .38], [2.0, .38], [2.08, .62], [1.98, .84], [1.05, .95], [-1.75, .98], [-2.05, .88]], VITRE = [[-1.75, .95], [1.0, .93], [.35, 1.38], [-1.2, 1.4]], PAVILLON = [[-1.12, 1.38], [.28, 1.38], [.2, 1.43], [-1.05, 1.44]];
function roues(L, xs, z, r = .33, fin = true) {
  for (const x of xs) for (const c of [-z, z]) { L.push({ geo: new THREE.CylinderGeometry(r, r, .2, fin ? 14 : 8).rotateX(Math.PI / 2).translate(x, r, c), coul: '#0b0b0c' }); if (fin) L.push({ geo: new THREE.CylinderGeometry(r * .58, r * .58, .215, 8).rotateX(Math.PI / 2).translate(x, r, c), coul: '#8a8d90' }); }
}
function feux(L, avant, arriere, y, z) { for (const c of [-z, z]) { L.push({ geo: boite(.06, .13, .34, avant, y, c), coul: '#f4f1e4', lueur: 5 }, { geo: boite(.06, .13, .3, -arriere, y + .08, c), coul: '#8c0d0d', lueur: 4 }); } }

export function voiture() {
  const L = [{ geo: profil(CAISSE, 1.6), coul: '#ffffff' }, { geo: profil(VITRE, 1.36), coul: '#07090b' }, { geo: profil(PAVILLON, 1.24), coul: '#ffffff' }]; roues(L, [-1.3, 1.3], .78); feux(L, 2.1, 2.1, .69, .6); return fusion(L);
}
// La même de loin, en huit fois moins de triangles.
export function voitureLoin() {
  const L = [{ geo: profil(CAISSE, 1.72, false), coul: '#ffffff' }, { geo: profil(VITRE, 1.46, false), coul: '#07090b' }, { geo: new THREE.PlaneGeometry(1.45, 1.34).rotateX(-Math.PI / 2).translate(-.4, 1.43, 0), coul: '#ffffff' }]; roues(L, [-1.3, 1.3], .78, .33, false); return fusion(L);
}
export function camionnette() {
  const L = [{ geo: profil([[-2.6, .42], [2.5, .42], [2.58, .8], [2.45, 1.12], [1.75, 1.28], [1.1, 2.2], [.9, 2.32], [-2.5, 2.36], [-2.6, 2.2]], 1.78), coul: '#ffffff' }, { geo: profil([[1.15, 1.3], [1.68, 1.3], [1.14, 2.08], [.62, 2.08], [.62, 1.3]], 1.84), coul: '#07090b' }, { geo: new THREE.PlaneGeometry(1.5, 1.05).rotateY(Math.PI / 2).rotateZ(.617).translate(1.56, 1.72, 0), coul: '#07090b' }, { geo: boite(.05, 1.5, .03, -2.68, 1.4, 0), coul: '#6f7478' }];
  for (const c of [-1, 1]) L.push({ geo: boite(.03, 1.5, .02, -.5, 1.35, c * .965), coul: '#6f7478' }, { geo: boite(2.1, .04, .02, -1.55, 1.55, c * .965), coul: '#6f7478' }); roues(L, [-1.65, 1.65], .86, .36); feux(L, 2.6, 2.68, .86, .72); return fusion(L);
}
export function bus() {
  const L = [{ geo: boite(11.4, 1.05, 2.5, 0, .88, 0), coul: '#ffffff' }, { geo: boite(11.3, 1.25, 2.46, 0, 2.0, 0), coul: '#0a0d10' }, { geo: boite(11.4, .42, 2.5, 0, 2.82, 0), coul: '#f2f2f0' }, { geo: boite(5, .22, 1.7, -1.5, 3.13, 0), coul: '#c9cccd' }, { geo: boite(.06, .26, 1.5, 5.72, 2.82, 0), coul: '#ffb02e', lueur: 2.5 }];
  for (const c of [-1, 1]) { for (const x of [-4.2, -2.1, .1, 2.2, 4.3]) L.push({ geo: boite(.1, 1.25, .03, x, 2.0, c * 1.24), coul: '#e9e9e6' }); L.push({ geo: boite(1.1, .2, .03, 4.3, 2.82, c * 1.26), coul: '#ffb02e', lueur: 2.5 }); }
  // éclairage intérieur, visible la nuit à travers les vitres
  for (const c of [-1, 1]) L.push({ geo: boite(10.6, .5, .02, 0, 2.3, c * 1.235), coul: '#3c3a33', lueur: 7 }); for (const x of [-.1, 3.4, -3.6]) for (let i = 0; i < 2; i++) L.push({ geo: boite(.04, 2, .04, x + i * 1.2, 1.5, 1.25), coul: '#15181a' });
  roues(L, [-3.3, 3.6], 1.16, .48); feux(L, 5.72, 5.72, .75, .95); return fusion(L);
}

// Peinture des véhicules : seul le blanc prend la couleur de l'exemplaire. En circulation, les phares et les vitres s'allument quand la nuit tombe ; garés, ils restent éteints.
export function peinture(roule) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .35 }); m.customProgramCacheKey = () => 'vehicules';
  m.onBeforeCompile = s => {
    s.uniforms.uAllume = roule ? commun.uNuit : { value: 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lueur; varying float vLueur;').replace('#include <color_vertex>', '#include <color_vertex>\nvLueur = lueur; if (min(color.r, min(color.g, color.b)) < .99) vColor.rgb = color.rgb;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLueur; uniform float uAllume;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vLueur * smoothstep(.1, .6, uAllume);');
  };
  return m;
}
// Lumière des phares sur la chaussée : deux faisceaux qui s'élargissent vers x.
export function faisceau() {
  return { geo: new THREE.PlaneGeometry(13, 7).rotateX(-Math.PI / 2).translate(6.5, .1, 0), mat: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uNuit: commun.uNuit }, vertexShader: 'varying vec2 v; void main(){ v = vec2(uv.x, uv.y * 7. - 3.5); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float uNuit; void main(){ float l = .35 + v.x * 1.5, a = exp(-pow((v.y - .6) / l, 2.)) + exp(-pow((v.y + .6) / l, 2.)), b = smoothstep(0., .12, v.x) * pow(1. - v.x, 1.6) * (1. - smoothstep(2.4, 3.5, abs(v.y))); gl_FragColor = vec4(vec3(1., .95, .82) * a * b * .32 * uNuit, 1.); }' }) };
}
