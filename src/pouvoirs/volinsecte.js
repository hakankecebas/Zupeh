// Vol d'insecte : sur place ou en maraude, un peu nerveux. Saut accélère et use l'énergie.
import { Vol } from './vol.js';
import { Accroche } from './accroche.js';

export class VolInsecte extends Vol {
  static nom = 'Vol'; static icone = 'aile'; static geste = 'Touche pour t’envoler, regarde où tu veux aller. Garde Saut pour foncer : ça use ton énergie.';
  static options = { vitesse: 46, croisiere: 23, lent: 27, cout: .13 };
  static battement = 1;

  get accroche() { return this.h.pouvoirs.find(p => p instanceof Accroche); }
  debut() {
    const h = this.h, a = h.controle === this.accroche ? this.accroche : null, n = a?.plafond == null ? a?.n : null, bas = a?.plafond != null;
    super.debut(); this.pousse = 0;
    if (n) { h.v.x += n.x * 9; h.v.z += n.z * 9; a.pause = .6; } if (bas) { h.v.y = -4; this.temps = .5; a.pause = .8; }
  }
  // Reprise après une piqûre ou un essaim.
  reprendre() { this.temps = .45; this.pousse = 0; this.h.sol = null; this.prendre(); }
  piloter(dt) {
    const h = this.h, e = this.jeu.entrees, fonce = e.saut.bas && Math.hypot(e.axe.x, e.axe.y) > .1; this.plein = this.o0 ??= this.o.vitesse;
    if (fonce && h.energie > 0) h.depenser(this.o.cout * dt); this.o.vitesse = h.energie > 0 ? this.plein : this.o.lent;
    super.piloter(dt); if (h.controle !== this) return;
    const t = this.temps; h.v.x += Math.sin(t * 7.3) * 5 * dt; h.v.y += Math.sin(t * 9.1 + 1) * 7 * dt; h.v.z += Math.cos(t * 6.1) * 5 * dt;
    const a = this.accroche; if (!a || a.pause || t < .6) return;
    this.pousse = h.contreMur() && h.envie.x * -h.mur.x + h.envie.z * -h.mur.z > .75 ? this.pousse + dt : Math.max(0, this.pousse - dt * .5);
    if (this.pousse > .15 && h.mur && a.saisir(h.mur)) return;
    if (e.saut.bas) a.suspendre();
  }
  pose() { return ['insecte', { vitesse: Math.hypot(this.h.v.x, this.h.v.z) }]; }
}
