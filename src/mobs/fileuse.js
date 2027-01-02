// Une araignée mécanique : elle court, se ramasse, puis bondit. Sa soie ralentit.
import * as THREE from 'three';
import { Mob } from './base.js';
import { assembler, boule, tige } from './forme.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Fileuse extends Mob {
  static id = 'fileuse'; static nom = 'Fileuse'; static vie = 3; static xp = 20; static des = 4; static sang = '#ffb04a'; static vise = .5; static recul = 7;
  static forme() {
    const L = [[boule(.26, 0, .48, .08, [1, .8, 1], 18), '#8e1230'], [boule(.36, 0, .6, -.42, [1, .9, 1.1], 20), '#201c26'], [boule(.13, 0, .88, -.45, [1, .5, 1.6], 12), '#f0b93a', { lueur: .5 }], [boule(.07, 0, .58, -.82, [1, 1, 1], 10), '#f0b93a']];
    for (const [x, y, r] of [[.07, .54, .06], [.17, .58, .045], [.05, .64, .04]]) for (const c of [1, -1]) L.push([boule(r, c * x, y, .3 - x * .35, [1, 1, 1], 10), '#ff5a30', { lueur: 1.6 }]);
    for (const c of [1, -1]) { L.push([tige(V(c * .08, .4, .3), V(c * .05, .24, .38), .04, .012), '#f0b93a']); for (let i = 0; i < 4; i++) { const a = .55 + i * .68, s = Math.sin(a) * c, o = Math.cos(a), g = { phase: (i + (c > 0 ? 0 : 1)) % 2 * Math.PI, pas: .16, hanche: .8 }, k = V(s * .62, .86, o * .55 + .05), f = V(s * .98, .02, o * .95 + .05); L.push([tige(V(s * .18, .5, o * .18 + .05), k, .05, .04), '#201c26', g], [boule(.058, k.x, k.y, k.z, [1, 1, 1], 8), '#f0b93a', g], [tige(k, f, .042, .012), '#8e1230', g]); } }
    return assembler(L);
  }
  chasser(dt, h, d) {
    const b = this.coup; if (b) {
      b.t += dt; if (!b.vol) { this.freiner(dt, 14); this.tourner(h.p.x, h.p.z, dt * 10); this.gonfle = -.3; if (b.t > .5) { const x = h.p.x - this.p.x, z = h.p.z - this.p.z, l = Math.hypot(x, z) || 1, f = Math.min(13, l * 1.7 + 2); b.vol = true; b.t = 0; b.v = V(x / l * f, 0, z / l * f); this.v.set(b.v.x, Math.min(11, 6.5 + Math.max(0, h.p.y - this.p.y) * 1.1), b.v.z); this.sol = null; this.gonfle = .2; this.jeu.son.souffle(.5); } return; }
      if (!b.fait && d < 1.15) { b.fait = true; h.blesser(this.force(.07), b.v); h.freine = Math.max(h.freine ?? 0, .9); } if (b.t > .25 && this.sol || b.t > 2) { this.coup = null; this.attente = 1.8 + Math.random() * 1.4; this.lacher(); } return;
    }
    this.tourner(h.p.x, h.p.z, dt * 8); if (d > 5) this.aller(dt, h.p.x, h.p.z, 6); else if (d < 3) this.aller(dt, h.p.x, h.p.z, -4); else this.freiner(dt);
    if (this.attente < 0 && d < 7.5 && this.sol && this.demander()) this.coup = { t: 0 };
  }
}
