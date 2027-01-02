// Pigeons qui picorent et s'envolent, oiseaux dans le ciel, chiens en laisse, chats errants, cygnes sur l'eau.
import * as THREE from 'three';
import { Troupe, GESTE } from './vivant.js';
import { quadrupede, oiseau, cygne, BETE } from './formes.js';

const C = (...L) => L.map(c => new THREE.Color(c)), hasard = L => L[Math.random() * L.length | 0], angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const PIGEONS = [C('#8d949c', '#4a5a5c', '#7b828b', '#b5604e'), C('#a3a8ad', '#55606a', '#8f959c', '#b5604e'), C('#5d6168', '#3c4650', '#4d5158', '#b5604e'), C('#d9d6d0', '#c8c2ba', '#b9b2a8', '#b5604e')], MOUETTE = C('#f2f3f3', '#f7f7f6', '#b9c0c6', '#e0a02c');
const CHIENS = [C('#8a5a30', '#c89a68', '#5f3b1f', '#b8282c'), C('#1c1a19', '#8f6a42', '#151312', '#2c5fa8'), C('#e6ddcd', '#f2ece0', '#b98b58', '#2f7a4a'), C('#9a948c', '#cfc9c0', '#6f6962', '#c48a2c')], CHATS = [C('#c07a3c', '#eddcc4', '#b06a2c', '#c07a3c'), C('#1a1a1c', '#1f1f22', '#161618', '#1a1a1c'), C('#8b8d90', '#e3e3e1', '#77797c', '#8b8d90'), C('#ddd3c2', '#efe9de', '#6b5138', '#ddd3c2')], CYGNE = C('#f4f4f0', '#f4f4f0', '#f4f4f0', '#e2742a');
const LAISSES = 8;

export class Animaux {
  constructor(jeu, lieux, foule, matieres) {
    this.jeu = jeu; this.t = lieux; this.foule = foule; const n = this.N = jeu.qualite.passants > 20 ? 1 : .5; this.nb = { volees: Math.round(4 * n), chats: Math.round(5 * n), ciel: Math.round(9 * n) };
    this.oiseaux = new Troupe(jeu.scene, oiseau(), this.nb.volees * 9 + this.nb.ciel, { matieres, ombre: false }); this.betes = new Troupe(jeu.scene, quadrupede(), LAISSES + this.nb.chats, { matieres }); this.cygnes = new Troupe(jeu.scene, cygne(), 6, { matieres, ombre: false });
    this.laisses = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LAISSES * 6), 3)), new THREE.LineBasicMaterial({ color: '#2a2422' })); this.laisses.frustumCulled = false; this.laisses.visible = false; jeu.scene.add(this.laisses); this.vider();
  }
  vider() { this.volees = []; this.chiens = []; this.chats = []; this.eau = []; this.ciel = null; this.laisses.visible = false; for (const t of [this.oiseaux, this.betes, this.cygnes]) { t.vider(); t.finir(); } }
  // Un point au hasard autour du joueur.
  autour(h, a, b) { const t = Math.random() * 6.28, d = a + Math.random() * (b - a); return [h.x + Math.sin(t) * d, h.z + Math.cos(t) * d]; }

  actualiser(dt, h, rapide = false) {
    const J = this.jeu; this.oiseaux.vider(); this.betes.vider(); this.cygnes.vider(); if (!rapide) this.peupler(h);
    this.pigeons(dt, h); this.mouettes(dt, h); this.laisser(dt, h); this.errer(dt, h); this.nager(dt, h); for (const t of [this.oiseaux, this.betes, this.cygnes]) t.finir();
  }
  peupler(h) {
    const T = this.t, D = T.D;
    if (this.volees.length < this.nb.volees) { const [x, z] = this.autour(h, 14, 70); if (D.distance(x, z, 0) < -2.5 && T.place(x, z)) this.volees.push(this.volee(x, z)); }
    if (this.chats.length < this.nb.chats) { const [x, z] = this.autour(h, 14, 60); if (T.place(x, z)) this.chats.push({ x, z, y: T.sol(x, z), angle: Math.random() * 6.28, cap: 0, v: 0, phase: 0, etat: 'assis', reste: Math.random() * 8, taille: .5, teintes: hasard(CHATS), k: 0 }); }
    if (this.eau.length < 6) { const [x, z] = this.autour(h, 15, 130); if (D.dedans(x, z, 20) && D.distance(x, z, 3) > 3) this.eau.push({ x, z, cap: Math.random() * 6.28, phase: Math.random() * 6, k: 0 }); }
  }
  volee(x, z) { const n = 5 + Math.random() * 5 | 0; return { x, z, etat: 'sol', temps: 0, l: Array.from({ length: n }, () => { const a = Math.random() * 6.28, d = .3 + Math.random() * 2.2, u = x + Math.sin(a) * d, v = z + Math.cos(a) * d; return { x: u, z: v, y: this.t.sol(u, v), angle: a, v: 0, phase: Math.random() * 6, retard: Math.random() * .5, mange: false, reste: Math.random() * 2, teintes: hasard(PIGEONS), taille: .95 + Math.random() * .25 }; }) }; }

  pigeons(dt, h) {
    const T = this.t; this.volees = this.volees.filter(g => {
      const d = Math.hypot(g.x - h.x, g.z - h.z); if (d > 110) return false; g.temps += dt;
      // dérangés par le héros ou par quelqu'un qui court, ils vont se poser plus loin
      if (g.etat === 'sol' && (d < 6.5 && Math.abs(h.y - g.l[0].y) < 6 || this.foule.l.some(p => p.v > 3 && Math.hypot(p.x - g.x, p.z - g.z) < 5))) {
        let but = null; for (let i = 0; i < 12 && !but; i++) { const a = Math.atan2(g.x - h.x, g.z - h.z) + (Math.random() - .5) * 2.6, r = 18 + Math.random() * 28, x = g.x + Math.sin(a) * r, z = g.z + Math.cos(a) * r; if (T.D.distance(x, z, 0) < -1.5 && T.place(x, z)) but = { x, z }; }
        g.etat = 'vol'; g.temps = 0; g.de = { x: g.x, z: g.z }; g.but = but ?? { x: g.x + (g.x - h.x) * 9, z: g.z + (g.z - h.z) * 9, perdu: true }; g.haut = 7 + Math.random() * 7; g.duree = 3.4 + Math.hypot(g.but.x - g.x, g.but.z - g.z) / 9; if (d < 20) this.jeu.son.envol();
        for (const p of g.l) { p.x0 = p.x; p.z0 = p.z; p.y0 = p.y; p.x1 = g.but.x + p.x - g.x; p.z1 = g.but.z + p.z - g.z; p.y1 = T.sol(p.x1, p.z1); p.courbe = Math.random() * 5 - 2.5; }
      }
      if (g.etat === 'vol') {
        for (const p of g.l) {
          const u = Math.max(0, Math.min(1, (g.temps - p.retard) / g.duree)), w = u * u * (3 - 2 * u), x = p.x0 + (p.x1 - p.x0) * w + Math.sin(u * Math.PI) * p.courbe, z = p.z0 + (p.z1 - p.z0) * w + Math.sin(u * Math.PI * 2) * p.courbe; if (Math.hypot(x - p.x, z - p.z) > .002) p.angle += angle(Math.atan2(x - p.x, z - p.z) - p.angle) * Math.min(1, dt * 8); p.x = x; p.z = z; p.y = p.y0 + (p.y1 - p.y0) * w + Math.sin(Math.min(1, u * 1.05) * Math.PI) * g.haut; p.phase += dt * (u < .35 ? 48 : 30);
          this.oiseaux.poser(p.x, p.y, p.z, p.angle, p.taille * (g.but.perdu ? 1 - w : 1), p.teintes, p.phase, u > 0 && u < 1 ? 1 : 0, 0, 0, u > 0 && u < .3 ? -.5 : 0);
        }
        if (g.temps > g.duree + .6) { if (g.but.perdu) return false; g.etat = 'sol'; g.x = g.but.x; g.z = g.but.z; } return true;
      }
      for (const p of g.l) {
        if ((p.reste -= dt) < 0) { p.mange = Math.random() < .55; p.reste = .6 + Math.random() * 2; p.v = p.mange || Math.random() < .3 ? 0 : .45; p.angle += Math.hypot(p.x - g.x, p.z - g.z) > 2.6 ? angle(Math.atan2(g.x - p.x, g.z - p.z) - p.angle) : Math.random() * 2.4 - 1.2; }
        const x = p.x + Math.sin(p.angle) * p.v * dt, z = p.z + Math.cos(p.angle) * p.v * dt; if (T.libre(x, z)) { p.x = x; p.z = z; } else p.angle += 2; p.y = T.sol(p.x, p.z); p.phase += dt * (p.v ? 9 : 1.4); this.oiseaux.poser(p.x, p.y, p.z, p.angle, p.taille * 1.1, p.teintes, p.phase, p.v ? .01 : 0, p.mange ? GESTE.baisse : 0, 1);
      }
      return true;
    });
  }
  // Un vol d'oiseaux tourne lentement au-dessus des toits.
  mouettes(dt, h) {
    const c = this.ciel ??= { x: h.x, z: h.z, t: Math.random() * 99, y: null, l: Array.from({ length: this.nb.ciel }, (_, i) => ({ f: i * .7 + Math.random() * .4, r: 20 + Math.random() * 26, h: Math.random() * 9, phase: Math.random() * 6 })) }; c.t += dt; if (Math.hypot(c.x - h.x, c.z - h.z) > 400) { c.x = h.x; c.z = h.z; c.y = null; }
    c.x += (h.x - c.x) * dt * .05; c.z += (h.z - c.z) * dt * .05; const y = this.jeu.monde.sommet(c.x, c.z) + 14; c.y ??= y; c.y += (y - c.y) * Math.min(1, dt * .5);
    for (const o of c.l) { const a = c.t * 7 / o.r + o.f, plane = Math.sin(c.t * .8 + o.f * 3) > .1; if (!plane) o.phase += dt * 11; this.oiseaux.poser(c.x + Math.sin(a) * o.r, c.y + o.h + Math.sin(c.t * .5 + o.f) * 1.5, c.z + Math.cos(a) * o.r, a + Math.PI / 2, 2.1, MOUETTE, plane ? .2 : o.phase, 1, 0, 0, 0, .3); }
  }

  // Certains passants ont un chien. Il trotte à côté, s'arrête avec son maître et tire un peu.
  laisser(dt, h) {
    const T = this.t, A = this.laisses.geometry.attributes.position; this.chiens = this.chiens.filter(c => this.foule.l.includes(c.maitre));
    for (const p of this.foule.l) if (p.chien === undefined) { p.chien = Math.random() < .14 && p.taille > .85 && this.chiens.length < LAISSES; if (p.chien) this.chiens.push({ maitre: p, x: p.x + .8, z: p.z, y: p.y, angle: p.angle, v: 0, phase: 0, teintes: hasard(CHIENS), taille: .62 + Math.random() * .5, cote: Math.random() < .5 ? 1 : -1 }); }
    this.chiens.forEach((c, i) => {
      const p = c.maitre, s = Math.sin(p.angle), o = Math.cos(p.angle), bx = p.x + s * .75 + o * .55 * c.cote, bz = p.z + o * .75 - s * .55 * c.cote, dx = bx - c.x, dz = bz - c.z, d = Math.hypot(dx, dz), v = d > .25 ? Math.min(6, d * 2.6) : 0; c.v += (v - c.v) * Math.min(1, dt * 6);
      if (d > .25) { c.angle += angle(Math.atan2(dx, dz) - c.angle) * Math.min(1, dt * 7); const k = Math.min(1, c.v * dt / d); c.x += dx * k; c.z += dz * k; } c.y = T.sol(c.x, c.z); c.phase += dt * (1.8 + c.v * 6 / c.taille); this.betes.poser(c.x, c.y, c.z, c.angle, c.taille * p.k, c.teintes, c.phase, Math.min(1, c.v), 0, BETE.chien);
      const m = -Math.cos(p.angle) * .24 * -c.cote, n = Math.sin(p.angle) * .24 * -c.cote; A.setXYZ(i * 2, p.x + m, p.y + .88 * p.taille, p.z + n); A.setXYZ(i * 2 + 1, c.x + Math.sin(c.angle) * .26 * c.taille, c.y + .6 * c.taille, c.z + Math.cos(c.angle) * .26 * c.taille);
    });
    this.laisses.geometry.setDrawRange(0, this.chiens.length * 2); A.needsUpdate = true; this.laisses.visible = this.chiens.length > 0;
  }
  // Les chats guettent, font trois pas, et filent dès qu'on approche.
  errer(dt, h) {
    const T = this.t; this.chats = this.chats.filter(c => {
      const dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz); if (d > 90) return false; c.k = Math.min(1, c.k + dt * 2); c.reste -= dt;
      if (d < 4.5 && Math.abs(h.y - c.y) < 3 && c.etat !== 'file') { c.etat = 'file'; c.reste = 2.2 + Math.random(); c.cap = Math.atan2(dx, dz); if (Math.random() < .6) this.jeu.son.miaule(); }
      if (c.reste < 0) { c.etat = c.etat === 'assis' ? 'marche' : 'assis'; c.reste = c.etat === 'assis' ? 4 + Math.random() * 9 : 2 + Math.random() * 4; c.cap = Math.random() * 6.28; }
      const v = c.etat === 'file' ? 6 : c.etat === 'marche' ? .8 : 0; c.v += (v - c.v) * Math.min(1, dt * 8);
      if (v) { c.regard = (c.regard ?? 0) - dt; if (c.regard < 0) { c.regard = .25; if (T.devant(c.x, c.y - .5, c.z, c.cap, 1.5) < 1.5) c.cap += Math.random() < .5 ? 1.3 : -1.3; } const x = c.x + Math.sin(c.cap) * c.v * dt, z = c.z + Math.cos(c.cap) * c.v * dt; if (T.libre(x, z)) { c.x = x; c.z = z; } else c.cap += 2; c.angle += angle(c.cap - c.angle) * Math.min(1, dt * 9); }
      c.y = T.sol(c.x, c.z); c.phase += dt * (1 + c.v * 9); this.betes.poser(c.x, c.y, c.z, c.angle, c.taille * c.k, c.teintes, c.phase, Math.min(1.2, c.v), 0, BETE.chat); return true;
    });
  }
  nager(dt, h) {
    const D = this.t.D, W = this.t.W; this.eau = this.eau.filter(c => {
      if (Math.hypot(c.x - h.x, c.z - h.z) > 160) return false; c.k = Math.min(1, c.k + dt); c.phase += dt; c.cap += Math.sin(c.phase * .3) * dt * .15; if (D.distance(c.x + Math.sin(c.cap) * 4, c.z + Math.cos(c.cap) * 4, 3) < 2) c.cap += dt * .9; else { c.x += Math.sin(c.cap) * .45 * dt; c.z += Math.cos(c.cap) * .45 * dt; }
      this.cygnes.poser(c.x, W.niveauEau(c.x, c.z) + Math.sin(c.phase * 1.3) * .02, c.z, c.cap, c.k, CYGNE, c.phase, .5); return true;
    });
  }
}
