// Où marcher : le long des chaussées, sur les places et dans les parcs, sans traverser les murs. Tout vient de la carte du sol de la ville.
const CASE = 32, PORTEE = 9;      // PORTEE : au-delà de cette distance à la chaussée, on flâne librement

export class Trottoirs {
  constructor(monde) {
    this.m = monde; this.D = monde.D; this.W = monde.collisions; const P = this.D.passages, q = 1 / this.D.q; this.cases = new Map();
    for (let i = 0; i < P.x.length; i++) {      // passages piétons : leurs deux bouts, prolongés jusqu'au trottoir
      const a = P.a[i] / 1800 * Math.PI, x = P.x[i] * q, z = P.z[i] * q, bout = c => { for (let l = P.l[i] / 20 + .5; l < P.l[i] / 20 + 6; l += .5) { const u = x - Math.sin(a) * l * c, v = z + Math.cos(a) * l * c; if (this.libre(u, v)) return [u, v]; } return null; }, p = { x, z, a: bout(-1), b: bout(1) };
      if (p.a && p.b) for (const [u, v] of [p.a, p.b]) { const k = this.cle(u, v); (this.cases.get(k) ?? this.cases.set(k, []).get(k)).push(p); }
    }
  }
  cle(x, z) { return Math.floor(x / CASE) + ',' + Math.floor(z / CASE); }
  // Hors de la chaussée et de l'eau.
  libre(x, z) { const D = this.D; return D.dedans(x, z, 20) && D.distance(x, z, 0) < -.3 && D.distance(x, z, 3) < -1.5; }
  sol(x, z) { const D = this.D; return D.distance(x, z, 3) > -8 ? Math.max(D.sol(x, z), D.tablier(x, z)) : D.sol(x, z); }
  // Un endroit dégagé où faire apparaître quelqu'un : ni toit, ni mur, ni voiture garée.
  place(x, z) { const W = this.W; return this.libre(x, z) && W.grilles.has(W.cle(x, z)) && Math.abs(W.appui(x, z) - this.D.sol(x, z)) < .35; }
  // Cap à suivre pour longer la chaussée dans un sens (1 ou -1), à `ecart` mètres du bord. Rien si elle est trop loin.
  longer(x, z, sens, ecart) {
    const D = this.D, d = D.distance(x, z, 0); if (d < -PORTEE) return null; const e = 1.2, gx = D.distance(x + e, z, 0) - D.distance(x - e, z, 0), gz = D.distance(x, z + e, 0) - D.distance(x, z - e, 0), l = Math.hypot(gx, gz); if (l < .5) return null;
    const ux = gx / l, uz = gz / l, k = Math.max(-1.2, Math.min(1.2, (-ecart - d) * .7)); return Math.atan2(-uz * sens + ux * k, ux * sens + uz * k);
  }
  // Un mur, un arbre ou une voiture garée devant ? Renvoie la distance libre.
  devant(x, y, z, cap, max = 2.4) { return this.W.rayon({ x, y: y + .8, z }, { x: Math.sin(cap), y: 0, z: Math.cos(cap) }, max, false)?.t ?? max; }
  // Le passage piéton qui commence ici, orienté : { de, vers }.
  passage(x, z, r = 3.4) {
    for (const p of this.cases.get(this.cle(x, z)) ?? []) for (const [de, vers] of [[p.a, p.b], [p.b, p.a]]) if (Math.hypot(de[0] - x, de[1] - z) < r) return { de, vers, p };
    return null;
  }
}
