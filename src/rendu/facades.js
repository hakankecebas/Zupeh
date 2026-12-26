// Façades dessinées d'après un relevé : le plan (tools/facades.py, fonction `coder`) dit où est chaque ouverture, ce shader la dessine.
// Tout est calculé au pixel, donc net de près. Les fenêtres sont en retrait et les loggias creuses : on suit le regard jusqu'au fond de l'ouverture.
export const LARGEUR_PLAN = 2048;

export const FACADE = `precision highp usampler2D;
uniform usampler2D uPlan;
uvec4 plan(int i){ return texelFetch(uPlan, ivec2(i & ${LARGEUR_PLAN - 1}, i >> 11), 0); }
float bande(float x, float demi, float e){ return 1. - smoothstep(demi - e * .5, demi + e * .5, abs(x)); }
// Trait répété tous les « pas » mètres, qui se fond en gris moyen quand il devient plus fin qu'un pixel.
float traits(float x, float pas, float demi, float e){ float d = (abs(fract(x / pas - .5) - .5)) * pas; return mix(bande(d, demi, e), 2. * demi / pas, smoothstep(pas * .25, pas * .7, e)); }
struct Baie { vec3 c; float rugueux, metal, lueur, part; vec3 n; };

// p : mètres depuis le bord du mur et le pied du bâtiment. regard : du mur vers l'œil, repère du mur. nu : enduit déjà sali, à sa couleur.
Baie facade(int o, vec2 p, vec3 regard, float e, float graine, vec3 mur, inout vec3 nu, bool details){
  Baie r = Baie(nu, .9, 0., 0., 0., vec3(0., 0., 1.));
  uvec4 a = plan(o), b = plan(o + 1); int n = int(a.z), nb = int(b.w | plan(o + 2).w << 8u); bool ancien = (a.w & 2u) != 0u, cadre = ancien || (a.w & 1u) != 0u;
  float rdc = float(b.x | b.y << 8u) * .02, P = float(b.z) * .02; bool sol = p.y < rdc; int f = int(floor((p.y - rdc) / P));
  // bandeau de pierre au-dessus du rez-de-chaussée ancien, joint de dalle ailleurs
  if (n > 0) { if (ancien) { float h = p.y - rdc; nu = mix(nu, nu * 1.18 + .02, bande(h - .02, .1, e)); nu *= 1. - .35 * bande(h + .13, .05, e); } else if (!sol) nu *= 1. - .22 * traits(p.y - rdc, P, .015, e); }
  nu *= mix(.72, 1., smoothstep(-.1, .5, p.y));
  if (p.y < 0. || (!sol && f >= n)) return r;
  int i = clamp(int(p.x * 4.), 0, nb * 2 - 1); uvec4 s = plan(o + 4 + i / 2); int k = int((i & 1) == 0 ? (sol ? s.y : s.x) : (sol ? s.w : s.z)); if (k == 0) return r;
  int m = o + 4 + nb + 2 * (sol ? k - 1 : int(a.y) + (k - 1) * n + f); uvec4 t = plan(m), u = plan(m + 1); int genre = int(t.w & 7u); if (genre == 0) return r;
  float demi = float(t.z) * .025, haut = float(u.y) * .02, ferme = float(t.w >> 3u) / 31., x = p.x - float(t.x | t.y << 8u) * .05, y = p.y - (sol ? 0. : rdc + float(f) * P) - float(u.x) * .02;
  uint q = u.z | u.w << 8u; vec3 volet = lin(vec3(float(q >> 11u) / 31., float((q >> 5u) & 63u) / 63., float(q & 31u) / 31.));
  float d = max(abs(x) - demi, abs(y - haut * .5) - haut * .5), arc = min(demi, .95);
  bool cintre = genre >= 6; if (cintre && y > haut - arc) d = (length(vec2(x / demi, (y - haut + arc) / arc)) - 1.) * arc;
  float allege = float(u.x) * .02, h1 = hash(vec2(float(m & 1023), graine)), h2 = hash(vec2(graine, float(m >> 1 & 511)));
  bool loggia = genre == 3, vitrine = genre == 4;
  // tour de fenêtre en pierre, appui et son ombre
  if (cadre && !loggia) { float l = ancien ? .17 : .09; nu = mix(nu, mix(nu * 1.15, vec3(.50, .47, .41) * (.35 + dot(nu, vec3(.7))), .6), bande(d - l * .5, l * .5, e)); nu *= 1. - .25 * bande(d - l, .012, e); }
  if ((genre == 1 || genre == 7) && allege > .3) { float la = bande(x, demi + .09, e); nu = mix(nu, nu * 1.2 + .02, bande(y + .05, .05, e) * la); nu *= 1. - .4 * bande(y + .15, .05, e) * la; }
  r.part = 1. - smoothstep(-e * .5, e * .5, d); if (r.part <= 0.) return r;

  // fond de l'ouverture : tableau, plafond, sol, ou menuiserie
  float prof = loggia ? 1.3 : vitrine ? .4 : genre == 5 || genre == 6 ? .35 : ancien ? .28 : .17; vec3 v = vec3(-regard.xy, max(regard.z, .1)); v.xy = mix(vec2(-1.), vec2(1.), greaterThanEqual(v.xy, vec2(0.))) * max(abs(v.xy), 1e-4); float fond = 1. - smoothstep(.12, .3, e); vec2 g = vec2(x, y);
  if (fond > 0.) {
    float tz = prof / v.z, tx = ((v.x > 0. ? demi : -demi) - x) / v.x, ty = ((v.y > 0. ? haut : 0.) - y) / v.y, tm = min(tx, ty);
    if (cintre && y > haut - arc) tm = max(tm, tz);
    if (tm < tz && fond > .5) {
      float z = tm * v.z / prof; r.c = (loggia ? mur * .8 : mur * .92) * mix(.85, loggia ? .32 : .5, z); r.n = tx < ty ? vec3(-sign(v.x), 0., 0.) : vec3(0., -sign(v.y), 0.); if (tx >= ty && v.y > 0.) r.c *= .55;
      g = vec2(1e3); r.rugueux = .9;
    } else g = clamp(vec2(x, y) + v.xy * tz * fond, vec2(-demi, 0.), vec2(demi, haut));
  }
  if (g.x < 1e2) {
    float ombre = mix(.45, 1., smoothstep(0., loggia ? 1.6 : .4, haut - g.y)) * mix(.75, 1., smoothstep(0., loggia ? .8 : .18, demi - abs(g.x)));
    vec3 verre = vec3(.016, .021, .026) * (.6 + h2); vec3 bois = ancien ? (h2 < .55 ? vec3(.62, .60, .55) : h2 < .8 ? vec3(.30, .32, .31) : vec3(.20, .13, .085)) : (h2 < .8 ? vec3(.72) : vec3(.12));
    float cadreF = 0., vitre = 1., L = demi * 2., H = haut; vec3 c = verre;
    if (loggia) {      // mur du fond, porte-fenêtre, garde-corps au premier plan
      float w = demi * .74, hp = min(2.15, haut - .1), dd = max(abs(g.x) - w, g.y - hp); vitre = 1. - smoothstep(-e, e, dd);
      cadreF = max(bande(dd + .04, .04, e), traits(g.x + w, 2. * w / max(1., floor(w * 2. / .85 + .5)), .035, e)) * vitre; c = mix(mur * .72, mix(verre, bois, cadreF), vitre); vitre *= 1. - cadreF; ombre *= .62;
    } else if (vitrine || (genre == 6 && h1 < .55)) {
      float ens = vitrine && L > 2.2 && haut > 2.2 ? .5 : 0., pas = L / max(1., floor(L / 1.7 + .5)); vec3 dev = h1 < .3 ? vec3(.045, .05, .055) : h1 < .5 ? vec3(.10, .035, .03) : h1 < .7 ? vec3(.035, .06, .05) : h1 < .85 ? vec3(.05, .07, .12) : vec3(.35, .32, .27);
      cadreF = max(max(bande(d + .05, .05, e), traits(g.x + demi, pas, .035, e)), 1. - smoothstep(.32 - e, .32 + e, g.y)); cadreF = max(cadreF, smoothstep(-e, e, g.y - haut + ens) * step(.01, ens));
      vec3 dedans = mix(vec3(.05, .042, .034), vec3(.17, .14, .10), h2 * (1. - smoothstep(.3, 1.9, g.y))) * (.55 + .9 * hash(floor(vec2(g.x * 1.6 + 40., g.y * 1.3)) + graine)); c = mix(dedans, dev, cadreF); vitre = 1. - cadreF;
    } else if (genre == 5 || genre == 6) {      // porte pleine, vitrée au-dessus
      vec3 po = h2 < .4 ? vec3(.085, .05, .028) : h2 < .6 ? vec3(.03, .06, .045) : h2 < .8 ? vec3(.035, .05, .08) : vec3(.16, .15, .14); float im = smoothstep(-e, e, g.y - min(2.25, haut * .82)), ve = L > 1.15 ? bande(g.x, .012, e) : 0.;
      vec2 pa = abs(fract(vec2(g.x / (L > 1.15 ? demi : L), g.y / .75) + vec2(0., .1)) - .5); float mo = bande(max(pa.x * demi, pa.y * .75) - .3 * min(demi, 1.), .012, e); c = mix(po * (1. - .6 * max(ve, mo)), mix(verre, po, max(bande(d + .04, .04, e), traits(g.x, .45, .02, e))), im); vitre = im * .8;
    } else {      // fenêtre : dormant, vantaux, petits bois en ville ancienne, rideaux
      float nv = max(1., floor(L / (ancien ? .62 : .95) + .5)); vec2 bo = vec2(demi - abs(g.x), min(g.y, haut - g.y)); cadreF = max(max(1. - smoothstep(.06 - e * .5, .06 + e * .5, min(bo.x, bo.y)), cintre ? bande(d + .04, .04, e) : 0.), nv > 1. ? traits(g.x + demi, L / nv, ancien ? .045 : .04, e) : 0.);
      if (ancien) cadreF = max(cadreF, .9 * traits(g.y, haut / max(2., floor(haut / .52 + .5)), .016, e)); if (genre == 2 && !ancien) cadreF = max(cadreF, bande(g.y - .5, .03, e));
      float ri = step(.42, h1) * smoothstep(.0, .02, abs(g.x) - demi * (.35 + .55 * h2)) * (.8 + .2 * cos(g.x * 60.) * (1. - smoothstep(.02, .06, e))); c = mix(verre, vec3(.30, .285, .26) * .6, ri * .8); vitre = (1. - cadreF) * (1. - .6 * ri); c = mix(c, bois, cadreF);
    }
    if (ferme > 0. && !loggia && !vitrine) {      // volet roulant ou persienne, à la couleur vue sur place
      float vo = smoothstep(-e, e, g.y - haut * (1. - ferme)), la = traits(g.y, .07, .014, e); vec3 cv = volet * (1. - .45 * la); if (ancien) cv *= 1. - .5 * bande(g.x, .012, e); c = mix(c, cv, vo); vitre *= 1. - vo;
    }
    r.c = c * ombre; r.rugueux = mix(.65, .1, vitre); r.metal = .5 * vitre * (loggia ? .4 : 1.); r.lueur = vitre * step(.55, h1) * (.4 + h2 * .8);
  }
  // garde-corps au nu de la façade
  if ((loggia || (genre == 2 && !sol)) && allege < .5 && details) {
    float zone = 1. - smoothstep(1. - e, 1. + e, y); bool plein = loggia && fract(graine * .37) < .45; float ga = plein ? zone * step(.09, y) : max(bande(y - .97, .03, e), zone * max(traits(x, .115, .011, e), bande(y - .1, .02, e)));
    vec3 cg = plein ? mix(mur * 1.05, vec3(.16, .19, .2), step(.7, fract(graine * .61))) : ancien ? vec3(.018) : vec3(.05); r.c = mix(r.c, cg, ga); r.metal *= 1. - ga; r.lueur *= 1. - ga; r.rugueux = mix(r.rugueux, .6, ga); if (ga > .5) r.n = vec3(0., 0., 1.);
  }
  return r;
}`;
