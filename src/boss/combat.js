// Où sont les boss, quand un combat commence, et comment il finit. Les boss et leurs repaires viennent de ville.json (« boss »).
import * as THREE from 'three';
import { BOSS } from './index.js';
import { Tirs } from './tirs.js';

const VU = 230, ENTREE = 34, FUITE = 95;
export class Combat {
  // repaires : [{ id, lieu, x, z }]
  constructor(jeu, repaires) {
    this.jeu = jeu; this.tirs = new Tirs(jeu); this.actif = null; this.proche = null; this.repos = 0;
    const g = new THREE.CylinderGeometry(1.4, 1.4, 150, 14, 1, true).translate(0, 75, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(vec3(1., .12, .1) * pow(1. - h, 1.5) * .3, 1.); }' });
    this.l = repaires.filter(r => BOSS[r.id]).map(r => { const rai = new THREE.Mesh(g, m); rai.position.set(r.x, jeu.monde.D.sol(r.x, r.z), r.z); rai.visible = false; jeu.scene.add(rai); return { ...r, classe: BOSS[r.id], nom: BOSS[r.id].nom, rai }; });
  }
  battu(r) { return this.jeu.progres.valeur('boss-' + r.id) > 0; }
  present(r) { return !this.battu(r) || r.revanche; }
  montrer(oui) { this.visible = oui; if (!oui) { this.sortir(); this.ranger(); } for (const r of this.l) r.rai.visible = oui && this.present(r); }
  ranger() { if (!this.boss) return; this.fete = 0; this.jeu.vue.suivi = null; const c = this.jeu.cibles.autres, i = c.indexOf(this.boss.cible); if (i >= 0) c.splice(i, 1); this.boss.detruire(); this.boss = this.proche = null; }

  actualiser(t, dt, h) {
    if (!this.visible) return; this.repos = Math.max(0, this.repos - dt); const W = this.jeu.monde.collisions, T = this.tirs; if (this.actif || T.b.length || T.n.length || T.o.length || T.m.length) T.actualiser(t, dt, h);
    if (!this.proche) { const r = this.l.find(r => this.present(r) && Math.hypot(r.x - h.p.x, r.z - h.p.z) < VU && W.grilles.has(W.cle(r.x, r.z))); if (r) { this.proche = r; this.boss = new r.classe(this, { x: r.x, y: W.appui(r.x, r.z), z: r.z }); this.jeu.cibles.autres.push(this.boss.cible); r.rai.position.y = this.boss.nid.y; } }
    const B = this.boss; if (!B) return; const r = this.proche, d = Math.hypot(r.x - h.p.x, r.z - h.p.z);
    if (!this.actif && d > VU + 40) return this.ranger();
    if (!this.actif && B.etat === 'attend' && !this.repos && !h.civil && d < ENTREE && Math.abs(h.p.y - B.nid.y) < 30) this.entrer(r);
    if (this.actif) { this.loin = d > FUITE || h.civil ? this.loin + dt : 0; if (this.loin > (h.civil ? .5 : 3)) { this.jeu.ui.message(h.civil ? `${r.nom} ne te reconnaît plus.` : `Tu t’éloignes : ${r.nom} retourne à son repaire.`); this.sortir(); } }
    B.actualiser(t, dt, h);
    if (this.fete > 0) { this.fete -= dt; if (Math.random() < dt * 9) this.jeu.eclats.jaillir(B.p.clone().add(new THREE.Vector3(Math.random() * 3 - 1.5, 1 + Math.random() * 3, Math.random() * 3 - 1.5)), { nb: 14, couleur: Math.random() < .5 ? '#ffd27a' : '#ff5030', force: 9, taille: .18 }); if (this.fete <= 0) { this.jeu.vue.suivi = null; r.revanche = false; r.rai.visible = false; this.ranger(); this.jeu.victoire(r, this.gains); } }
  }
  entrer(r) {
    if (this.actif || !this.boss || this.boss.etat === 'ko') return; this.actif = r; this.loin = 0; r.rai.visible = false; this.boss.fureur = false; this.boss.reveiller(); this.jeu.vue.suivi = this.boss.cible.p; this.jeu.ui.boss(this.boss.constructor.nom, 1); this.jeu.ui.aide(this.boss.constructor.conseil, 6500);
  }
  sortir() { if (!this.actif) return; this.actif.rai.visible = !!this.visible && this.present(this.actif); this.actif = null; this.repos = 4; this.jeu.vue.suivi = null; this.tirs.vider(); this.jeu.ui.boss(null); if (this.boss && this.boss.etat !== 'ko') this.boss.calmer(); }
  gagner() { const r = this.actif; this.gains = [...this.jeu.progres.compter('boss-' + r.id, this.jeu.acteur.fiche), ...this.jeu.progres.compter('victoires', this.jeu.acteur.fiche)]; this.jeu.gagnerXp(150, this.boss.cible.p); this.actif = null; this.tirs.vider(); this.jeu.ui.boss(null); this.jeu.ralentir(.25, .9); this.fete = 2.6; }
}
