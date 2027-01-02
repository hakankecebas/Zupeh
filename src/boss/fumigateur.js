// Le Fumigateur : un colosse en combinaison, son bidon d'insecticide sur le dos. Il marche, asperge, bombarde et frappe le sol.
import * as THREE from 'three';
import { Boss } from './base.js';
import { creerCorps } from '../rendu/corps.js';
import { Animateur } from '../rendu/animation.js';
import { Accessoires } from '../rendu/accessoires.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAILLE = 2.5;
const fiche = {
  id: 'boss-fumigateur',
  morphologie: { fin: true, epaules: 1.3, hanches: 1.25, muscle: 1.35, volumes({ J, T, V, oeuf, cone }) { oeuf('dos', T(0, 1.1, .04), V(.21, .19, .17), .06); oeuf('torse', T(0, 1.33, 0), V(.24, .16, .16), .05); for (const s of 'GD') { const F = J['pied' + s].p; cone('tibia' + s, F.clone().add(V(0, .28, 0)), .075, F.clone().add(V(0, 0, .01)), .07); cone('pied' + s, V(F.x, .055, F.z - .03), .06, V(F.x, .05, F.z + .16), .055); } } },
  costume: {
    vernis: .25, glsl: `
  vec3 jaune = teinte(214., 158., 20.), noir = teinte(28., 28., 30.); float ax = abs(p.x), pli = texture2D(uBruit, vec2(p.x + p.z, p.y * 2.4)).r + .5 * texture2D(uBruit, vec2(p.x * 3. - p.z, p.y * 5.)).g;
  c = jaune * (.72 + .4 * pli); rug = .5; relief = pli * .012; float sale = smoothstep(.5, .7, texture2D(uBruit, p.xy * 1.4).b) * smoothstep(1., .1, p.y); c = mix(c, teinte(84., 72., 40.), sale * .6);
  float bras = step(.27, ax), t = dot(vec2(ax - .24, p.y - 1.435), vec2(.665, -.747)) / .556; float g = max(step(.82, t) * bras, step(p.y, .34)); c = mix(c, noir, g); rug = mix(rug, .35, g); relief += g * .006;
  float zip = trait(p.x, .008) * step(.95, p.y) * step(p.y, 1.5) * step(0., p.z); c = mix(c, noir, zip); relief += zip * .004; float ba = step(abs(p.y - 1.2), .03) * step(ax, .27); vec2 b = vec2(p.x + p.z + p.y, p.y) * 14.; c = mix(c, mix(noir, teinte(240., 236., 226.), step(.5, fract(b.x))), ba); relief += ba * .003;
  if (p.y > 1.56) { c = jaune * .8; }`,
  },
  accessoires: { vernis: .4, pieces({ J, V, boule, cone, gaine, nappe, tube, boite }) {
    const N = { couleur: '#1c1c1f', rug: .4, met: .3 }, G = { couleur: '#5a6068', rug: .3, met: .8 }, VERT = { couleur: '#9be000', rug: .15, lueur: 1.1 }, R = { couleur: '#b3121c', rug: .35, met: .3 }, J1 = { couleur: '#d69e14', rug: .5 };
    boule('tete', V(0, 1.72, -.005), V(.118, .132, .13), J1, 3); gaine('tete', V(0, 1.66, .0), V(0, 1.79, .0), () => .128, V(0, 0, 1), 1.15, { couleur: '#12340a', rug: .08, met: .2, lueur: .5 }, { nu: 6, nv: 18 }); gaine('tete', V(0, 1.645, .0), V(0, 1.665, .0), () => .134, V(0, 0, 1), 1.3, N, { nu: 1 }); gaine('tete', V(0, 1.785, 0), V(0, 1.805, 0), () => .132, V(0, 0, 1), 1.3, N, { nu: 1 });
    for (const c of [1, -1]) { cone('tete', V(c * .045, 1.63, .1), V(c * .085, 1.595, .165), .036, .042, N, 14); cone('tete', V(c * .085, 1.595, .165), V(c * .09, 1.591, .172), .034, .034, G, 14); tube('torse', [V(c * .1, 1.56, .12), V(c * .2, 1.52, .1), V(c * .22, 1.5, -.1), V(c * .12, 1.42, -.24)], () => .018, N, 20); }
    // bidon et jauge
    for (const c of [1, -1]) { cone('torse', V(c * .11, 1.02, -.27), V(c * .11, 1.48, -.27), .1, .1, R, 18); boule('torse', V(c * .11, 1.48, -.27), V(.1, .06, .1), R, 2); boule('torse', V(c * .11, 1.02, -.27), V(.1, .05, .1), R, 2); for (const y of [1.1, 1.38]) cone('torse', V(c * .11, y, -.27), V(c * .11, y + .03, -.27), .104, .104, G, 18); cone('torse', V(c * .11, 1.53, -.27), V(c * .11, 1.58, -.27), .03, .03, G, 10); gaine('torse', V(c * .2, 1.42, .0), V(c * .17, 1.05, .0), () => .165, V(c * .15, 0, 1), .2, N, { nu: 8 }); }
    boule('torse', V(0, 1.3, -.34), .06, VERT, 3); gaine('torse', V(0, 1.27, -.33), V(0, 1.33, -.33), () => .066, V(0, 0, -1), 3.1, G, { nu: 1 });
    // jauge de poitrine : le point faible
    cone('torse', V(0, 1.335, .13), V(0, 1.335, .185), .068, .062, G, 20); boule('torse', V(0, 1.335, .175), V(.05, .05, .028), VERT, 3);
    // lance dans la main droite, reliée au bidon
    const M = J.mainD.p, d = M.clone().sub(J.avantD.p).normalize(), p = u => M.clone().addScaledVector(d, u).add(V(0, 0, .02)); cone('mainD', p(-.16), p(.1), .05, .055, N, 12); cone('mainD', p(.1), p(.42), .032, .032, G, 12); cone('mainD', p(.42), p(.56), .036, .085, N, 14); cone('mainD', p(.55), p(.57), .07, .07, VERT, 14); tube('torse', [V(-.12, 1.05, -.3), V(-.3, .95, -.2), V(-.4, 1.1, -.08), V(-.42, 1.2, -.02)], () => .02, N, 18);
  } },
};

export class Fumigateur extends Boss {
  static id = 'fumigateur'; static nom = 'Le Fumigateur'; static texte = 'Il veut vider la ville de ses moustiques.'; static conseil = 'Évite les nuages verts. Quand il s’essouffle, pique sa jauge.';
  static vie = 42; static rayon = 1.2; static taille = 4.4; static sang = '#9be000'; static voix = .8;

  creer() { const c = creerCorps(fiche, .02); c.acc = new Accessoires(c, fiche.accessoires); this.anim = new Animateur(c); c.racine.scale.setScalar(TAILLE); c.detruire = () => { c.acc.detruire(); c.maille.geometry.dispose(); c.maille.material.dispose(); }; this.corps = c; this.phase = 0; }
  viseur(v) { v.set(0, .065, .2).applyMatrix4(this.corps.os.torse.matrixWorld); }
  buse() { const os = this.corps.os, a = os.avantD.getWorldPosition(V(0, 0, 0)), b = os.mainD.getWorldPosition(V(0, 0, 0)), d = b.clone().sub(a).normalize(); return { p: b.addScaledVector(d, .58 * TAILLE), d }; }

  attaques() {
    const T = this.tirs;
    return [
      { ouvre: 0, debut: () => { this.geste = 'asperger'; this.jet = 0; }, pas: (t, dt, h, vite) => {      // jet de gaz en éventail
        this.tourner(h.p.x, h.p.z, dt * 2.4); if (t > .8 && (this.jet -= dt) <= 0) { this.jet = vite ? .2 : .28; const { p, d } = this.buse(), v = V(h.p.x - p.x, h.p.y + 1 - p.y, h.p.z - p.z).normalize().multiplyScalar(19); v.x += Math.sin(t * 5) * 4; v.z += Math.cos(t * 5) * 4; T.balle(p, v, { r: .55, d: .09, vie: 1.15 + Math.random() * .5, couleur: '#a8e010', solide: true, choc: q => T.nuage(q, { r: 2.6, vie: 4 }) }); this.jeu.son.bruit(.2, 2400, 900, .16); } return t > (vite ? 3.4 : 2.9); } },
      { ouvre: 3.2, debut: h => { this.geste = 'lancer'; this.jets = this.enrage ? 9 : 6; this.jet = .5; }, pas: (t, dt, h) => {      // grenades en cloche, marquées au sol
        this.tourner(h.p.x, h.p.z, dt * 4); if (this.jets && t > .6 && (this.jet -= dt) <= 0) { this.jet = .26; this.jets--; const a = Math.random() * 6.28, r = this.jets % 3 ? 3 + Math.random() * 8 : 0, x = h.p.x + h.v.x * .7 + Math.cos(a) * r, z = h.p.z + h.v.z * .7 + Math.sin(a) * r, y = this.sous(x, z), but = V(x, y, z), p = this.p.clone().setY(this.p.y + 4.4), f = 1.25, g = 16; T.marque(but, 3.4, f, q => { T.nuage(q.clone().setY(q.y + 1), { r: 3.6, vie: 5, d: .07 }); T.onde(q, { max: 5, v: 15, d: .12, couleur: '#b6ff3a' }); this.jeu.son.impact(.5); }, '#9be000'); T.balle(p, V((x - p.x) / f, (y - p.y) / f + g * f / 2, (z - p.z) / f), { g, r: .4, d: .12, vie: f - .02, couleur: '#b3121c', solide: false }); this.jeu.son.souffle(.7); } return !this.jets && t > 2.9; } },
      { ouvre: 3.6, debut: h => { this.geste = 'bond'; this.saute = false; this.tombe = false; this.but = h.p.clone(); }, pas: (t, dt, h, vite) => {      // bond et onde de choc
        if (t < .7) this.tourner(h.p.x, h.p.z, dt * 6); else if (!this.saute) { this.saute = true; const { d, l } = this.vers(h), f = 1.25, k = Math.min(l, 32) / f; this.v.set(d.x * k, 24 * f / 2, d.z * k); this.sol = null; const q = this.p.clone().addScaledVector(d, Math.min(l, 32)); q.y = this.sous(q.x, q.z); T.marque(q, 5, f, null, '#ffb04a'); this.jeu.son.souffle(1.6); }
        else if (!this.tombe && t > 1 && this.sol) { this.tombe = true; this.geste = 'frappe'; this.chute = t; this.v.set(0, 0, 0); T.onde(this.p, { max: vite ? 40 : 30 }); if (vite) setTimeout(() => this.combat.boss === this && this.etat !== 'attend' && T.onde(this.p, { max: 40, v: 13 }), 450); this.jeu.vue.secouer(1); this.jeu.son.impact(1); this.jeu.eclats.jaillir(this.p, { nb: 40, couleur: '#b9ad98', force: 13, taille: .25, large: 1.6 }); }
        return this.tombe ? t > this.chute + .7 : t > 5; } },
    ];
  }
  bouger(dt, h, etat) {
    if (etat === 'marche') { const { l } = this.vers(h); this.marcher(dt, h.p.x, h.p.z, l > 9 ? 4.4 : 0); this.tourner(h.p.x, h.p.z, dt * 4); } else if (this.saute && !this.tombe && etat === 'attaque') this.tomber(dt); else this.marcher(dt, this.p.x, this.p.z, 0);
  }
  animer(t, dt, etat) {
    const v = Math.hypot(this.v.x, this.v.z), av = this.phase; this.phase += dt * (1.4 + v * .75); let p = ['repos', {}], vif = 10;
    if (etat === 'entree') p = ['rugir', {}]; else if (etat === 'ouvert') p = ['essouffle', {}]; else if (etat === 'ko') { p = ['tombe', {}]; vif = 5; } else if (etat === 'attaque') { p = [{ asperger: 'viser', lancer: 'lancer', bond: this.saute ? 'marteau' : 'accroupi', frappe: 'frappe' }[this.geste], {}]; vif = this.geste === 'frappe' ? 30 : 12; }
    else if (v > .6) { p = ['course', { phase: this.phase, vitesse: v * .8 }]; if (Math.sin(av) * Math.sin(this.phase) <= 0) { this.jeu.son.impact(.12); this.jeu.vue.secouer(.12); } }
    this.anim.actualiser(t, dt, p[0], p[1], vif); const k = 1 + this.choc2 * .12; this.corps.racine.scale.set(TAILLE * k, TAILLE * (2 - k), TAILLE * k); this.corps.acc.maille.material.emissiveIntensity = etat === 'ouvert' ? 2 + Math.sin(t * 14) : 1;
  }
}
