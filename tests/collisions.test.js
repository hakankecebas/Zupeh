// Vérifie le moteur de collisions sur les vraies données de Lyon : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Donnees } from '../src/ville/donnees.js';
import { Collisions, GrilleTriangles } from '../src/moteur/collisions.js';

const bin = fs.readFileSync(new URL('../src/villes/lyon/ville.bin', import.meta.url));
globalThis.fetch = async () => new Response(bin);
const D = await Donnees.charger('ville.bin');

// Boîte de 20 m de côté et 15 m de haut, posée à l'origine d'une grille.
function boite(cx, cz, y) {
  const c = [[-10, -10], [10, -10], [10, 10], [-10, 10]], p = [], i = [];
  for (const [x, z] of c) p.push(cx + x, y, cz + z, cx + x, y + 15, cz + z);
  for (let k = 0; k < 4; k++) { const a = k * 2, b = (k + 1) % 4 * 2; i.push(a, a + 1, b, b, a + 1, b + 1); }
  i.push(1, 3, 5, 1, 5, 7);
  return GrilleTriangles.pour(p, i);
}
const V = (x, y, z) => ({ x, y, z });
const monde = () => { const W = new Collisions(D), x = 0, z = 20, y = D.sol(x, z); W.lacs = []; W.grilles.set(W.cle(x, z), boite(x, z, y)); return { W, x, z, y }; };
const corps = (p, v) => ({ p, v, rayon: .36, taille: 1.8 });

test('les données de Lyon sont complètes et dans leur emprise', () => {
  assert.ok(D.nbBat > 30000);
  for (const b of D.bat) assert.ok(D.dedans(b.x, b.z) && b.h > 0 && b.h <= 170 && b.etages > 0, JSON.stringify(b));
});

test('un mur arrête le héros à 60 m/s dans toutes les directions', () => {
  for (let a = 0; a < 6.28; a += .1) {
    const { W, x, z, y } = monde(), c = corps(V(x + Math.cos(a) * 30, y + 5, z + Math.sin(a) * 30), V(0, 0, 0));
    for (let i = 0; i < 120; i++) { c.v = V(-Math.cos(a) * 60, 0, -Math.sin(a) * 60); c.p.y = y + 5; W.avancer(c, 1 / 120); assert.ok(Math.max(Math.abs(c.p.x - x), Math.abs(c.p.z - z)) > 10, `traversé à ${a}`); }
  }
});

test('une chute à 58 m/s se termine sur le toit', () => {
  const { W, x, z, y } = monde(), c = corps(V(x, y + 60, z), V(0, -58, 0));
  for (let i = 0; i < 240; i++) { c.v.y -= .2; W.avancer(c, 1 / 120); }
  assert.ok(Math.abs(c.p.y - (y + 15)) < .05); assert.ok(c.sol);
});

test('le rayon trouve la façade puis le sol', () => {
  const { W, x, z, y } = monde(), r = W.rayon(V(x - 30, y + 5, z), V(1, 0, 0), 50);
  assert.ok(Math.abs(r.t - 20) < 1e-3 && Math.abs(r.nx + 1) < 1e-6);
  assert.equal(W.rayon(V(x - 30, y + 5, z), V(0, -1, 0), 50).type, 'sol');
});

test('au milieu de la Saône, on flotte', () => {
  const W = new Collisions(D); W.lacs = []; let p; for (let x = -640; x < -230 && !p; x += 5) if (D.distance(x, -155, 3) > 11) p = V(x, 20, -155);
  const c = corps(p, V(0, 0, 0)); for (let i = 0; i < 600; i++) { c.v.y -= .2; W.avancer(c, 1 / 120); } assert.ok(c.eau && Math.abs(c.p.y + .9) < .01);
});
