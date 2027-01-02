// Vérifie l'expérience, les niveaux et leurs bonus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { niveau, bonus, palier, MAX } from '../src/niveaux.js';

test('on commence au niveau 1 et on passe au suivant pile au bon nombre de points', () => {
  assert.deepEqual(niveau(0), { n: 1, acquis: 0, cout: palier(1) }); assert.equal(niveau(palier(1) - 1).n, 1); assert.deepEqual(niveau(palier(1)), { n: 2, acquis: 0, cout: palier(2) });
});
test('le niveau ne baisse jamais et s’arrête au maximum', () => {
  let n = 1; for (let xp = 0; xp < 2e4; xp += 7) { const v = niveau(xp).n; assert.ok(v === n || v === n + 1); n = v; } assert.equal(n, MAX); assert.equal(niveau(1e9).n, MAX);
});
test('chaque niveau améliore une seule chose', () => {
  assert.deepEqual(bonus(1), { dard: 1, vie: 1, energie: 1 }); const ordre = [];
  for (let n = 2; n <= MAX; n++) { const a = bonus(n - 1), b = bonus(n), plus = Object.keys(b).filter(k => b[k] > a[k]); assert.equal(plus.length, 1); ordre.push(plus[0]); } assert.deepEqual(ordre.slice(0, 4), ['dard', 'vie', 'energie', 'dard']);
});
