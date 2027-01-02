// Drones chargés d'énergie qui flottent autour du joueur. Servent aux pouvoirs qui ont besoin d'une cible.
import * as THREE from 'three';
import { PLACES } from './mobs/bande.js';

const N = 18, LOIN = 270, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();

function forme() {
  const L = [], a = (g, c) => L.push([g.index ? g.toNonIndexed() : g, new THREE.Color(c)]);
  a(new THREE.SphereGeometry(.42, 16, 12).scale(1, .7, 1), '#dfe4e8'); a(new THREE.TorusGeometry(.43, .05, 6, 20).rotateX(Math.PI / 2), '#39424c'); a(new THREE.SphereGeometry(.17, 12, 8).translate(0, -.03, .33), '#ff9a10');
  for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + Math.PI / 4, x = Math.cos(t), z = Math.sin(t); a(new THREE.CylinderGeometry(.03, .03, .5, 5).rotateZ(Math.PI / 2).rotateY(-t).translate(x * .6, .08, z * .6), '#39424c'); a(new THREE.TorusGeometry(.26, .025, 5, 18).rotateX(Math.PI / 2).translate(x * .9, .12, z * .9), '#39424c'); a(new THREE.CylinderGeometry(.24, .24, .008, 14).translate(x * .9, .12, z * .9), '#aeb9c2'); }
  const n = L.reduce((s, [g]) => s + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3); let k = 0;
  for (const [g, t] of L) { p.set(g.attributes.position.array, k * 3); q.set(g.attributes.normal.array, k * 3); for (let i = 0; i < g.attributes.position.count; i++, k++) t.toArray(c, k * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

export class Cibles {
  constructor(jeu, autres = []) {
    this.mobs = []; this.autres = [...autres];      // autres cibles possibles : {etat, p, piquer(direction)}
    this.jeu = jeu; this.t = 0; this.l = Array.from({ length: N }, () => ({ etat: 'libre', p: new THREE.Vector3(), attente: 0 })); const g = forme();
    this.maille = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .2, emissive: '#ffffff', emissiveIntensity: .05 }), N); this.maille.castShadow = true;
    this.halo = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying float f; void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); f = max(0., dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float f; void main(){ gl_FragColor = vec4(mix(vec3(1., .05, .08), vec3(1., .75, .35), f * f) * pow(f, 1.5), 1.); }' }), N + autres.length + 3 + PLACES);
    for (const m of [this.maille, this.halo]) { m.frustumCulled = false; m.visible = false; jeu.scene.add(m); } this.halo.renderOrder = 20;
  }
  montrer(oui) { this.actif = this.maille.visible = oui; if (!oui) this.reveler(false); }
  reveler(oui) { this.halo.visible = oui && !!this.actif; }

  naitre(c, h) {
    const a = Math.random() * 6.28, d = 25 + Math.random() * 190, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d, m = this.jeu.monde; if (!m.D.dedans(x, z, 60)) return;
    if (!m.collisions.grilles.has(m.collisions.cle(x, z))) return; const y = m.collisions.appui(x, z); if (!y) return;
    c.p0 = new THREE.Vector3(x, y + 4 + Math.random() * 14, z);
    for (let i = 0; i < 6; i++) if (m.collisions.rayon(c.p0, { x: Math.cos(i * 1.05), y: 0, z: Math.sin(i * 1.05) }, 3.2, false)) return;      // place libre autour
    c.p.copy(c.p0); c.f = Math.random() * 6.28; c.a = 0; c.k = 0; c.etat = 'vol';
  }
  get toutes() { return [...this.l, ...this.autres, ...this.mobs]; }
  piquer(c, d) { this.jeu.aPique(c); if (c.piquer) return c.piquer(d); c.etat = 'chute'; c.v = 1; c.temps = 0; c.nb = (c.nb ?? 0) + 1; this.pris = (this.pris ?? 0) + 1; }
  autour(p, r) { return this.toutes.filter(c => c.etat === 'vol' && Math.hypot(c.p.x - p.x, c.p.y - p.y - 1, c.p.z - p.z) < r); }

  // La cible la plus proche du centre de l'écran, si rien ne la cache.
  visee(cam, h, portee) {
    const f = cam.getWorldDirection(new THREE.Vector3()), o = { x: h.x, y: h.y + 1.3, z: h.z }; let mieux = null, m = .8;
    for (const c of this.toutes) { if (c.etat !== 'vol') continue; P.copy(c.p).sub(cam.position).normalize(); const s = P.dot(f) + (c.boss ? .12 : c.mob ? .06 : 0); if (s < m) continue; const d = S.copy(c.p).sub(o), l = d.length(); if (l > portee) continue; if (this.jeu.monde.collisions.rayon(o, d.divideScalar(l), l - .6)) continue; m = s; mieux = c; }
    return mieux;
  }

  actualiser(dt, h) {
    if (!this.actif) return; this.t += dt; const t = this.t, oeil = this.jeu.camera.position; let essais = 2;
    this.l.forEach((c, i) => {
      if (c.etat !== 'libre' && Math.hypot(c.p.x - h.x, c.p.z - h.z) > LOIN) { c.etat = 'libre'; c.attente = 0; }
      if (c.etat === 'libre') { c.attente -= dt; if (c.attente <= 0 && essais-- > 0) this.naitre(c, h); }
      if (c.etat === 'vol') { c.k = Math.min(1, c.k + dt * 2); c.p.set(c.p0.x + Math.sin(t * .5 + c.f) * 1.2, c.p0.y + Math.sin(t * 1.3 + c.f) * .35, c.p0.z + Math.cos(t * .4 + c.f) * 1.2); c.a += dt * .4; E.set(Math.sin(t + c.f) * .08, c.a, Math.cos(t * 1.2 + c.f) * .08); }
      else if (c.etat === 'chute') { c.temps += dt; c.v += 20 * dt; c.p.y -= c.v * dt; c.k = Math.max(0, 1 - c.temps / 1.6); E.set(c.temps * 4, c.a + c.temps * 7, c.temps * 3); if (c.temps > 1.6) { c.etat = 'libre'; c.attente = 9; } }
      const k = c.etat === 'libre' ? 0 : c.k; this.maille.setMatrixAt(i, M.compose(c.p, Q.setFromEuler(E), S.setScalar(k * 1.6)));
      this.maille.setColorAt(i, C.set(c.etat === 'chute' ? '#5a4a4a' : '#ffffff')); if (this.halo.visible) this.halo.setMatrixAt(i, M.compose(c.p, Q.identity(), S.setScalar(c.etat === 'vol' ? k * Math.max(1, c.p.distanceTo(oeil) * .032) * (1 + .12 * Math.sin(t * 6)) : 0)));
    });
    const A = this.halo.visible && [...this.autres, ...this.mobs]; if (A) for (let i = A.length; i < this.halo.count - N; i++) this.halo.setMatrixAt(N + i, M.makeScale(0, 0, 0)); if (A) A.forEach((c, i) => this.halo.setMatrixAt(N + i, M.compose(c.p, Q.identity(), S.setScalar(c.etat === 'vol' ? Math.max(1, c.p.distanceTo(oeil) * .032) : 0))));
    this.maille.instanceMatrix.needsUpdate = true; this.maille.instanceColor.needsUpdate = true; this.halo.instanceMatrix.needsUpdate = true;
  }
}
