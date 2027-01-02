// Les dangers d'un combat : balles, nuages, ondes au sol, rayons, et les marques qui préviennent où ça va tomber.
// Tout est partagé entre les boss : chacun ne fait que lancer.
import * as THREE from 'three';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const NB = 140, NN = 26, NM = 26, NO = 5, NR = 4;
const lueur = (frag, cotes = THREE.DoubleSide) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: cotes, uniforms: { uT: { value: 0 } },
  vertexShader: 'varying vec3 vC; varying vec2 vU; varying float vF; void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vF = abs(dot(n, normalize(-p.xyz))); vU = uv; vC = instanceColor; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec3 vC; varying vec2 vU; varying float vF; uniform float uT; void main(){ ${frag}\n#include <colorspace_fragment>\n}` });

export class Tirs {
  constructor(jeu) {
    this.jeu = jeu; const inst = (g, m, n) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; for (let k = 0; k < n; k++) { i.setMatrixAt(k, ZERO); i.setColorAt(k, C.set('#fff')); } i.visible = false; jeu.scene.add(i); return i; };
    this.mB = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), NB);
    this.mN = inst(new THREE.SphereGeometry(1, 16, 10), lueur('float b = sin(vU.x * 31. + uT) * sin(vU.y * 19. - uT * 1.3) * .5 + .5; gl_FragColor = vec4(vC * (.75 + .4 * b), pow(vF, 1.6) * (.34 + .2 * b));'), NN);
    this.mM = inst(new THREE.RingGeometry(0, 1, 40, 1).rotateX(-Math.PI / 2), lueur('float d = length(vU - .5) * 2.; gl_FragColor = vec4(vC, smoothstep(.86, .93, d) * .95 + .24 + .16 * sin(uT * 12. - d * 7.));'), NM); this.mM.material.polygonOffset = true; this.mM.material.polygonOffsetFactor = -4; this.mM.material.polygonOffsetUnits = -4;
    this.mO = inst(new THREE.TorusGeometry(1, .035, 8, 56).rotateX(Math.PI / 2), lueur('gl_FragColor = vec4(vC * 1.3, .85);'), NO);
    this.mR = inst(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, .5, 0), lueur('gl_FragColor = vec4(mix(vC, vec3(1.), vF * vF * .85), .35 + .65 * vF);'), NR);
    this.vider();
  }
  vider() { this.b = []; this.n = []; this.m = []; this.o = []; this.r = []; for (const i of this.mailles) { i.visible = false; } }
  get mailles() { return [this.mB, this.mN, this.mM, this.mO, this.mR]; }

  balle(p, v, o = {}) { if (this.b.length < NB) this.b.push({ p: p.clone(), v: v.clone(), r: .28, g: 0, d: .1, vie: 5, couleur: '#ff3038', ...o }); }
  // nuage : blesse à répétition tant qu'on est dedans
  nuage(p, o = {}) { if (this.n.length < NN) this.n.push({ p: p.clone(), r: 3, d: .06, vie: 5, t: 0, monte: .6, couleur: '#9be000', ...o }); }
  // marque : un disque au sol, puis fin()
  marque(p, r, duree, fin, couleur = '#ff3038') { if (this.m.length < NM) this.m.push({ p: p.clone(), r, t: 0, duree, fin, couleur }); }
  onde(p, o = {}) { if (this.o.length < NO) this.o.push({ p: p.clone(), t: 0, v: 17, max: 34, h: 1.3, d: .2, couleur: '#ffb04a', ...o }); }
  // rayon tenu par un boss : il met à jour a et b, et le retire quand il a fini
  rayon(o) { const r = { a: new THREE.Vector3(), b: new THREE.Vector3(), r: .3, d: .16, couleur: '#8f6bff', ...o }; if (this.r.length < NR) this.r.push(r); return r; }

  // Distance du héros (une capsule) à un point.
  ecart(p, h) { const y = Math.max(h.p.y + .35, Math.min(h.p.y + 1.5, p.y)); return Math.hypot(h.p.x - p.x, y - p.y, h.p.z - p.z) - .34; }
  actualiser(t, dt, h) {
    const W = this.jeu.monde.collisions, E = this.jeu.eclats; for (const i of this.mailles) if (i.material.uniforms) i.material.uniforms.uT.value = t;
    this.b = this.b.filter(b => {
      b.vie -= dt; b.v.y -= b.g * dt; const l = b.v.length() * dt; if (l > 1e-4 && b.solide !== false) { const r = W.rayon(b.p, P.copy(b.v).normalize(), l + b.r * .5); if (r) { E.jaillir(b.p, { nb: 5, couleur: b.couleur, force: 4, taille: .09, duree: .4 }); b.choc?.(b.p); return false; } }
      b.p.addScaledVector(b.v, dt);
      if (this.ecart(b.p, h) < b.r) { if (h.pouvoirs.some(p => p.active && p.changer)) { h.depenser(.03); } else { h.blesser(b.d, b.v); if (b.freine) h.freine = Math.max(h.freine ?? 0, b.freine); } E.jaillir(b.p, { nb: 8, couleur: b.couleur, force: 5, taille: .09, duree: .5 }); return false; }      // la nuée laisse passer les balles, contre un peu d'énergie
      return b.vie > 0;
    });
    this.n = this.n.filter(n => { n.vie -= dt; n.t += dt; n.p.y += n.monte * dt * .3; n.k = Math.min(1, n.t * 1.6, Math.max(0, n.vie * 1.2)); if (n.k > .6 && this.ecart(n.p, h) < n.r * .86 && !(n.pause > t)) { n.pause = t + .45; h.blesser(n.d, null, true); } return n.vie > 0; });
    this.m = this.m.filter(m => { m.t += dt; if (m.t < m.duree) return true; m.fin?.(m.p); return false; });
    this.o = this.o.filter(o => { o.t += dt; const r = o.t * o.v; if (!o.touche && Math.abs(Math.hypot(h.p.x - o.p.x, h.p.z - o.p.z) - r) < 1 && h.p.y - o.p.y < o.h && h.p.y - o.p.y > -3) { o.touche = true; h.blesser(o.d, P.set(h.p.x - o.p.x, 6, h.p.z - o.p.z)); } return r < o.max; });
    for (const r of this.r) { const d = P.copy(r.b).sub(r.a), L = d.lengthSq() || 1, u = Math.max(0, Math.min(1, ((h.p.x - r.a.x) * d.x + (h.p.y + 1 - r.a.y) * d.y + (h.p.z - r.a.z) * d.z) / L)); d.multiplyScalar(u).add(r.a); if (r.arme !== false && this.ecart(d, h) < r.r) h.blesser(r.d, null); }
    // affichage
    const poser = (i, L, n, f) => { i.visible = L.length > 0; if (!i.visible) return; for (let k = 0; k < n; k++) { const e = L[k]; if (e) { f(e); i.setMatrixAt(k, M); i.setColorAt(k, C.set(e.couleur)); } else i.setMatrixAt(k, ZERO); } i.instanceMatrix.needsUpdate = i.instanceColor.needsUpdate = true; }; Q.identity();
    poser(this.mB, this.b, NB, b => M.compose(b.p, Q, S.setScalar(b.r))); poser(this.mN, this.n, NN, n => M.compose(n.p, Q, S.setScalar(n.r * n.k))); poser(this.mM, this.m, NM, m => M.compose(P.copy(m.p).setY(m.p.y + .12), Q, S.setScalar(m.r * Math.min(1, .3 + m.t / m.duree * .7))));
    poser(this.mO, this.o, NO, o => { const r = o.t * o.v; M.compose(P.copy(o.p).setY(o.p.y + .45), Q, S.set(r, Math.min(r, 9) * 1.6, r)); }); poser(this.mR, this.r, NR, r => { P.copy(r.b).sub(r.a); const l = P.length() || .01; M.compose(r.a, new THREE.Quaternion().setFromUnitVectors(Y, P.divideScalar(l)), S.set(r.arme === false ? .05 : r.r, l, r.arme === false ? .05 : r.r)); });
  }
}
