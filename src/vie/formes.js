// Silhouettes des passants et des animaux, tournées vers z et posées sur y = 0.
import * as THREE from 'three';
import { assembler, MEMBRE } from './vivant.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), HAUT = V(0, 1, 0);
const boule = (r, x, y, z, k = [1, 1, 1], n = 8, m = 6) => new THREE.SphereGeometry(r, n, m).scale(...k).translate(x, y, z);
const boite = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z);
const tronc = (bas, haut, rb, rh, kz = 1, n = 8, ouvert = true) => new THREE.CylinderGeometry(rh, rb, haut - bas, n, 1, ouvert).scale(1, 1, kz).translate(0, (haut + bas) / 2, 0);
const tige = (a, b, ra, rb = ra, n = 6) => { const d = b.clone().sub(a), l = d.length(); return new THREE.CylinderGeometry(rb, ra, l, n, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(HAUT, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };

// Zones : 0 peau, 1 haut, 2 bas, 3 cheveux. Options, en bits : voir TENUE.
export const TENUE = { longs: 1, bonnet: 2, sacADos: 4, manteau: 8, cabas: 16, jupe: 32, baguette: 64, casque: 128 };
const O = { longs: 0, bonnet: 1, sacADos: 2, manteau: 3, cabas: 4, jupe: 5, baguette: 6, casque: 7 };

function buste(L) {
  L.push([tronc(.9, 1.205, .155, .15, .66), 1], [tronc(1.2, 1.44, .15, .185, .66), 1], [boule(.187, 0, 1.44, 0, [1, .32, .62]), 1], [tronc(.84, .95, .15, .158, .72), 2], [tige(V(0, 1.44, 0), V(0, 1.56, .01), .052), 0]);
  // tête : visage, oreilles, yeux, cheveux
  L.push([boule(.108, 0, 1.64, .01, [.86, 1.18, .98], 10, 8), 0], [boite(.022, .034, .03, 0, 1.63, .118), 0, { nuance: .88 }], [boule(.113, 0, 1.675, -.014, [.9, 1.06, .98], 10, 6), 3], [boite(.05, .008, .01, 0, 1.578, .1), '#8f4a42']);
  for (const c of [1, -1]) L.push([boite(.018, .016, .01, c * .036, 1.655, .108), '#1b1714'], [boule(.022, c * .094, 1.635, .005, [.5, 1.2, .8], 5, 4), 0]);
  L.push([boule(.12, 0, 1.6, -.045, [.92, 1.35, .72], 9, 6), 3, { option: O.longs }], [boule(.122, 0, 1.7, -.008, [.92, .92, 1], 10, 6), 1, { option: O.bonnet, nuance: .7 }], [boule(.026, 0, 1.825, -.01, [1, 1, 1], 6, 4), 1, { option: O.bonnet, nuance: 1.2 }]);
}
function bras(L) {
  for (const c of [1, -1]) { const h = { membre: MEMBRE.bras, cote: c, y: 1.41 }, o = { ...h, genou: 1.14 }; L.push([tige(V(c * .2, 1.42, 0), V(c * .235, 1.14, 0), .05, .042), 1, h], [boule(.043, c * .235, 1.14, 0, [1, 1, 1], 6, 4), 1, h], [tige(V(c * .235, 1.14, 0), V(c * .24, .9, 0), .042, .034), 1, { ...o, nuance: .96 }], [boule(.042, c * .24, .85, .005, [.7, 1.25, 1], 6, 5), 0, o]); }
}
export function passant() {
  const L = []; buste(L); bras(L);
  for (const c of [1, -1]) {
    const h = { membre: MEMBRE.jambe, cote: c, y: .88 }, o = { ...h, genou: .47 }; L.push([tige(V(c * .082, .92, 0), V(c * .088, .47, 0), .084, .058, 7), 2, h], [boule(.058, c * .088, .47, 0, [1, 1, 1], 7, 4), 2, h], [tige(V(c * .088, .47, 0), V(c * .09, .07, 0), .057, .044, 7), 2, { ...o, nuance: .95 }], [boite(.085, .075, .24, c * .09, .038, .045), '#2a2624', o]);
  }
  L.push([tronc(.62, 1.02, .22, .18, .78), 1, { option: O.manteau, nuance: .94 }], [tronc(.52, .98, .235, .158, .8), 2, { option: O.jupe }], [boite(.28, .38, .15, 0, 1.24, -.18), 3, { option: O.sacADos, nuance: 1.5 }], [boite(.2, .09, .03, 0, 1.15, -.265), 3, { option: O.sacADos, nuance: 1.1 }]);
  const m = { membre: MEMBRE.bras, cote: 1, y: 1.41, genou: 1.14 }; L.push([boite(.08, .28, .3, .26, .62, .01), '#c9a66b', { ...m, option: O.cabas }], [tige(V(.26, .74, 0), V(.25, .85, 0), .012, .012, 4), '#8a6a3c', { ...m, option: O.cabas }], [tige(V(.3, 1.02, -.24), V(.26, 1.14, .36), .032, .03, 6), '#d79a4e', { option: O.baguette }]);
  return assembler(L);
}
// Cycliste et son vélo : les jambes suivent la même marche que les passants.
export function cycliste() {
  const L = [], C = []; buste(C); const droit = [0, .93, 0];
  for (const [g, t, o] of C) L.push([g.translate(-droit[0], -droit[1], 0).rotateX(.42).translate(0, 1.02, -.28), t, o]);
  L.push([boule(.125, 0, 0, 0, [.9, .72, 1.1], 9, 5).translate(0, 1.72 - .93, -.01).rotateX(.42).translate(0, 1.02, -.28), 1, { nuance: 1.25, option: O.casque }]);
  for (const c of [1, -1]) {
    L.push([tige(V(c * .19, 1.48, -.06), V(c * .235, 1.2, .14), .05, .04), 1], [tige(V(c * .235, 1.2, .14), V(c * .22, 1.06, .42), .04, .032), 1], [boule(.04, c * .22, 1.05, .44, [1, 1, 1], 6, 4), 0]);
    const o = { membre: MEMBRE.jambe, cote: c, y: .98, z: -.26 }; L.push([tige(V(c * .09, 1, -.24), V(c * .11, .68, .14), .085, .06, 7), 2, o], [tige(V(c * .11, .7, .14), V(c * .11, .3, -.02), .058, .044, 7), 2, o], [boite(.08, .07, .23, c * .11, .26, .03), '#2a2624', o]);
  }
  const cadre = (a, b, r = .018) => L.push([tige(a, b, r, r, 5), 3, { nuance: 1.4 }]), noir = '#17181a';
  for (const z of [-.52, .55]) L.push([new THREE.TorusGeometry(.32, .022, 5, 18).rotateY(Math.PI / 2).translate(0, .34, z), noir], [new THREE.CylinderGeometry(.05, .05, .06, 6).rotateZ(Math.PI / 2).translate(0, .34, z), '#9a9ea2']);
  cadre(V(0, .34, -.52), V(0, .32, -.02)); cadre(V(0, .32, -.02), V(0, .86, -.24)); cadre(V(0, .8, -.22), V(0, .86, .38)); cadre(V(0, .32, -.02), V(0, .8, .4)); cadre(V(0, .34, -.52), V(0, .8, -.22), .013); cadre(V(0, .34, .55), V(0, 1.02, .36));
  L.push([tige(V(-.25, 1.02, .42), V(.25, 1.02, .42), .014, .014, 5), noir], [boite(.13, .05, .24, 0, .9, -.27), noir]); return assembler(L);
}

// Chien (option 1) ou chat (option 2). Zones : 0 pelage, 1 ventre et museau, 2 oreilles et queue, 3 collier.
export const BETE = { chien: 1, chat: 2 };
export function quadrupede() {
  const L = [[boule(.13, 0, .46, 0, [.9, .95, 2.1], 9, 6), 0], [boule(.105, 0, .44, .13, [1, 1.12, 1.15], 8, 6), 1], [tige(V(0, .5, .2), V(0, .64, .32), .075, .062, 7), 0], [new THREE.CylinderGeometry(.078, .078, .03, 8).rotateX(.7).translate(0, .57, .262), 3]], t = { membre: MEMBRE.tete, cote: 1, y: .55, z: .22 };
  L.push([boule(.088, 0, .69, .34, [.92, .95, 1.05], 8, 6), 0, t], [boite(.07, .065, .13, 0, .665, .44), 1, { ...t, option: 0 }], [boite(.03, .025, .02, 0, .69, .51), '#15120f', { ...t, option: 0 }], [boite(.045, .035, .03, 0, .665, .425), 1, { ...t, option: 1 }]);
  for (const c of [1, -1]) {
    L.push([boite(.018, .02, .012, c * .042, .715, .42), '#14110e', t], [boite(.022, .11, .06, c * .088, .68, .31), 2, { ...t, option: 0 }], [new THREE.ConeGeometry(.034, .075, 4).translate(c * .05, .79, .32), 2, { ...t, option: 1 }]);
    for (const a of [1, -1]) { const o = { membre: MEMBRE.jambe, cote: c * a, y: .4, z: a * .19 }; L.push([tige(V(c * .07, .42, a * .19), V(c * .07, .02, a * .19), .038, .026, 5), 0, o], [boite(.055, .035, .075, c * .07, .018, a * .19 + .015), 1, o]); }
  }
  L.push([tige(V(0, .52, -.25), V(0, .72, -.42), .028, .014, 5), 2, { membre: MEMBRE.queue, cote: 1, z: -.25, option: 0 }], [tige(V(0, .5, -.25), V(0, .62, -.48), .02, .018, 5), 2, { membre: MEMBRE.queue, cote: .5, z: -.25, option: 1 }], [tige(V(0, .61, -.475), V(0, .78, -.5), .018, .014, 5), 2, { membre: MEMBRE.queue, cote: .5, z: -.25, option: 1 }]);
  return assembler(L);
}

// Zones : 0 corps, 1 tête et cou, 2 ailes, 3 pattes et bec.
export function oiseau() {
  const t = { membre: MEMBRE.tete, cote: 1, y: .16, z: .05 }, L = [[boule(.07, 0, .13, 0, [.85, .85, 1.7], 8, 6), 0], [tige(V(0, .15, .07), V(0, .24, .1), .042, .03, 6), 1, t], [boule(.034, 0, .255, .108, [1, 1, 1.1], 7, 5), 1, t], [new THREE.ConeGeometry(.011, .04, 4).rotateX(Math.PI / 2).translate(0, .25, .155), 3, t], [boite(.07, .012, .12, 0, .13, -.15), 2]];
  const plume = c => { const g = new THREE.BufferGeometry(), x = [0, .2, .36, .22, 0], z = [.07, .09, -.03, -.08, -.09], p = [], n = []; for (let i = 0; i < 3; i++) for (const [f, o] of [[1, 1], [-1, -1]]) { const T = [0, i + 1, i + 2]; if (f * c > 0) T.reverse(); for (const k of T) { p.push(c * (.03 + x[k]), .165, z[k]); n.push(0, o, 0); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; };
  for (const c of [1, -1]) L.push([plume(c), 2, { membre: MEMBRE.aile, cote: c, z: .03 }], [boite(.012, .07, .012, c * .025, .035, .01), 3, { membre: MEMBRE.jambe, cote: c, y: .07, option: 0 }]);
  return assembler(L);
}

// Cygne posé sur l'eau.
export function cygne() {
  const L = [[boule(.24, 0, .12, 0, [.82, .75, 1.55], 10, 7), 0], [boule(.13, 0, .2, -.3, [.9, .7, 1.3], 7, 5), 0]], C = new THREE.CatmullRomCurve3([V(0, .16, .28), V(0, .34, .42), V(0, .55, .34), V(0, .72, .36), V(0, .76, .44)]), t = { membre: MEMBRE.tete, cote: 1, y: .3, z: .36 };
  for (let i = 0; i < 7; i++) L.push([tige(C.getPoint(i / 7), C.getPoint((i + 1) / 7), .062 - i * .004, .058 - i * .004, 6), 0, t]);
  L.push([boule(.052, 0, .765, .45, [.9, .9, 1.25], 7, 5), 0, t], [new THREE.ConeGeometry(.026, .1, 5).rotateX(Math.PI / 2 + .25).translate(0, .745, .54), 3, t], [boule(.02, 0, .775, .505, [1, 1, 1], 5, 4), '#15120f', t]); for (const c of [1, -1]) L.push([boule(.2, c * .11, .2, -.06, [.5, .55, 1.5], 8, 5), 0, { nuance: .94 }]); return assembler(L);
}
