// Fond plusieurs pièces colorées en une seule géométrie. lueur : part de lumière propre, la nuit.
import * as THREE from 'three';

export function fusion(parts) {   // parts : [{geo, coul, lueur}]
  const p = [], n = [], u = [], c = [], e = [], idx = [];
  for (const { geo, coul, lueur = 0 } of parts) {
    const k = p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, C = new THREE.Color(coul);
    for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); c.push(C.r, C.g, C.b); e.push(lueur); }
    if (geo.index) for (const i of geo.index.array) idx.push(k + i); else for (let i = 0; i < P.count; i++) idx.push(k + i);
  }
  const g = new THREE.BufferGeometry();
  for (const [nom, t, l] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3], ['lueur', e, 1]]) g.setAttribute(nom, new THREE.Float32BufferAttribute(t, l)); g.setIndex(idx);
  return g;
}
