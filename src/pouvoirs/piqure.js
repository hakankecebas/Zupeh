// Foncer dard en avant sur une cible et boire son énergie.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

export class Piqure extends Pouvoir {
  static nom = 'Piqûre'; static icone = 'dard'; static geste = 'Vise un ennemi, un président ou un drone : tu fonces, tu piques et tu bois son énergie.';
  static options = { portee: 85, vitesse: 58, gain: .34, recharge: .35, enchaine: null };
  static cibles = true; static battement = 1;

  veille(dt) {
    this.attente = Math.max(0, (this.attente ?? 0) - dt); if (this.h.controle === this || (this.n = (this.n ?? 0) + 1) % 10) return;
    this.vue = this.jeu.cibles.visee(this.jeu.camera, this.h.p, this.o.portee); this.jeu.viseur = this.vue?.p ?? null;
  }
  debut() {
    const h = this.h; if (this.attente > 0 || h.controle === this) return;
    this.cible = this.vue?.etat === 'vol' ? this.vue : null; this.dir = this.jeu.camera.getWorldDirection(new THREE.Vector3()); if (h.sol) this.dir.y = Math.max(this.dir.y, .1);
    this.temps = 0; h.sol = null; this.prendre(); this.jeu.son.souffle(1.4);
  }
  piloter(dt) {
    const h = this.h, c = this.cible, d = this.dir; this.temps += dt;
    if (c) { if (c.etat !== 'vol') return this.finir(.2); d.copy(c.p).sub(h.p); d.y -= 1.1; const l = d.length(); d.divideScalar(l || 1); if (l < (c.rayon ?? 1.5)) return this.boire(c); }
    h.v.lerp(new THREE.Vector3().copy(d).multiplyScalar(this.o.vitesse * (c ? 1 : .6)), 1 - Math.exp(-dt * 14)); h.angleVers(d.x, d.z, dt * 18); h.bouger(dt);
    if (this.temps > (c ? 2.2 : .32) || (h.mur && this.temps > .12)) this.finir(.25);
  }
  boire(c) { const h = this.h; this.jeu.cibles.piquer(c, this.dir); h.gagner(this.o.gain); h.soigner(c.boss ? .02 : c.mob ? .04 : .1); this.jeu.ralentir(.12, .07); this.jeu.eclats.jaillir(c.p, { d: this.dir }); this.jeu.son.piqure(); this.jeu.vue.secouer(.35); this.jeu.fils.onde(c.p, this.dir, '#ff3038'); this.finir(.12); h.v.y = Math.max(h.v.y, 5); if (c.recul) h.v.addScaledVector(this.dir, -c.recul).setY(7); }
  finir(k) { const h = this.h; this.attente = this.o.recharge; h.v.multiplyScalar(k); const s = this.o.enchaine && h.pouvoirs.find(p => p instanceof this.o.enchaine); if (s && (this.cible || !h.sol)) s.reprendre(); else this.rendre(); }
  pose() { return ['piqure', { elan: Math.atan2(this.dir.y, Math.hypot(this.dir.x, this.dir.z)) }]; }
}
