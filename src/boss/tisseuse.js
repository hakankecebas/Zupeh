// La Tisseuse : une araignée géante qui a repris les métiers des canuts. Elle court, bondit et tisse des murs de soie.
import * as THREE from 'three';
import { Boss } from './base.js';
import { marionnette } from '../rendu/accessoires.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), CUISSE = 2.1, JAMBE = 2.9;
// huit pattes : angle depuis l'avant, du côté gauche puis droit
const PATTES = [.55, 1.15, 1.85, 2.5].flatMap(a => [a, -a]).map((a, i) => ({ a, hanche: V(Math.sin(a) * .62, 0, Math.cos(a) * .72 + .1), pied: V(Math.sin(a) * 3.1, 0, Math.cos(a) * 3.2), groupe: (i >> 1) + i & 1 }));
const J = { corps: { parent: null, p: V(0, 0, 0) }, tete: { parent: 'corps', p: V(0, .05, .75) }, abdomen: { parent: 'corps', p: V(0, .2, -.7) }, ...Object.fromEntries(PATTES.flatMap((_, i) => [['cuisse' + i, { parent: null, p: V(0, 0, 0) }], ['jambe' + i, { parent: null, p: V(0, 0, 0) }]])) };

function pieces({ V, boule, cone, tube, piece, THREE }) {
  const N = { couleur: '#1d1520', rug: .45, met: .15 }, B = { couleur: '#7a1230', rug: .4, met: .2 }, O = { couleur: '#d9a02e', rug: .25, met: .85 }, IV = { couleur: '#efe6d0', rug: .5 }, OEIL = { couleur: '#ff4030', rug: .1, lueur: 1.6 }; let g = 11; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  boule('corps', V(0, 0, .1), V(.78, .52, .95), N, 3); boule('corps', V(0, .3, .15), V(.5, .28, .6), B, 3); boule('tete', V(0, .1, 1.1), V(.5, .42, .48), N, 3);
  for (const [x, y, r] of [[.14, .32, .12], [.34, .3, .085], [.24, .16, .07], [.44, .12, .055]]) for (const c of [1, -1]) boule('tete', V(c * x, y, 1.1 + Math.sqrt(Math.max(0, .21 - x * x)) * .98), r, OEIL, 2);
  for (const c of [1, -1]) { cone('tete', V(c * .18, -.05, 1.45), V(c * .24, -.4, 1.65), .15, .11, B, 10); cone('tete', V(c * .24, -.4, 1.65), V(c * .1, -.85, 1.6), .09, .008, O, 8); tube('tete', [V(c * .35, -.1, 1.3), V(c * .55, .05, 1.8), V(c * .45, -.3, 2.1)], u => .07 - u * .03, N, 10); }
  // abdomen : losange d'or brodé, bobine au bout
  boule('abdomen', V(0, .55, -1.75), V(1.2, 1.1, 1.5), N, 4); for (let k = 0; k < 4; k++) { const z = -1. - k * .52, s = .34 - Math.abs(k - 1.3) * .07, y = z => .55 + 1.1 * Math.sqrt(Math.max(0, 1 - ((z + 1.75) / 1.5) ** 2)); const P = [V(0, y(z + s) + .01, z + s), V(s * 1.5, y(z) - .12, z), V(0, y(z - s) + .01, z - s), V(-s * 1.5, y(z) - .12, z)]; for (let i = 0; i < 4; i++) cone('abdomen', P[i], P[(i + 1) % 4], .05, .05, O, 6); boule('abdomen', V(0, y(z) - .02, z), V(.15, .07, .15), { couleur: '#ff5a30', rug: .2, lueur: 1.3 }, 2); }
  cone('abdomen', V(0, .2, -3.05), V(0, .15, -3.75), .34, .34, IV, 18); for (const z of [-3.05, -3.75]) cone('abdomen', V(0, .2, z), V(0, .2, z - .07), .46, .46, O, 18);
  for (let i = 0; i < 90; i++) { const a = h() * 6.283, u = h() * 1.7 - .7, r = Math.sqrt(1 - Math.min(1, u * u)), n = V(Math.cos(a) * r, Math.max(-.3, u), Math.sin(a) * r), p = V(n.x * 1.18, .55 + n.y * 1.08, -1.75 + n.z * 1.47); cone('abdomen', p, p.clone().addScaledVector(n, .16 + h() * .16), .016, .002, N, 3); }
  PATTES.forEach((_, i) => { cone('cuisse' + i, V(0, 0, 0), V(0, CUISSE * .5, 0), .13, .19, N, 9); cone('cuisse' + i, V(0, CUISSE * .5, 0), V(0, CUISSE, 0), .19, .11, N, 9); boule('cuisse' + i, V(0, CUISSE, 0), .15, O, 2); cone('jambe' + i, V(0, 0, 0), V(0, JAMBE * .55, 0), .12, .085, i % 4 < 2 ? B : N, 8); cone('jambe' + i, V(0, JAMBE * .55, 0), V(0, JAMBE, 0), .085, .012, N, 8); cone('jambe' + i, V(0, JAMBE * .5, 0), V(0, JAMBE * .56, 0), .105, .105, O, 9); for (let k = 0; k < 5; k++) cone('jambe' + i, V(0, JAMBE * (.15 + k * .14), 0), V(0, JAMBE * (.19 + k * .14), -.2), .02, .002, N, 4); });
}

export class Tisseuse extends Boss {
  static id = 'tisseuse'; static nom = 'La Tisseuse'; static texte = 'Elle a repris les vieux métiers à tisser.'; static conseil = 'Sa soie te ralentit. Quand elle rate son bond, elle bascule : pique son ventre doré.';
  static vie = 40; static rayon = 1.9; static taille = 3.2; static sang = '#ffb04a'; static voix = 1.9; static pause = .9;

  creer() { this.corps = marionnette(J, pieces, .6); this.h = 1.5; this.dos = 0; this.pieds = PATTES.map(p => ({ p: null, t: 1, a: V(0, 0, 0), b: V(0, 0, 0) })); this.pas = 0; }
  viseur(v) { v.set(0, 1.15, -1.6).applyMatrix4(this.corps.os.corps.matrixWorld); }
  attaques() {
    const T = this.tirs;
    return [
      { ouvre: 0, debut: () => { this.jet = .5; this.salves = this.enrage ? 9 : 6; }, pas: (t, dt, h) => {      // pelotes de soie : elles ralentissent
        this.tourner(h.p.x, h.p.z, dt * 6); if (this.salves && (this.jet -= dt) <= 0) { this.jet = .32; this.salves--; const p = V(0, .2, 1.9).applyMatrix4(this.corps.os.corps.matrixWorld), d = V(h.p.x + h.v.x * .45 - p.x, h.p.y + 1 + h.v.y * .3 - p.y, h.p.z + h.v.z * .45 - p.z), l = d.length(); T.balle(p, d.multiplyScalar(34 / (l || 1)).add(V(Math.random() * 3 - 1.5, 1, Math.random() * 3 - 1.5)), { r: .5, d: .08, vie: 3, freine: 1.8, couleur: '#f4ecd8' }); this.jeu.son.fil(.8); } return !this.salves && t > 2.4; } },
      { ouvre: 0, debut: () => { this.jet = .8; this.rangs = this.enrage ? 5 : 3; }, pas: (t, dt, h) => {      // métier à tisser : un rideau avance, avec un trou
        this.tourner(h.p.x, h.p.z, dt * 3); if (this.rangs && (this.jet -= dt) <= 0) { this.jet = this.enrage ? 1 : 1.35; this.rangs--; const d = V(h.p.x - this.p.x, 0, h.p.z - this.p.z).normalize(), c = V(d.z, 0, -d.x), trou = Math.random() * 5 - 2.5, bas = h.p.y + 1; for (let i = -6; i <= 6; i++) for (let j = -1; j <= 1; j++) { if (Math.abs(i - trou) < 1.35) continue; T.balle(this.p.clone().addScaledVector(d, 2.5).addScaledVector(c, i * 1.35).setY(bas + j * 1.5), d.clone().multiplyScalar(17), { r: .3, d: .12, vie: 3.4, solide: false, couleur: j ? '#ffd27a' : '#f0a020' }); } this.jeu.son.fil(1.4); } return !this.rangs && t > 2; } },
      { ouvre: 3.8, debut: () => { this.bond = 0; }, pas: (t, dt, h) => {      // bond : si elle te rate, elle se retourne
        if (t < .8) { this.tourner(h.p.x, h.p.z, dt * 8); this.h += (.7 - this.h) * Math.min(1, dt * 8); } else if (!this.bond) { this.bond = 1; const { d, l } = this.vers(h), f = .95, L = Math.min(36, l + 1); this.v.set(d.x * L / f, 24 * f / 2 + Math.min(9, Math.max(0, h.p.y - this.p.y) * .8), d.z * L / f); this.sol = null; this.jeu.son.rugir(1.8); const q = this.p.clone().addScaledVector(d, L); q.y = this.sous(q.x, q.z); T.marque(q, 4, f, null, '#ffb04a'); }
        else if (this.bond === 1) { const q = this.cible.p; if (!this.mordu && Math.hypot(h.p.x - this.p.x, h.p.y - this.p.y - .6, h.p.z - this.p.z) < 2.9) { this.mordu = true; h.blesser(.26, V(this.v.x, 8, this.v.z)); } if (t > 1.15 && this.sol) { this.bond = 2; this.fini = t; this.v.set(0, 0, 0); T.onde(this.p, { max: 18, v: 15, d: .15 }); this.jeu.vue.secouer(.8); this.jeu.son.impact(.9); this.jeu.eclats.jaillir(this.p, { nb: 30, couleur: '#b9ad98', force: 11, taille: .22, large: 1.5 }); } }
        return this.bond === 2 ? t > this.fini + .35 : t > 5; } },
    ];
  }
  fin() { this.bond = 0; this.mordu = false; }
  bouger(dt, h, etat) {
    if (etat === 'marche') { const { l } = this.vers(h), a = Math.atan2(h.p.x - this.p.x, h.p.z - this.p.z) + Math.PI + .7, r = Math.max(8, Math.min(13, l)); this.marcher(dt, h.p.x + Math.sin(a) * r, h.p.z + Math.cos(a) * r, 10); this.tourner(h.p.x, h.p.z, dt * 7); } else if (this.bond === 1) this.tomber(dt); else this.marcher(dt, this.p.x, this.p.z, 0);
    const but = etat === 'attend' ? .75 : etat === 'ouvert' || etat === 'ko' ? .95 : 1.5; if (!(etat === 'attaque' && this.attaque.ouvre && !this.bond)) this.h += (but - this.h) * Math.min(1, dt * 5); this.dos += ((etat === 'ouvert' || etat === 'ko' ? 1 : 0) - this.dos) * Math.min(1, dt * 7);
  }
  animer(t, dt, etat) {
    const os = this.corps.os, c = os.corps, R = this.corps.racine; c.position.set(0, this.h + Math.sin(t * 2.2) * .05, 0); c.rotation.set(0, 0, this.dos * 2.75 + this.choc2 * Math.sin(t * 55) * .5); os.abdomen.rotation.x = Math.sin(t * 1.7) * .06; os.tete.rotation.y = Math.sin(t * 1.1) * .15; os.abdomen.scale.setScalar(1 + (etat === 'ouvert' ? .06 * (1 + Math.sin(t * 14)) : 0)); R.updateMatrixWorld(true);
    // pattes : chaque pied reste planté, puis rejoint sa place quand le corps s'est éloigné ; deux groupes alternent
    const inv = R.matrixWorld.clone().invert(), W = this.jeu.monde.D, libre = this.bond === 1 || this.dos > .2;
    PATTES.forEach((P, i) => {
      const f = this.pieds[i], ideal = P.pied.clone().applyMatrix4(R.matrixWorld); ideal.y = this.p.y; if (!f.p) { f.p = ideal.clone(); f.b.copy(ideal); } const autres = this.pieds.some((q, j) => PATTES[j].groupe !== P.groupe && q.t < .6);
      if (f.t >= 1 && f.p.distanceTo(ideal) > (etat === 'marche' ? 1 : .6) && !autres && !libre) { f.t = 0; f.a.copy(f.p); f.b.copy(ideal).add(V(this.v.x * .1, 0, this.v.z * .1)); if (i % 3 === 0) this.jeu.son.pas(.8); } if (f.t < 1) { f.t = Math.min(1, f.t + dt * 7); f.p.lerpVectors(f.a, f.b, f.t); f.p.y += Math.sin(f.t * Math.PI) * .7; } if (f.p.distanceTo(ideal) > 5) f.p.copy(ideal);
      const a = P.hanche.clone().applyMatrix4(c.matrixWorld).applyMatrix4(inv); let b = f.p.clone().applyMatrix4(inv); if (libre) { const w = Math.sin(t * 16 + i * 1.7) * .35, d = P.pied.clone().normalize(); b = a.clone().addScaledVector(d, 1.9 + w).add(V(0, this.dos > .2 ? 2.2 + w : -1.6, 0)); f.p.copy(ideal); f.t = 1; }
      const d = b.clone().sub(a), l = Math.min(CUISSE + JAMBE - .02, Math.max(.9, d.length())); d.normalize(); const k = (CUISSE * CUISSE + l * l - JAMBE * JAMBE) / (2 * l), e = Math.sqrt(Math.max(0, CUISSE * CUISSE - k * k)), haut = Y.clone().addScaledVector(d, -Y.dot(d)).normalize(), g = a.clone().addScaledVector(d, k).addScaledVector(haut, e);
      const A = os['cuisse' + i], B = os['jambe' + i]; A.position.copy(a); A.quaternion.setFromUnitVectors(Y, g.clone().sub(a).normalize()); B.position.copy(g); B.quaternion.setFromUnitVectors(Y, a.clone().addScaledVector(d, l).sub(g).normalize());
    });
  }
}
