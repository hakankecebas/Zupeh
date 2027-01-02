// Pièces rigides d'un costume (piques, lunettes, cheveux…) et ailes battantes.
// Une fiche décrit ses pièces dans le repère du corps au repos ; elles sont fondues en une seule maille, donc un seul appel de dessin.
import * as THREE from 'three';
import { commun } from './materiaux.js';

const Y = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);

function atelier(J) {
  const L = [], o = {
    J, V, THREE,
    // geo est déjà placée ; matiere : couleur, rug (rugosité), met (métal), lueur
    piece(os, geo, m) { L.push({ os, geo: geo.index ? geo.toNonIndexed() : geo, m }); },
    boule(os, c, r, m, detail = 2) { const g = new THREE.IcosahedronGeometry(1, detail); g.scale(...(r.x ? [r.x, r.y, r.z] : [r, r, r])); g.translate(c.x, c.y, c.z); g.userData.lisse = { c, r: r.x ? r : V(r, r, r) }; o.piece(os, g, m); },
    cone(os, a, b, ra, rb, m, cotes = 8) { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(rb, ra, l, cotes); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.divideScalar(l))); g.translate(a.x, a.y, a.z); o.piece(os, g, m); },
    tube(os, points, r, m, segments = 24) { const c = new THREE.CatmullRomCurve3(points); let av = c.getPoint(0); for (let i = 1; i <= segments; i++) { const p = c.getPoint(i / segments); o.cone(os, av, p, r(i / segments - 1 / segments), r(i / segments), m, 6); av = p; } },
    // Feuille épaisse décrite par f(u, v) → point, avec u et v de 0 à 1 : plaques d'armure, cols, visières, ourlets.
    nappe(os, f, nu, nv, ep, m) {
      const P = [], N = [], I = (i, j) => i * (nv + 1) + j, pos = [], nor = [], h = 1e-3;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, a = Math.min(u, 1 - h), b = Math.min(v, 1 - h), q = f(a, b), n = f(a + h, b).sub(q).cross(f(a, b + h).sub(q)); P.push(f(u, v)); N.push(n.lengthSq() > 1e-26 ? n.normalize() : V(0, 1, 0)); }
      const D = P.map((p, i) => p.clone().addScaledVector(N[i], -ep)), tri = (...L) => { for (const [p, n] of L) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); } };
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = I(i, j), b = I(i + 1, j), c = I(i + 1, j + 1), d = I(i, j + 1); tri([P[a], N[a]], [P[b], N[b]], [P[c], N[c]], [P[a], N[a]], [P[c], N[c]], [P[d], N[d]]); }
      const bord = (a, b) => { const n = P[b].clone().sub(P[a]).cross(N[a]).normalize(); tri([P[a], n], [P[b], n], [D[b], n], [P[a], n], [D[b], n], [D[a], n]); };
      for (let i = 0; i < nu; i++) { bord(I(i, 0), I(i + 1, 0)); bord(I(i + 1, nv), I(i, nv)); } for (let j = 0; j < nv; j++) { bord(I(0, j + 1), I(0, j)); bord(I(nu, j), I(nu, j + 1)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.piece(os, g, m);
    },
    // Plaque bombée prise sur un ellipsoïde : c centre, r rayons, `dehors` direction du sommet, `ouvre` demi-angles (long, large), `pointe` effile le bas.
    plaque(os, c, r, dehors, haut, ouvre, m, { pointe = 0, ep = .006, nu = 12, nv = 8 } = {}) {
      const n = dehors.clone().normalize(), t = haut.clone().addScaledVector(n, -haut.dot(n)).normalize(), b = t.clone().cross(n);
      o.nappe(os, (u, v) => { const a = (u * 2 - 1) * ouvre[0], l = (1 - v * 2) * ouvre[1] * (1 - pointe * Math.max(0, -(u * 2 - 1)) ** 1.5); return c.clone().addScaledVector(n, Math.cos(a) * Math.cos(l) * r.z).addScaledVector(t, Math.sin(a) * r.y).addScaledVector(b, Math.cos(a) * Math.sin(l) * r.x); }, nu, nv, ep, m);
    },
    // Gaine autour d'un axe a → b : rayon(u) le long de l'axe, `arc` ouverture, `face` direction du milieu.
    gaine(os, a, b, rayon, face, arc, m, { ep = .006, nu = 8, nv = 16, plat = 1, bas = 0, haut = 0, effile = 0 } = {}) {
      const d = b.clone().sub(a), l = d.length(); d.divideScalar(l); const f = face.clone().addScaledVector(d, -face.dot(d)).normalize(), c = d.clone().cross(f);
      o.nappe(os, (u, v) => { const t = (1 - v * 2) * arc * (1 - effile * Math.abs(u * 2 - .7) ** 2), k = Math.cos(t * Math.PI / 2 / Math.max(arc, 1.571)), w = u * l + bas * k * u - haut * k * (1 - u), r = rayon(u, t); return a.clone().addScaledVector(d, w).addScaledVector(f, Math.cos(t) * r * plat).addScaledVector(c, Math.sin(t) * r); }, nu, nv, ep, m);
    },
    boite(os, c, t, m, rot = [0, 0, 0]) { const g = new THREE.BoxGeometry(t.x, t.y, t.z); g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); g.translate(c.x, c.y, c.z); o.piece(os, g, m); },
  };
  return { L, o };
}

function fondre(L, noms) {
  const n = L.reduce((s, p) => s + p.geo.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), mat = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), C = new THREE.Color(), N = V(0, 0, 0);
  let k = 0;
  for (const { os, geo, m } of L) {
    const P = geo.attributes.position, Q = geo.attributes.normal, i = noms.indexOf(os), s = geo.userData.lisse; C.set(m.couleur);
    pos.set(P.array, k * 3);
    for (let j = 0; j < P.count; j++, k++) {
      if (s) N.set((P.getX(j) - s.c.x) / s.r.x ** 2, (P.getY(j) - s.c.y) / s.r.y ** 2, (P.getZ(j) - s.c.z) / s.r.z ** 2).normalize(); else N.fromBufferAttribute(Q, j);
      N.toArray(nor, k * 3); C.toArray(col, k * 3); mat.set([m.rug ?? .4, m.met ?? 0, m.lueur ?? 0], k * 3); si[k * 4] = i; sw[k * 4] = 1;
    }
    geo.dispose();
  }
  const g = new THREE.BufferGeometry(), a = (nom, t, c) => g.setAttribute(nom, new THREE.BufferAttribute(t, c));
  a('position', pos, 3); a('normal', nor, 3); a('color', col, 3); a('matiere', mat, 3); a('skinIndex', si, 4); a('skinWeight', sw, 4); return g;
}

function matierePieces(vernis = .5) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, emissive: '#ffffff', clearcoat: vernis, clearcoatRoughness: .2, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'pieces';
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 matiere; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = matiere;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * vMat.z;');
  };
  return m;
}

// Aile : une nappe tendue entre un bord d'attaque et un bord de fuite, veinée par le shader.
function aile({ attaque, fuite, bombe = .05 }) {
  const A = new THREE.CatmullRomCurve3(attaque.map(p => V(...p, 0))), F = new THREE.CatmullRomCurve3(fuite.map(p => V(...p, 0)), false, 'catmullrom', .15), nu = 28, nv = 8, pos = [], uv = [], ind = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = A.getPoint(u).lerp(F.getPoint(u), v); pos.push(p.x, p.y, -Math.sin(v * Math.PI) * bombe * (1 - u * .5) - u * u * .08); uv.push(u, v); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ind.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals(); return g;
}
const matiereAile = o => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTemps: commun.uTemps, uVeine: { value: new THREE.Color(o.veine) }, uVoile: { value: new THREE.Color(o.voile) }, uFlou: { value: 0 } },
  vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vU; varying vec3 vP; uniform float uTemps, uFlou; uniform vec3 uVeine, uVoile;
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
float cellules(vec2 x){ vec2 n = floor(x), f = fract(x), mr; float d = 8.; vec2 mg; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + h2(n + g) * .8 + .1 - f; float e = dot(r, r); if (e < d) { d = e; mr = r; mg = g; } } d = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(i, j), r = g + h2(n + g) * .8 + .1 - f; if (dot(mr - r, mr - r) > 1e-5) d = min(d, dot(.5 * (mr + r), normalize(r - mr))); } return d; }
float ligne(float d, float l){ float w = fwidth(d) + .002; return 1. - smoothstep(l - w, l + w, abs(d)); }
void main(){
  float r = ligne(cellules(vP.xy * vec2(15., 19.)), .035), f = fract(vU.y * 4. + .5) - .5, n = ligne(f / 4., .009 * (1.2 - vU.x)) * step(.08, vU.y);
  float mat = ligne(vU.y, .06 * (1.3 - vU.x)), bord = max(ligne(vU.y - 1., .022), ligne(vU.x - 1., .006)), pouls = .75 + .25 * sin(uTemps * 3. - vU.x * 7.);
  vec3 c = uVoile * (.3 + .5 * vU.x); float a = .34; float v = max(max(r * .75, n), bord); c = mix(c, uVeine * (.55 + 1.1 * bord + .7 * vU.x * r) * pouls, v); a = mix(a, .95, v);
  c = mix(c, uVoile * .55 + vec3(.05), mat); a = mix(a, 1., mat); a *= 1. - uFlou * .45;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}` });

// Pantin rigide : des os nommés { nom: { parent, p } } et des pièces fondues en une seule maille. Sert aux boss qui n'ont pas un corps humain.
export function marionnette(J, pieces, vernis = .4) {
  const noms = Object.keys(J), os = {}, racine = new THREE.Group(), { L, o } = atelier(J); pieces(o);
  for (const n of noms) { const b = os[n] = new THREE.Bone(), pa = J[n].parent; b.position.copy(J[n].p); if (pa) { b.position.sub(J[pa].p); os[pa].add(b); } else racine.add(b); }
  const maille = new THREE.SkinnedMesh(fondre(L, noms), matierePieces(vernis)); maille.castShadow = maille.receiveShadow = true; maille.frustumCulled = false; racine.add(maille); racine.updateMatrixWorld(true); maille.bind(new THREE.Skeleton(noms.map(n => os[n])));
  return { racine, os, J, maille, detruire() { maille.geometry.dispose(); maille.material.dispose(); } };
}

export class Accessoires {
  constructor(corps, fiche, modele = null) {
    this.c = corps; this.ailes = []; this.t = 0; const noms = Object.keys(corps.J);
    if (fiche.pieces) { const { L, o } = atelier(corps.J); if (!modele) fiche.pieces(o); this.maille = modele ? new THREE.SkinnedMesh(modele.maille.geometry, modele.maille.material) : new THREE.SkinnedMesh(fondre(L, noms), matierePieces(fiche.vernis)); this.maille.castShadow = this.maille.receiveShadow = true; this.maille.frustumCulled = false; corps.racine.add(this.maille); this.maille.bind(corps.maille.skeleton, corps.maille.bindMatrix); }
    if (fiche.ailes) { const m = this.mAile = matiereAile(fiche.ailes); for (const p of fiche.ailes.paires) { const g = aile(p); for (const s of [1, -1]) { const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.position.set(p.racine[0] * s, p.racine[1], p.racine[2]).sub(corps.J.torse.p); e.scale.x = s; e.rotation.order = 'ZYX'; corps.os.torse.add(e); this.ailes.push({ e, s, p }); } } }
    this.bat = 0;
  }
  // bat : 0 ailes au repos, 1 battement de vol ; -1 repliées dans le dos
  actualiser(dt, bat) {
    if (!this.mAile) return; this.bat += (bat - this.bat) * (1 - Math.exp(-dt * 9)); const k = Math.max(0, this.bat), pli = Math.max(0, -this.bat); this.t += dt * (2 + k * 84); this.mAile.uniforms.uFlou.value = k;
    for (const { e, s, p } of this.ailes) { const w = Math.sin(this.t + (p.decalage ?? 0)); e.rotation.y = s * (.38 + pli * .85 + w * (.05 + k * .5)); e.rotation.z = s * w * (.02 + k * .16); }
  }
  detruire() { for (const m of [this.maille, ...this.ailes.map(a => a.e)]) if (m) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
