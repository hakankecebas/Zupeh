// Vérifie les relevés de la vraie ville (tools/relever.py) : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Donnees, ouvrir } from '../src/ville/donnees.js';

const lyon = new URL('../src/villes/lyon/', import.meta.url), releves = f => new URL(`releves/${f}`, lyon);
const bin = fs.readFileSync(new URL('ville.bin', lyon)); globalThis.fetch = async () => new Response(bin);
const D = await Donnees.charger('ville.bin'), COTE = 2, C = COTE * D.tuile, N = [D.nx / COTE, D.nz / COTE], carres = [];
for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) carres.push([i, j]);
const lire = ([i, j]) => { const o = zlib.gunzipSync(fs.readFileSync(releves(`${i}-${j}.bin`))); return ouvrir(o.buffer.slice(o.byteOffset, o.byteOffset + o.length)); };
const R = new Map(carres.map(c => [c.join('-'), lire(c)]));

test('chaque carré de la ville a sa photo et son relevé', () => {
  for (const c of carres) { const n = c.join('-'); assert.ok(fs.statSync(releves(`${n}.webp`)).size < 6e5, n); assert.equal(R.get(n).contours, D.contours.x.length, 'relancer tools/relever.py'); }
  assert.ok(fs.statSync(releves('loin.webp')).size < 4e6);
});

test('les façades correspondent aux murs de leur tuile', () => {
  let total = 0;
  for (const [i, j] of carres) for (const [cle, { murs: M, teintes, balcons, cases, plan }] of Object.entries(R.get(`${i}-${j}`).tuiles)) {
    const tj = Math.floor(cle / 1000), ti = cle % 1000; assert.ok(Math.floor(ti / COTE) === i && Math.floor(tj / COTE) === j); assert.equal(plan.length, cases * 4);
    const t = tj * D.nx + ti, B = D.bat.slice(D.t.tuiles[t], D.t.tuiles[t + 1]), debut = B[0].contour, fin = B.at(-1).fin, premiers = new Set(B.map(b => b.contour)), murs = new Set(); let o = 0;
    for (let k = 0; k < M.length; k += 2) {
      const [colonnes, rdc, etages] = plan.subarray(o * 4, o * 4 + 3), bandes = plan[o * 4 + 7] | plan[o * 4 + 11] << 8;
      assert.ok(M[k] >= debut && M[k] < fin && M[k + 1] === 4 + bandes + 2 * (rdc + colonnes * etages), `plan du mur ${M[k]}`);
      for (let b = 0; b < bandes * 4; b++) if (plan[(o + 4) * 4 + b] > (b & 1 ? rdc : colonnes)) assert.fail(`bande du mur ${M[k]}`);
      o += M[k + 1]; murs.add(M[k]);
    }
    assert.equal(o, cases); total += murs.size;
    for (let k = 0; k < teintes.length; k += 4) assert.ok(premiers.has(teintes[k]) && Math.max(...teintes.slice(k + 1, k + 4)) <= 255);
    for (let k = 0; k < balcons.length; k += 5) assert.ok(murs.has(balcons[k]) && balcons[k + 2] > balcons[k + 1] && balcons[k + 4] >= 12);
  }
  assert.ok(total > 2e5, `${total} murs`);
});

test('les arbres, murets, clôtures et haies restent dans leur carré et à bonne hauteur', () => {
  let arbres = 0, ouvrages = 0;
  for (const [n, { arbres: A, limites: L }] of R) {
    assert.equal(A.length % 3, 0); arbres += A.length / 3; ouvrages += L.length;
    for (let i = 0; i < A.length; i += 3) assert.ok(A[i] >= 0 && A[i] <= C * 10 && A[i + 1] >= 0 && A[i + 1] <= C * 10 && A[i + 2] >= 35 && A[i + 2] <= 400, n);
    for (const [genre, r, v, b, ...p] of L) {
      assert.ok(genre >= 0 && genre <= 2 && Math.max(r, v, b) <= 255 && p.length >= 6 && p.length % 3 === 0);
      for (let i = 0; i < p.length; i += 3) assert.ok(Math.min(p[i], p[i + 1]) >= -40 && Math.max(p[i], p[i + 1]) <= C * 10 + 40 && p[i + 2] >= 3 && p[i + 2] <= 100, n);      // recalé jusqu'à 2,5 m de la carte
    }
  }
  assert.ok(arbres > 5e4 && ouvrages > 2000, `${arbres} arbres, ${ouvrages} ouvrages`);
});

test('les hauteurs remesurées sont appliquées aux bons bâtiments', () => {
  const { contours, hauteurs: H } = JSON.parse(fs.readFileSync(releves('hauteurs.json'))); assert.equal(contours, D.contours.x.length);
  for (let i = 2; i < H.length; i += 2) H[i] += H[i - 2];
  const rang = new Map(D.bat.map((b, i) => [b.contour, i])), avant = D.bat.map(b => b.h); D.corriger(H); assert.ok(H.length > 2e4);
  for (let i = 0; i < H.length; i += 2) { const k = rang.get(H[i]), b = D.bat[k]; assert.ok(b, 'bâtiment inconnu'); assert.equal(b.h, H[i + 1] / 20); assert.ok(b.h > 2 && b.h < avant[k] * 2 && b.etages >= 1); }
});
