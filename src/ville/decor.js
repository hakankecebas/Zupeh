// Arbres, lampadaires et voitures garées : positions réelles (OSM), instanciés par tuile.
import * as THREE from 'three';
import { commun } from '../rendu/materiaux.js';

const melange = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

function fusion(parts) {   // parts : [{geo, coul, matiere}]
  const p = [], n = [], u = [], c = [], idx = [];
  for (const { geo, coul } of parts) {
    const k = p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, C = new THREE.Color(coul);
    for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); c.push(C.r, C.g, C.b); }
    if (geo.index) for (const i of geo.index.array) idx.push(k + i); else for (let i = 0; i < P.count; i++) idx.push(k + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  return g;
}

function feuilles(nb, taille, graine = 1) {
  const p = [], n = [], u = [], idx = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < nb; i++) {
    const y = 1 - (i + .5) / nb * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + graine, c = [Math.cos(a) * r * 2.1, 6.6 + y * 2.5, Math.sin(a) * r * 2.1];
    q.setFromEuler(e.set(melange(i, 1) * 6, melange(i, 2) * 6, melange(i, 3) * 6));
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(x * taille, z * taille, 0).applyQuaternion(q); const P = [c[0] + v.x, c[1] + v.y, c[2] + v.z]; p.push(...P); u.push((x + 1) / 2, (z + 1) / 2);
      v.set(P[0], (P[1] - 5.6) * 1.1, P[2]).normalize(); n.push(v.x, v.y, v.z);
    }
    const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx);
  return g;
}

export function geoVoiture() {
  const profil = (pts, l) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: true, bevelSize: .06, bevelThickness: .07, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -l / 2); return g.clone(); };
  const caisse = profil([[-2.05, .38], [2.0, .38], [2.08, .62], [1.98, .84], [1.05, .95], [-1.75, .98], [-2.05, .88]], 1.6);
  const vitre = profil([[-1.75, .95], [1.0, .93], [.35, 1.38], [-1.2, 1.4]], 1.36), pavillon = profil([[-1.12, 1.38], [.28, 1.38], [.2, 1.43], [-1.05, 1.44]], 1.24);
  const parts = [{ geo: caisse, coul: '#ffffff' }, { geo: vitre, coul: '#07090b' }, { geo: pavillon, coul: '#ffffff' }];
  for (const x of [-1.3, 1.3]) for (const z of [-.78, .78]) { parts.push({ geo: new THREE.CylinderGeometry(.33, .33, .2, 14).rotateX(Math.PI / 2).translate(x, .33, z), coul: '#0b0b0c' }); parts.push({ geo: new THREE.CylinderGeometry(.19, .19, .215, 10).rotateX(Math.PI / 2).translate(x, .33, z), coul: '#8a8d90' }); }
  for (const z of [-.6, .6]) { parts.push({ geo: new THREE.BoxGeometry(.06, .13, .34).translate(2.1, .69, z), coul: '#f4f1e4' }); parts.push({ geo: new THREE.BoxGeometry(.06, .13, .3).translate(-2.1, .77, z), coul: '#8c0d0d' }); }
  return fusion(parts);
}
export const TEINTES = ['#d9dadb', '#d9dadb', '#1a1c1f', '#1a1c1f', '#6f7478', '#6f7478', '#24344f', '#7a1717', '#3c4a40', '#b9ad96', '#1f4e79', '#a84b1e'];

export class Decor {
  constructor(D, feuillage, qualite, releves = []) {
    this.D = D; this.q = qualite;
    this.arbres = this.planter(releves); this.lampes = this.ranger(D.lampes); this.garees = this.garer();
    this.gTronc = fusion([{ geo: new THREE.CylinderGeometry(.13, .24, 5, 7).translate(0, 2.3, 0), coul: '#7d7362' }, { geo: new THREE.CylinderGeometry(.05, .11, 3, 5).rotateZ(.6).translate(-.8, 5.6, 0), coul: '#7d7362' }, { geo: new THREE.CylinderGeometry(.05, .11, 3, 5).rotateZ(-.55).rotateY(1).translate(.4, 5.7, -.6), coul: '#7d7362' }]);
    this.gFeuilles = feuilles(qualite.feuilles, 1.55); this.gLoin = feuilles(7, 2.5, 2);
    this.mBois = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
    this.mFeuilles = new THREE.MeshStandardMaterial({ map: feuillage, alphaTest: .45, side: THREE.DoubleSide, roughness: .85 });
    this.mFeuilles.onBeforeCompile = s => {
      s.uniforms.uTemps = commun.uTemps;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps;').replace('#include <begin_vertex>', `#include <begin_vertex>
  float ph = instanceMatrix[3][0] * .3 + instanceMatrix[3][2] * .2; transformed.x += sin(uTemps * 1.3 + ph + position.y) * .06; transformed.z += cos(uTemps * 1.1 + ph + position.x) * .05;`);
      // la normale reste tournée vers l'extérieur du houppier sur les deux faces
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    this.gLampe = fusion([{ geo: new THREE.CylinderGeometry(.05, .09, 6.6, 7).translate(0, 3.3, 0), coul: '#24282b' }, { geo: new THREE.CylinderGeometry(.13, .15, .7, 7).translate(0, .35, 0), coul: '#24282b' }, { geo: new THREE.CylinderGeometry(.035, .035, 1, 5).rotateZ(Math.PI / 2).translate(.45, 6.6, 0), coul: '#24282b' }, { geo: new THREE.BoxGeometry(.6, .1, .24).translate(.95, 6.56, 0), coul: '#24282b' }]);
    this.gGlobe = new THREE.SphereGeometry(.2, 8, 6).scale(1.4, .35, .6).translate(.95, 6.5, 0);
    this.mGlobe = new THREE.MeshBasicMaterial({ color: '#fff' });
    // halo de lumière au sol sous chaque lampadaire, la nuit
    this.gHalo = new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(.95, .09, 0);
    this.mHalo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uNuit: commun.uNuit }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float uNuit; void main(){ float d = max(0., 1. - length(v)); gl_FragColor = vec4(vec3(1., .72, .42) * d * d * .42 * uNuit, 1.); }' });
    this.gAuto = geoVoiture(); this.mAuto = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .35 });
  }

  ranger({ x, z }) {
    const D = this.D, m = new Map();
    for (let i = 0; i < x.length; i++) { const a = x[i] / D.q, b = z[i] / D.q, k = Math.floor((b - D.z0) / D.tuile) * 1000 + Math.floor((a - D.x0) / D.tuile); (m.get(k) ?? m.set(k, []).get(k)).push([a, b]); }
    return m;
  }

  // Arbres [x, z, hauteur]. Là où un relevé existe, ses vrais arbres remplacent ceux d'OpenStreetMap, de hauteur inconnue.
  planter(releves) {
    const D = this.D, m = this.ranger(D.arbres);
    for (const { x, z, cote, arbres } of releves) {
      if (!arbres) continue; const x0 = x - cote / 2, z0 = z - cote / 2;
      for (const [k, L] of m) m.set(k, L.filter(([a, b]) => a < x0 || b < z0 || a > x0 + cote || b > z0 + cote));
      for (let i = 0; i < arbres.length; i += 3) { const a = x0 + arbres[i] / 10, b = z0 + arbres[i + 1] / 10, k = Math.floor((b - D.z0) / D.tuile) * 1000 + Math.floor((a - D.x0) / D.tuile); (m.get(k) ?? m.set(k, []).get(k)).push([a, b, arbres[i + 2] / 10]); }
    }
    return m;
  }

  // Voitures le long des trottoirs des rues réelles (emplacements inventés).
  garer() {
    const D = this.D, L = D.lignes.trafic, m = new Map(); let o = 0;
    for (let r = 0; r < L.n.length; r++) {
      const w = L.l[r] / 20 - 1.02;
      if (L.l[r] <= 80) for (let k = o; k < o + L.n[r] - 1; k++) {
        const ax = L.x[k] / D.q, az = L.z[k] / D.q, bx = L.x[k + 1] / D.q, bz = L.z[k + 1] / D.q, l = Math.hypot(bx - ax, bz - az); if (l < 24) continue;
        const ux = (bx - ax) / l, uz = (bz - az) / l;
        for (let s = 10; s < l - 10; s += 5.4) for (const c of [-1, 1]) {
          const h = melange(ax + s * 3.1 + c, az); if (h > .42) continue;
          const x = ax + ux * s - uz * w * c, z = az + uz * s + ux * w * c;
          if (D.distance(x, z, 3) > -3 || D.distance(x, z, 1) > 0) continue;
          const t = Math.floor((z - D.z0) / D.tuile) * 1000 + Math.floor((x - D.x0) / D.tuile); (m.get(t) ?? m.set(t, []).get(t)).push([x, z, Math.atan2(uz, ux) + (c > 0 ? 0 : Math.PI), h]);
        }
      }
      o += L.n[r];
    }
    return m;
  }

  // Volumes de collision du mobilier, ajoutés au maillage physique de la tuile.
  collisions(cle, p, idx) {
    const pilier = (x, z, r, h) => {
      const y = this.D.sol(x, z), k = p.length / 3;
      for (const [a, b] of [[-r, -r], [r, -r], [r, r], [-r, r]]) p.push(x + a, y - .5, z + b, x + a, y + h, z + b);
      for (let i = 0; i < 4; i++) { const a = k + i * 2, b = k + (i + 1) % 4 * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    };
    for (const [x, z, h = 9] of this.arbres.get(cle) ?? []) pilier(x, z, .022 * h, h / 2);
    for (const [x, z] of this.lampes.get(cle) ?? []) pilier(x, z, .07, 6.5);
    for (const [x, z, a] of this.garees.get(cle) ?? []) {
      const y = this.D.sol(x, z), c = Math.cos(a), s = Math.sin(a), k = p.length / 3, C = [[-2.1, -.85, .95], [2.1, -.85, .9], [2.1, .85, .9], [-2.1, .85, .95], [-1.5, -.68, 1.43], [.35, -.68, 1.43], [.35, .68, 1.43], [-1.5, .68, 1.43]];
      for (const [u, v, h] of C) p.push(x + u * c - v * s, y - .2, z + u * s + v * c, x + u * c - v * s, y + h, z + u * s + v * c);
      const v = (i, h) => k + i * 2 + h;
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(v(i, 0), v(i, 1), v(j, 0), v(j, 0), v(i, 1), v(j, 1), v(i, 1), v(i + 4, 1), v(j, 1), v(j, 1), v(i + 4, 1), v(j + 4, 1)); }
      idx.push(v(4, 1), v(5, 1), v(6, 1), v(4, 1), v(6, 1), v(7, 1));
    }
  }

  // niveau 2 : près (complet), 1 : loin (houppiers simplifiés)
  tuile(cle, niveau) {
    const g = new THREE.Group(), D = this.D, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    const inst = (geo, mat, L, f, ombre = true) => {
      if (!L?.length) return; const m = new THREE.InstancedMesh(geo, mat, L.length);
      L.forEach((e, i) => f(m, e, i)); m.computeBoundingSphere(); m.castShadow = ombre; m.receiveShadow = true; g.add(m);
    };
    const arbre = (m, [x, z, haut], i) => { const h = melange(x, z), h2 = melange(z, x), s = haut ? haut / 9.6 : .72 + h * .65; M.compose(V.set(x, D.sol(x, z) - .1, z), Q.setFromAxisAngle(Y, h2 * 6.28), S.set(s * (.85 + h2 * .3), s, s * (.85 + h2 * .3))); m.setMatrixAt(i, M); if (m.material === this.mFeuilles) m.setColorAt(i, C.setRGB(.75 + h2 * .5, .85 + h * .3, .7 + h2 * .25)); };
    const A = this.arbres.get(cle);
    if (niveau === 2) {
      inst(this.gTronc, this.mBois, A, arbre); inst(this.gFeuilles, this.mFeuilles, A, arbre);
      const lampe = (m, [x, z], i) => { M.compose(V.set(x, D.sol(x, z), z), Q.setFromAxisAngle(Y, melange(x, z) * 6.28), S.set(1, 1, 1)); m.setMatrixAt(i, M); };
      inst(this.gLampe, this.mBois, this.lampes.get(cle), lampe); inst(this.gGlobe, this.mGlobe, this.lampes.get(cle), lampe, false); inst(this.gHalo, this.mHalo, this.lampes.get(cle), lampe, false);
      inst(this.gAuto, this.mAuto, this.garees.get(cle), (m, [x, z, a, h], i) => { M.compose(V.set(x, D.sol(x, z), z), Q.setFromAxisAngle(Y, -a), S.set(1, .95 + h * .3, 1)); m.setMatrixAt(i, M); m.setColorAt(i, C.set(TEINTES[h * 997 % TEINTES.length | 0])); });
    } else inst(this.gLoin, this.mFeuilles, A, arbre, false);
    return g;
  }
}
