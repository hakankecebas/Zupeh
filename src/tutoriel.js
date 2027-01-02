// Premiers pas : une consigne à la fois, qui reste affichée jusqu'à ce que le joueur l'ait faite. Joué une seule fois.
export class Tutoriel {
  constructor(jeu) {
    this.jeu = jeu; this.i = jeu.progres.vu('tutoriel') ? 99 : 0; const tactile = () => jeu.entrees.tactile, h = () => jeu.acteur, vole = () => h().pouvoirs.find(p => p.decoller), pique = () => h().pouvoirs.find(p => p.bouton === 'a');
    this.l = [
      { si: () => true, texte: () => tactile() ? 'Glisse ton pouce à gauche pour marcher.' : 'Marche avec ZQSD ou les flèches.', fini: () => (this.chemin += h().v.length() / 60) > 5 },
      { si: vole, texte: () => tactile() ? 'Touche la flèche deux fois pour voler.' : 'Appuie deux fois sur Espace pour voler.', fini: () => h().controle === vole() },
      { si: vole, texte: () => tactile() ? 'Garde la flèche pour monter. La flèche du bas te pose.' : 'Garde Espace pour monter. X te pose.', fini: () => this.t > 5 },
      { si: pique, texte: () => `Tourne-toi vers un drone. Quand la cible s’affiche, ${tactile() ? 'touche le dard' : 'clique'}.`, fini: () => jeu.progres.valeur('piqures') > this.piqures },
      { si: () => h().fiche.civil, texte: () => `${tactile() ? 'Touche le bonhomme, sous la carte' : 'Appuie sur T'} : tu enlèves ton costume.`, fini: () => h().civil || this.t > 14 },
      { si: pique, texte: () => 'Des bandes rôdent, en orange sur la carte. Pique-les pour monter de niveau.', fini: () => this.t > 8 },
      { si: () => jeu.combat.l.length, texte: () => 'Des boss t’attendent en ville : cherche les lumières rouges, ou ouvre Pause puis Boss.', fini: () => this.t > 8 },
    ];
  }
  actualiser(dt) {
    if (this.i >= this.l.length) return; const e = this.l[this.i]; if (this.jeu.combat.actif) return;
    if (this.en !== e) { if (!e.si()) return void this.i++; this.en = e; this.t = 0; this.chemin = 0; this.piqures = this.jeu.progres.valeur('piqures'); this.jeu.ui.aide(e.texte(), 6e5); return; }
    this.t += dt; if (!e.fini()) { if (!this.jeu.ui.aideVisible) this.jeu.ui.aide(e.texte(), 6e5); return; } this.jeu.ui.aide(null); if (++this.i >= this.l.length) this.jeu.progres.marquer('tutoriel');
  }
}
