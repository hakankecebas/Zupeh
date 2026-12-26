// Se poser sur les murs comme un insecte, et pendre aux plafonds (ponts, arches, passages).
import { Escalade } from './escalade.js';

export class Accroche extends Escalade {
  static nom = 'Accroche'; static icone = 'mur'; static geste = 'Pousse contre un mur pour t’y poser. Vole vers le haut sous un pont pour t’y pendre.';
  static battement = -1;

  suspendre() {
    const h = this.h, r = this.jeu.monde.collisions.rayon({ x: h.p.x, y: h.p.y + 1, z: h.p.z }, { x: 0, y: 1, z: 0 }, 1.25, false); if (!r || r.ny > -.7) return false;
    this.plafond = r.y; this.prendre(); return true;
  }
  liberer() { this.plafond = null; }
  sauter() { if (this.plafond == null) return super.sauter(); this.h.v.set(0, -3, 0); this.pause = .6; this.rendre(); }
  piloter(dt) {
    if (this.plafond == null) return super.piloter(dt);
    const h = this.h, k = 1 - Math.exp(-dt * 14); h.v.multiplyScalar(1 - k); h.p.y += (this.plafond - 1.93 - h.p.y) * k;
    if (Math.hypot(h.envie.x, h.envie.z) > .1) h.angleVers(h.envie.x, h.envie.z, dt * 5);
  }
  pose() { return this.plafond != null ? ['suspendu', {}] : super.pose(); }
}
