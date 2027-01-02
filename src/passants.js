// Quelques personnages qui flânent autour du joueur. On peut les piquer : ils sursautent, râlent et détalent, puis reprennent leur promenade.
import * as THREE from 'three';
import { creerCorps } from './rendu/corps.js';
import { Animateur } from './rendu/animation.js';
import { Accessoires } from './rendu/accessoires.js';

const LOIN = 170, VISIBLE = 140;
export class Passants {
  constructor(jeu, fiches, nombre = 5) {
    this.jeu = jeu; this.l = []; const modeles = new Map();
    for (let i = 0; i < (fiches.length ? nombre : 0); i++) {
      const f = fiches[i % fiches.length], m = modeles.get(f), corps = creerCorps(f, .02, m?.corps), acc = new Accessoires(corps, f.accessoires, m?.acc); if (!m) modeles.set(f, { corps, acc });
      corps.racine.scale.setScalar(f.taille ?? 1); corps.racine.visible = false; jeu.scene.add(corps.racine); if (acc.maille) acc.maille.castShadow = false;
      const c = { f, corps, anim: new Animateur(corps), etat: 'libre', p: new THREE.Vector3(), capsule: { p: new THREE.Vector3(), v: new THREE.Vector3(), rayon: .38, taille: 1.75 }, cap: 0, angle: 0, phase: i, temps: 0, attente: i * .4, bulle: 0 };
      c.piquer = d => this.piquer(c, d); this.l.push(c);
    }
  }
  montrer(oui) { this.actif = oui; if (!oui) for (const c of this.l) { c.corps.racine.visible = false; c.etat = 'libre'; c.attente = 0; } if (!oui) this.jeu.ui.bulle(null); }

  // Un coin de trottoir ou de place, hors de la vue immédiate.
  naitre(c, h) {
    const M = this.jeu.monde, a = Math.random() * 6.28, d = 14 + Math.random() * 75, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; if (!M.D.dedans(x, z, 20) || !M.collisions.grilles.has(M.collisions.cle(x, z)) || !this.libre(x, z)) return;
    const y = M.D.sol(x, z); if (Math.abs(M.collisions.appui(x, z) - y) > .4) return; c.capsule.p.set(x, y + .05, z); c.capsule.v.set(0, 0, 0); c.cap = c.angle = Math.random() * 6.28; c.humeur = 'flane'; c.temps = 0; c.etat = 'vol'; c.gonfle = 0;
  }
  libre(x, z) { const D = this.jeu.monde.D; return D.distance(x, z, 0) < -.3 && D.distance(x, z, 3) < -2; }

  piquer(c, d) {
    c.humeur = 'aie'; c.temps = 0; c.etat = 'pique'; c.gonfle = 1; c.fuite = Math.atan2(d?.x ?? 0, d?.z ?? 1); c.capsule.v.y = 4.2; let r; do r = Math.random() * c.f.repliques.length | 0; while (r === c.r && c.f.repliques.length > 1); c.r = r; c.texte = null; c.bulle = 3.2; this.parle = c; this.jeu.son.aie();
  }

  actualiser(t, dt, h) {
    if (!this.actif) return; const W = this.jeu.monde.collisions, oeil = this.jeu.camera.position; let essais = 3;
    for (const c of this.l) {
      const k = c.capsule; if (c.etat !== 'libre' && (Math.hypot(k.p.x - h.x, k.p.z - h.z) > LOIN || !W.grilles.has(W.cle(k.p.x, k.p.z)))) { c.etat = 'libre'; c.attente = .5; }
      if (c.etat === 'libre') { c.corps.racine.visible = false; c.attente -= dt; while (c.attente <= 0 && c.etat === 'libre' && essais-- > 0) this.naitre(c, h); if (c.etat === 'libre') continue; }
      c.temps += dt; let v = 0;
      if (h === this.jeu.acteur?.p && this.jeu.acteur.civil && c.humeur !== 'aie' && c.humeur !== 'fuit' && !this.parle && Math.hypot(k.p.x - h.x, k.p.z - h.z) < 3.2 && !(c.salue > t)) { c.salue = t + 14; c.humeur = 'pause'; c.temps = 0; c.cap = Math.atan2(h.x - k.p.x, h.z - k.p.z); c.texte = c.f.saluts?.[Math.random() * c.f.saluts.length | 0]; if (c.texte) { c.bulle = 3; this.parle = c; } }
      if (c.humeur === 'aie' && c.temps > .85) { c.humeur = 'fuit'; c.temps = 0; c.cap = c.fuite; }
      if (c.humeur === 'fuit') { v = 4.6; if (c.temps > 4) { c.humeur = 'flane'; c.temps = 0; } if (c.temps > 1.5) c.etat = 'vol'; }
      if (c.humeur === 'flane') { v = 1.15; if (c.temps > 9 && Math.random() < dt * .3) { c.humeur = 'pause'; c.temps = 0; } c.cap += Math.sin(t * .3 + c.phase) * dt * .12; }
      if (c.humeur === 'pause' && c.temps > 3) { c.humeur = 'flane'; c.temps = 0; c.cap += Math.random() * 2 - 1; }
      // il reste sur les trottoirs et contourne les murs
      if (v) { const s = Math.sin(c.cap), o = Math.cos(c.cap), av = this.libre(k.p.x + s * 1.4, k.p.z + o * 1.4); if (!av || k.mur) { const g = this.libre(k.p.x + Math.sin(c.cap + 1) * 1.6, k.p.z + Math.cos(c.cap + 1) * 1.6); c.cap += (g && !k.mur ? 1 : -1) * dt * 5; if (!av && this.libre(k.p.x, k.p.z)) v *= .15; } }
      k.v.x += (Math.sin(c.cap) * v - k.v.x) * Math.min(1, dt * 8); k.v.z += (Math.cos(c.cap) * v - k.v.z) * Math.min(1, dt * 8); if (c.humeur === 'pause' || c.humeur === 'aie') k.v.x = k.v.z = 0; k.v.y = Math.max(-30, k.v.y - 18 * dt); const vx = k.v.x, vz = k.v.z; W.avancer(k, dt); if (k.sol && !k.mur) { k.v.x = vx; k.v.z = vz; }
      const da = c.cap - c.angle; c.angle += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 7); c.gonfle = Math.max(0, c.gonfle - dt * .16); c.p.set(k.p.x, k.p.y + 1.25, k.p.z);
      const R = c.corps.racine, d = Math.hypot(k.p.x - oeil.x, k.p.z - oeil.z); R.visible = d < VISIBLE; if (!R.visible) continue;
      R.position.copy(k.p); R.rotation.y = c.angle; const va = Math.hypot(k.v.x, k.v.z); c.phase += dt * (2.4 + va * 1.7);
      c.corps.os.tete.scale.setScalar(1 + c.gonfle * .28 * (1 + .08 * Math.sin(t * 14))); c.anim.actualiser(t + c.f.id.length, dt, c.humeur === 'aie' ? 'aie' : va > .3 ? 'course' : 'repos', { phase: c.phase, vitesse: va }, 14);
      if (c.bulle > 0 && this.parle === c) { c.bulle -= dt; const q = new THREE.Vector3(k.p.x, k.p.y + 2.15, k.p.z).project(this.jeu.camera); this.jeu.ui.bulle(c.bulle > 0 && q.z < 1 && Math.abs(q.x) < 1.2 && d < 60 ? { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight, texte: c.texte ?? c.f.repliques[c.r] } : null); }
    }
    if (this.parle && (this.parle.bulle <= 0 || this.parle.etat === 'libre')) { this.jeu.ui.bulle(null); this.parle = null; }
  }
}
