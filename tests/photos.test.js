// Vérifie les relevés de quartier (photos aériennes et arbres) : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lyon = new URL('../src/villes/lyon/', import.meta.url), config = JSON.parse(fs.readFileSync(new URL('ville.json', lyon)));

test('chaque quartier photographié a ses images et ses arbres', () => {
  for (const { id, cote } of config.photos) {
    for (const t of [2048, 4096]) assert.ok(fs.statSync(new URL(`photos/${id}-${t}.jpg`, lyon)).size < 4e6);
    const a = JSON.parse(fs.readFileSync(new URL(`photos/${id}-arbres.json`, lyon)));
    assert.ok(a.length > 300 && a.length % 3 === 0);
    for (let i = 0; i < a.length; i += 3) assert.ok(a[i] >= 0 && a[i] <= cote * 10 && a[i + 1] >= 0 && a[i + 1] <= cote * 10 && a[i + 2] >= 35 && a[i + 2] <= 400);
  }
});
