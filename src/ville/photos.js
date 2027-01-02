// Vue aérienne : colore le sol et les toits. Une image d'ensemble couvre toute la ville ; autour du joueur, des carrés plus fins la recouvrent.
// Les carrés sont peints dans une seule texture qui se répète : quand on avance, le carré qui entre prend la place de celui qui sort.
import * as THREE from 'three';
import { commun } from '../rendu/materiaux.js';
import { COTE } from './releves.js';

const N = 4, ENSEMBLE = 4;      // carrés par côté de la fenêtre ; téléchargements en même temps

async function image(url, largeur) {
  const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); const b = await r.blob();
  const i = await (largeur ? createImageBitmap(b, { resizeWidth: largeur, resizeQuality: 'high' }) : createImageBitmap(b)), t = new THREE.Texture(i);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { i.close(); t.onUpdate = null; };      // l'image reste dans la carte graphique seulement
  return t;
}

export class Photos {
  constructor(D, adresse, qualite, rendu) {
    Object.assign(this, { D, adresse, rendu, cote: D.tuile * COTE, cases: new Array(N * N).fill(null), enCours: 0 }); commun.uZone.value.w = commun.uFenetre.value.w = 0; if (!adresse) return;
    const c = this.cible = new THREE.WebGLRenderTarget(qualite.photo, qualite.photo, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
    this.pinceau = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 v; void main(){ gl_FragColor = a > .5 ? vec4(texture2D(t, v).rgb, 1.) : vec4(0.); }' });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pinceau); q.frustumCulled = false; this.scene.add(q); this.oeil = new THREE.Camera();
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) this.peindre(a, b, null);
    commun.uPhoto.value = c.texture; commun.uZone.value.set(D.x0, D.z0, this.cote * N, 1); commun.uVille.value.set(D.x0, D.z0, D.largeur, D.hauteur);
    this.loin = image(adresse('loin.webp'), qualite.loin).then(t => { commun.uLoin.value = t; commun.uFenetre.value.w = 1; }).catch(e => console.warn('vue d’ensemble', e)).finally(() => { this.loin = null; });
  }

  peindre(a, b, texture) {
    const r = this.rendu, c = this.cible, p = c.width / N, avant = r.getRenderTarget(), auto = r.autoClear;
    this.pinceau.uniforms.t.value = texture; this.pinceau.uniforms.a.value = texture ? 1 : 0; c.viewport.set(a * p, b * p, p, p); r.autoClear = false; r.setRenderTarget(c); r.render(this.scene, this.oeil); r.setRenderTarget(avant); r.autoClear = auto;
  }

  // Renvoie vrai tant qu'une photo proche est en route.
  actualiser(x, z) {
    if (!this.adresse) return false;
    const C = this.cote, D = this.D, F = commun.uFenetre.value, u = x - D.x0, v = z - D.z0;
    if (!this.centre || Math.max(Math.abs(u - this.centre[0] * C), Math.abs(v - this.centre[1] * C)) > C * .65) { this.centre = [Math.round(u / C), Math.round(v / C)]; F.x = D.x0 + this.centre[0] * C; F.y = D.z0 + this.centre[1] * C; }
    const faire = [];
    for (let j = this.centre[1] - N / 2; j < this.centre[1] + N / 2; j++) for (let i = this.centre[0] - N / 2; i < this.centre[0] + N / 2; i++) {
      const a = (i % N + N) % N, b = (j % N + N) % N, cle = `${i}-${j}`, k = b * N + a; if (this.cases[k]?.cle === cle) continue;
      if (this.cases[k]?.peinte) this.peindre(a, b, null); this.cases[k] = null;
      if (i >= 0 && j >= 0 && i * C < D.largeur && j * C < D.hauteur) faire.push([Math.hypot((i + .5) * C - u, (j + .5) * C - v), a, b, k, cle]);
    }
    for (const [, a, b, k, cle] of faire.sort((p, q) => p[0] - q[0])) { if (this.enCours >= ENSEMBLE) break; this.charger(a, b, k, cle); }
    return this.enCours > 0 || faire.length > 0 || !!this.loin;
  }

  async charger(a, b, k, cle) {
    const c = this.cases[k] = { cle, peinte: false }; this.enCours++;
    try { const t = await image(this.adresse(cle + '.webp')); if (this.cases[k] === c) { this.peindre(a, b, t); c.peinte = true; } t.dispose(); }
    catch (e) { console.warn('photo aérienne', e); }      // la vue d'ensemble reste en place
    this.enCours--;
  }
}
