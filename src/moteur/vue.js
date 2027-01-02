// Caméra à la troisième personne : orbite, recul avec la vitesse, évite les murs.
import * as THREE from 'three';

export class Vue {
  constructor(jeu, camera) { this.jeu = jeu; this.c = camera; this.lacet = 0; this.tangage = .12; this.d = 5; this.cible = new THREE.Vector3(); this.tremble = 0; this.fov = 64; }
  cap() { return this.lacet; }
  secouer(f) { this.tremble = Math.max(this.tremble, f); }
  poser(p) { this.cible.set(p.x, p.y + 1.45, p.z); }

  actualiser(dt, h) {
    const e = this.jeu.entrees, vh = Math.hypot(h.v.x, h.v.z), v = h.v.length();
    this.lacet -= e.vue.x; this.tangage = Math.max(-1.15, Math.min(1.25, this.tangage + e.vue.y)); if (e.vue.x || e.vue.y) this.manuel = 1.3; e.vue.x = e.vue.y = 0; this.manuel = Math.max(0, (this.manuel ?? 0) - dt);
    // la vue se replace seule derrière le héros quand on ne la touche pas
    if (!this.suivi && !this.manuel && vh > 4 && !e.regard && document.pointerLockElement == null) { const d = Math.atan2(h.v.x, h.v.z) - this.lacet, a = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(a) < 2.3) this.lacet += a * dt * Math.min(1.7, vh / 9); this.tangage += (Math.max(-.12, Math.min(.5, .13 - h.v.y * .012)) - this.tangage) * dt * .9; }
    // combat : la vue se tourne vers l'adversaire, sauf si le joueur regarde ailleurs
    const s = this.suivi; if (s && !this.manuel && !e.regard && document.pointerLockElement == null) { const x = s.x - h.p.x, z = s.z - h.p.z, d = Math.hypot(x, z), a = Math.atan2(x, z) - this.lacet; if (d > 2.5) { this.lacet += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 3.2); this.tangage += (Math.max(-.5, Math.min(.7, Math.atan2(h.p.y + 1.4 - s.y, d) * .8 + .1)) - this.tangage) * Math.min(1, dt * 2.5); } }
    const vif = Math.max(0, v - 60) * 1.6, k = 1 - Math.exp(-dt * (16 + vif)); this.cible.x += (h.p.x - this.cible.x) * k; this.cible.y += (h.p.y + 1.45 - this.cible.y) * (1 - Math.exp(-dt * (11 + vif))); this.cible.z += (h.p.z - this.cible.z) * k;
    const portrait = this.c.aspect < 1, voulu = (portrait ? 5.8 : 4.7) + (s ? 2.4 : 0) + Math.min(3.6, v * .085), ct = Math.cos(this.tangage), dir = { x: -Math.sin(this.lacet) * ct, y: Math.sin(this.tangage), z: -Math.cos(this.lacet) * ct };
    const dr = portrait ? 0 : .45, o = { x: this.cible.x - Math.cos(this.lacet) * dr, y: this.cible.y + .15, z: this.cible.z + Math.sin(this.lacet) * dr };
    let d = voulu; const r = this.jeu.monde.collisions.rayon(o, dir, voulu + .4); if (r) d = Math.max(.7, r.t - .4);
    this.d += (d - this.d) * (d < this.d ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 3));
    this.c.position.set(o.x + dir.x * this.d, o.y + dir.y * this.d, o.z + dir.z * this.d);
    if (this.tremble > .01) { const t = performance.now() / 28; this.c.position.y += Math.sin(t) * this.tremble * .14; this.c.position.x += Math.sin(t * 1.3) * this.tremble * .07; this.tremble *= Math.exp(-dt * 7); }
    this.c.up.set(0, 1, 0); this.c.lookAt(o.x - dir.x * 12, o.y - dir.y * 12, o.z - dir.z * 12);
    const f = (portrait ? 72 : 60) + Math.min(17, Math.max(0, v - 10) * .55) + Math.min(14, Math.max(0, v - 80) * .05); this.fov += (f - this.fov) * (1 - Math.exp(-dt * 4)); if (Math.abs(this.c.fov - this.fov) > .02) { this.c.fov = this.fov; this.c.updateProjectionMatrix(); }
  }
}
