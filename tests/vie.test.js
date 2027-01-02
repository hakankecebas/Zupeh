// Les passants restent sur les trottoirs et traversent là où il faut : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Donnees } from '../src/ville/donnees.js';
import { Collisions } from '../src/moteur/collisions.js';
import { Trottoirs } from '../src/vie/trottoirs.js';

const bin = fs.readFileSync(new URL('../src/villes/lyon/ville.bin', import.meta.url));
globalThis.fetch = async () => new Response(bin);
const D = await Donnees.charger('ville.bin'), T = new Trottoirs({ D, collisions: new Collisions(D) });

test('en longeant une rue, on avance sans descendre sur la chaussée', () => {
  const L = D.lignes.trafic; let o = 0, vus = 0, avance = 0;
  for (let r = 0; r < L.n.length; o += L.n[r++]) {
    if (r % 97 || L.l[r] > 120) continue; const q = 1 / D.q, ax = L.x[o] * q, az = L.z[o] * q, bx = L.x[o + 1] * q, bz = L.z[o + 1] * q, l = Math.hypot(bx - ax, bz - az); if (l < 30) continue;
    let x = (ax + bx) / 2 - (bz - az) / l * (L.l[r] / 20 + 1.6), z = (az + bz) / 2 + (bx - ax) / l * (L.l[r] / 20 + 1.6); if (!T.libre(x, z) || T.longer(x, z, 1, 1.5) === null) continue; const x0 = x, z0 = z;
    for (let i = 0; i < 150; i++) { const c = T.longer(x, z, 1, 1.5); if (c === null) break; x += Math.sin(c) * .1; z += Math.cos(c) * .1; assert.ok(D.distance(x, z, 0) < .2, `sur la chaussée en ${x}, ${z}`); }
    vus++; if (Math.hypot(x - x0, z - z0) > 6) avance++;
  }
  assert.ok(vus > 10, `${vus} rues essayées`); assert.ok(avance / vus > .85, `${avance} sur ${vus}`);
});

test('un passage piéton mène d’un trottoir à l’autre', () => {
  const L = [...new Set([...T.cases.values()].flat())]; assert.ok(L.length > D.passages.x.length * .6, `${L.length} passages utilisables`);
  for (const p of L) { assert.ok(T.libre(...p.a) && T.libre(...p.b)); const t = T.passage(...p.a); assert.ok(t && Math.hypot(t.de[0] - p.a[0], t.de[1] - p.a[1]) < 3.4); }
});
