// Grillator : un piège à insectes géant, échappé de sa terrasse. Il vole, balaie de rayons et attire tout ce qui a des ailes.
import * as THREE from 'three';
import { Boss } from './base.js';
import { marionnette } from '../rendu/accessoires.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const J = { corps: { parent: null, p: V(0, 0, 0) }, cage: { parent: 'corps', p: V(0, 0, 0) }, coeur: { parent: 'corps', p: V(0, 0, 0) }, ...Object.fromEntries([0, 1, 2, 3].map(i => ['helice' + i, { parent: 'corps', p: V(Math.cos(i * 1.571 + .785) * 2.5, 1.9, Math.sin(i * 1.571 + .785) * 2.5) }])), ...Object.fromEntries([0, 1, 2].map(i => ['pince' + i, { parent: 'corps', p: V(Math.sin(i * 2.094) * 1.3, -1.75, Math.cos(i * 2.094) * 1.3) }])) };

function pieces({ V, boule, cone, gaine, boite, tube, piece, THREE }) {
  const N = { couleur: '#17181d', rug: .35, met: .7 }, G = { couleur: '#8d949e', rug: .25, met: .9 }, UV = { couleur: '#8a5cff', rug: .2, lueur: 2.6 }, O = { couleur: '#ffb020', rug: .4, met: .2, lueur: .25 }, haut = V(0, 0, 1);
  const tour = (os, y0, y1, r0, r1, m, n = 36) => cone(os, V(0, y0, 0), V(0, y1, 0), r0, r1, m, n), tore = (os, r, e, y, m) => { const g = new THREE.TorusGeometry(r, e, 8, 44); g.rotateX(Math.PI / 2); g.translate(0, y, 0); piece(os, g, m); };
  tour('corps', 1.45, 1.9, 1.75, 1.45, N); tour('corps', 1.9, 2.35, 1.45, .7, N); tour('corps', 2.35, 2.6, .5, .4, G); boule('corps', V(0, 2.62, 0), .2, UV, 2); tour('corps', -1.9, -1.45, 1.3, 1.7, N); tour('corps', -2.3, -1.9, .5, 1.3, N); tore('corps', 1.72, .1, 1.42, O); tore('corps', 1.72, .1, -1.42, O);
  // visage : deux yeux en triangle et une grille de dents
  for (const c of [1, -1]) { boite('corps', V(c * .55, 1.68, 1.5), V(.5, .16, .2), UV, [.25, c * .36, c * -.35]); }
  // grille électrique
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, x = Math.sin(a) * 1.55, z = Math.cos(a) * 1.55; cone('cage', V(x, -1.42, z), V(x, 1.42, z), .035, .035, G, 6); } for (const y of [-.9, -.3, .3, .9]) tore('cage', 1.55, .03, y, G);
  // tubes violets et cœur
  for (let i = 0; i < 4; i++) { const a = i * 1.571; cone('coeur', V(Math.sin(a) * .7, -1.3, Math.cos(a) * .7), V(Math.sin(a) * .7, 1.3, Math.cos(a) * .7), .13, .13, UV, 10); } boule('coeur', V(0, 0, 0), .55, { couleur: '#ff3a6a', rug: .15, lueur: 1.6 }, 3); for (let i = 0; i < 3; i++) { const g = new THREE.TorusGeometry(.72, .05, 6, 28); g.rotateX(i * 1.05); g.rotateY(i * 2.1); piece('coeur', g, G); }
  for (let i = 0; i < 4; i++) { const p = J['helice' + i].p, d = p.clone().setY(0).normalize(); cone('corps', d.clone().multiplyScalar(1.3).setY(1.7), p.clone().setY(1.8), .13, .09, N, 8); const g = new THREE.TorusGeometry(.95, .07, 6, 30); g.rotateX(Math.PI / 2); g.translate(p.x, 1.9, p.z); piece('corps', g, O); cone('corps', p.clone().setY(1.7), p.clone().setY(2), .16, .13, N, 10); for (let k = 0; k < 3; k++) { const a = k * 2.094; boite('helice' + i, p.clone().add(V(Math.cos(a) * .44, .08, Math.sin(a) * .44)), V(.84, .025, .15), G, [.25, -a, 0]); } }
  for (let i = 0; i < 3; i++) { const p = J['pince' + i].p, d = p.clone().setY(0).normalize(); cone('pince' + i, p, p.clone().addScaledVector(d, .7).add(V(0, -.5, 0)), .12, .09, N, 8); cone('pince' + i, p.clone().addScaledVector(d, .7).add(V(0, -.5, 0)), p.clone().addScaledVector(d, .35).add(V(0, -1.5, 0)), .1, .015, G, 8); }
}

export class Grillator extends Boss {
  static id = 'grillator'; static nom = 'Grillator'; static texte = 'Le piège à insectes qui n’éteint jamais.'; static conseil = 'Passe au-dessus ou en dessous des rayons. Après sa décharge, sa cage s’ouvre : pique le cœur.';
  static vie = 44; static rayon = 2.1; static taille = 4.6; static recul = 18; static sang = '#b79bff'; static voix = 1.5;

  creer() { this.corps = marionnette(J, pieces, .5); this.haut = 0; this.centre = 2.4; this.tour = 0; this.cage = 0; }
  viseur(v) { v.copy(this.p); v.y += this.centre; }
  attaques() {
    const T = this.tirs, o = () => this.p.clone().setY(this.p.y + this.centre);
    return [
      { ouvre: 0, debut: () => { this.jet = .7; this.salves = this.enrage ? 7 : 5; }, pas: (t, dt, h) => {      // éventails d'éclairs
        if (this.salves && (this.jet -= dt) <= 0) { this.jet = this.enrage ? .38 : .5; this.salves--; const p = o(), d = V(h.p.x + h.v.x * .25 - p.x, h.p.y + 1 + h.v.y * .2 - p.y, h.p.z + h.v.z * .25 - p.z).normalize(); for (let i = -2; i <= 2; i++) { const a = i * .17, v = V(d.x * Math.cos(a) + d.z * Math.sin(a), d.y, d.z * Math.cos(a) - d.x * Math.sin(a)); T.balle(p.clone().addScaledVector(v, 2), v.multiplyScalar(30), { r: .3, d: .1, vie: 2.6, couleur: '#b08cff' }); } this.jeu.son.zap(.5); } return !this.salves && t > 1 + this.jet; } },
      { ouvre: 0, debut: () => { this.rais = Array.from({ length: this.enrage ? 3 : 2 }, () => T.rayon({ couleur: '#9a6bff', r: .38, d: .13, arme: false })); this.sens = Math.random() < .5 ? 1 : -1; this.a0 = Math.random() * 6.28; }, pas: (t, dt, h) => {      // rayons tournants : passe au-dessus ou en dessous
        const arme = t > 1.1, n = this.rais.length, w = arme ? (t - 1.1) * (this.enrage ? 1.35 : 1.05) * this.sens : 0, c = o(), y = h.p.y + 1; this.hRais = (this.hRais ?? y) + ((arme ? this.hRais : y) - (this.hRais ?? y)) * Math.min(1, dt * 6); if (arme && !this.son) { this.son = true; this.jeu.son.zap(1); }
        this.rais.forEach((r, i) => { const a = this.a0 + w + i * 6.283 / n; r.arme = arme; r.a.copy(c); r.b.set(c.x + Math.cos(a) * 42, this.hRais, c.z + Math.sin(a) * 42); }); return t > 6; } },
      { ouvre: 4.2, debut: () => { this.charge = true; }, pas: (t, dt, h, vite) => {      // lumière irrésistible, puis décharge
        const p = o(), d = V(p.x - h.p.x, p.y - h.p.y - 1, p.z - h.p.z), l = d.length(), R = vite ? 15 : 13, fin = vite ? 2.9 : 3.4; if (!this.pose0) { this.pose0 = true; T.marque(V(this.p.x, this.sous(this.p.x, this.p.z), this.p.z), R, fin, null, '#8a5cff'); this.jeu.ui.aide('Sa lumière t’attire. Éloigne-toi !', 2600); }
        if (t < fin) { if (l < 46) h.v.addScaledVector(d.divideScalar(l || 1), (h.sol ? 22 : 30) * dt); if (Math.random() < dt * 40) this.jeu.eclats.jaillir(p.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(R)), { nb: 1, couleur: '#c9a8ff', force: 1, taille: .2, duree: .6, poids: 0, d: null }); return false; }
        this.pose0 = false; if (l < R) h.blesser(.34, V(-d.x, 4, -d.z)); this.jeu.vue.secouer(1); this.jeu.son.zap(1.5); this.jeu.son.impact(.9); for (const k of [3, 5, 7]) this.jeu.fils.onde(p, V(0, 1, 0), '#c9a8ff', k); this.jeu.eclats.jaillir(p, { nb: 60, couleur: '#c9a8ff', force: 22, taille: .22 }); return true; } },
    ];
  }
  fin() { this.tirs.r = this.tirs.r.filter(r => !this.rais?.includes(r)); this.rais = null; this.hRais = null; this.son = false; this.charge = false; }
  bouger(dt, h, etat) {
    const but = this.nid, t = this.combat.jeu.acteur ? performance.now() / 1000 : 0, orb = etat === 'attend' ? 0 : 9, x = but.x + Math.sin(t * .35) * orb, z = but.z + Math.cos(t * .27) * orb, fixe = etat === 'attaque' && (this.rais || this.charge) || etat === 'ouvert' || etat === 'ko';
    const sol = this.solSous ??= this.nid.y, alt = etat === 'attend' ? .4 : etat === 'ouvert' ? 1.4 : etat === 'ko' ? -1.5 : Math.max(5, Math.min(22, h.p.y - sol + (this.rais ? 2 : 1))); this.haut += (alt - this.haut) * (1 - Math.exp(-dt * (etat === 'ouvert' ? 3.5 : 1.6)));
    if (!fixe) { const k = 1 - Math.exp(-dt * 1.1); this.p.x += (x - this.p.x) * k; this.p.z += (z - this.p.z) * k; } this.solSous += (this.sous(this.p.x, this.p.z) - this.solSous) * Math.min(1, dt * 2); this.p.y = this.solSous + this.haut; this.tourner(h.p.x, h.p.z, dt * 3);
  }
  animer(t, dt, etat) {
    const os = this.corps.os, calme = etat === 'attend' || etat === 'ouvert' || etat === 'ko'; this.tour += dt * (calme ? 5 : 34); for (let i = 0; i < 4; i++) os['helice' + i].rotation.y = this.tour * (i % 2 ? 1 : -1); this.cage += ((etat === 'ouvert' ? 1 : 0) - this.cage) * Math.min(1, dt * 6);
    os.corps.position.y = this.centre + Math.sin(t * 1.7) * .15; os.corps.rotation.z = Math.sin(t * 1.3) * .05 + (etat === 'ouvert' ? Math.sin(t * 9) * .05 : 0) + (etat === 'ko' ? this.temps * .5 : 0) + this.choc2 * Math.sin(t * 60) * .4; os.corps.rotation.x = etat === 'attaque' && !this.charge ? .16 : 0;
    os.cage.rotation.y = t * (this.charge ? 7 : .8); os.cage.position.y = this.cage * 2.1; os.cage.scale.setScalar(1 - this.cage * .25); os.coeur.rotation.y = -t * 1.5; os.coeur.scale.setScalar((this.charge ? 1.15 + Math.sin(t * 30) * .12 : 1) * (1 + this.cage * .25 * (1 + Math.sin(t * 12) * .3))); for (let i = 0; i < 3; i++) { const a = i * 2.094, k = Math.sin(t * 2.4 + i * 2) * .18 - (this.charge ? .5 : 0); os['pince' + i].rotation.set(Math.cos(a) * k, 0, -Math.sin(a) * k); }
  }
}
