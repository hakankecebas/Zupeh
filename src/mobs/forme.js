// Assemble les pièces d'un petit ennemi en une seule maille, dessinée en plusieurs exemplaires d'un coup.
import * as THREE from 'three';

// L : [géométrie, couleur, { phase, pas, lueur }]. pas : balancement de la pièce, nul à la hanche (hauteur `hanche`) et entier au sol.
export function assembler(L) {
  const P = [], N = [], C = [], A = [], c = new THREE.Color();
  for (const [g0, couleur, { phase = 0, pas = 0, hanche = 1, lueur = 0 } = {}] of L) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal; c.set(couleur);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); A.push(phase, pas * Math.max(0, 1 - p.getY(i) / hanche), lueur); }
  }
  const g = new THREE.BufferGeometry(); for (const [nom, t] of [['position', P], ['normal', N], ['color', C], ['aPas', A]]) g.setAttribute(nom, new THREE.Float32BufferAttribute(t, 3)); return g;
}

export function matiere() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .15 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPas; attribute float aPhase; varying float vLueur;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vLueur = aPas.z; float w = aPhase + aPas.x; transformed.z += sin(w) * aPas.y; transformed.y += max(0., cos(w)) * aPas.y * .6;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLueur;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vLueur;');
  };
  m.customProgramCacheKey = () => 'mobs'; return m;
}

const S = (r, x, y, z, k = [1, 1, 1], n = 14) => new THREE.SphereGeometry(r, n, Math.ceil(n * .7)).scale(...k).translate(x, y, z);
// Tige entre deux points.
export function tige(a, b, r, r2 = r, n = 8) { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); return new THREE.CylinderGeometry(r2, r, l, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
// Deux yeux fâchés, tournés vers l'avant (z).
export function yeux(y, z, e, r, iris = '#15151a') {
  const L = []; for (const c of [1, -1]) { L.push([S(r, c * e, y, z, [1, 1.1, .6]), '#f6f3ea', { lueur: .35 }], [S(r * .5, c * e * .86, y - r * .1, z + r * .48, [1, 1, .5], 10), iris], [new THREE.BoxGeometry(r * 2.3, r * .5, r * .5).rotateZ(c * .42).translate(c * e, y + r * .95, z + r * .35), '#15151a']); } return L;
}
export { S as boule };
