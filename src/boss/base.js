// Un boss = une classe qui étend celle-ci. Il attend dans son repaire, puis enchaîne ses attaques ; après certaines, il reste à découvert.
//   static id, nom, texte, vie   textes et points de vie (une piqûre retire 1, ou 3 quand il est à découvert)
//   creer()                      fabrique this.corps ({ racine, detruire() })
//   attaques()                   liste de { debut(h, enrage), pas(temps, dt, h, enrage) → vrai quand c'est fini, ouvre: secondes à découvert }
//   bouger(dt, h, etat)          déplacement ; animer(t, dt, etat) : pose ; viseur(v) : met le point faible dans v
import * as THREE from 'three';

const V = new THREE.Vector3();
export class Boss {
  static vie = 30; static rayon = 1.3; static taille = 4; static recul = 15; static pause = 1.1;
  constructor(combat, { x, y, z }) {
    this.combat = combat; this.jeu = combat.jeu; this.tirs = combat.tirs; const T = this.constructor; this.vieMax = this.vie = T.vie; this.nid = new THREE.Vector3(x, y, z); this.p = this.nid.clone(); this.v = new THREE.Vector3(); this.rayon = T.rayon; this.taille = T.taille; this.sol = this.mur = null; this.angle = 0; this.etat = 'attend'; this.temps = 0; this.n = 0; this.choc2 = 0;
    this.cible = { etat: 'vol', p: new THREE.Vector3(), boss: true, recul: T.recul, rayon: T.rayon + .9, piquer: d => this.touche(d) }; this.creer(); this.liste = this.attaques(); this.jeu.scene.add(this.corps.racine); this.viseur(this.cible.p);
  }
  get enrage() { return this.vie <= this.vieMax / 2; }
  passer(etat) { this.etat = etat; this.temps = 0; }
  reveiller() { this.passer('entree'); this.jeu.son.rugir(this.constructor.voix ?? 1); this.jeu.vue.secouer(.7); }
  // Il retourne à son repaire et récupère.
  calmer() { this.fin?.(); this.vie = this.vieMax; this.p.copy(this.nid); this.v.set(0, 0, 0); this.passer('attend'); this.n = 0; }
  touche(d) {
    if (this.etat === 'attend') this.combat.entrer(this.combat.proche); if (this.etat === 'ko') return; const ouvert = this.etat === 'ouvert', perte = (ouvert ? 3 : 1) * this.jeu.acteur.bonus.dard; this.vie -= perte; this.choc2 = .25; this.cible.etat = 'touche'; this.cible.reste = .4;
    this.jeu.eclats.jaillir(this.cible.p, { nb: ouvert ? 26 : 10, couleur: this.constructor.sang ?? '#ff3038', force: ouvert ? 10 : 6, taille: ouvert ? .16 : .1 });
    if (this.vie <= 0) { this.vie = 0; this.fin?.(); this.cible.etat = 'libre'; this.passer('ko'); this.jeu.son.rugir(.6); this.combat.gagner(); } else if (!this.fureur && this.enrage) { this.fureur = true; this.jeu.ui.aide(`${this.constructor.nom} se met en colère. Ses attaques accélèrent.`, 3200); this.jeu.son.rugir(1.2); }
  }
  tourner(x, z, k) { const d = Math.atan2(x - this.p.x, z - this.p.z) - this.angle; this.angle += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); }
  // Direction horizontale vers le héros, et distance.
  vers(h) { V.set(h.p.x - this.p.x, 0, h.p.z - this.p.z); const l = V.length(); return { d: V.divideScalar(l || 1).clone(), l }; }
  sous(x, z) { return this.jeu.monde.collisions.appui(x, z, this.nid.y + 14); }

  actualiser(t, dt, h) {
    this.temps += dt; this.choc2 = Math.max(0, this.choc2 - dt); const c = this.cible; if (c.etat === 'touche' && (c.reste -= dt) <= 0) c.etat = 'vol';
    if (this.etat === 'entree' && this.temps > 1.6) this.passer('marche');
    if (this.etat === 'marche' && this.temps > this.constructor.pause * (this.enrage ? .55 : 1)) { const L = this.liste; let i; do i = Math.random() * L.length | 0; while (i === this.derniere && L.length > 1); if (this.n++ < L.length) i = (this.n - 1) % L.length; this.derniere = i; this.attaque = L[i]; this.passer('attaque'); this.attaque.debut?.(h, this.enrage); }
    else if (this.etat === 'attaque' && this.attaque.pas(this.temps, dt, h, this.enrage)) { this.fin?.(); this.passer(this.attaque.ouvre ? 'ouvert' : 'marche'); }
    else if (this.etat === 'ouvert' && this.temps > this.attaque.ouvre) this.passer('marche');
    this.bouger(dt, h, this.etat);
    // on ne traverse pas un boss
    const dx = h.p.x - this.p.x, dz = h.p.z - this.p.z, l = Math.hypot(dx, dz), r = this.rayon + .3; if (this.etat !== 'ko' && l < r && l > .01 && h.p.y < this.p.y + this.taille && h.p.y + 1.7 > this.p.y) { h.p.x = this.p.x + dx / l * r; h.p.z = this.p.z + dz / l * r; }
    const R = this.corps.racine; R.position.copy(this.p); R.rotation.y = this.angle; this.animer(t, dt, this.etat, h); R.updateMatrixWorld(true); this.viseur(c.p);
  }
  // Marche au sol avec le vrai moteur de collisions.
  marcher(dt, x, z, vitesse) {
    const d = V.set(x - this.p.x, 0, z - this.p.z), l = d.length(), k = 1 - Math.exp(-dt * 6); d.multiplyScalar(l > .5 ? vitesse / l : 0); this.v.x += (d.x - this.v.x) * k; this.v.z += (d.z - this.v.z) * k; this.tomber(dt); if (l > .5 && vitesse > .5) this.tourner(x, z, dt * 5);
  }
  tomber(dt, g = 24) { this.v.y -= g * dt; const vx = this.v.x, vz = this.v.z; this.jeu.monde.collisions.avancer(this, dt); if (this.sol && !this.mur) { this.v.x = vx; this.v.z = vz; } }
  detruire() { this.fin?.(); this.jeu.scene.remove(this.corps.racine); this.corps.detruire(); }
}
