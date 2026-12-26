// Un pouvoir = une classe. Le moteur appelle :
//   debut()        quand on appuie sur son bouton
//   fin()          quand on relâche
//   veille(dt)     à chaque pas, même inactif (détection, recharge)
//   piloter(dt)    à chaque pas, quand il a la main sur le héros (acteur.controle === this)
//   animer()       à chaque image, même inactif (effets propres au pouvoir)
//   detruire()     quand on change de héros
//   decoller()     second appui sur Saut en l'air (vol)
//   pose()         [nom de pose, paramètres] pendant qu'il a la main
// `static` nom / libelle du bouton / icone / geste servent à l'interface ; `cibles` fait apparaître les drones ; `battement` règle les ailes (1 vol, -1 repliées). Les `options` viennent de la fiche du héros.
export class Pouvoir {
  static nom = 'Pouvoir'; static icone = 'eclair';
  static options = {};
  constructor(acteur, options = {}) { this.h = acteur; this.jeu = acteur.jeu; this.o = { ...this.constructor.options, ...options }; this.tenu = false; }
  debut() {} fin() {} veille() {} piloter() {} pose() { return null; } liberer() {} animer() {} detruire() {}
  prendre() { if (this.h.controle && this.h.controle !== this) this.h.controle.liberer(); this.h.controle = this; }
  rendre() { if (this.h.controle === this) { this.h.controle = null; this.liberer(); } }
}
