// Vol supersonique : garder appuyé pour franchir le mur du son. Le héros passe tout seul au-dessus des toits.
import * as THREE from 'three';
import { Pouvoir } from './base.js';

const SON = 340;      // vitesse du son, m/s
export class Supersonique extends Pouvoir {
  static nom = 'Supersonique'; static icone = 'mach'; static geste = 'Garde appuyé pour passer le mur du son, regarde où tu vas, relâche pour freiner.';
  static options = { vitesse: 390, acceleration: 210, cout: .05, enchaine: null }; static battement = 1;

  debut() {
    const h = this.h; if (h.controle === this) { this.frein = false; return; } if (h.energie !== null && h.energie < .05) return this.jeu.ui.aide('Pas assez d’énergie. Pique quelqu’un.', 2200);
    this.V = Math.max(30, h.v.length()); this.frein = false; this.passe = false; h.sol = null; h.v.y = Math.max(h.v.y, 8); this.dir = this.jeu.camera.getWorldDirection(new THREE.Vector3()); this.prendre(); this.jeu.son.souffle(1.6);
  }
  fin() { if (this.h.controle === this) this.frein = true; }
  piloter(dt) {
    const h = this.h, o = this.o, M = this.jeu.monde, f = this.jeu.camera.getWorldDirection(new THREE.Vector3());
    h.depenser(this.frein ? 0 : o.cout * dt); if (h.energie === 0 || !M.D.dedans(h.p.x + h.v.x * .5, h.p.z + h.v.z * .5, 60)) this.frein = true;
    this.V = this.frein ? this.V * Math.exp(-dt * 3.4) : Math.min(o.vitesse, this.V + o.acceleration * dt); this.dir.lerp(f, 1 - Math.exp(-dt * 5)).normalize();
    const d = this.dir, l = Math.max(.25, Math.hypot(d.x, d.z)), ux = d.x / l, uz = d.z / l, vh = Math.max(20, l * this.V); h.v.set(ux * vh, d.y * this.V, uz * vh);
    // montée juste suffisante pour franchir ce qui arrive
    let pente = -1e9; const loin = vh * .9 + 40; for (let s = 0; s < loin; s += 16) pente = Math.max(pente, (M.sommet(h.p.x + ux * s, h.p.z + uz * s) + 6 - h.p.y) / Math.max(s - 24, 8)); h.v.y = Math.max(h.v.y, Math.min(1.6, pente) * vh);
    // départ au milieu des immeubles : il monte d'abord au-dessus des toits
    if (!this.frein && h.p.y < M.sommet(h.p.x, h.p.z) && this.V < 200) { h.v.set(ux * 8, 75, uz * 8); this.V = Math.min(this.V, 60); }
    if (h.p.y > 420) h.v.y = Math.min(h.v.y, 0);
    h.angleVers(ux, uz, dt * 12); h.bouger(dt); if (h.mur && this.V > 60) { this.V *= .5; this.frein = true; this.jeu.vue.secouer(.8); }
    if (this.V >= SON && !this.passe) { this.passe = true; this.jeu.compter('mach'); this.jeu.son.bang(); this.jeu.vue.secouer(1); const p = h.p.clone().add(new THREE.Vector3(0, 1, 0)); for (const k of [6, 11, 18]) this.jeu.fils.onde(p, d, '#ffffff', k); }
    if (this.V < SON * .8) this.passe = false;
    if (this.frein && this.V < 45) { const s = o.enchaine && h.pouvoirs.find(p => p instanceof o.enchaine); h.v.multiplyScalar(.6); s ? s.reprendre() : this.rendre(); }
  }
  // Cône de vapeur autour du héros à l'approche du mur du son.
  animer() {
    const h = this.h, oui = h.controle === this, k = oui ? Math.max(0, 1 - Math.abs(this.V - SON) / 90) : 0; this.jeu.ui.vitesse(oui ? h.v.length() * 3.6 : null); if (!k) { if (this.m) this.m.visible = false; return; }
    if (!this.m) { this.m = new THREE.Mesh(new THREE.CylinderGeometry(.25, 2.6, 2.8, 28, 6, true).translate(0, -1.2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; uniform float k; void main(){ gl_FragColor = vec4(vec3(1.), k * .5 * smoothstep(0., .3, h) * (1.05 - h)); }' })); this.m.frustumCulled = false; this.jeu.scene.add(this.m); }
    this.m.visible = true; this.m.material.uniforms.k.value = k; this.m.position.copy(h.p); this.m.position.y += 1; this.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), h.v.clone().normalize());
  }
  liberer() { if (this.m) this.m.visible = false; }
  detruire() { this.jeu.ui.vitesse(null); if (this.m) { this.jeu.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); } }
  pose() { return ['piqure', { elan: Math.atan2(this.h.v.y, Math.hypot(this.h.v.x, this.h.v.z)) }]; }
}
