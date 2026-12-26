// Se balancer au bout d'un fil accroché aux vrais bâtiments. On garde le bouton appuyé pour enchaîner.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

const HAUT = new THREE.Vector3(0, 1, 0);

export class Balancier extends Pouvoir {
  static nom = 'Fil'; static icone = 'fil'; static geste = 'Garde appuyé pour te balancer, relâche pour bondir.';
  static options = { portee: 85, vitesseMax: 40, pompe: 9, bond: 5.5, couleur: '#ffffff' };

  debut() {
    const h = this.h; this.tenu = true; this.attente = 0;
    if (h.sol && !h.controle) { h.v.y = Math.max(h.v.y, 10.5); h.sol = null; this.attente = .16; }
    else this.accrocher();
  }
  fin() {
    this.tenu = false;
    if (this.h.controle !== this) return;
    const v = this.h.v, k = v.length(); if (k > 6) { v.y += this.o.bond * Math.min(1, k / 18); v.multiplyScalar(1.06); }
    this.jeu.son.fil(.6); this.rendre();
  }
  liberer() { this.jeu.fils.lacher(this); }

  veille(dt) {
    if (!this.tenu || this.h.controle) return;
    this.attente -= dt;
    if (this.attente <= 0 && !this.h.sol && this.h.v.y < 5) { if (!this.accrocher(true)) this.attente = .15; }
  }

  // Cherche le meilleur point d'accroche : devant, haut, ni trop près ni trop loin.
  chercher() {
    const h = this.h, o = { x: h.p.x, y: h.p.y + 1.5, z: h.p.z }, cap = h.cap(), W = this.jeu.monde.collisions; let mieux = null, score = -1e9;
    for (const az of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.5, -1.5]) for (const el of [1.1, .85, .62, .42, .25]) {
      const a = cap + az, d = { x: Math.sin(a) * Math.cos(el), y: Math.sin(el), z: Math.cos(a) * Math.cos(el) }, r = W.rayon(o, d, this.o.portee, false);
      if (!r || r.y < h.p.y + 5) continue;
      const s = -Math.abs(az) * 9 + Math.min(r.y - h.p.y, 26) * 1.1 - Math.abs(r.t - 26) * .28 + (Math.abs(az) > .2 ? 5 : 0);
      if (s > score) { score = s; mieux = r; }
      break;                                             // premier impact depuis le haut = point le plus haut de cet azimut
    }
    return mieux;
  }

  accrocher(discret = false) {
    const r = this.chercher(); if (!r) { if (!discret) this.jeu.signaler('vide'); return false; }
    const h = this.h, v = h.v, cap = h.cap(), dir = new THREE.Vector3(Math.sin(cap), 0, Math.cos(cap));
    this.ancre = new THREE.Vector3(r.x, r.y, r.z);
    this.main = dir.clone().cross(HAUT).dot(this.ancre.clone().sub(h.p)) > 0 ? 'D' : 'G';
    // Le pivot de calcul est ramené au-dessus de la trajectoire : on file dans l'axe de la rue au lieu de s'écraser
    // sur la façade où le fil est accroché, et les immeubles bas restent utilisables.
    const avance = Math.min(20, 9 + Math.hypot(v.x, v.z) * .4);
    this.pivot = h.p.clone().addScaledVector(dir, avance).lerp(this.ancre, .13); this.pivot.y = Math.max(r.y, h.p.y + 13);
    const bas = this.jeu.monde.D.sol(this.pivot.x, this.pivot.z) + 2.6;
    this.long = Math.min(this.pivot.distanceTo(h.p), Math.max(7, this.pivot.y - Math.max(bas, h.p.y - 16)));
    this.courant = this.pivot.distanceTo(h.p); this.temps = 0;
    this.prendre(); this.jeu.fils.tendre(this, [h.main(this.main)], this.ancre, this.o.couleur); this.jeu.son.fil(1);
    return true;
  }

  piloter(dt) {
    const h = this.h, v = h.v; this.temps += dt;
    v.y -= h.gravite * dt;
    const d = v.clone(), vit = d.length(); d.normalize();
    if (vit < this.o.vitesseMax) v.addScaledVector(d, this.o.pompe * dt * (v.y < 0 ? 1.4 : .35));
    if (h.envie.lengthSq() > .01) v.addScaledVector(h.envie, 13 * dt); else v.addScaledVector(new THREE.Vector3(Math.sin(h.angle), 0, Math.cos(h.angle)), 5 * dt);
    this.courant += (this.long - this.courant) * Math.min(1, dt * 3.5);
    // fil tendu : on retire la vitesse qui l'allongerait, puis on ramène doucement à la bonne longueur
    const c = this.pivot.clone().sub(h.p), L = c.length(); c.divideScalar(L);
    if (L > this.courant) { const s = v.dot(c); if (s < 0) v.addScaledVector(c, -s); v.addScaledVector(c, Math.min(14, (L - this.courant) * 7) * Math.min(1, dt * 14)); }
    if (v.length() > this.o.vitesseMax) v.setLength(this.o.vitesseMax);
    h.bouger(dt);
    // fin du balancement : trop haut devant le pivot, sol ou mur touché
    const av = (h.p.x - this.pivot.x) * v.x + (h.p.z - this.pivot.z) * v.z, angle = Math.acos(Math.min(1, Math.max(-1, (this.pivot.y - h.p.y) / L)));
    if (av > 0 && (angle > 1.0 || v.y < 0 && this.temps > .7) || this.temps > 4.5) { v.y += this.o.bond * .75; this.attente = .28; this.rendre(); }
    else if (h.sol && this.temps > .25) { if (h.p.y > this.jeu.monde.D.sol(h.p.x, h.p.z) + 3) this.rendre(); else { v.y = Math.max(v.y, 4); h.sol = null; } }
    else if (h.mur && this.temps > .3 && h.contreMur()) this.rendre();
  }

  pose() {
    const h = this.h, u = this.ancre.clone().sub(h.epaule(this.main)).normalize(), l = h.versLocal(u);
    return ['balance', { main: this.main, montee: Math.max(-1, Math.min(1, h.v.y / 14)), viser: { ['bras' + this.main]: l, ['avant' + this.main]: l } }];
  }
}
