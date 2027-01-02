// Animation procédurale : chaque pose décrit la direction des membres, le squelette s'y plie en douceur.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const SEG = { bras: 'avant', avant: 'main', cuisse: 'tibia', tibia: 'pied' };
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();

// Directions dans le repère du héros : x = sa gauche, y = haut, z = devant.
const base = () => ({ incl: 0, roulis: 0, haut: 0, dos: 0, torsion: 0, tete: 0, tourne: 0,
  brasG: V(.3, -1, 0), avantG: V(.12, -1, .22), brasD: V(-.3, -1, 0), avantD: V(-.12, -1, .22), cuisseG: V(.08, -1, .03), tibiaG: V(.02, -1, -.05), cuisseD: V(-.08, -1, .03), tibiaD: V(-.02, -1, -.05), piedG: 0, piedD: 0 });

export const POSES = {
  repos(t) { const p = base(), r = Math.sin(t * 1.7) * .02; p.dos = .02 + r; p.brasG = V(.34, -1, .02 + r); p.brasD = V(-.34, -1, .02 + r); p.cuisseG = V(.16, -1, .08); p.cuisseD = V(-.14, -1, -.05); p.haut = -.012; p.tete = -.03; return p; },
  course(t, { phase, vitesse }) {
    const p = base(), k = Math.min(1, vitesse / 9), s = Math.sin(phase), c = Math.cos(phase), a = .35 + .6 * k;
    const jambe = (s, c, x) => [V(x, -1, s * a + .12 * k), V(x * .3, -1 + .25 * k * Math.max(0, c), s * a * .5 - (.15 + 1.35 * k * Math.max(0, c)))];
    [p.cuisseG, p.tibiaG] = jambe(s, c, .05); [p.cuisseD, p.tibiaD] = jambe(-s, -c, -.05); p.piedG = -.35 * c * k; p.piedD = .35 * c * k;
    p.brasG = V(.26, -1, -s * a * 1.05); p.avantG = V(.02, -.75 + k * .6, .45 + k * .55 - s * .35); p.brasD = V(-.26, -1, s * a * 1.05); p.avantD = V(-.02, -.75 + k * .6, .45 + k * .55 + s * .35);
    p.incl = .08 + .2 * k; p.torsion = s * .22 * (.4 + k); p.haut = -.03 - .02 * k + Math.abs(c) * .055 * k; p.tete = -.12 * k; return p;
  },
  saut() { const p = base(); p.incl = .15; p.brasG = V(.8, .25, -.25); p.avantG = V(.5, .6, .1); p.brasD = V(-.8, .05, -.3); p.avantD = V(-.5, .5, .2); p.cuisseG = V(.12, -.5, .9); p.tibiaG = V(.05, -1, -.35); p.cuisseD = V(-.1, -1, -.25); p.tibiaD = V(-.05, -.7, -.75); p.piedG = p.piedD = .5; return p; },
  chute(t, { vy = -10 }) { const p = base(), k = Math.min(1, -vy / 30), w = Math.sin(t * 9) * .06 * k; p.incl = .3 + .75 * k; p.brasG = V(.95, .35 + w, .15); p.avantG = V(.7, .75, .35 - w); p.brasD = V(-.95, .35 - w, .15); p.avantD = V(-.7, .75, .35 + w); p.cuisseG = V(.32, -.85, .35); p.tibiaG = V(.1, -.5, -.85); p.cuisseD = V(-.3, -.95, .1); p.tibiaD = V(-.1, -.6, -.8); p.piedG = p.piedD = .6; p.tete = -.4 * k - .15; return p; },
  pique() { const p = base(); p.incl = 2.55; p.brasG = V(.3, -1, -.12); p.avantG = V(.12, -1, -.05); p.brasD = V(-.3, -1, -.12); p.avantD = V(-.12, -1, -.05); p.cuisseG = V(.05, -1, -.05); p.tibiaG = V(.02, -1, -.12); p.cuisseD = V(-.05, -1, -.05); p.tibiaD = V(-.02, -1, -.12); p.piedG = p.piedD = .9; p.tete = -.5; return p; },
  balance(t, { main, montee }) {   // montee : -1 descend, +1 remonte
    const p = base(), k = montee, o = main === 'D' ? -1 : 1, L = main, A = main === 'D' ? 'G' : 'D';
    p.incl = .15 - k * .45; p['bras' + L] = V(o * .12, 1, .15); p['avant' + L] = V(0, 1, .12); p['bras' + A] = V(-o * .75, -.25 + k * .3, -.45 - k * .2); p['avant' + A] = V(-o * .45, .1 + k * .5, .1);
    p['cuisse' + L] = V(o * .1, -1, .25 + k * .75); p['tibia' + L] = V(0, -.85, -.75 + k * .65); p['cuisse' + A] = V(-o * .14, -.75, .75 + k * .5); p['tibia' + A] = V(0, -1, -.35 + k * .5); p.piedG = p.piedD = .7; p.torsion = -o * .35; p.tete = -.1; return p;
  },
  traction() { const p = base(); p.incl = 1.25; p.brasG = V(.18, 1, .1); p.avantG = V(0, 1, .05); p.brasD = V(-.18, 1, .1); p.avantD = V(0, 1, .05); p.cuisseG = V(.08, -1, .35); p.tibiaG = V(.02, -.8, -.7); p.cuisseD = V(-.08, -1, -.1); p.tibiaD = V(-.02, -1, -.4); p.piedG = p.piedD = .8; p.tete = -.8; return p; },
  mur(t, { phase, vitesse }) {
    const p = base(), k = Math.min(1, vitesse / 3), s = Math.sin(phase) * k; p.incl = .12; p.dos = -.1; p.haut = -.12;
    p.brasG = V(.75, .35 + s * .55, .4); p.avantG = V(.15, .9 + s * .2, .45); p.brasD = V(-.75, .35 - s * .55, .4); p.avantD = V(-.15, .9 - s * .2, .45);
    p.cuisseG = V(.75, -.35 - s * .4, .55); p.tibiaG = V(.05, -1, -.1); p.cuisseD = V(-.75, -.35 + s * .4, .55); p.tibiaD = V(-.05, -1, -.1); p.piedG = p.piedD = .5; p.tete = -.45; return p;
  },
  vol(t, { vitesse }) { const p = base(), k = Math.min(1, vitesse / 22), w = Math.sin(t * 2.2) * .04; p.incl = .1 + 1.32 * k; p.haut = w; p.brasD = V(-.22 - .3 * (1 - k), -1 + 2 * k, .15); p.avantD = V(-.05, -1 + 2 * k, .3); p.brasG = V(.4, -1, -.1); p.avantG = V(.2, -1, .15 + .2 * (1 - k)); p.cuisseG = V(.07, -1, .02 + .3 * (1 - k)); p.tibiaG = V(.02, -1, -.1 - .5 * (1 - k)); p.cuisseD = V(-.07, -1, -.03); p.tibiaD = V(-.02, -1, -.22); p.piedG = p.piedD = .9; p.tete = -.95 * k; return p; },
  insecte(t, { vitesse }) {   // corps penché, jambes pendantes ; s'allonge avec la vitesse
    const p = base(), k = Math.min(1, vitesse / 32), w = Math.sin(t * 5) * .05; p.incl = .32 + .95 * k; p.haut = w * .6; p.roulis = Math.sin(t * 2.3) * .05; p.dos = .06; p.brasG = V(.55, -.8, .25 + w); p.avantG = V(.1, -.55, .85); p.brasD = V(-.45, -.85, .3 - w); p.avantD = V(-.02, -.5 + .4 * k, .9);
    p.cuisseG = V(.2, -.8, .55 - .5 * k); p.tibiaG = V(.05, -.75, -.6 + .3 * k); p.cuisseD = V(-.2, -.95, .25 - .25 * k); p.tibiaD = V(-.05, -.7, -.75 + .4 * k); p.piedG = p.piedD = .85; p.tete = -.25 - .55 * k; return p;
  },
  piqure(t, { elan = 0 }) { const p = base(); p.incl = 1.35 - elan; p.brasD = V(-.1, 1, .12); p.avantD = V(.04, 1, .06); p.brasG = V(.45, -.8, -.5); p.avantG = V(.2, -.9, .1); p.cuisseG = V(.1, -1, .25); p.tibiaG = V(.03, -.8, -.7); p.cuisseD = V(-.07, -1, -.08); p.tibiaD = V(-.02, -1, -.2); p.piedG = p.piedD = .9; p.torsion = .3; p.tete = -.8 + elan * .5; return p; },
  aie(t) { const p = base(), s = Math.sin(t * 26) * .12; p.incl = -.1; p.dos = -.12; p.brasG = V(.5, -.6, -.75); p.avantG = V(-.75, -.6, -.25 + s); p.brasD = V(-.5, -.6, -.75); p.avantD = V(.75, -.6, -.25 - s); p.cuisseG = V(.4, -.8, .5 + s); p.tibiaG = V(.05, -1, -.5); p.cuisseD = V(-.4, -.8, .5 - s); p.tibiaD = V(-.05, -1, -.5); p.tete = -.5; p.haut = -.04; return p; },
  suspendu(t) { const p = base(), w = Math.sin(t * 1.6) * .03; p.incl = Math.PI; p.brasG = V(.7, .25 + w, .35); p.avantG = V(.15, .9, .5); p.brasD = V(-.7, .25 - w, .35); p.avantD = V(-.15, .9, .5); p.cuisseG = V(.45, -.8, .5); p.tibiaG = V(-.15, -.95, -.4); p.cuisseD = V(-.45, -.8, .5); p.tibiaD = V(.15, -.95, -.4); p.tete = -.5; p.haut = -.05; return p; },
  accroupi() { const p = base(); p.haut = -.42; p.incl = .55; p.brasG = V(.5, -.8, .5); p.avantG = V(.05, -1, .3); p.brasD = V(-.75, -.2, -.5); p.avantD = V(-.6, .1, -.4); p.cuisseG = V(.45, -.25, .95); p.tibiaG = V(0, -1, -.4); p.cuisseD = V(-.6, -.45, .6); p.tibiaD = V(-.05, -.75, -.8); p.piedD = .5; p.tete = -.45; return p; },
  // poses de combat, pour les grands costauds
  viser(t) { const p = base(), w = Math.sin(t * 30) * .02; p.incl = .12; p.torsion = -.25; p.brasD = V(-.25, -.35 + w, 1); p.avantD = V(.1, -.12 + w, 1); p.brasG = V(.35, -.6, .7); p.avantG = V(-.75, .05, .75); p.cuisseG = V(.3, -.9, .45); p.tibiaG = V(.05, -1, -.3); p.cuisseD = V(-.3, -1, -.35); p.tibiaD = V(-.08, -1, -.35); p.haut = -.09; p.tete = -.1; return p; },
  lancer(t) { const p = base(), s = Math.sin(t * 12); p.incl = .05 - s * .1; p.brasG = V(.45, .75 + s * .4, .15 + s * .5); p.avantG = V(.1, 1, .2 + s * .6); p.brasD = V(-.5, -.7, .3); p.avantD = V(-.2, -.6, .7); p.cuisseG = V(.3, -1, .25); p.cuisseD = V(-.3, -1, -.25); p.tibiaD = V(-.05, -1, -.3); p.torsion = s * .25; p.haut = -.04; return p; },
  marteau() { const p = base(); p.incl = -.15; p.brasG = V(.3, 1, -.2); p.avantG = V(-.15, 1, -.35); p.brasD = V(-.3, 1, -.2); p.avantD = V(.15, 1, -.35); p.cuisseG = V(.3, -.6, .6); p.tibiaG = V(.05, -.7, -.8); p.cuisseD = V(-.3, -.6, .5); p.tibiaD = V(-.05, -.7, -.8); p.piedG = p.piedD = .5; return p; },
  frappe() { const p = base(); p.incl = .75; p.haut = -.36; p.brasG = V(.2, -1, .55); p.avantG = V(-.05, -1, .25); p.brasD = V(-.2, -1, .55); p.avantD = V(.05, -1, .25); p.cuisseG = V(.5, -.45, .8); p.tibiaG = V(.02, -1, -.35); p.cuisseD = V(-.5, -.45, .7); p.tibiaD = V(-.02, -1, -.4); p.tete = -.5; return p; },
  rugir(t) { const p = base(), w = Math.sin(t * 34) * .04; p.incl = -.18; p.dos = -.14; p.brasG = V(.9, -.2 + w, -.2); p.avantG = V(.5, .75, .35); p.brasD = V(-.9, -.2 - w, -.2); p.avantD = V(-.5, .75, .35); p.cuisseG = V(.3, -1, .15); p.cuisseD = V(-.3, -1, -.1); p.tete = -.35 + w; p.haut = -.04; return p; },
  essouffle(t) { const p = base(), w = Math.sin(t * 5) * .05; p.incl = .38 + w; p.dos = .1; p.haut = -.3; p.brasG = V(.35, -1, .2 + w); p.avantG = V(.05, -1, .25); p.brasD = V(-.35, -1, .15 - w); p.avantD = V(-.05, -1, .2); p.cuisseG = V(.35, -.35, .9); p.tibiaG = V(0, -1, -.25); p.cuisseD = V(-.25, -1, -.1); p.tibiaD = V(-.05, -.25, -1); p.piedD = 1; p.tete = .25 + w; return p; },
  tombe() { const p = base(); p.incl = -1.5; p.haut = -.78; p.brasG = V(1, -.1, .15); p.avantG = V(.8, .4, .1); p.brasD = V(-1, -.1, .15); p.avantD = V(-.8, .4, .1); p.cuisseG = V(.3, -1, .25); p.tibiaG = V(.1, -1, -.3); p.cuisseD = V(-.3, -1, .05); p.tibiaD = V(-.1, -1, -.05); p.tete = .2; return p; },
  nage(t) { const p = base(), s = Math.sin(t * 4); p.incl = .5; p.haut = -.1; p.brasG = V(.9, .1, .3 + s * .3); p.avantG = V(.5, .1, .8); p.brasD = V(-.9, .1, .3 + s * .3); p.avantD = V(-.5, .1, .8); p.cuisseG = V(.1, -1, s * .4); p.cuisseD = V(-.1, -1, -s * .4); p.tete = -.3; return p; },
};

export class Animateur {
  constructor(corps) {
    this.c = corps; this.J = corps.J; this.pose = 'repos'; this.p = {}; this.phase = 0; this.etat = {};
    this.rep = {}; for (const [a, b] of Object.entries(SEG)) for (const s of 'GD') this.rep[a + s] = this.J[b + s].p.clone().sub(this.J[a + s].p).normalize();
    this.lisse = {}; this.scal = { incl: 0, roulis: 0, haut: 0, dos: 0, torsion: 0, tete: 0, tourne: 0, piedG: 0, piedD: 0 };
  }

  actualiser(t, dt, nom, p = {}, vif = 12) {
    const c = POSES[nom](t, p), k = 1 - Math.exp(-dt * vif), S = this.scal, os = this.c.os;
    for (const n in S) S[n] += ((c[n] ?? 0) - S[n]) * k;
    os.bassin.position.y = this.c.hauteurBassin + S.haut;
    os.bassin.quaternion.setFromEuler(_e.set(S.incl, 0, S.roulis)); os.dos.quaternion.setFromEuler(_e.set(S.dos, S.torsion * .4, 0)); os.torse.quaternion.setFromEuler(_e.set(S.dos, S.torsion * .6, 0));
    os.cou.quaternion.setFromEuler(_e.set(S.tete * .4, S.tourne * .4, 0)); os.tete.quaternion.setFromEuler(_e.set(S.tete * .6, S.tourne * .6 - S.torsion * .8, 0));
    // les bras suivent le torse, les jambes suivent le bassin
    const bassin = os.bassin.quaternion, torse = bassin.clone().multiply(os.dos.quaternion).multiply(os.torse.quaternion);
    for (const s of 'GD') for (const [a, b, parent] of [['bras', 'avant', torse], ['cuisse', 'tibia', bassin]]) {
      let q = parent;
      for (const n of [a + s, b + s]) {
        const but = p.viser?.[n] ?? c[n], l = this.lisse[n] ??= c[n].clone();
        l.lerp(but, p.viser?.[n] ? Math.min(1, k * 1.8) : k).normalize();
        _q.setFromUnitVectors(this.rep[n], l); if (!p.viser?.[n]) _q.premultiply(parent);
        os[n].quaternion.copy(_p.copy(q).invert().multiply(_q)); q = _q.clone();
      }
    }
    os.piedG.quaternion.setFromEuler(_e.set(S.piedG, 0, 0)); os.piedD.quaternion.setFromEuler(_e.set(S.piedD, 0, 0));
  }
}
