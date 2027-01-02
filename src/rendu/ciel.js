// Ciel, soleil, nuages, brume et ombres selon le moment de la journée.
import * as THREE from 'three';
import { commun } from './materiaux.js';

export const MOMENTS = {
  jour: { nom: 'Jour', hauteur: 52, azimut: 200, soleil: '#fff2dc', force: 3.4, haut: '#2f6fc4', bas: '#b9d3ea', horizon: '#dfe9f1', ambiance: 1.15, nuit: 0, expo: .82 },
  soir: { nom: 'Soir', hauteur: 13, azimut: 262, soleil: '#ffb067', force: 3.3, haut: '#3a5c9c', bas: '#e9a97c', horizon: '#f3c79b', ambiance: 1.05, nuit: .35, expo: .92 },
  nuit: { nom: 'Nuit', hauteur: 38, azimut: 150, soleil: '#9db6ff', force: .55, haut: '#070d20', bas: '#1a2342', horizon: '#2a3558', ambiance: 2.6, nuit: 1, expo: 1.15 },
};

// three.js applique la brume après le rendu des tons : on calcule donc la couleur que l'horizon aura à l'écran (ACES).
function brume(sortie, hex, expo) {
  const c = new THREE.Color(hex), e = expo / .6, r = c.r * e, g = c.g * e, b = c.b * e, f = v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081);
  const x = f(.59719 * r + .35458 * g + .04823 * b), y = f(.076 * r + .90834 * g + .01566 * b), z = f(.0284 * r + .13383 * g + .83777 * b), k = v => Math.min(1, Math.max(0, v));
  // la couleur reçue est affichée telle quelle : three la convertit en sRGB
  sortie.setRGB(k(1.60475 * x - .53108 * y - .07367 * z), k(-.10208 * x + 1.10813 * y - .00605 * z), k(-.00327 * x - .07276 * y + 1.07602 * z));
}

export class Ciel {
  constructor(scene, rendu, qualite) {
    this.scene = scene; this.rendu = rendu; this.q = qualite;
    this.u = { uHaut: { value: new THREE.Color() }, uBas: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSoleil: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3() }, uSol: { value: 0 }, uTemps: commun.uTemps, uNuit: commun.uNuit, uBruit: commun.uBruit };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 uHaut, uBas, uHor, uSoleil, uDir; uniform float uTemps, uNuit, uSol; uniform sampler2D uBruit;
float n(vec2 p){ vec4 a = texture2D(uBruit, p); vec4 b = texture2D(uBruit, p * 3.7 + .3); return a.r * .5 + a.g * .27 + a.b * .13 + b.b * .1; }
void main(){
  vec3 v = normalize(d); float h = max(v.y, 0.);
  vec3 c = mix(uHor, uBas, smoothstep(0., .14, h)); c = mix(c, uHaut, smoothstep(.05, .62, h));
  float s = max(dot(v, uDir), 0.);
  c += uSoleil * (pow(s, 9.) * .16 + pow(s, 160.) * .5) * (1. - uNuit * .8);
  float disque = smoothstep(.99955, .9998, s);
  if (v.y > .015) {
    vec2 p = v.xz / (v.y + .12) * .085 + uTemps * .0004; float k = n(p), k2 = n(p + uDir.xz * .018);
    float a = smoothstep(.52, .74, k) * smoothstep(.015, .2, v.y);
    vec3 nu = mix(uBas * .75, mix(uSoleil, vec3(1.), .55) * (1.12 - uNuit * .95), clamp(.55 + (k - k2) * 5. , 0., 1.));
    c = mix(c, nu, a * .8); disque *= 1. - a;
  }
  c += uSoleil * disque * mix(9., 1.6, uNuit);
  if (uNuit > .5) { vec2 g = floor(v.xz / (v.y + .3) * 190.); float e = fract(sin(dot(g, vec2(12.98, 78.23))) * 43758.5); c += step(.9972, e) * smoothstep(.05, .3, v.y) * vec3(.8); }
  c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(1.03, 1., .95), uSol * .62);
  if (v.y < 0.) c = mix(uHor, vec3(.34, .31, .27) * (1.1 - uNuit), uSol * smoothstep(0., -.08, v.y));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -1; scene.add(this.dome);
    this.soleil = new THREE.DirectionalLight(); this.soleil.castShadow = qualite.ombre > 0; const o = this.soleil.shadow;
    o.mapSize.set(qualite.ombre || 512, qualite.ombre || 512); this.demi = qualite.champOmbre;
    Object.assign(o.camera, { left: -this.demi, right: this.demi, top: this.demi, bottom: -this.demi, near: 1, far: 700 }); o.bias = -.0004; o.normalBias = .06;
    scene.add(this.soleil, this.soleil.target);
    this.pmrem = new THREE.PMREMGenerator(rendu); this.scene.fog = new THREE.Fog('#fff', 100, 1000);
  }

  regler(id) {
    const m = MOMENTS[id] ?? MOMENTS.jour, a = m.azimut * Math.PI / 180, h = m.hauteur * Math.PI / 180, u = this.u;
    u.uDir.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
    u.uHaut.value.set(m.haut); u.uBas.value.set(m.bas); u.uHor.value.set(m.horizon); u.uSoleil.value.set(m.soleil); commun.uNuit.value = m.nuit;
    this.soleil.color.set(m.soleil); this.soleil.intensity = m.force; this.rendu.toneMappingExposure = m.expo;
    brume(this.scene.fog.color, m.horizon, m.expo); this.scene.fog.near = this.q.portee * .12; this.scene.fog.far = this.q.portee * 1.05;
    // reflets et lumière ambiante calculés depuis ce même ciel
    const s = new THREE.Scene(), d = new THREE.Mesh(this.dome.geometry, this.dome.material.clone()); d.scale.setScalar(50); d.material.uniforms = { ...u, uSol: { value: 1 } };
    d.material.vertexShader = 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * viewMatrix * vec4(position * 50., 1.); }'; d.material.toneMapped = false; s.add(d);
    this.env?.dispose(); this.env = this.pmrem.fromScene(s, 0, .1, 200); this.scene.environment = this.env.texture; this.scene.environmentIntensity = m.ambiance;
  }

  suivre(p) {
    // ombre calée sur sa grille de texels pour ne pas scintiller
    const t = this.demi * 2 / (this.q.ombre || 512) * 4, L = this.soleil;
    L.target.position.set(Math.round(p.x / t) * t, Math.round(p.y / t) * t, Math.round(p.z / t) * t);
    L.position.copy(L.target.position).addScaledVector(this.u.uDir.value, 330);
  }
}
