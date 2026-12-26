// Points posés par le joueur sur la carte : gardés pour chaque ville, visibles de loin dans le jeu.
import * as THREE from 'three';

export class Reperes {
  max = 12;
  constructor(jeu, idVille) {
    this.jeu = jeu; this.cle = `zupeh-reperes-${idVille}`; this.g = new Map(); this.l = []; this.suivi = null;
    try { const s = JSON.parse(localStorage.getItem(this.cle)); this.l = (s?.l ?? []).filter(p => [p.n, p.x, p.z].every(Number.isFinite)); this.suivi = this.l.some(p => p.n === s.suivi) ? s.suivi : null; } catch { /* stockage indisponible */ }
    this.geo = new THREE.CylinderGeometry(.7, .7, 160, 12, 1, true).translate(0, 80, 0);
    this.mat = k => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: k } }, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; uniform float k; void main(){ gl_FragColor = vec4(vec3(.25, .5, 1.) * pow(1. - h, 1.4) * k, 1.); }' });
    this.fin = this.mat(.18); this.fort = this.mat(.42); this.placer();
  }
  garder() { try { localStorage.setItem(this.cle, JSON.stringify({ l: this.l, suivi: this.suivi })); } catch { /* stockage indisponible */ } this.placer(); }
  ajouter(x, z) {
    if (this.l.length >= this.max || !this.jeu.monde.D.dedans(x, z)) return null; let n = 1; while (this.l.some(p => p.n === n)) n++;
    this.l.push({ n, x: Math.round(x), z: Math.round(z) }); this.garder(); return n;
  }
  supprimer(n) { this.l = this.l.filter(p => p.n !== n); if (this.suivi === n) this.suivi = null; this.garder(); }
  suivre(n) { this.suivi = n; this.garder(); }
  montrer(oui) { this.visible = oui; for (const m of this.g.values()) m.visible = oui; }
  placer() {
    for (const [n, m] of this.g) if (!this.l.some(p => p.n === n)) { this.jeu.scene.remove(m); this.g.delete(n); }
    for (const p of this.l) { let m = this.g.get(p.n); if (!m) { m = new THREE.Mesh(this.geo, this.fin); this.g.set(p.n, m); this.jeu.scene.add(m); } m.visible = !!this.visible; m.position.set(p.x, this.jeu.monde.D.sol(p.x, p.z), p.z); m.material = p.n === this.suivi ? this.fort : this.fin; }
  }
  // Le point suivi, ou null. À l'arrivée, on arrête de le suivre.
  cible(h) {
    const p = this.l.find(p => p.n === this.suivi); if (!p) return null; const d = Math.hypot(p.x - h.x, p.z - h.z);
    if (d < 12) { this.suivre(null); this.jeu.son.lumignon(); this.jeu.ui.message(`Tu es arrivé au point ${p.n}.`); return null; }
    return { nom: `Point ${p.n}`, x: p.x, z: p.z, d };
  }
}
