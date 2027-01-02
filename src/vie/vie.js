// La vie de la ville : passants, animaux et bruits de fond autour du joueur. La circulation est dans src/ville/trafic.js.
import { commun } from '../rendu/materiaux.js';
import { matiere } from './vivant.js';
import { Trottoirs } from './trottoirs.js';
import { Foule } from './foule.js';
import { Animaux } from './animaux.js';

export class Vie {
  constructor(jeu) { this.jeu = jeu; const t = new Trottoirs(jeu.monde), m = matiere(); this.foule = new Foule(jeu, t, m); this.animaux = new Animaux(jeu, t, this.foule, m); this.chant = 3; }
  // Après un déplacement instantané, tout le monde est remplacé par les gens du nouveau quartier.
  vider() { this.foule.vider(); this.animaux.vider(); }
  actualiser(dt, h, accueil = false) {
    if (this.la && Math.hypot(h.x - this.la.x, h.z - this.la.z) > 120) this.vider(); this.la = { x: h.x, z: h.z };
    this.foule.actualiser(dt, h, accueil); this.animaux.actualiser(dt, h, this.jeu.acteur.v.length() > 45); this.jeu.monde.trafic.pietons = this.foule.traversent; if (accueil) return;
    // rumeur de la rue, plus faible en altitude et la nuit ; chants d'oiseaux le jour
    const son = this.jeu.son, nuit = commun.uNuit.value, haut = Math.max(0, h.y - this.jeu.monde.D.sol(h.x, h.z)), k = Math.max(0, 1 - haut / 70); son.rumeur(k * (.4 + .6 * Math.min(1, this.foule.l.length / 20)) * (1 - .5 * nuit)); if ((this.chant -= dt) < 0) { this.chant = 3 + Math.random() * 9; if (nuit < .5 && k > .2) son.oiseau(.5 + Math.random() * .5); }
  }
}
