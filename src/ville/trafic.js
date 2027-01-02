// Circulation : voitures, camionnettes, bus et vélos suivent les vraies rues autour du joueur, et laissent passer les piétons.
import * as THREE from 'three';
import { TEINTES, camionnette, bus, faisceau } from './vehicules.js';
import { Troupe } from '../vie/vivant.js';
import { cycliste, TENUE } from '../vie/formes.js';
import { commun } from '../rendu/materiaux.js';

const GENRES = {      // long, large : demi-dimensions ; part : fréquence ; rue : largeur minimale (m)
  voiture: { part: .58, long: 2.1, large: .86, haut: 1.4, v: [7, 13], rue: 0, teintes: TEINTES },
  camionnette: { part: .14, long: 2.7, large: 1, haut: 2.36, v: [7, 11], rue: 0, teintes: ['#e9e9e7', '#e9e9e7', '#d9dadb', '#6f7478', '#24344f', '#c48a2c'] },
  bus: { part: .1, long: 5.75, large: 1.28, haut: 3.1, v: [7, 9], rue: 6.4, teintes: ['#c9252b', '#c9252b', '#e8e8e6'] },
  velo: { part: .18, long: .9, large: .3, haut: 1.75, v: [4, 6], rue: 0 },
};
const HABITS = ['#c9252b', '#24344f', '#3f5d4a', '#d8a22c', '#e7e2d6', '#55708f', '#1d1f24'], PEAUX = ['#f0cdb4', '#d39d78', '#8a5a3c'], hasard = L => L[Math.random() * L.length | 0];

export class Trafic {
  constructor(monde) {
    this.m = monde; const D = monde.D, L = D.lignes.trafic, q = 1 / D.q; this.rues = []; this.noeuds = new Map(); this.cases = new Map(); this.autos = []; this.pietons = [];
    let o = 0; const cle = (x, z) => Math.round(x) + ',' + Math.round(z);
    for (let r = 0; r < L.n.length; r++) {
      const p = []; for (let k = o; k < o + L.n[r]; k++) p.push([L.x[k] * q, L.z[k] * q]); o += L.n[r];
      const rue = { p, l: L.l[r] / 10, id: r }; this.rues.push(rue);
      rue.a = cle(...p[0]); rue.b = cle(...p.at(-1));
      for (const n of [rue.a, rue.b]) (this.noeuds.get(n) ?? this.noeuds.set(n, []).get(n)).push(rue);
      const m = p[p.length >> 1], c = Math.floor(m[0] / 128) + ',' + Math.floor(m[1] / 128); (this.cases.get(c) ?? this.cases.set(c, []).get(c)).push(rue);
    }
    const N = this.N = monde.q.voitures, mat = monde.decor.mAuto, mailler = geo => { const m = new THREE.InstancedMesh(geo, mat, N); m.setColorAt(0, new THREE.Color()); m.frustumCulled = false; m.castShadow = true; m.count = 0; monde.groupe.add(m); return m; };
    this.mailles = { voiture: mailler(monde.decor.gAuto), camionnette: mailler(camionnette()), bus: mailler(bus()) }; this.velos = new Troupe(monde.groupe, cycliste(), N);
    // faisceau des phares sur la chaussée, la nuit
    const { geo, mat: phares } = faisceau(), f = this.faisceaux = new THREE.InstancedMesh(geo, phares, N); f.frustumCulled = false; f.count = 0; f.visible = false; monde.groupe.add(f);
  }

  naissance(x, z) {
    const a = Math.random() * 6.28, d = 70 + Math.random() * 170, c = this.cases.get(Math.floor((x + Math.cos(a) * d) / 128) + ',' + Math.floor((z + Math.sin(a) * d) / 128));
    if (!c) return null; const rue = hasard(c), sens = Math.random() < .5 ? 1 : -1; let t = Math.random(), genre = 'voiture'; for (const [n, g] of Object.entries(GENRES)) { if (t < g.part) { genre = n; break; } t -= g.part; }
    if (GENRES[genre].rue > rue.l) genre = 'voiture'; const G = GENRES[genre], o = { genre, rue, sens, k: sens > 0 ? 0 : rue.p.length - 1, s: 0, v: 0, cible: G.v[0] + Math.random() * (G.v[1] - G.v[0]), x: 0, z: 0, a: 0, y: 0, phase: 0, boite: { lx: G.long, lz: G.large } };
    if (G.teintes) o.teinte = new THREE.Color(hasard(G.teintes)); else { o.teintes = [PEAUX, HABITS, ['#27324a', '#1e1f23', '#5b5347'], ['#3a2618', '#1b1512', '#a87a45']].map(L => new THREE.Color(hasard(L))); o.options = (Math.random() < .6 ? TENUE.casque : 0) | (Math.random() < .35 ? TENUE.longs : 0); } return o;
  }

  // Un véhicule va-t-il passer sur ce passage piéton ? Ceux qui sont arrêtés ou déjà loin ne comptent pas.
  arrive(p) { return this.autos.some(o => { const dx = p.x - o.x, dz = p.z - o.z, f = dx * Math.cos(o.a) + dz * Math.sin(o.a), c = Math.abs(dz * Math.cos(o.a) - dx * Math.sin(o.a)), l = GENRES[o.genre].long; return c < 5 && (Math.abs(f) < l + 1.6 || o.v > 1 && f > 0 && f < l + 1 + o.v * 1.1); }); }

  // oeil : la caméra. Ce qui est loin derrière elle n'est pas dessiné.
  actualiser(dt, joueur, oeil) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), D = this.m.D;
    const { x: jx, y: jy, z: jz } = joueur, nuit = commun.uNuit.value > .2;
    if (this.autos.length < this.N) { const n = this.naissance(jx, jz); if (n) this.autos.push(n); }
    this.m.collisions.mobiles.length = 0;
    this.autos = this.autos.filter(o => {
      const P = o.rue.p, a = P[o.k], b = P[o.k + o.sens], G = GENRES[o.genre];
      if (!b) return false;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, w = o.genre === 'velo' ? o.rue.l > 8 ? o.rue.l / 2 - .8 : .9 : o.rue.l > 7.5 ? o.rue.l / 4 : .4;
      const x = a[0] + ux * o.s - uz * w, z = a[1] + uz * o.s + ux * w;
      if (!D.dedans(x, z, 8)) return false;
      const neuf = !o.ne, lisse = neuf ? 1 : Math.min(1, dt * (o.genre === 'bus' ? 3 : 6)); o.ne = true;
      const da = Math.atan2(Math.sin(Math.atan2(uz, ux) - o.a), Math.cos(Math.atan2(uz, ux) - o.a));
      o.x += (x - o.x) * lisse; o.z += (z - o.z) * lisse; o.a += da * lisse;
      const y = D.distance(o.x, o.z, 3) > -8 ? Math.max(D.sol(o.x, o.z), D.tablier(o.x, o.z)) : D.sol(o.x, o.z); o.y = y;
      if (neuf && this.autos.some(p => p !== o && p.ne && Math.hypot(p.x - o.x, p.z - o.z) < G.long + GENRES[p.genre].long + 1)) return false;      // la place est prise
      // freine devant le joueur, un piéton ou un autre véhicule
      let cible = o.cible * (Math.abs(da) > .3 ? .5 : 1); const ca = Math.cos(o.a), sa = Math.sin(o.a);
      const devant = (px, pz, large = 1.6) => { const dx = px - o.x, dz = pz - o.z, f = dx * ca + dz * sa - G.long, c = Math.abs(dz * ca - dx * sa); return f > -G.long && f < 9 && c < large ? Math.max(0, f) : Infinity; };
      const joueurDevant = Math.abs(jy - y) < 2 && devant(jx, jz, G.large + .7) < 9; if (joueurDevant) cible = 0;
      for (const p of this.pietons) if (devant(p.x, p.z, G.large + 2) < 7) cible = 0;
      for (const p of this.autos) if (p !== o && Math.cos(p.a - o.a) > .2) { const f = devant(p.x, p.z) - GENRES[p.genre].long; if (f < 2) { cible = 0; break; } if (f < 7) cible = Math.min(cible, p.v); }
      // coup de klaxon quand le joueur bloque la rue
      o.bloque = joueurDevant && o.genre !== 'velo' ? (o.bloque ?? 0) + dt : 0; if (o.bloque > 1.6) { o.bloque = -5 - Math.random() * 5; this.klaxon?.(o.genre === 'bus' ? .7 : 1); }
      o.v = Math.max(0, o.v + Math.max(-14 * dt, Math.min(4 * dt, cible - o.v))); o.s += o.v * dt; o.phase += dt * o.v * 1.5;
      while (o.s > l) {
        o.s -= l; o.k += o.sens;
        if (!P[o.k + o.sens]) {
          const n = o.sens > 0 ? o.rue.b : o.rue.a, suite = this.noeuds.get(n).filter(r => r !== o.rue && r.l >= G.rue); if (!suite.length) return false;
          const r = hasard(suite); o.rue = r; o.sens = r.a === n ? 1 : -1; o.k = o.sens > 0 ? 0 : r.p.length - 1;
        }
        break;
      }
      const d = Math.hypot(o.x - jx, o.z - jz);
      if (d < 12) this.m.collisions.mobiles.push({ x: o.x, z: o.z, y0: y, y1: y + G.haut, c: Math.cos(o.a), s: Math.sin(o.a), ...o.boite });
      return d < 330;
    });
    const ombres = this.m.q.champOmbre + 10, regard = oeil.getWorldDirection(new THREE.Vector3()); for (const m of Object.values(this.mailles)) { m.count = 0; m.castShadow = false; } this.velos.vider(); let nf = 0;
    for (const o of this.autos) {
      const dx = o.x - oeil.position.x, dz = o.z - oeil.position.z, recul = Math.hypot(dx, dz); if (recul > 25 && dx * regard.x + dz * regard.z < 0) continue;
      const f = GENRES[o.genre].long * .62, haut = (x, z) => D.distance(x, z, 3) > -8 ? Math.max(D.sol(x, z), D.tablier(x, z)) : D.sol(x, z), pente = Math.atan2(haut(o.x + Math.cos(o.a) * f, o.z + Math.sin(o.a) * f) - haut(o.x - Math.cos(o.a) * f, o.z - Math.sin(o.a) * f), 2 * f);
      if (o.genre === 'velo') { this.velos.poser(o.x, o.y, o.z, Math.PI / 2 - o.a, 1, o.teintes, o.phase, .75, 0, o.options, -pente); continue; }
      const m = this.mailles[o.genre], i = m.count++; if (recul < ombres) m.castShadow = true; m.setMatrixAt(i, M.compose(V.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, -o.a, pente, 'YXZ')), S)); m.setColorAt(i, o.teinte); if (nuit) this.faisceaux.setMatrixAt(nf++, M.multiply(new THREE.Matrix4().makeTranslation(GENRES[o.genre].long, 0, 0)));
    }
    this.velos.finir(); for (const m of Object.values(this.mailles)) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
    this.faisceaux.count = nf; this.faisceaux.visible = nf > 0; this.faisceaux.instanceMatrix.needsUpdate = true;
  }
}
