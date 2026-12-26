// Un pouvoir = une classe. Le moteur appelle :
//   debut()        quand on appuie sur son bouton
//   fin()          quand on relâche
//   veille(dt)     à chaque pas, même inactif (détection, recharge)
//   piloter(dt)    à chaque pas, quand il a la main sur le héros (acteur.controle === this)
//   pose()         [nom de pose, paramètres] pendant qu'il a la main
// `static` nom / icone / geste servent à l'interface. Les `options` viennent de la fiche du héros.
export class Pouvoir {
  static nom = 'Pouvoir'; static icone = 'eclair';
  static options = {};
  constructor(acteur, options = {}) { this.h = acteur; this.jeu = acteur.jeu; this.o = { ...this.constructor.options, ...options }; this.tenu = false; }
  debut() {} fin() {} veille() {} piloter() {} pose() { return null; } liberer() {}
  prendre() { if (this.h.controle && this.h.controle !== this) this.h.controle.liberer(); this.h.controle = this; }
  rendre() { if (this.h.controle === this) { this.h.controle = null; this.liberer(); } }
}
