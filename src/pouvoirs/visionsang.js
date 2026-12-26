// Voir la chaleur des cibles à travers les murs.
import { Pouvoir } from './base.js';

export class VisionSang extends Pouvoir {
  static nom = 'Vision du sang'; static icone = 'oeil'; static geste = 'Touche pour voir tes cibles à travers les murs, touche encore pour arrêter.';
  static cibles = true;
  debut() { this.regler(!this.active); this.jeu.son.souffle(.5); }
  regler(oui) {
    if (oui === !!this.active) return; this.active = oui; const r = this.jeu.rendu; if (oui) this.expo = r.toneMappingExposure; r.toneMappingExposure = oui ? this.expo * .3 : this.expo;      // la ville s'assombrit, la chaleur ressort
    this.jeu.cibles.reveler(oui); this.jeu.ui.voile(oui);
  }
  detruire() { this.regler(false); }
}
