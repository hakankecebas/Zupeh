// Un petit ennemi = une classe qui étend celle-ci. Il rôde avec sa bande, repère le héros, attaque, et rapporte des points quand il tombe.
//   static id, nom, vie, xp, des    points de vie, points d'expérience, niveau à partir duquel il apparaît
//   static sang, recul, vise        couleur des éclats ; recul du héros ; hauteur du point visé
//   static forme()                  géométrie (voir forme.js), tournée vers z, posée sur y = 0
//   chasser(dt, h, d)               mouvement et attaques quand il a repéré le héros ; d : distance
import * as THREE from 'three';

export class Mob {
  static vie = 2; static xp = 10; static des = 1; static sang = '#ffb04a'; static recul = 6; static vise = .7; static vole = false; static taille = 1;
  constructor(bande, groupe, x, y, z) {
    const T = this.constructor; Object.assign(this, { bande, groupe, jeu: bande.jeu, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(), nid: new THREE.Vector3(x, y, z), rayon: .34, taille: 1, sol: null, mur: null, angle: Math.random() * 6.28, tangage: 0, phase: Math.random() * 6.28, etat: 'flane', temps: 0, attente: 1 + Math.random() * 1.5, k: 0, gonfle: 0, eclair: 0, but: null });
    this.vie = T.vie * (1 + .05 * (bande.niveau - 1)); this.cible = { etat: 'vol', p: new THREE.Vector3(), mob: true, recul: T.recul, rayon: 1.5, piquer: d => this.touche(d) }; this.viser();
  }
  viser() { this.cible.p.set(this.p.x, this.p.y + this.constructor.vise, this.p.z); }
  passer(e) { this.etat = e; this.temps = 0; }
  // Il blesse un peu plus à chaque niveau.
  force(q) { return q * (1 + .03 * (this.bande.niveau - 1)); }
  touche(d) {
    if (this.etat === 'mort') return; const T = this.constructor; this.vie -= this.jeu.acteur.bonus.dard; this.eclair = 1; this.cesser(); this.groupe.alerte = true; this.cible.etat = 'touche';
    this.jeu.eclats.jaillir(this.cible.p, { nb: 9, couleur: T.sang, force: 6, taille: .08 }); this.v.set((d?.x ?? 0), 0, (d?.z ?? 0)).normalize().multiplyScalar(8).setY(4);
    if (this.vie > .01) return this.passer('sonne'); this.cible.etat = 'libre'; this.passer('mort'); this.v.multiplyScalar(1.3).setY(7); this.bande.tombe(this);
  }
  // Deux attaquants à la fois au plus : il faut demander son tour, puis le rendre.
  demander() { return this.tour ||= this.bande.tours < 2; }
  cesser() { this.coup = null; this.tangage = 0; this.lacher(); }      // coup : l'attaque en cours
  lacher() { this.tour = false; }
  tourner(x, z, k) { const d = Math.atan2(x - this.p.x, z - this.p.z) - this.angle; this.angle += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); }
  // Va vers un point (vitesse négative : s'en éloigne).
  aller(dt, x, z, vitesse, k = 7) { const dx = x - this.p.x, dz = z - this.p.z, l = Math.hypot(dx, dz) || 1, a = 1 - Math.exp(-dt * k); this.v.x += (dx / l * vitesse - this.v.x) * a; this.v.z += (dz / l * vitesse - this.v.z) * a; }
  ecart(h) { const y = Math.max(h.p.y + .3, Math.min(h.p.y + 1.5, this.cible.p.y)); return Math.hypot(h.p.x - this.p.x, y - this.cible.p.y, h.p.z - this.p.z); }
  freiner(dt, k = 8) { const a = Math.exp(-dt * k); this.v.x *= a; this.v.z *= a; }
  flaner(dt) { const b = this.but ??= { x: this.nid.x + Math.random() * 10 - 5, z: this.nid.z + Math.random() * 10 - 5, t: 2 + Math.random() * 3 }; if ((b.t -= dt) < 0 || this.mur) return void (this.but = null); if (Math.hypot(b.x - this.p.x, b.z - this.p.z) > .6) { this.aller(dt, b.x, b.z, 1.1); this.tourner(b.x, b.z, dt * 4); } else this.freiner(dt); }

  actualiser(t, dt, h) {
    const T = this.constructor, d = this.ecart(h); this.temps += dt; this.k = Math.min(1, this.k + dt * 2.5); this.eclair = Math.max(0, this.eclair - dt * 4); this.attente -= dt; this.gonfle *= Math.exp(-dt * 6);
    if (this.etat === 'mort') { this.v.y -= 20 * dt; this.p.addScaledVector(this.v, dt); this.angle += dt * 14; this.tangage += dt * 9; this.k = Math.max(0, 1 - this.temps / .7); return this.temps < .7; }
    if (this.etat === 'sonne') { if (this.temps > .45) { this.cible.etat = 'vol'; this.passer('chasse'); this.attente = Math.max(this.attente, .5); } }
    else if (this.groupe.alerte) { if (this.etat === 'flane') { this.passer('chasse'); this.v.y = 3.5; this.gonfle = .25; } this.chasser(dt, h, d); }
    else { if (this.etat !== 'flane') { this.cesser(); this.passer('flane'); } this.flaner(dt); }
    if (!T.vole || this.etat === 'sonne') this.v.y = Math.max(-30, this.v.y - 20 * dt); const vx = this.v.x, vz = this.v.z; this.jeu.monde.collisions.avancer(this, dt); if (this.sol && !this.mur) { this.v.x = vx; this.v.z = vz; }
    this.phase += dt * (2 + Math.hypot(this.v.x, this.v.z) * 4); this.viser(); return true;
  }
}
