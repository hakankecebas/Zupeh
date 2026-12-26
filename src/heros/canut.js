// Héros provisoire n° 1, en attendant la fiche de Hakan : une fileuse, hommage aux canuts, les tisseurs de soie lyonnais.
import { Balancier } from '../pouvoirs/balancier.js';
import { Traction } from '../pouvoirs/traction.js';
import { Escalade } from '../pouvoirs/escalade.js';

export default {
  id: 'canut',
  nom: 'Canut',
  texte: 'Se balance au bout d’un fil de soie et grimpe aux façades.',
  morphologie: { epaules: .93, hanches: 1.03, muscle: .92, jambes: 1.03, poitrine: 1.12 },
  mouvement: { marche: 3.2, course: 11.5, saut: 9.5, gravite: 23 },
  // bouton : 'a' (principal, à garder appuyé), 'b', 'c', ou null pour un pouvoir permanent
  pouvoirs: [
    { classe: Balancier, bouton: 'a', options: { couleur: '#fff3d6' } },
    { classe: Traction, bouton: 'b', options: { couleur: '#fff3d6' } },
    { classe: Escalade, bouton: null },
  ],
  tissu: { haut: .1, bas: .17, long: .95, colonnes: 3, rangs: 12, couleur: '#d9962f', ancrage: [0, .2, -.075], rugosite: .35 },
  // Costume : p = position au repos (m), n = normale. À remplir : c couleur, rug rugosité, met métal, lueur.
  costume: {
    vernis: .25, couleurs: ['#341e48', '#d9a441', '#e2d6be'],
    glsl: `
  vec3 prune = teinte(52., 30., 72.), or_ = teinte(222., 170., 70.), ivoire = teinte(226., 214., 190.);
  c = prune; rug = .48;
  // losanges jacquard sur le torse et les cuisses
  vec2 q = vec2(p.x, p.y * .62) * 21.; vec2 l = vec2(q.x + q.y, q.x - q.y); vec2 g = abs(fract(l) - .5);
  float motif = trait(.5 - max(g.x, g.y), .035) * step(abs(p.x), .2) * smoothstep(1.02, 1.08, p.y) * step(p.y, 1.5);
  c = mix(c, prune * 2.4, motif);
  // plastron ivoire en V, bordé d'or
  float v = p.y - 1.13 - abs(p.x) * 2.35; float pl = zone(v) * step(p.y, 1.53) * (1. - step(.21, abs(p.x)));
  c = mix(c, ivoire, pl); float bord = trait(v, .011) * step(p.y, 1.53) * (1. - step(.19, abs(p.x))); c = mix(c, or_, bord); met = bord * .8; rug = mix(rug, .3, bord);
  // navette dorée sur la poitrine
  vec2 e = vec2(p.x, p.y - 1.385); float em = zone(.018 - abs(e.y) - e.x * e.x * 9.) * step(abs(p.x), .06) * step(0., p.z);
  c = mix(c, or_, em); met = max(met, em * .9); rug = mix(rug, .25, em);
  // ceinture, gants et bottes
  float ce = trait(p.y - 1.01 - p.x * p.x * .8, .018); c = mix(c, or_, ce); met = max(met, ce * .8);
  float bras = length(p.xy - vec2(sign(p.x) * .19, 1.435));
  float ga = zone(bras - .39) * step(.3, abs(p.x)); c = mix(c, ivoire, ga); float lg = trait(bras - .39, .009) * step(.3, abs(p.x)); c = mix(c, or_, lg); met = max(met, lg * .8);
  float hb = .33 + .07 * smoothstep(-.05, .06, p.z); float bo = zone(hb - p.y); c = mix(c, ivoire, bo); float lb = trait(p.y - hb, .009); c = mix(c, or_, lb); met = max(met, lb * .8);
  c = mix(c, vec3(.02), zone(.022 - p.y));
  // ligne d'or sur le flanc des jambes
  float fl = trait(p.z - .005, .008) * step(p.y, .95) * step(hb, p.y) * step(.12, abs(p.x)); c = mix(c, or_, fl);
  // masque : verres clairs cernés de noir
  if (p.y > 1.6 && p.z > .02) {
    vec2 o = vec2(abs(p.x) - .036, p.y - 1.722); o = mat2(.92, .39, -.39, .92) * o; float d = length(o / vec2(.031, .0175)) - 1.;
    float cerne = zone(.42 - d), verre = zone(-d); c = mix(c, vec3(.01), cerne); c = mix(c, vec3(.92, .95, 1.), verre); rug = mix(rug, .12, verre); lueur += verre * vec3(.35, .38, .42);
    float m = trait(p.x, .004) * step(1.745, p.y); c = mix(c, or_, m);
  }
  float cap = trait(p.z + .01 + (p.y - 1.7) * .3, .006) * step(1.62, p.y); c = mix(c, or_, cap);`,
  },
};
