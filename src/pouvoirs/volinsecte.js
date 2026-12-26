// Vol d'insecte : sur place ou en maraude, un peu nerveux. Se pose sur les murs et pend aux plafonds.
import { Vol } from './vol.js';
import { Accroche } from './accroche.js';

export class VolInsecte extends Vol {
  static battement = 1;

  get accroche() { return this.h.pouvoirs.find(p => p instanceof Accroche); }
  decoller() { super.decoller(); this.pousse = 0; }
  // Reprise après une piqûre ou un vol supersonique.
  reprendre() { this.temps = .45; this.pousse = 0; this.descend = false; this.h.sol = null; this.prendre(); }
  piloter(dt) {
    const h = this.h, e = this.jeu.entrees; super.piloter(dt); if (h.controle !== this) return;
    const t = this.temps; h.v.x += Math.sin(t * 7.3) * 5 * dt; h.v.y += Math.sin(t * 9.1 + 1) * 7 * dt; h.v.z += Math.cos(t * 6.1) * 5 * dt;
    const a = this.accroche; if (!a || a.pause || t < .6) return;
    this.pousse = h.contreMur() && h.envie.x * -h.mur.x + h.envie.z * -h.mur.z > .75 ? this.pousse + dt : Math.max(0, this.pousse - dt * .5);
    if (this.pousse > .15 && h.mur && a.saisir(h.mur)) return;
    if (e.saut.bas) a.suspendre();
  }
  pose() { return ['insecte', { vitesse: Math.hypot(this.h.v.x, this.h.v.z) }]; }
}
