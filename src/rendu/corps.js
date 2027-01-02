// Corps du héros : une anatomie décrite par des volumes, fondue en une seule peau puis rattachée à un squelette.
// Chaque fiche de héros fournit sa morphologie et un petit shader de costume (couleur, rugosité, métal, lueur et relief).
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
  const V = (x, y, z) => new THREE.Vector3(x, y, z), cone = (os, a, ra, c, rb, k) => L.push({ os, a, ra, b: c, rb, k }), oeuf = (os, c, r, k) => L.push({ os, c, r, k }), creux = (os, c, r, k) => L.push({ os, c, r, k, creux: true });
  const t = P('bassin').y - .96, T = (x, y, z) => V(x, y + t, z), e = P('brasG').x / .185;
  // tronc
  oeuf('bassin', T(0, .965, 0), V(.142 * h, .105, .102)); oeuf('dos', T(0, 1.1, .005), V(.118 * (.6 + .4 * h), .12, .085)); oeuf('torse', T(0, 1.24, .002), V(.142 * e, .14, .098 * k)); oeuf('torse', T(0, 1.35, -.005), V(.172 * e, .115, .105 * k));
  cone('cou', T(0, 1.42, -.015), .062, T(0, 1.58, .005), .052);
  // tête
  if (m.fin) visage({ T, V, cone, oeuf, creux });
  else { oeuf('tete', T(0, 1.705, .008), V(.079, .101, .097)); oeuf('tete', T(0, 1.655, .038), V(.056, .068, .06)); oeuf('tete', T(0, 1.688, .1), V(.012, .024, .014)); }
  for (const [s, c] of [['G', 1], ['D', -1]]) {
    // torse : pectoraux, dorsaux, trapèzes
    oeuf('torse', T(c * .074 * e, 1.335, .073), V(.078, .058, .042 * (m.poitrine ?? k))); oeuf('torse', T(c * .112 * e, 1.24, -.035), V(.055, .13, .062 * k)); cone('torse', T(c * .04, 1.5, -.03), .035, T(c * .15 * e, 1.44, -.02), .042);
    oeuf('dos', T(c * .034, 1.12, .072), V(.03, .09, .02)); oeuf('bassin', T(c * .065 * h, .925, -.05), V(.078, .085, .07));
    // bras
    const B = P('bras' + s), A = P('avant' + s), M = P('main' + s), l = (a, b, u, dz = 0) => a.clone().lerp(b, u).add(V(0, 0, dz));
    oeuf('bras' + s, B.clone().add(V(c * .012, -.012, 0)), V(.064, .072, .064).multiplyScalar(k)); cone('bras' + s, l(B, A, .1), .046 * k, l(B, A, .98), .035);
    cone('bras' + s, l(B, A, .35, .018), .037 * k, l(B, A, .62, .018), .034 * k); cone('bras' + s, l(B, A, .3, -.02), .035 * k, l(B, A, .6, -.018), .033 * k);
    cone('avant' + s, l(A, M, .02), .036, l(A, M, .3), .041 * k); cone('avant' + s, l(A, M, .3), .041 * k, l(A, M, 1), .024);
    if (m.fin) main({ V, cone, oeuf }, 'main' + s, M, M.clone().sub(A).normalize(), c);
    else {
      const d = M.clone().sub(A).normalize(), pa = M.clone().addScaledVector(d, .05); cone('main' + s, M, .024, pa, .032);
      for (let f = 0; f < 4; f++) { const z = (f - 1.5) * .017, a = pa.clone().add(V(0, 0, z)).addScaledVector(d, .02), q = a.clone().addScaledVector(d, .068 - Math.abs(f - 1.3) * .009).add(V(-c * .012, -.004, 0)); cone('main' + s, a, .0105, q, .008); }
      cone('main' + s, M.clone().add(V(0, 0, .02)).addScaledVector(d, .02), .012, pa.clone().add(V(-c * .012, 0, .052)), .009);
    }
    // jambes
    const C = P('cuisse' + s), G = P('tibia' + s), F = P('pied' + s);
    cone('cuisse' + s, l(C, G, .03), .088 * (.5 + .5 * h) * Math.sqrt(k), l(C, G, .95), .05); cone('cuisse' + s, l(C, G, .25, .028), .06 * k, l(C, G, .7, .024), .046 * k); oeuf('tibia' + s, G.clone().add(V(0, .01, .018)), V(.047, .055, .045));
    cone('tibia' + s, l(G, F, .05), .046, l(G, F, .95), .031); cone('tibia' + s, l(G, F, .18, -.026), .043 * k, l(G, F, .45, -.018), .035);
    oeuf('pied' + s, F.clone().add(V(0, -.035, -.02)), V(.036, .05, .042)); cone('pied' + s, V(F.x, .04, F.z + .01), .036, V(F.x + c * .012, .028, F.z + .16), .027); oeuf('pied' + s, V(F.x + c * .005, .012, F.z + .07), V(.042, .013, .125));
  }
  m.volumes?.({ J, V, T, cone, oeuf, creux });      // ce que la fiche ajoute : bottes, blouson, manches…
  return L;
}

// Tête détaillée : crâne, mâchoire, arcades, orbites, nez et lèvres.
function visage({ T, V, cone, oeuf, creux }) {
  oeuf('tete', T(0, 1.737, -.01), V(.0775, .083, .096)); oeuf('tete', T(0, 1.69, .02), V(.0655, .088, .077)); oeuf('tete', T(0, 1.634, .03), V(.05, .036, .054)); oeuf('tete', T(0, 1.609, .07), V(.023, .016, .017), .016);
  for (const c of [1, -1]) {
    oeuf('tete', T(c * .043, 1.686, .066), V(.02, .016, .018), .03); cone('tete', T(c * .062, 1.65, -.005), .012, T(c * .03, 1.612, .055), .013, .03);
    cone('tete', T(c * .01, 1.7435, .094), .0095, T(c * .05, 1.745, .07), .0095, .016); creux('tete', T(c * .0335, 1.7215, .103), V(.021, .0115, .017), .012);
    oeuf('tete', T(c * .0112, 1.686, .1065), V(.0085, .0075, .0115), .007); oeuf('tete', T(c * .0785, 1.697, -.006), V(.008, .03, .0185), .008); creux('tete', T(c * .087, 1.7, .0), V(.006, .016, .009), .006);
  }
  cone('tete', T(0, 1.738, .093), .0068, T(0, 1.6935, .1155), .0105, .012);
  creux('tete', T(0, 1.6515, .112), V(.026, .003, .012), .006); oeuf('tete', T(0, 1.6575, .0925), V(.022, .006, .0125), .01); oeuf('tete', T(0, 1.6445, .091), V(.019, .0068, .0125), .01);
}

// Main à cinq doigts légèrement fléchis. d : direction de l'avant-bras, c : côté.
function main({ V, cone, oeuf }, os, M, d, c) {
  const paume = V(d.y * c, -d.x * c, 0).normalize(); if (paume.x * c > 0) paume.negate();      // vers la cuisse
  const P = (u, z, w = 0) => M.clone().addScaledVector(d, u).addScaledVector(paume, w).add(V(0, 0, z));
  cone(os, P(-.01, 0), .0235, P(.02, .001), .0245, .015); cone(os, P(.025, -.016), .0165, P(.07, -.024), .0145, .014); cone(os, P(.025, .014), .0175, P(.074, .022), .0145, .014); cone(os, P(.03, 0), .0175, P(.074, 0), .0145, .014);
  const L = [.064, .074, .07, .056], z = [.029, .0105, -.0085, -.027];
  for (let f = 0; f < 4; f++) { const a = P(.078, z[f]), b = P(.078 + L[f] * .52, z[f] * 1.08, .005), e = P(.078 + L[f], z[f] * 1.04, .02); cone(os, a, .0098, b, .0089, .006); cone(os, b, .0089, e, .0072, .004); }
  cone(os, P(.018, .022, .006), .0135, P(.05, .045, .014), .0115, .012); cone(os, P(.05, .045, .014), .0112, P(.082, .05, .021), .0085, .005);
}

const _p = new THREE.Vector3(), _q = new THREE.Vector3();
function dist(o, x, y, z) {
  if (o.c) { const a = (x - o.c.x) / o.r.x, b = (y - o.c.y) / o.r.y, c = (z - o.c.z) / o.r.z, k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.hypot(a / o.r.x, b / o.r.y, c / o.r.z); return k1 < 1e-9 ? -Math.min(o.r.x, o.r.y, o.r.z) : k0 * (k0 - 1) / k1; }
  _p.subVectors(o.b, o.a); _q.set(x - o.a.x, y - o.a.y, z - o.a.z); const t = Math.min(1, Math.max(0, _q.dot(_p) / _p.lengthSq()));
  return Math.hypot(_q.x - _p.x * t, _q.y - _p.y * t, _q.z - _p.z * t) - (o.ra + (o.rb - o.ra) * t);
}

const LISSE = .022, mel = (a, b, K) => { const h = Math.max(K - Math.abs(a - b), 0) / K; return Math.min(a, b) - h * h * K * .25; };
const ajouter = (v, o, x, y, z) => o.creux ? -mel(-v, dist(o, x, y, z), o.k ?? LISSE) : mel(v, dist(o, x, y, z), o.k ?? LISSE);

// Fusion lisse puis maillage par « surface nets ». Chaque sommet est ensuite ramené sur la vraie surface.
// boite : [min, max] pour ne mailler qu'une partie du corps, plus finement.
function peau(L, os, pas, boite = null, jette = null) {
  const min = boite ? boite[0].clone() : new THREE.Vector3(-.78, -.03, -.24), max = boite ? boite[1] : new THREE.Vector3(.78, 1.92, .28), n = ['x', 'y', 'z'].map(c => Math.ceil((max[c] - min[c]) / pas)), [X, Y, Z] = n, ch = new Float32Array(X * Y * Z).fill(1);
  const id = (i, j, k) => (k * Y + j) * X + i;
  for (const o of L) {
    const r = .06, lo = o.c ? o.c.clone().sub(o.r) : o.a.clone().min(o.b).subScalar(Math.max(o.ra, o.rb)), hi = o.c ? o.c.clone().add(o.r) : o.a.clone().max(o.b).addScalar(Math.max(o.ra, o.rb));
    const a = ['x', 'y', 'z'].map(c => Math.max(0, Math.floor((lo[c] - r - min[c]) / pas))), b = ['x', 'y', 'z'].map((c, i) => Math.min(n[i] - 1, Math.ceil((hi[c] + r - min[c]) / pas)));
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) { const q = id(i, j, k); ch[q] = ajouter(ch[q], o, min.x + i * pas, min.y + j * pas, min.z + k * pas); }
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
  // projection, normales exactes, puis poids selon la proximité des os
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), e = .0015, rang = new Map(os.map((o, i) => [o, i]));
  for (let q = 0; q < nv; q++) {
    let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2]; const pres = [], w = new Map();
    for (const o of L) { const d = dist(o, x, y, z); if (d > .09) continue; pres.push(o); if (!o.creux) w.set(o.os, Math.max(w.get(o.os) ?? 0, Math.exp(-Math.max(d, -.01) * 62))); }
    const champ = (x, y, z) => { let v = 1; for (const o of pres) v = ajouter(v, o, x, y, z); return v; }; let gx, gy, gz, l;
    for (let it = 0; it < 2; it++) { const v = champ(x, y, z); gx = champ(x + e, y, z) - v; gy = champ(x, y + e, z) - v; gz = champ(x, y, z + e) - v; l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (it) break; const m = Math.max(-pas, Math.min(pas, v / Math.max(.3, l / e))); x -= gx * m; y -= gy * m; z -= gz * m; }
    pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z; nor[q * 3] = gx; nor[q * 3 + 1] = gy; nor[q * 3 + 2] = gz;
    const t = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = t.reduce((a, b) => a + b[1], 0) || 1; t.forEach(([o, v], i) => { si[q * 4 + i] = rang.get(o); sw[q * 4 + i] = v / s; }); if (!t.length) sw[q * 4] = 1;
  }
  return { pos, nor, si, sw, tri: jette ? tri.filter((_, i) => { const t = i - i % 3; return ![0, 1, 2].every(a => jette(pos, tri[t + a] * 3)); }) : tri };
}

// Le corps, et pour les fiches `fin`, tête et mains maillées deux fois plus finement puis recousues à la même peau.
function mailler(L, J, os, pas, fin) {
  const M = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  if (!fin) M.push(peau(L, os, pas));
  else {
    const t = J.tete.p.y - 1.6, mains = ['mainG', 'mainD'], detail = new Set(['tete', ...mains]); M.push(peau(L.filter(o => !detail.has(o.os)), os, pas));
    M.push(peau(L.filter(o => o.os === 'tete' || o.os === 'cou'), os, pas * .54, [V(-.1, 1.485 + t, -.125), V(.1, 1.84 + t, .145)], (p, i) => p[i + 1] < 1.5 + t));
    for (const m of mains) { const c = J[m].p, s = Math.sign(c.x); M.push(peau(L.filter(o => o.os === m || (o.os === 'avant' + m.at(-1))), os, pas * .48, [V(Math.min(c.x - s * .03, c.x + s * .15), c.y - .17, c.z - .06), V(Math.max(c.x - s * .03, c.x + s * .15), c.y + .03, c.z + .085)])); }
  }
  const nb = M.reduce((s, m) => s + m.pos.length / 3, 0), P = new Float32Array(nb * 3), nor = new Float32Array(nb * 3), si = new Uint16Array(nb * 4), sw = new Float32Array(nb * 4), tri = new Uint32Array(M.reduce((s, m) => s + m.tri.length, 0)); let k = 0, q = 0;
  for (const m of M) { P.set(m.pos, k * 3); nor.set(m.nor, k * 3); si.set(m.si, k * 4); sw.set(m.sw, k * 4); for (const i of m.tri) tri[q++] = i + k; k += m.pos.length / 3; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('repos', new THREE.BufferAttribute(P.slice(), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(tri, 1));
  return g;
}

// modele : un corps déjà fabriqué pour la même fiche, dont on partage la peau et le costume.
export function creerCorps(heros, pas = .0135, modele = null) {
  const m = heros.morphologie ?? {}, J = squelette(m), noms = Object.keys(J), os = {};
  for (const n of noms) { const b = os[n] = new THREE.Bone(), pa = J[n].parent; b.name = n; b.position.copy(J[n].p); if (pa) { b.position.sub(J[pa].p); os[pa].add(b); } }
  const mat = modele?.maille.material ?? new THREE.MeshPhysicalMaterial({ roughness: .55, clearcoat: heros.costume.vernis ?? .15, clearcoatRoughness: .4, sheen: .4, sheenRoughness: .5, sheenColor: new THREE.Color('#ffffff') });
  if (!modele) mat.customProgramCacheKey = () => 'heros-' + heros.id;      // un shader par costume
  if (!modele) mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, commun, heros.costume.uniformes);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 repos; varying vec3 vR; varying vec3 vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = repos; vRN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR, vRN; uniform sampler2D uBruit; uniform float uTemps; float gRug, gMet, relief; vec3 gLueur;
${heros.costume.declarations ?? ''}
vec3 teinte(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
float trait(float d, float l){ float w = fwidth(d) + .0004; return 1. - smoothstep(l - w, l + w, abs(d)); }
float zone(float d){ float w = fwidth(d) + .0004; return smoothstep(-w, w, d); }
void costume(vec3 p, vec3 n, inout vec3 c, inout float rug, inout float met, inout vec3 lueur) {
${heros.costume.glsl}
}`).replace('#include <map_fragment>', `vec3 coul = vec3(.5); gRug = .55; gMet = 0.; gLueur = vec3(0.); relief = 0.; costume(vR, normalize(vRN), coul, gRug, gMet, gLueur);
  vec2 q = vec2(vR.x + vR.z, vR.y) * 420.; float net = 1. - smoothstep(.3, 1.2, fwidth(q.x) + fwidth(q.y)); coul *= 1. - .16 * net * (sin(q.x) * sin(q.y) * .5 + .5); diffuseColor.rgb = coul;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMet;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gLueur;')
      // `relief` (en mètres, écrit par le costume) creuse ou gonfle la surface sous la lumière
      .replace('#include <normal_fragment_maps>', `{ vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1) * faceDirection; if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - sign(det) * (clamp(dFdx(relief), -length(a), length(a)) * .8 * r1 + clamp(dFdy(relief), -length(b), length(b)) * .8 * r2)); }`);
  };
  const maille = new THREE.SkinnedMesh(modele?.maille.geometry ?? mailler(volumes(J, m), J, noms, pas, m.fin), mat); maille.castShadow = maille.receiveShadow = true; maille.frustumCulled = false;
  const racine = new THREE.Group(); racine.add(os.bassin, maille); racine.updateMatrixWorld(true);
  maille.bind(new THREE.Skeleton(noms.map(n => os[n])));
  return { racine, os, J, maille, hauteurBassin: J.bassin.p.y };
}
