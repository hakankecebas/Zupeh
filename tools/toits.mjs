// Calcule les toits (squelette droit CGAL) : lit un JSON de polygones, écrit les maillages.
// Usage : node tools/toits.mjs entree.json sortie.json   (npm i straight-skeleton)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
// La bibliothèque est compilée pour le web : on lui présente un environnement de navigateur.
Object.assign(globalThis, { self: globalThis, window: globalThis });
const req = createRequire(process.env.TOITS_MODULES ? process.env.TOITS_MODULES + '/x.js' : import.meta.url);
const lib = await import(pathToFileURL(req.resolve('straight-skeleton')));
const SkeletonBuilder = lib.SkeletonBuilder ?? lib.default.SkeletonBuilder;
await SkeletonBuilder.init();

const [, , src, dst] = process.argv;
const polys = JSON.parse(fs.readFileSync(src));
let ko = 0;
const out = polys.map(({ rings, gable }) => {
  // rings : anneaux ouverts, extérieur anti-horaire, trous horaires. gable : arêtes à pignon (mur mitoyen).
  try {
    const r = SkeletonBuilder.buildFromPolygon(rings.map(a => [...a, a[0]]));
    if (!r || !r.polygons.length) { ko++; return null; }
    const V = r.vertices.map(v => [v[0] ?? v.x, v[1] ?? v.y, v[2] ?? v.time]);
    const key = (x, y) => Math.round(x * 50) + ',' + Math.round(y * 50);
    const edges = new Map();
    let n = 0;
    for (const a of rings) for (let i = 0; i < a.length; i++) {
      const b = a[(i + 1) % a.length];
      if (gable[n++]) edges.set(key(...a[i]) + '|' + key(...b), 1);
    }
    // Pignon : sur un mur mitoyen, le faîtage va jusqu'au mur au lieu de redescendre en croupe.
    for (const f of r.polygons) {
      if (f.length !== 3) continue;
      const base = f.filter(i => V[i][2] < 1e-6), top = f.filter(i => V[i][2] >= 1e-6);
      if (base.length !== 2) continue;
      const [a, b] = base, k1 = key(V[a][0], V[a][1]), k2 = key(V[b][0], V[b][1]);
      if (!edges.has(k1 + '|' + k2) && !edges.has(k2 + '|' + k1)) continue;
      const p = V[top[0]], dx = V[b][0] - V[a][0], dy = V[b][1] - V[a][1];
      const t = Math.min(.8, Math.max(.2, ((p[0] - V[a][0]) * dx + (p[1] - V[a][1]) * dy) / (dx * dx + dy * dy)));
      p[0] = V[a][0] + dx * t; p[1] = V[a][1] + dy * t;
    }
    return { v: V, f: r.polygons };
  } catch { ko++; return null; }
});
fs.writeFileSync(dst, JSON.stringify(out));
console.log('toits', polys.length, 'échecs', ko);
