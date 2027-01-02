// Lecture d'un fichier ville.bin (produit par tools/preparer.py) et accès au terrain.

export async function telecharger(url, progres = () => {}) {
  const r = await fetch(url, { cache: 'no-cache' });      // gardé en cache, mais jamais d'une version plus ancienne que le code
  if (!r.ok) throw new Error(`${url} : ${r.status}`);
  const total = +r.headers.get('content-length') || 7e6;
  const lecteur = r.body.getReader(), morceaux = [];
  let n = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    morceaux.push(value); n += value.length; progres(Math.min(1, n / total));
  }
  const blob = new Blob(morceaux);
  const tete = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (tete[0] !== 0x1f || tete[1] !== 0x8b) return blob.arrayBuffer(); // déjà décompressé par le serveur
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// Ouvre un relevé de carré (src/ville/releves.js) : chaque tuile y reçoit sa partie du plan des façades.
export function ouvrir(buf) {
  const n = new DataView(buf).getUint32(0, true), r = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  for (const t of Object.values(r.tuiles)) { t.plan = new Uint8Array(buf, o, t.cases * 4); o += t.cases * 4; }
  return r;
}

const TYPES = { uint8: Uint8Array, int16: Int16Array, uint16: Uint16Array, uint32: Uint32Array };

// Les coordonnées sont stockées en différences successives, colonne par colonne.
function cumuler(a, colonnes) {
  const n = a.length / colonnes;
  for (let c = 0; c < colonnes; c++) for (let i = c * n + 1; i < (c + 1) * n; i++) a[i] += a[i - 1];
  return Array.from({ length: colonnes }, (_, c) => a.subarray(c * n, (c + 1) * n));
}

export class Donnees {
  static async charger(url, progres = () => {}) {
    const buf = await telecharger(url, progres);
    const n = new DataView(buf).getUint32(0, true);
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    const t = {};
    for (const [k, [type, debut, taille]] of Object.entries(meta.tableaux)) t[k] = new TYPES[type](buf, 4 + n + debut, taille);
    return new Donnees(meta, t);
  }

  constructor(meta, t) {
    Object.assign(this, meta);
    this.meta = meta; this.t = t;
    this.largeur = this.nx * this.tuile; this.hauteur = this.nz * this.tuile;
    // relief : hauteurs en 1/20 m
    this.rw = this.largeur / this.pas + 1; this.rh = this.hauteur / this.pas + 1;
    this.relief = new Float32Array(this.rw * this.rh);
    for (let j = 0, k = 0; j < this.rh; j++) for (let i = 0, v = 0; i < this.rw; i++, k++) { v += t.relief[k]; this.relief[k] = v / 20; }
    // carte du sol : distances signées (route, vert, pavé, eau), 0,1 m par unité, 128 = bord
    this.sw = this.largeur / this.solPas; this.sh = this.hauteur / this.solPas;
    const N = this.sw * this.sh;
    this.carteSol = new Uint8Array(N * 4);
    for (let c = 0; c < 4; c++) for (let j = 0, k = 0; j < this.sh; j++) for (let i = 0, v = 0; i < this.sw; i++, k++) {
      v = (v + t.sol[c * N + k]) & 255; this.carteSol[k * 4 + c] = v;
    }
    const xz = k => { const [x, z] = cumuler(t[k], 2); return { x, z }; };
    this.contours = xz('contours');
    const [rx, rz, ry] = cumuler(t.toitS, 3); this.toitS = { x: rx, z: rz, y: ry };
    this.lignes = {
      marquage: { n: t.marqN, l: t.marqL, ...xz('marqP') }, trafic: { n: t.trafN, l: t.trafL, ...xz('trafP') },
      rail: { n: t.railN, l: t.railT, ...xz('railP') }, eau: { n: t.eauN, y: t.eauY, ...xz('eauP') }, pont: { n: t.pontN, ...xz('pontP') },
    };
    this.pontTriangles = xz('pontT'); this.arbres = xz('arbres'); this.lampes = xz('lampes');
    const [px, pz, pa, pl] = cumuler(t.passages, 4); this.passages = { x: px, z: pz, a: pa, l: pl };
    delete t.sol; delete t.relief;
    this.indexer();
  }

  // Position de départ de chaque bâtiment dans les tableaux communs.
  indexer() {
    const v = new DataView(this.t.bat.buffer, this.t.bat.byteOffset, this.t.bat.byteLength), O = 26;
    this.bat = new Array(this.nbBat);
    let an = 0, co = 0, rs = 0, rt = 0;
    for (let i = 0; i < this.nbBat; i++) {
      const o = i * O, m = v.getUint16(o + 22, true), nb = m & 15, ns = m >> 4, nt = v.getUint16(o + 24, true);
      const b = this.bat[i] = {
        x: v.getInt16(o, true), z: v.getInt16(o + 2, true), base: v.getUint16(o + 4, true) / 20, bas: v.getUint16(o + 6, true) / 20,
        h: v.getUint16(o + 8, true) / 20, hMin: v.getUint16(o + 10, true) / 20, style: v.getUint8(o + 12), etages: v.getUint8(o + 13),
        plat: v.getUint8(o + 14), graine: v.getUint8(o + 15), facade: [v.getUint8(o + 16), v.getUint8(o + 17), v.getUint8(o + 18)],
        toit: [v.getUint8(o + 19), v.getUint8(o + 20), v.getUint8(o + 21)], anneau: an, nbAnneaux: nb, contour: co, rs, ns, rt, nt,
      };
      for (let k = 0; k < nb; k++) co += this.t.anneaux[an++];
      rs += ns; rt += nt;
      b.fin = co;
    }
  }

  // Hauteurs remesurées sur place : [premier sommet du bâtiment, hauteur en 1/20 m, …]. À appeler avant de construire la ville.
  corriger(hauteurs) {
    const H = new Map(); for (let i = 0; i < hauteurs.length; i += 2) H.set(hauteurs[i], hauteurs[i + 1] / 20);
    if (H.size) for (const b of this.bat) { const h = H.get(b.contour); if (h) { b.etages = Math.max(1, Math.round(b.etages * h / b.h)); b.h = h; } }
  }

  dedans(x, z, marge = 0) {
    return x > this.x0 + marge && z > this.z0 + marge && x < this.x0 + this.largeur - marge && z < this.z0 + this.hauteur - marge;
  }

  // Altitude des rives et des rues, avec la même triangulation que le maillage affiché.
  sol(x, z) {
    let u = (x - this.x0) / this.pas, v = (z - this.z0) / this.pas;
    u = Math.min(this.rw - 1.001, Math.max(0, u)); v = Math.min(this.rh - 1.001, Math.max(0, v));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.rw + i, H = this.relief;
    const h00 = H[k], h10 = H[k + 1], h01 = H[k + this.rw], h11 = H[k + this.rw + 1];
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  }

  // Distance signée (m) à un type de sol : 0 route, 1 vert, 2 pavé, 3 eau. Positif = dedans.
  distance(x, z, canal) {
    let u = (x - this.x0) / this.solPas - .5, v = (z - this.z0) / this.solPas - .5;
    u = Math.min(this.sw - 1.001, Math.max(0, u)); v = Math.min(this.sh - 1.001, Math.max(0, v));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * this.sw + i) * 4 + canal, C = this.carteSol, w = this.sw * 4;
    return ((C[k] * (1 - a) + C[k + 4] * a) * (1 - b) + (C[k + w] * (1 - a) + C[k + w + 4] * a) * b - 128) / 10;
  }

  // Altitude du tablier d'un pont : la rive, légèrement bombée au-dessus de l'eau.
  tablier(x, z) {
    const t = Math.min(1, Math.max(0, (this.distance(x, z, 3) + 1) / 12));
    return this.sol(x, z) + .06 + t * t * (3 - 2 * t) * 1.1;
  }
}
