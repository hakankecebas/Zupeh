// Corps du héros : une anatomie décrite par des volumes, fondue en une seule peau puis rattachée à un squelette.
// Chaque fiche de héros fournit sa morphologie et un petit shader de costume.
import * as THREE from 'three';
import { commun } from './materiaux.js';

// Articulations au repos (bras écartés à 40°), taille de référence 1,80 m, face vers +z.
export function squelette(m = {}) {
  const e = m.epaules ?? 1, j = m.jambes ?? 1, J = {};
  const def = (n, parent, x, y, z) => { J[n] = { parent, p: new THREE.Vector3(x, y, z) }; };
  const b = .96 * j, t = b - .96;
  def('bassin', null, 0, b, 0); def('dos', 'bassin', 0, 1.1 + t, -.01); def('torse', 'dos', 0, 1.27 + t, -.015); def('cou', 'torse', 0, 1.5 + t, -.01); def('tete', 'cou', 0, 1.6 + t, .01);
  for (const [s, c] of [['G', 1], ['D', -1]]) {
    const ex = .185 * e;
    def('bras' + s, 'torse', c * ex, 1.435 + t, -.01); def('avant' + s, 'bras' + s, c * (ex + .195), 1.215 + t, -.01); def('main' + s, 'avant' + s, c * (ex + .37), 1.02 + t, .01);
    def('cuisse' + s, 'bassin', c * .095, .93 * j, 0); def('tibia' + s, 'cuisse' + s, c * .11, .5 * j, .01); def('pied' + s, 'tibia' + s, c * .115, .085, -.02);
  }
  return J;
}

function volumes(J, m) {
  const k = m.muscle ?? 1, h = m.hanches ?? 1, L = [], P = n => J[n].p;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), cone = (os, a, ra, c, rb) => L.push({ os, a, ra, b: c, rb }), oeuf = (os, c, r) => L.push({ os, c, r });
  const t = P('bassin').y - .96, T = (x, y, z) => V(x, y + t, z), e = P('brasG').x / .185;
  // tronc
  oeuf('bassin', T(0, .965, 0), V(.142 * h, .105, .102)); oeuf('dos', T(0, 1.1, .005), V(.118 * (.6 + .4 * h), .12, .085)); oeuf('torse', T(0, 1.24, .002), V(.142 * e, .14, .098 * k)); oeuf('torse', T(0, 1.35, -.005), V(.172 * e, .115, .105 * k));
  cone('cou', T(0, 1.42, -.015), .062, T(0, 1.58, .005), .052);
  // tête
  oeuf('tete', T(0, 1.705, .008), V(.079, .101, .097)); oeuf('tete', T(0, 1.655, .038), V(.056, .068, .06)); oeuf('tete', T(0, 1.688, .1), V(.012, .024, .014));
  for (const [s, c] of [['G', 1], ['D', -1]]) {
    // torse : pectoraux, dorsaux, trapèzes
    oeuf('torse', T(c * .074 * e, 1.335, .073), V(.078, .058, .042 * (m.poitrine ?? k))); oeuf('torse', T(c * .112 * e, 1.24, -.035), V(.055, .13, .062 * k)); cone('torse', T(c * .04, 1.5, -.03), .035, T(c * .15 * e, 1.44, -.02), .042);
    oeuf('dos', T(c * .034, 1.12, .072), V(.03, .09, .02)); oeuf('bassin', T(c * .065 * h, .925, -.05), V(.078, .085, .07));
    // bras
    const B = P('bras' + s), A = P('avant' + s), M = P('main' + s), l = (a, b, u, dz = 0) => a.clone().lerp(b, u).add(V(0, 0, dz));
    oeuf('bras' + s, B.clone().add(V(c * .012, -.012, 0)), V(.064, .072, .064).multiplyScalar(k)); cone('bras' + s, l(B, A, .1), .046 * k, l(B, A, .98), .035);
    cone('bras' + s, l(B, A, .35, .018), .037 * k, l(B, A, .62, .018), .034 * k); cone('bras' + s, l(B, A, .3, -.02), .035 * k, l(B, A, .6, -.018), .033 * k);
    cone('avant' + s, l(A, M, .02), .036, l(A, M, .3), .041 * k); cone('avant' + s, l(A, M, .3), .041 * k, l(A, M, 1), .024);
    const d = M.clone().sub(A).normalize(), pa = M.clone().addScaledVector(d, .05); cone('main' + s, M, .024, pa, .032);
    for (let f = 0; f < 4; f++) { const z = (f - 1.5) * .017, a = pa.clone().add(V(0, 0, z)).addScaledVector(d, .02), q = a.clone().addScaledVector(d, .068 - Math.abs(f - 1.3) * .009).add(V(-c * .012, -.004, 0)); cone('main' + s, a, .0105, q, .008); }
    cone('main' + s, M.clone().add(V(0, 0, .02)).addScaledVector(d, .02), .012, pa.clone().add(V(-c * .012, 0, .052)), .009);
    // jambes
    const C = P('cuisse' + s), G = P('tibia' + s), F = P('pied' + s);
    cone('cuisse' + s, l(C, G, .03), .088 * (.5 + .5 * h) * Math.sqrt(k), l(C, G, .95), .05); cone('cuisse' + s, l(C, G, .25, .028), .06 * k, l(C, G, .7, .024), .046 * k); oeuf('tibia' + s, G.clone().add(V(0, .01, .018)), V(.047, .055, .045));
    cone('tibia' + s, l(G, F, .05), .046, l(G, F, .95), .031); cone('tibia' + s, l(G, F, .18, -.026), .043 * k, l(G, F, .45, -.018), .035);
    oeuf('pied' + s, F.clone().add(V(0, -.035, -.02)), V(.036, .05, .042)); cone('pied' + s, V(F.x, .04, F.z + .01), .036, V(F.x + c * .012, .028, F.z + .16), .027); oeuf('pied' + s, V(F.x + c * .005, .012, F.z + .07), V(.042, .013, .125));
  }
  return L;
}

const _p = new THREE.Vector3(), _q = new THREE.Vector3();
function dist(o, x, y, z) {
  if (o.c) { const a = (x - o.c.x) / o.r.x, b = (y - o.c.y) / o.r.y, c = (z - o.c.z) / o.r.z, k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.hypot(a / o.r.x, b / o.r.y, c / o.r.z); return k1 < 1e-9 ? -Math.min(o.r.x, o.r.y, o.r.z) : k0 * (k0 - 1) / k1; }
  _p.subVectors(o.b, o.a); _q.set(x - o.a.x, y - o.a.y, z - o.a.z); const t = Math.min(1, Math.max(0, _q.dot(_p) / _p.lengthSq()));
  return Math.hypot(_q.x - _p.x * t, _q.y - _p.y * t, _q.z - _p.z * t) - (o.ra + (o.rb - o.ra) * t);
}

// Fusion lisse puis maillage par « surface nets ».
function peau(L, os, pas) {
  const min = new THREE.Vector3(-.78, -.03, -.2), n = [Math.ceil(1.56 / pas), Math.ceil(1.95 / pas), Math.ceil(.46 / pas)], [X, Y, Z] = n, ch = new Float32Array(X * Y * Z).fill(1), K = .022;
  const id = (i, j, k) => (k * Y + j) * X + i, mel = (a, b) => { const h = Math.max(K - Math.abs(a - b), 0) / K; return Math.min(a, b) - h * h * K * .25; };
  for (const o of L) {
    const r = .06, lo = o.c ? o.c.clone().sub(o.r) : o.a.clone().min(o.b).subScalar(Math.max(o.ra, o.rb)), hi = o.c ? o.c.clone().add(o.r) : o.a.clone().max(o.b).addScalar(Math.max(o.ra, o.rb));
    const a = ['x', 'y', 'z'].map(c => Math.max(0, Math.floor((lo[c] - r - min[c]) / pas))), b = ['x', 'y', 'z'].map((c, i) => Math.min(n[i] - 1, Math.ceil((hi[c] + r - min[c]) / pas)));
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) { const q = id(i, j, k); ch[q] = mel(ch[q], dist(o, min.x + i * pas, min.y + j * pas, min.z + k * pas)); }
  }
  const pos = [], ind = new Int32Array(X * Y * Z).fill(-1), tri = [];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0;
    const v = d => ch[id(i + (d & 1), j + (d >> 1 & 1), k + (d >> 2))];
    for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { if (a & e) continue; const va = v(a), vb = v(a | e); if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); sx += (a & 1) + (e === 1 ? t : 0); sy += (a >> 1 & 1) + (e === 2 ? t : 0); sz += (a >> 2) + (e === 4 ? t : 0); c++; }
    if (c) { ind[id(i, j, k)] = pos.length / 3; pos.push(min.x + (i + sx / c) * pas, min.y + (j + sy / c) * pas, min.z + (k + sz / c) * pas); }
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const a = ch[id(i, j, k)] < 0;
    const face = (b, q) => { if (a === b) return; const [r, s, t, u] = q.map(p => ind[id(...p)]); a ? tri.push(r, s, t, r, t, u) : tri.push(r, t, s, r, u, t); };
    face(ch[id(i + 1, j, k)] < 0, [[i, j - 1, k - 1], [i, j, k - 1], [i, j, k], [i, j - 1, k]]);
    face(ch[id(i, j + 1, k)] < 0, [[i - 1, j, k - 1], [i - 1, j, k], [i, j, k], [i, j, k - 1]]);
    face(ch[id(i, j, k + 1)] < 0, [[i - 1, j - 1, k], [i, j - 1, k], [i, j, k], [i - 1, j, k]]);
  }
  // normales : gradient du champ ; poids : proximité des os
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  const champ = (x, y, z) => { const a = Math.min(X - 2, Math.max(0, (x - min.x) / pas)), b = Math.min(Y - 2, Math.max(0, (y - min.y) / pas)), c = Math.min(Z - 2, Math.max(0, (z - min.z) / pas)), i = a | 0, j = b | 0, k = c | 0, u = a - i, v = b - j, w = c - k, l = (p, q, t) => p + (q - p) * t; return l(l(l(ch[id(i, j, k)], ch[id(i + 1, j, k)], u), l(ch[id(i, j + 1, k)], ch[id(i + 1, j + 1, k)], u), v), l(l(ch[id(i, j, k + 1)], ch[id(i + 1, j, k + 1)], u), l(ch[id(i, j + 1, k + 1)], ch[id(i + 1, j + 1, k + 1)], u), v), w); };
  for (let q = 0; q < nv; q++) {
    const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2], e = pas * .8, gx = champ(x + e, y, z) - champ(x - e, y, z), gy = champ(x, y + e, z) - champ(x, y - e, z), gz = champ(x, y, z + e) - champ(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1;
    nor.set([gx / l, gy / l, gz / l], q * 3);
    const w = new Map(); for (const o of L) { const d = dist(o, x, y, z); if (d < .09) w.set(o.os, Math.max(w.get(o.os) ?? 0, Math.exp(-Math.max(d, -.01) * 62))); }
    const t = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = t.reduce((a, b) => a + b[1], 0) || 1; t.forEach(([o, v], i) => { si[q * 4 + i] = os.indexOf(o); sw[q * 4 + i] = v / s; }); if (!t.length) sw[q * 4] = 1;
  }
  const g = new THREE.BufferGeometry(), P = new Float32Array(pos);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('repos', new THREE.BufferAttribute(P.slice(), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(tri);
  return g;
}

// modele : un corps déjà fabriqué pour la même fiche, dont on partage la peau et le costume.
export function creerCorps(heros, pas = .0135, modele = null) {
  const m = heros.morphologie ?? {}, J = squelette(m), noms = Object.keys(J), os = {};
  for (const n of noms) { const b = os[n] = new THREE.Bone(), pa = J[n].parent; b.name = n; b.position.copy(J[n].p); if (pa) { b.position.sub(J[pa].p); os[pa].add(b); } }
  const mat = modele?.maille.material ?? new THREE.MeshPhysicalMaterial({ roughness: .55, clearcoat: heros.costume.vernis ?? .15, clearcoatRoughness: .4, sheen: .4, sheenRoughness: .5, sheenColor: new THREE.Color('#ffffff') });
  if (!modele) mat.customProgramCacheKey = () => 'heros-' + heros.id;      // un shader par costume
  if (!modele) mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, commun);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 repos; varying vec3 vR; varying vec3 vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = repos; vRN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR, vRN; uniform sampler2D uBruit; uniform float uTemps; float gRug, gMet; vec3 gLueur;
vec3 teinte(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
float trait(float d, float l){ float w = fwidth(d) + .0004; return 1. - smoothstep(l - w, l + w, abs(d)); }
float zone(float d){ float w = fwidth(d) + .0004; return smoothstep(-w, w, d); }
void costume(vec3 p, vec3 n, inout vec3 c, inout float rug, inout float met, inout vec3 lueur) {
${heros.costume.glsl}
}`).replace('#include <map_fragment>', `vec3 coul = vec3(.5); gRug = .55; gMet = 0.; gLueur = vec3(0.); costume(vR, normalize(vRN), coul, gRug, gMet, gLueur);
  vec2 q = vec2(vR.x + vR.z, vR.y) * 420.; float net = 1. - smoothstep(.3, 1.2, fwidth(q.x) + fwidth(q.y)); coul *= 1. - .16 * net * (sin(q.x) * sin(q.y) * .5 + .5); diffuseColor.rgb = coul;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMet;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gLueur;');
  };
  const maille = new THREE.SkinnedMesh(modele?.maille.geometry ?? peau(volumes(J, m), noms, pas), mat); maille.castShadow = maille.receiveShadow = true; maille.frustumCulled = false;
  const racine = new THREE.Group(); racine.add(os.bassin, maille); racine.updateMatrixWorld(true);
  maille.bind(new THREE.Skeleton(noms.map(n => os[n])));
  return { racine, os, J, maille, hauteurBassin: J.bassin.p.y };
}
