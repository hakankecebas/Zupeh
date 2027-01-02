// Vérifie la progression, les costumes et les repaires des boss.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Progres } from '../src/progres.js';
import { SKINS } from '../src/heros/mefstique/skins.js';

const stock = (d = {}) => ({ d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } });
const hero = { id: 'h', skins: SKINS, civil: { defaut: [{ haut: 'a', bas: 'b' }, { haut: 'c', bas: 'd' }] } };

test('un costume se débloque une seule fois, au bon seuil', () => {
  const P = new Progres(stock()), s = SKINS.find(s => s.defi?.seuil > 1), c = s.defi.compteur; let gagnes = [];
  for (let i = 1; i <= s.defi.seuil + 3; i++) { const g = P.compter(c, hero); if (g.includes(s)) gagnes.push(i); } assert.deepEqual(gagnes, [s.defi.seuil]);
});
test('un costume verrouillé ne se porte pas, et le choix est gardé', () => {
  const S = stock(), P = new Progres(S), v = SKINS.find(s => s.defi); assert.equal(P.mettre(hero, v.id), false); assert.equal(P.costume(hero), SKINS[0].id);
  P.fixer(v.defi.compteur, v.defi.seuil, hero); assert.ok(P.mettre(hero, v.id)); assert.equal(new Progres(S).costume(hero), v.id);
});
test('chaque tenue garde ses propres vêtements', () => {
  const S = stock(), P = new Progres(S); P.modifier(hero, 'haut', 'z'); P.choisirTenue(hero, 1); P.modifier(hero, 'bas', 'y'); const Q = new Progres(S);
  assert.deepEqual(Q.tenue(hero, 0), { haut: 'z', bas: 'b' }); assert.deepEqual(Q.tenue(hero), { haut: 'c', bas: 'y' });
});
test('une sauvegarde abîmée ou absente ne bloque pas le jeu', () => {
  assert.equal(new Progres(stock({ 'zupeh-progres': '{oups' })).valeur('piqures'), 0); assert.equal(new Progres(stock({ 'zupeh-progres': '{"compteurs":null}' })).valeur('piqures'), 0); assert.equal(new Progres(undefined).valeur('piqures'), 0);
});
test('costumes et boss sont cohérents', () => {
  assert.equal(new Set(SKINS.map(s => s.id)).size, SKINS.length); const index = fs.readFileSync(new URL('../src/boss/index.js', import.meta.url), 'utf8'), ids = [...index.match(/BOSS = \{(.*)\}/)[1].matchAll(/(\w+):/g)].map(m => m[1]), ville = JSON.parse(fs.readFileSync(new URL('../src/villes/lyon/ville.json', import.meta.url)));
  for (const b of ville.boss) assert.ok(ids.includes(b.id)); for (const s of SKINS) if (s.defi?.compteur.startsWith('boss-')) assert.ok(ville.boss.some(b => 'boss-' + b.id === s.defi.compteur), s.id);
});
