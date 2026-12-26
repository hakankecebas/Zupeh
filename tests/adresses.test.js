// Vérifie la recherche d'adresses sur les vraies données de Lyon.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Adresses } from '../src/adresses.js';

const A = new Adresses(JSON.parse(fs.readFileSync(new URL('../src/villes/lyon/adresses.json', import.meta.url))), [{ nom: 'Place Bellecour', x: 0, z: 0 }], 'Lyon');
const premier = t => { const r = A.chercher(t)[0]; return r && `${r.titre}, ${r.detail}`; };

test('une adresse exacte sort en premier, même mal écrite', () => {
  const but = '14 bis Rue de la République, 69002 Lyon 2e Arrondissement';
  for (const t of ['14bis rue de la République 69002 Lyon', '14 bis r de la republique', '14 BIS, rue republique lyon 2', '14 bis rue de la repubique']) assert.equal(premier(t), but, t);
});
test('le mauvais type de voie est pardonné', () => assert.match(premier('25 av tete d or'), /^\d+ Rue T[eê]te d.Or/));
test('un numéro absent mène au plus proche et le dit', () => { const r = A.chercher('19 rue de la république 69002')[0]; assert.equal(r.exact, false); assert.equal(r.voulu, '19'); });
test('un numéro absent propose le même numéro dans une rue voisine', () => {
  const B = new Adresses({ communes: ['Lyon'], rues: [['Rue Neuve', '69001', 0, '3 7', [0, 0, 10, 0]], ['Rue Voisine', '69001', 0, '5', [60, 0]], ['Rue Lointaine', '69001', 0, '5', [900, 0]]] }, [], 'Lyon');
  assert.deepEqual(B.chercher('5 rue neuve').map(r => r.titre), ['3 Rue Neuve', '5 Rue Voisine']);
});
test('le nom du quartier et les fautes ne gênent pas', () => {
  const V = JSON.parse(fs.readFileSync(new URL('../src/villes/lyon/ville.json', import.meta.url))), B = new Adresses(JSON.parse(fs.readFileSync(new URL('../src/villes/lyon/adresses.json', import.meta.url))), [], 'Lyon', { quartiers: V.quartiers.map(q => q.nom), ajouts: V.adressesEnPlus });
  for (const t of ['309 avenue Andreï Sakharov, La Duchère', '309 sakharoff', '309 shakarov']) assert.equal(B.chercher(t)[0]?.titre, '309 Avenue Andrei Sakharov', t);
  for (const t of ['309 boulevard balmont', '309 bd de Balmont, La Duchère, Lyon 9']) assert.equal(B.chercher(t)[0].titre, '309 Boulevard de Balmont', t);
});
test('les lieux connus se trouvent sans numéro', () => assert.equal(A.chercher('bellecour')[0].detail, 'Lieu'));
test('une adresse inconnue ne renvoie rien', () => { assert.deepEqual(A.chercher('zzzz'), []); assert.deepEqual(A.chercher('12'), []); assert.deepEqual(A.chercher(''), []); });
test('chaque adresse se retrouve par son texte', () => {
  let rates = 0, n = 0; for (let i = 0; i < A.rues.length; i += 7) { const r = A.rues[i], p = A.points(r)[r.num.length >> 1]; n++; if (!A.chercher(`${p.n} ${r.nom} ${r.cp}`, 8).some(q => q.x === p.x && q.z === p.z)) rates++; }
  assert.ok(rates / n < .02, `${rates} ratées sur ${n}`);
});
