// Fabrique toutes les textures du jeu au chargement (aucune image à télécharger).
// Façades : une couche = une travée x un étage. Albédo (alpha = part teintée par la façade)
// et relief (normale xy, rugosité, vitrage).
import * as THREE from 'three';

export const COUCHES = { tuile: 32, gravier: 33, zinc: 34, metal: 35, route: 36 };
const NB = 37;

let graine = 7;
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

// Bruit de valeur périodique, 4 octaves réparties dans les canaux RGBA.
export function bruit(T = 256) {
  const d = new Uint8Array(T * T * 4);
  [8, 16, 32, 128].forEach((P, c) => {
    const g = Float32Array.from({ length: P * P }, alea), lis = t => t * t * (3 - 2 * t);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T * P, v = y / T * P, i = u | 0, j = v | 0, a = lis(u - i), b = lis(v - j), G = (p, q) => g[(q % P) * P + p % P];
      d[(y * T + x) * 4 + c] = 255 * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b);
    }
  });
  const t = new THREE.DataTexture(d, T, T, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

class Couche {
  constructor(S) {
    this.S = S;
    [this.a, this.b, this.t] = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); });
  }
  fond(alb = '#fff', h = .5, r = .9, teinte = 1) { this.rect(0, 0, 1, 1, { alb, h, r, t: teinte, g: 0 }); }
  // Coordonnées en fraction de la case, origine en bas à gauche.
  forme(tracer, { alb, h, r = .85, t = 0, g = 0 }) {
    const S = this.S;
    for (const [ctx, style] of [[this.a, alb], [this.b, `rgb(${h * 255 | 0},${r * 255 | 0},${g * 255 | 0})`], [this.t, `rgb(${t * 255 | 0},0,0)`]]) {
      ctx.fillStyle = style; ctx.beginPath(); tracer(ctx, S); ctx.fill();
    }
  }
  rect(x, y, w, h, o) { this.forme((c, S) => c.rect(x * S, (1 - y - h) * S, w * S, h * S), o); }
  arc(x, y, w, h, o) {   // rectangle à sommet en plein cintre
    this.forme((c, S) => { const r = w / 2; c.moveTo(x * S, (1 - y) * S); c.lineTo(x * S, (1 - y - h + r) * S); c.arc((x + r) * S, (1 - y - h + r) * S, r * S, Math.PI, 0); c.lineTo((x + w) * S, (1 - y) * S); }, o);
  }
}

const VITRE = { alb: '#28323a', h: .25, r: .08, g: 1 };
const PIERRE = { alb: '#d9cfb8', h: .72, r: .85 };

function fenetre(K, x, y, w, h, { px = 2, py = 3, bois = '#ece8df', arc = false } = {}) {
  const f = arc ? 'arc' : 'rect';
  K[f](x, y, w, h, { alb: bois, h: .38, r: .6 });
  const m = .016, e = .009;
  K[f](x + m, y + m, w - 2 * m, h - 2 * m, VITRE);
  for (let i = 1; i < px; i++) K.rect(x + w * i / px - e, y, e * 2, h - (arc ? w * .12 : 0), { alb: bois, h: .36, r: .6 });
  for (let j = 1; j < py; j++) K.rect(x, y + h * j / py - e * .7, w, e * 1.4, { alb: bois, h: .34, r: .6 });
}
function cadre(K, x, y, w, h, e = .035, o = PIERRE) { K.rect(x - e, y - e, w + 2 * e, h + 2 * e, o); }
function lames(K, x, y, w, h, coul, n = 22) {
  K.rect(x, y, w, h, { alb: coul, h: .7, r: .65 });
  for (let i = 0; i < n; i++) K.rect(x + w * .08, y + h * (i + .15) / n, w * .84, h * .35 / n, { alb: 'rgba(0,0,0,.35)', h: .55, r: .7 });
}
function garde(K, x, y, w, h) {   // garde-corps en fer forgé
  const o = { alb: '#1d1f22', h: .92, r: .45 };
  K.rect(x, y + h - .012, w, .014, o); K.rect(x, y, w, .01, o);
  const n = Math.round(w / .034);
  for (let i = 0; i <= n; i++) K.rect(x + w * i / n - .0035, y, .007, h, o);
  for (let i = 0; i < n; i += 2) K.forme((c, S) => { c.arc((x + w * (i + 1) / n) * S, (1 - y - h * .5) * S, .021 * S, 0, 7); c.arc((x + w * (i + 1) / n) * S, (1 - y - h * .5) * S, .013 * S, 0, 7, true); }, o);
}
function blocs(K, nx, ny, base = 222, ecart = 16, t = .55, h = .6) {
  K.fond('#8f8672', .38, .95, t);
  for (let j = 0; j < ny; j++) for (let i = -1; i < nx; i++) {
    const g = base + (alea() - .5) * ecart * 2 | 0, d = j % 2 ? .5 : 0;
    K.rect((i + d) / nx + .005, j / ny + .006, 1 / nx - .01, 1 / ny - .012, { alb: `rgb(${g},${g - 5},${g - 16})`, h: h + (alea() - .5) * .06, r: .88, t });
  }
}

const STYLES = [
  { // 0 Vieux Lyon : Renaissance, fenêtres à meneaux
    rdc(K) { blocs(K, 3, 8, 205); K.arc(.12, 0, .76, .86, { ...PIERRE, alb: '#c9bb9c' }); K.arc(.18, 0, .64, .8, { alb: '#2b2420', h: .2, r: .6 }); fenetre(K, .22, .3, .56, .42, { px: 3, py: 2, bois: '#4a3324' }); K.rect(.22, 0, .56, .28, { alb: '#5b3d2a', h: .32, r: .6 }); },
    a(K) { K.fond(); cadre(K, .24, .2, .52, .56, .05); fenetre(K, .24, .2, .24, .34, { px: 2, py: 3, bois: '#6b513b' }); fenetre(K, .52, .2, .24, .34, { px: 2, py: 3, bois: '#6b513b' }); fenetre(K, .24, .58, .24, .18, { px: 2, py: 2, bois: '#6b513b' }); fenetre(K, .52, .58, .24, .18, { px: 2, py: 2, bois: '#6b513b' }); K.rect(0, .1, 1, .035, PIERRE); },
    b(K) { K.fond(); cadre(K, .31, .18, .38, .6, .04); fenetre(K, .31, .18, .38, .6, { py: 4, bois: '#7a5a40' }); lames(K, .1, .17, .17, .62, '#7b6a55'); lames(K, .73, .17, .17, .62, '#7b6a55'); },
  },
  { // 1 Presqu'île : XIXe, lambrequins et garde-corps
    rdc(K) { K.fond('#d9d2c0', .6, .8, .35); K.rect(.06, 0, .88, .88, { alb: '#2c3236', h: .4, r: .5 }); K.rect(.09, .02, .82, .16, { alb: '#39424a', h: .5, r: .5 }); K.rect(.09, .19, .82, .5, { ...VITRE, alb: '#39444a' }); K.rect(.49, .02, .02, .68, { alb: '#2c3236', h: .5, r: .4 }); K.rect(.04, .72, .92, .14, { alb: '#6c2f2a', h: .78, r: .7 }); K.rect(0, 0, .05, 1, PIERRE); K.rect(.95, 0, .05, 1, PIERRE); K.rect(0, .92, 1, .08, { ...PIERRE, h: .9 }); },
    a(K) { K.fond(); cadre(K, .3, .08, .4, .76, .05); K.rect(.23, .87, .54, .05, { ...PIERRE, h: .92 }); fenetre(K, .3, .08, .4, .76, { py: 4 }); K.rect(.3, .74, .4, .1, { alb: '#c9c2b0', h: .72, r: .6 }); for (let i = 0; i < 8; i++) K.forme((c, S) => c.arc((.325 + i * .05) * S, .26 * S, .022 * S, 0, 7), { alb: '#c9c2b0', h: .72, r: .6 }); garde(K, .27, .07, .46, .27); K.rect(0, 0, 1, .035, { ...PIERRE, h: .85 }); },
    b(K) { K.fond(); cadre(K, .3, .08, .4, .76, .05); K.rect(.23, .87, .54, .05, { ...PIERRE, h: .92 }); fenetre(K, .3, .08, .4, .76, { py: 4 }); lames(K, .3, .42, .4, .42, '#a9aca6', 20); garde(K, .27, .07, .46, .27); K.rect(0, 0, 1, .035, { ...PIERRE, h: .85 }); },
  },
  { // 2 Canuts : très hautes fenêtres d'atelier, façade nue
    rdc(K) { K.fond('#cfc7b4', .55, .85, .5); K.arc(.2, 0, .6, .88, PIERRE); K.arc(.25, 0, .5, .83, { alb: '#33402f', h: .35, r: .5 }); fenetre(K, .29, .52, .42, .24, { px: 3, py: 1, bois: '#33402f' }); K.rect(.49, 0, .02, .5, { alb: '#1d2419', h: .25, r: .5 }); },
    a(K) { K.fond(); cadre(K, .3, .1, .4, .8, .03); fenetre(K, .3, .1, .4, .8, { px: 4, py: 7 }); K.rect(.25, .06, .5, .035, { ...PIERRE, h: .85 }); },
    b(K) { K.fond(); cadre(K, .3, .1, .4, .8, .03); fenetre(K, .3, .1, .4, .8, { px: 4, py: 7 }); K.rect(.32, .12, .36, .38, { alb: 'rgba(236,230,214,.75)', h: .3, r: .8 }); K.rect(.25, .06, .5, .035, { ...PIERRE, h: .85 }); },
  },
  { // 3 Logements modernes : loggias et volets roulants
    rdc(K) { K.fond('#d5d2ca', .5, .85, .5); K.rect(.05, .08, .9, .72, { alb: '#8d8f8e', h: .4, r: .5 }); K.rect(.08, .1, .4, .67, VITRE); K.rect(.52, .1, .4, .67, VITRE); K.rect(0, .9, 1, .1, { alb: '#b9b6ae', h: .75, r: .8 }); },
    a(K) { K.fond(); K.rect(.06, .06, .88, .82, { alb: '#6d6c69', h: .18, r: .9 }); K.rect(.12, .08, .76, .74, { alb: '#e8e8e6', h: .24, r: .5 }); K.rect(.14, .1, .35, .7, { ...VITRE, h: .18 }); K.rect(.51, .1, .35, .7, { ...VITRE, h: .18 }); K.rect(.03, .02, .94, .34, { alb: '#e9e7e1', h: .85, r: .8, t: .6 }); K.rect(.03, .37, .94, .02, { alb: '#8b8e90', h: .9, r: .35 }); K.rect(0, 0, 1, .025, { alb: '#8c8981', h: .3, r: .9 }); },
    b(K) { K.fond(); K.rect(.17, .27, .66, .52, { alb: '#f0efec', h: .4, r: .5 }); K.rect(.19, .29, .3, .48, VITRE); K.rect(.51, .29, .3, .48, VITRE); lames(K, .19, .55, .62, .22, '#d8d8d4', 10); K.rect(.14, .24, .72, .03, { alb: '#bdbab2', h: .75, r: .8 }); K.rect(0, 0, 1, .025, { alb: '#8c8981', h: .3, r: .9 }); },
  },
  { // 4 Bureaux : mur-rideau
    rdc(K) { K.fond('#51595e', .4, .4, .3); K.rect(.02, .03, .47, .93, { ...VITRE, alb: '#2d3a42' }); K.rect(.51, .03, .47, .93, { ...VITRE, alb: '#2d3a42' }); },
    a(K) { K.fond('#c9d2d6', .6, .35, .9); K.rect(.015, .28, .475, .69, { ...VITRE, alb: '#34454f', t: .5 }); K.rect(.51, .28, .475, .69, { ...VITRE, alb: '#34454f', t: .5 }); K.rect(.015, .03, .97, .23, { alb: '#8c9aa1', h: .5, r: .25, t: .8 }); },
    b(K) { K.fond('#c9d2d6', .6, .35, .9); K.rect(.015, .28, .475, .69, { ...VITRE, alb: '#3e5059', t: .5 }); K.rect(.51, .28, .475, .69, { ...VITRE, alb: '#2c3b44', t: .5 }); K.rect(.02, .62, .465, .35, { alb: '#b9c0c1', h: .3, r: .3, t: .4 }); K.rect(.015, .03, .97, .23, { alb: '#8c9aa1', h: .5, r: .25, t: .8 }); },
  },
  { // 5 Industrie et commerces
    rdc(K) { bardage(K); K.rect(.12, 0, .76, .82, { alb: '#6f7477', h: .35, r: .5 }); for (let i = 0; i < 14; i++) K.rect(.14, .02 + i * .056, .72, .035, { alb: '#9aa0a3', h: .45, r: .45 }); },
    a(K) { bardage(K); K.rect(.05, .5, .9, .32, { alb: '#d5d6d4', h: .55, r: .5 }); for (let i = 0; i < 4; i++) K.rect(.07 + i * .22, .53, .2, .26, VITRE); },
    b(K) { bardage(K); K.rect(.05, .62, .9, .2, { alb: '#d5d6d4', h: .55, r: .5 }); for (let i = 0; i < 4; i++) K.rect(.07 + i * .22, .64, .2, .16, VITRE); },
  },
  { // 6 Monuments : pierre de taille
    rdc(K) { blocs(K, 5, 11, 218); K.arc(.2, 0, .6, .88, { ...PIERRE, h: .85 }); K.arc(.26, 0, .48, .81, { alb: '#241f1b', h: .12, r: .8 }); K.arc(.31, 0, .38, .74, { alb: '#4b3526', h: .2, r: .6 }); },
    a(K) { blocs(K, 5, 11, 218); K.arc(.29, .14, .42, .76, { ...PIERRE, h: .85 }); fenetre(K, .34, .18, .32, .67, { px: 3, py: 6, bois: '#3a3a3c', arc: true }); },
    b(K) { STYLES[6].a(K); },
  },
  { // 7 Maisons
    rdc(K) { STYLES[7].a(K); },
    a(K) { K.fond(); K.rect(.33, .28, .34, .46, { alb: '#eeeae0', h: .6, r: .7 }); fenetre(K, .35, .3, .3, .42, { py: 3 }); lames(K, .15, .28, .17, .46, '#7d8f86'); lames(K, .68, .28, .17, .46, '#7d8f86'); K.rect(.3, .24, .4, .03, PIERRE); },
    b(K) { K.fond(); K.rect(.3, .3, .4, .42, { alb: '#eeeae0', h: .6, r: .7 }); fenetre(K, .32, .32, .36, .38, { px: 2, py: 2 }); K.rect(.27, .26, .46, .03, PIERRE); },
  },
];
function bardage(K) { K.fond('#dcdcd8', .5, .5, .9); for (let i = 0; i < 20; i++) K.rect(i / 20, 0, .022, 1, { alb: '#a9aaa6', h: .3, r: .5, t: .9 }); }

const UNIS = [
  K => K.fond('#fff', .5, .95), K => K.fond('#fff', .5, .92), K => K.fond('#fff', .5, .93),
  K => { K.fond('#f2f0ec', .55, .88); for (const y of [0, .5]) K.rect(0, y, 1, .008, { alb: '#8a877f', h: .3, r: .9, t: .7 }); K.rect(0, 0, .008, 1, { alb: '#8a877f', h: .3, r: .9, t: .7 }); },
  K => { K.fond('#b7c0c4', .6, .35); for (let i = 0; i < 3; i++) K.rect(0, i / 3, 1, .012, { alb: '#565e62', h: .3, r: .4, t: .4 }); K.rect(0, 0, .01, 1, { alb: '#565e62', h: .3, r: .4, t: .4 }); },
  bardage, K => blocs(K, 3, 7, 222, 14, .85), K => K.fond('#fff', .5, .95),
];

const TOITS = [
  K => { // tuiles canal
    K.fond('#5a4a42', .1, .95, .6);
    const nx = 10, ny = 8;
    for (let j = ny; j >= 0; j--) for (let i = 0; i < nx; i++) {
      const g = 205 + alea() * 50 | 0, x = i / nx, y = j / ny, n = 9;
      for (let k = 0; k < n; k++) { const t = (k + .5) / n * 2 - 1, h = Math.sqrt(1 - t * t); K.rect(x + (k / n) * .098, y, .098 / n + .002, .128, { alb: `rgb(${g * (.6 + .4 * h) | 0},${g * (.6 + .38 * h) | 0},${g * (.58 + .36 * h) | 0})`, h: .2 + .6 * h, r: .85, t: 1 }); }
      K.rect(x, y, .098, .014, { alb: 'rgba(30,18,12,.55)', h: .25, r: .9, t: 1 });
    }
  },
  K => { K.fond('#d6d3cc', .5, .95); const n = K.S * 9; for (let i = 0; i < n; i++) { const g = 130 + alea() * 125 | 0, r = .003 + alea() * .005; K.rect(alea(), alea(), r, r, { alb: `rgb(${g},${g - 3},${g - 8})`, h: .3 + alea() * .5, r: .95, t: .8 }); } },
  K => { K.fond('#c3c9cc', .5, .42, .6); for (let i = 0; i < 5; i++) K.rect(i / 5, 0, .018, 1, { alb: '#e4e8ea', h: .9, r: .35, t: .5 }); },
  K => { K.fond('#d2d5d8', .5, .45); for (let i = 0; i < 4; i++) { K.rect(0, i / 4, 1, .01, { alb: '#7b8084', h: .35, r: .5, t: .8 }); for (let k = 0; k < 8; k++) K.forme((c, S) => c.arc((k + .5) / 8 * S, (i / 4 + .04) * S, .008 * S, 0, 7), { alb: '#aab0b4', h: .8, r: .4, t: .8 }); } },
  K => { K.fond('#c9c6c0', .5, .92); const n = K.S * 14; for (let i = 0; i < n; i++) { const g = 120 + alea() * 135 | 0, r = .002 + alea() * .003; K.rect(alea(), alea(), r, r, { alb: `rgb(${g},${g},${g})`, h: .35 + alea() * .3, r: .9, t: 1 }); } },
];

// Construit les deux tableaux de textures. `rendre` permet d'afficher la progression.
export async function atlas(S, progres = () => {}, rendre = () => new Promise(r => setTimeout(r))) {
  graine = 7;
  const alb = new Uint8Array(S * S * 4 * NB), rel = new Uint8Array(S * S * 4 * NB), K = new Couche(S);
  const dessins = [];
  STYLES.forEach((s, i) => dessins.push(s.rdc, s.a, s.b, UNIS[i]));
  dessins.push(...TOITS);
  let t0 = performance.now();
  for (let l = 0; l < NB; l++) {
    dessins[l](K);
    const A = K.a.getImageData(0, 0, S, S).data, B = K.b.getImageData(0, 0, S, S).data, T = K.t.getImageData(0, 0, S, S).data, o = l * S * S * 4, f = S / 256 * 1.6;
    const H = (x, y) => B[(((y + S) % S) * S + (x + S) % S) * 4];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const s = (y * S + x) * 4, d = o + ((S - 1 - y) * S + x) * 4;
      alb[d] = A[s]; alb[d + 1] = A[s + 1]; alb[d + 2] = A[s + 2]; alb[d + 3] = T[s];
      const gx = (H(x - 1, y) - H(x + 1, y)) / 255 * f, gy = (H(x, y + 1) - H(x, y - 1)) / 255 * f, n = 127 / Math.hypot(gx, gy, 1);
      rel[d] = 128 + gx * n; rel[d + 1] = 128 + gy * n; rel[d + 2] = B[s + 1]; rel[d + 3] = B[s + 2];
    }
    if (performance.now() - t0 > 40) { progres(l / NB); await rendre(); t0 = performance.now(); }
  }
  const tex = (d, srgb) => {
    const t = new THREE.DataArrayTexture(d, S, S, NB);
    t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { albedo: tex(alb, true), relief: tex(rel, false) };
}

export function feuillage(S = 256) {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  graine = 99;
  for (let i = 0; i < 230; i++) {
    const a = alea() * 6.28, r = Math.sqrt(alea()) * S * .43, px = S / 2 + Math.cos(a) * r, py = S / 2 + Math.sin(a) * r, v = 95 + alea() * 90, l = S * (.035 + alea() * .035);
    x.save(); x.translate(px, py); x.rotate(alea() * 6.28); x.fillStyle = `rgb(${v * .66 | 0},${v * .78 | 0},${v * .42 | 0})`;
    x.beginPath(); x.moveTo(0, -l); x.quadraticCurveTo(l * .95, -l * .2, 0, l); x.quadraticCurveTo(-l * .95, -l * .2, 0, -l); x.fill();
    x.strokeStyle = 'rgba(210,230,150,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -l); x.lineTo(0, l); x.stroke(); x.restore();
  }
  // couleur prolongée sous l'alpha pour éviter les liserés sombres
  const im = x.getImageData(0, 0, S, S); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 20) { im.data[i] = 78; im.data[i + 1] = 108; im.data[i + 2] = 42; }
  const t = new THREE.DataTexture(new Uint8Array(im.data.buffer), S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
