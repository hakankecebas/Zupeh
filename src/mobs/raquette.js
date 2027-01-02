// Une raquette électrique volante : elle tourne autour du héros, s'illumine, puis fonce tout droit.
import * as THREE from 'three';
import { Mob } from './base.js';
import { assembler, boule, tige, yeux } from './forme.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), B = new THREE.Vector3();
export class Raquette extends Mob {
  static id = 'raquette'; static nom = 'Raquette'; static vie = 2; static xp = 14; static des = 2; static sang = '#b79bff'; static vise = .55; static vole = true; static recul = 5;
  static forme() {
    const y = .78, R = .36, L = [[new THREE.TorusGeometry(R, .045, 8, 28).scale(1, 1.15, 1).translate(0, y, 0), '#6a3fe0', { lueur: .15 }], [tige(V(0, .34, 0), V(0, .18, 0), .05, .06), '#2a2733'], [tige(V(0, .2, 0), V(0, -.2, 0), .07, .06, 12), '#f0b81e'], [boule(.075, 0, -.2, 0, [1, .7, 1], 10), '#2a2733'], [new THREE.BoxGeometry(.05, .09, .03).translate(0, .06, .065), '#ff3038', { lueur: 1 }], ...yeux(y + .04, .05, .13, .1, '#6a1fd0')];
    for (let i = -3; i <= 3; i++) { const u = i * .095, l = Math.sqrt(Math.max(0, R * R - u * u)); L.push([tige(V(u, y - l * 1.15, 0), V(u, y + l * 1.15, 0), .009, .009, 4), '#cdb8ff', { lueur: .8 }], [tige(V(-l, y + u * 1.15, 0), V(l, y + u * 1.15, 0), .009, .009, 4), '#cdb8ff', { lueur: .8 }]); }
    for (const c of [1, -1]) L.push([boule(.2, c * .58, y + .02, -.05, [1, .32, .12], 12), '#e6dcff', { lueur: .2 }], [tige(V(c * .36, y, 0), V(c * .5, y, -.04), .03), '#2a2733']);
    return assembler(L);
  }
  monter(dt, y) { this.v.y += (Math.max(-6, Math.min(6, (y - this.p.y) * 2.5)) - this.v.y) * Math.min(1, dt * 5); }
  flaner(dt) { super.flaner(dt); this.monter(dt, this.nid.y + 1.6 + Math.sin(this.phase * .6) * .3); this.tangage *= .9; }
  chasser(dt, h, d) {
    const a = this.coup; this.tourner(h.p.x, h.p.z, dt * (a?.v ? 1 : 8));
    if (a) {
      a.t += dt; if (!a.v) { this.freiner(dt); this.monter(dt, h.p.y + 1.2); this.eclair = Math.max(this.eclair, .5 + .5 * Math.sin(a.t * 40)); this.tangage = -.5; if (a.t > .6) { a.v = B.set(h.p.x - this.p.x, h.p.y + .5 - this.p.y, h.p.z - this.p.z).normalize().multiplyScalar(19).clone(); this.jeu.son.zap(1.4); } return; }
      this.v.copy(a.v); this.tangage = 1; if (d < .95 && !a.fait) { a.fait = true; h.blesser(this.force(.07), a.v); } if (a.t > 1.35 || this.mur || this.sol) { this.coup = null; this.attente = 2.2 + Math.random() * 1.6; this.lacher(); } return;
    }
    this.tangage *= .9; const s = Math.atan2(this.p.x - h.p.x, this.p.z - h.p.z) + .5, r = 6.5; this.aller(dt, h.p.x + Math.sin(s) * r, h.p.z + Math.cos(s) * r, Math.min(11, 3 + d * .5), 4); this.monter(dt, h.p.y + 1.8);
    if (this.attente < 0 && d < 11 && this.demander()) this.coup = { t: 0 };
  }
}
