// Une bombe d'insecticide sur pattes : elle garde ses distances et crache des bouffées.
import * as THREE from 'three';
import { Mob } from './base.js';
import { assembler, boule, tige, yeux } from './forme.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Bombe extends Mob {
  static id = 'bombe'; static nom = 'Bombe'; static vie = 2; static xp = 10; static sang = '#a8e010'; static vise = .8;
  static forme() {
    const cyl = (r, r2, h, y, n = 20) => new THREE.CylinderGeometry(r2, r, h, n).translate(0, y, 0), L = [[cyl(.29, .29, .62, .66), '#f0b81e'], [cyl(.292, .292, .17, .5), '#2c8a3a'], [cyl(.27, .31, .05, .34), '#c9ced3'], [cyl(.31, .29, .04, .98), '#c9ced3'], [boule(.275, 0, .99, 0, [1, .5, 1], 18), '#aab1b8'], [cyl(.1, .1, .09, 1.15, 12), '#d21f2c'], [tige(V(0, 1.15, .02), V(0, 1.17, .16), .035, .045), '#1c1c1f'], ...yeux(.78, .265, .105, .085)];
    L.push([new THREE.BoxGeometry(.17, .03, .03).translate(0, .6, .29), '#15151a']);
    for (const c of [1, -1]) { const o = { phase: c > 0 ? 0 : Math.PI, pas: .22, hanche: .42 }; L.push([tige(V(c * .13, .4, 0), V(c * .14, .08, 0), .045), '#1c1c1f', o], [boule(.1, c * .14, .06, .05, [.9, .6, 1.5], 10), '#d21f2c', o], [tige(V(c * .29, .66, 0), V(c * .42, .48, .1), .035), '#1c1c1f'], [boule(.07, c * .43, .46, .12, [1, 1, 1], 10), '#f6f3ea']); }
    return assembler(L);
  }
  chasser(dt, h, d) {
    this.tourner(h.p.x, h.p.z, dt * 7); if (this.coup) {
      this.freiner(dt); this.coup.t -= dt; this.gonfle = Math.min(.3, this.gonfle + dt * 2); if (this.coup.t > 0) return; this.coup.t = .16; const p = this.p.clone().setY(this.p.y + 1.17), v = new THREE.Vector3(h.p.x - p.x, h.p.y + .9 - p.y, h.p.z - p.z).normalize(); p.addScaledVector(v, .5); v.multiplyScalar(14);
      this.jeu.combat.tirs.balle(p, v, { r: .3, d: this.force(.05), vie: 1.1, couleur: '#a8e010' }); this.jeu.son.bruit(.12, 2600, 1100, .1); if (--this.coup.n <= 0) { this.coup = null; this.attente = 2.4 + Math.random() * 1.4; this.lacher(); } return;
    }
    if (d > 9) this.aller(dt, h.p.x, h.p.z, 4.4); else if (d < 4.5) this.aller(dt, h.p.x, h.p.z, -3); else this.freiner(dt);
    if (this.attente < 0 && d < 14 && this.demander()) this.coup = { n: 3, t: .55 };
  }
}
