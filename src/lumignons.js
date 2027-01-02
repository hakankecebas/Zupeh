// Objectif de balade : rallumer un lumignon (tradition du 8 décembre) à chaque lieu de la ville.
import * as THREE from 'three';

export class Lumignons {
  constructor(jeu, lieux, idVille) {
    this.jeu = jeu; this.cle = `zupeh-lumignons-${idVille}`; try { this.pris = new Set(JSON.parse(localStorage.getItem(this.cle) ?? '[]')); } catch { this.pris = new Set(); }
    const D = jeu.monde.D, verre = new THREE.MeshStandardMaterial({ color: '#c0392b', emissive: '#ff7a2e', emissiveIntensity: 1.6, roughness: .25 }), rai = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(vec3(1., .62, .22) * pow(1. - h, 1.6) * .16, 1.); }' });
    this.l = lieux.map(l => {
      const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.42, .3, .8, 14).translate(0, 1.1, 0), verre), new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 130, 12, 1, true).translate(0, 65, 0), rai));
      g.position.set(l.x, D.sol(l.x, l.z), l.z); g.visible = !this.pris.has(l.nom); jeu.scene.add(g); return { ...l, g };
    });
  }
  texte() { return `${this.pris.size} lumignon${this.pris.size > 1 ? 's' : ''} allumé${this.pris.size > 1 ? 's' : ''} sur ${this.l.length}.`; }
  montrer(oui) { for (const l of this.l) l.g.visible = oui && !this.pris.has(l.nom); }
  actualiser(t, p) {
    let mieux = null, dm = 1e9;
    for (const l of this.l) {
      if (this.pris.has(l.nom)) continue; const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < dm) { dm = d; mieux = l; }
      if (d < 110 && !l.pose && this.jeu.monde.collisions.grilles.has(this.jeu.monde.collisions.cle(l.x, l.z))) { l.g.position.y = this.jeu.monde.collisions.appui(l.x, l.z); l.pose = true; }
      l.g.children[0].position.y = Math.sin(t * 2) * .12; l.g.children[0].rotation.y = t;
      if (d < 3 && Math.abs(l.g.position.y - p.y) < 4) { this.pris.add(l.nom); l.g.visible = false; try { localStorage.setItem(this.cle, JSON.stringify([...this.pris])); } catch { /* stockage indisponible */ } this.jeu.son.lumignon(); this.jeu.noter('lumignons', this.pris.size); this.jeu.ui.message(this.pris.size === this.l.length ? 'Toute la ville brille !' : `${l.nom} : lumignon allumé. ${this.texte()}`); this.jeu.gagnerXp(25, l.g.position); }
    }
    return mieux && { nom: mieux.nom, x: mieux.x, z: mieux.z, d: dm };
  }
}
