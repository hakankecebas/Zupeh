// Les passants ordinaires : ils longent les rues, traversent sur les passages piétons, bavardent, promènent leur chien, saluent le héros et fuient les combats.
import * as THREE from 'three';
import { commun } from '../rendu/materiaux.js';
import { Troupe, GESTE } from './vivant.js';
import { passant, TENUE } from './formes.js';

const LOIN = 105, PAROLES = {
  costume: h => [`Oh, c’est ${h} !`, `Allez ${h} !`, 'Une photo, s’il te plaît !', 'Merci de veiller sur nous !', 'Maman, regarde en l’air !', 'Il est plus grand qu’à la télé.', 'Tu me signes mon cabas ?'],
  civil: () => ['Bonjour !', 'Belle journée, non ?', 'Pardon, je suis pressé.', 'Vous cherchez votre chemin ?', 'Salut !'],
  peur: () => ['Au secours !', 'Sauve qui peut !', 'Par ici, vite !', 'Faites quelque chose !'],
};
const PEAUX = ['#f0cdb4', '#e6b898', '#d39d78', '#b57d56', '#8a5a3c', '#5d3b28'], HAUTS = ['#2b3442', '#7d2f35', '#d8d3c8', '#3f5d4a', '#c48a2c', '#55708f', '#1d1f24', '#a7452f', '#8e7aa8', '#b9c4cc', '#e7e2d6', '#37515a'], BAS = ['#27324a', '#1e1f23', '#5b5347', '#39435a', '#8a8172', '#3b3b40', '#46597a'], CHEVEUX = ['#1b1512', '#3a2618', '#5e3b20', '#a87a45', '#d3b06c', '#77706a', '#c9c5bf', '#7a3219'];
const hasard = L => L[Math.random() * L.length | 0], angle = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Foule {
  constructor(jeu, lieux, matieres) {
    this.jeu = jeu; this.t = lieux; this.N = jeu.qualite.passants; this.troupe = new Troupe(jeu.scene, passant(), this.N, { matieres }); this.l = []; this.traversent = [];
  }

  // Quelqu'un arrive au coin de la rue, ou déjà là si `partout`. Parfois ils sont deux, à bavarder.
  naitre(h, partout, loin = 12) {
    const a = Math.random() * 6.28, d = partout ? loin + Math.sqrt(Math.random()) * 80 : 48 + Math.random() * 45, x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d, T = this.t, route = T.D.distance(x, z, 0);
    if (route < -PRES_RUE && T.D.distance(x, z, 2) < 0 && Math.random() < .6) return;      // plutôt dans les rues et sur les places pavées
    if (!T.place(x, z)) return; const un = this.creer(x, z); this.l.push(un); if (Math.random() > .2 || this.l.length >= this.N) return;
    const b = Math.random() * 6.28, u = x + Math.sin(b) * .95, v = z + Math.cos(b) * .95; if (!T.place(u, v)) return; const deux = this.creer(u, v); deux.angle = b + Math.PI; un.angle = b; for (const p of [un, deux]) { p.etat = 'cause'; p.options &= ~(TENUE.cabas | TENUE.baguette); p.reste = 8 + Math.random() * 25; } this.l.push(deux);
  }
  creer(x, z) {
    const C = L => new THREE.Color(hasard(L)), enfant = Math.random() < .12, longs = Math.random() < .45, froid = Math.random(), o = (longs ? TENUE.longs : 0) | (froid < .16 ? TENUE.bonnet : 0) | (Math.random() < .22 ? TENUE.sacADos : Math.random() < .2 ? TENUE.cabas : 0) | (Math.random() < .3 ? TENUE.manteau : longs && Math.random() < .35 ? TENUE.jupe : 0) | (Math.random() < .06 ? TENUE.baguette : 0);
    return { x, z, y: this.t.sol(x, z), angle: Math.random() * 6.28, cap: Math.random() * 6.28, sens: Math.random() < .5 ? 1 : -1, ecart: 1 + Math.random() * 1.6, allure: enfant ? 1.5 : .95 + Math.random() * .6, taille: enfant ? .66 + Math.random() * .12 : .93 + Math.random() * .13, v: 0, k: 0, phase: Math.random() * 6.28, teintes: [C(PEAUX), C(HAUTS), C(BAS), C(CHEVEUX)], options: o, etat: 'marche', reste: 10 + Math.random() * 30, regard: Math.random() * .4, geste: 0, salue: 0, bloque: 0, traverse: 4 + Math.random() * 10 };
  }
  vider() { this.l = []; this.traversent = []; this.taire(); this.troupe.vider(); this.troupe.finir(); }
  taire() { if (this.parle) { this.parle = null; if (!this.jeu.passants.parle) this.jeu.ui.bulle(null); } }
  dire(p, genre) { if (this.parle || this.jeu.passants.parle || this.silence > 0) return; this.parle = p; this.silence = 7 + Math.random() * 8; p.bulle = 2.6; p.texte = hasard(PAROLES[genre](this.jeu.acteur.fiche.nom)); }

  // Ce qui fait peur en ce moment : une bande en chasse ou un boss au combat.
  menaces() { const J = this.jeu, L = J.bande.groupes.filter(g => g.alerte && g.l[0]).map(g => ({ x: g.l[0].p.x, z: g.l[0].p.z, r: 24 })), b = J.combat.actif; if (b) L.push({ x: b.x, z: b.z, r: 60 }); return L; }

  actualiser(dt, h, accueil = false) {
    const J = this.jeu, T = this.t, H = J.acteur, oeil = J.camera.position, avant = J.camera.getWorldDirection(new THREE.Vector3()), nuit = commun.uNuit.value, voulu = Math.round(this.N * (1 - .5 * nuit)), plein = this.l.length < voulu * .5; this.silence = Math.max(0, (this.silence ?? 4) - dt);
    if (!(J.acteur.v.length() > 45)) for (let i = plein ? 4 : 1; i-- > 0 && this.l.length < voulu;) this.naitre(h, plein, accueil ? 8 : 12);
    const dangers = this.menaces(); this.traversent = []; this.troupe.vider();
    this.l = this.l.filter(p => {
      const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz), pres = Math.abs(h.y - p.y) < 2.5; if (d > LOIN) return false;
      p.k = Math.min(1, p.k + dt * 2); p.reste -= dt; p.regard -= dt; p.salue -= dt; p.traverse -= dt; let v = 0, cap = p.cap;
      const peur = !accueil && dangers.find(m => Math.hypot(p.x - m.x, p.z - m.z) < m.r); if (peur && p.etat !== 'traverse') { if (p.etat !== 'fuit') { p.cap = Math.atan2(p.x - peur.x, p.z - peur.z) + Math.random() - .5; this.dire(p, 'peur'); } p.etat = 'fuit'; p.reste = 3 + Math.random() * 2; }

      if (p.etat === 'marche') {
        v = p.allure; cap = T.longer(p.x, p.z, p.sens, p.ecart) ?? p.cap + Math.sin(p.phase * .05) * dt * .25; if (p.reste < 0) { p.etat = 'pause'; p.reste = 3 + Math.random() * 6; p.geste = Math.random() < .5 ? GESTE.telephone : 0; }
        if (p.traverse < 0) { p.traverse = .5; const c = T.passage(p.x, p.z); if (c) { p.traverse = 14; if (Math.random() < .85) { p.etat = 'attend'; p.vers = c; p.reste = 15; } } }
        // il salue le héros qui passe tout près
        if (!accueil && d < 8 && pres && p.salue < 0) { p.salue = 25; if (Math.random() < (H.civil ? .25 : .6)) { p.etat = 'salue'; p.reste = 2.4; this.dire(p, H.civil ? 'civil' : 'costume'); } }
      } else if (p.etat === 'attend') {      // au bord du passage, il laisse finir les voitures
        cap = Math.atan2(p.vers.vers[0] - p.x, p.vers.vers[1] - p.z); if (p.reste < 0) p.etat = 'marche'; else if (!J.monde.trafic.arrive(p.vers.p)) p.etat = 'traverse'; p.reste = p.etat === 'marche' ? 20 : p.reste;
      } else if (p.etat === 'traverse') {
        const [bx, bz] = p.vers.vers; v = Math.max(1.3, p.allure); cap = Math.atan2(bx - p.x, bz - p.z); this.traversent.push(p); if (Math.hypot(bx - p.x, bz - p.z) < .5) { p.etat = 'marche'; p.reste = 10 + Math.random() * 30; p.sens = Math.random() < .5 ? 1 : -1; }
      } else if (p.etat === 'fuit') { v = 4.3; if (p.reste < 0) { p.etat = 'marche'; p.reste = 15; } }
      else if (p.etat === 'salue') cap = Math.atan2(-dx, -dz);
      else if (p.etat === 'cause') cap = p.angle;
      if (p.reste < 0 && p.etat !== 'marche' && p.etat !== 'attend' && p.etat !== 'traverse') { p.etat = 'marche'; p.geste = 0; p.reste = 12 + Math.random() * 30; }

      // un coup d'œil devant soi trois fois par seconde : mur, arbre, voiture garée, chaussée
      if (v && p.etat !== 'traverse') {
        if (p.regard < 0) { p.regard = .3 + Math.random() * .12; if (T.W.grilles.has(T.W.cle(p.x, p.z)) && T.devant(p.x, p.y, p.z, cap, v > 3 ? 3 : 1.6) < (v > 3 ? 3 : 1.6)) { const o = [.7, -.7, 1.4, -1.4].find(o => T.devant(p.x, p.y, p.z, cap + o, 1.8) >= 1.8 && T.libre(p.x + Math.sin(cap + o) * 1.2, p.z + Math.cos(cap + o) * 1.2)); p.detour = o === undefined ? null : { cap: cap + o, t: .8 }; if (o === undefined) { p.sens = -p.sens; p.cap += Math.PI; p.detour = { cap: cap + Math.PI, t: .6 }; } } }
        if (p.detour) { cap = p.detour.cap; if ((p.detour.t -= dt) < 0) p.detour = null; }
        if (!T.libre(p.x + Math.sin(cap) * .5, p.z + Math.cos(cap) * .5)) { v = 0; p.detour = null; p.bloque += dt; p.cap += dt * 4; if (p.bloque > .4) { p.sens = -p.sens; p.cap = Math.random() * 6.28; p.bloque = 0; } } else p.bloque = 0;
      }
      if (p.etat !== 'salue' && p.etat !== 'attend') p.cap = cap;
      p.v += (v - p.v) * Math.min(1, dt * 7); p.angle += angle(cap - p.angle) * Math.min(1, dt * 7); const s = p.etat === 'traverse' ? cap : p.angle; let nx = p.x + Math.sin(s) * p.v * dt, nz = p.z + Math.cos(s) * p.v * dt;
      if (pres && d < .75 && d > .01) { nx += dx / d * (.75 - d) * Math.min(1, dt * 12); nz += dz / d * (.75 - d) * Math.min(1, dt * 12); }      // il s'écarte du héros
      if (p.etat === 'traverse' || T.libre(nx, nz)) { p.x = nx; p.z = nz; } p.y += (T.sol(p.x, p.z) - p.y) * Math.min(1, dt * 12); p.phase += dt * (p.v > .1 ? 1.6 + p.v * 3.4 / p.taille : 1.6);

      if (this.parle === p) { p.bulle -= dt; if (p.bulle <= 0 || J.passants.parle || accueil) this.taire(); else { const q = new THREE.Vector3(p.x, p.y + 2 * p.taille, p.z).project(J.camera); J.ui.bulle(q.z < 1 && Math.abs(q.x) < 1.2 && d < 40 ? { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight, texte: p.texte } : null); } }
      const ox = p.x - oeil.x, oz = p.z - oeil.z; if (Math.hypot(ox, oz) > 14 && ox * avant.x + oz * avant.z < 0) return true;      // derrière la caméra : ni dessiné, ni d'ombre utile
      const g = p.etat === 'fuit' ? GESTE.peur : p.etat === 'salue' ? GESTE.salut : p.etat === 'cause' ? GESTE.parle : p.etat === 'pause' ? p.geste : 0; this.troupe.poser(p.x, p.y, p.z, p.angle, p.taille * p.k, p.teintes, p.phase, Math.min(1.3, p.v / 1.7), g, p.options, p.v > 3 ? .16 : 0); return true;
    });
    if (this.parle && !this.l.includes(this.parle)) this.taire(); this.troupe.finir();
  }
}
const PRES_RUE = 7;
