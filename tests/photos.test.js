// Vérifie les relevés de quartier (photos aériennes et arbres) : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Donnees } from '../src/ville/donnees.js';

const lyon = new URL('../src/villes/lyon/', import.meta.url), config = JSON.parse(fs.readFileSync(new URL('ville.json', lyon)));

test('chaque quartier photographié a ses images et ses arbres', () => {
  for (const { id, cote } of config.photos) {
    for (const t of [2048, 4096]) assert.ok(fs.statSync(new URL(`photos/${id}-${t}.jpg`, lyon)).size < 4e6);
    const a = JSON.parse(fs.readFileSync(new URL(`photos/${id}-arbres.json`, lyon)));
    assert.ok(a.length > 300 && a.length % 3 === 0);
    for (let i = 0; i < a.length; i += 3) assert.ok(a[i] >= 0 && a[i] <= cote * 10 && a[i + 1] >= 0 && a[i + 1] <= cote * 10 && a[i + 2] >= 35 && a[i + 2] <= 400);
  }
});

test('les façades correspondent aux murs de ville.bin', async () => {
  const bin = fs.readFileSync(new URL('ville.bin', lyon)); globalThis.fetch = async () => new Response(bin);
  const D = await Donnees.charger('ville.bin');
  for (const { id } of config.photos) {
    const F = JSON.parse(fs.readFileSync(new URL(`photos/${id}-facades.json`, lyon)));
    assert.equal(F.contours, D.contours.x.length, 'relancer tools/facades.py');
    for (const [cle, { h, murs }] of Object.entries(F.tuiles)) {
      for (const s of ['', '-loin']) assert.ok(fs.existsSync(new URL(`photos/${id}-${cle}${s}.jpg`, lyon)));
      for (let i = 0; i < murs.length; i += 5) { const [k, x, y, l, e] = murs.slice(i, i + 5); assert.ok(k < F.contours && x + l <= F.largeur && y + e <= h); }
    }
  }
});

test('les hauteurs remesurées sont appliquées aux bons bâtiments', async () => {
  const D = await Donnees.charger('ville.bin'), H = config.photos.flatMap(({ id }) => Object.values(JSON.parse(fs.readFileSync(new URL(`photos/${id}-facades.json`, lyon))).tuiles).flatMap(t => t.hauteurs));
  const rang = new Map(D.bat.map((b, i) => [b.contour, i])), avant = D.bat.map(b => b.h);
  D.corriger(H); assert.ok(H.length > 200);
  for (let i = 0; i < H.length; i += 2) { const k = rang.get(H[i]), b = D.bat[k]; assert.ok(b, 'bâtiment inconnu'); assert.equal(b.h, H[i + 1] / 20); assert.ok(b.h > 2 && b.h < avant[k] * 2 && b.etages >= 1); }
  assert.equal(D.bat.filter((b, i) => b.h !== avant[i]).length, H.length / 2);
});

test('les murets, clôtures et haies restent dans leur quartier et à bonne hauteur', () => {
  for (const { id, cote } of config.photos) {
    const L = JSON.parse(fs.readFileSync(new URL(`photos/${id}-limites.json`, lyon))); assert.ok(L.length > 50);
    for (const [genre, r, v, b, ...p] of L) {
      assert.ok(genre >= 0 && genre <= 2 && Math.max(r, v, b) <= 255 && p.length >= 6 && p.length % 3 === 0);
      for (let i = 0; i < p.length; i += 3) assert.ok(p[i] >= 0 && p[i] <= cote * 10 && p[i + 1] >= 0 && p[i + 1] <= cote * 10 && p[i + 2] >= 3 && p[i + 2] <= 100);
    }
  }
});
