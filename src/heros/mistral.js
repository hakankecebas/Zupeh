// Héros provisoire n° 2 : montre qu'une autre fiche donne un autre corps, un autre costume et d'autres pouvoirs.
import { Vol } from '../pouvoirs/vol.js';
import { Rafale } from '../pouvoirs/rafale.js';

export default {
  id: 'mistral',
  nom: 'Mistral',
  texte: 'Vole avec le vent du Rhône et fonce en rafales.',
  morphologie: { epaules: 1.1, hanches: .92, muscle: 1.12, jambes: 1.04 },
  mouvement: { marche: 3.2, course: 10, saut: 11, gravite: 20 },
  pouvoirs: [
    { classe: Vol, bouton: 'bas' },
    { classe: Rafale, bouton: 'a' },
  ],
  tissu: { haut: .34, bas: .62, long: 1.15, colonnes: 7, rangs: 11, couleur: '#1b8f93', ancrage: [0, .19, -.1], rugosite: .7 },
  costume: {
    vernis: .1, couleurs: ['#e6ebee', '#1b8f93', '#27323c'],
    glsl: `
  vec3 blanc = teinte(226., 232., 236.), bleu = teinte(24., 138., 146.), fonce = teinte(38., 50., 62.), argent = vec3(.75, .8, .84);
  c = blanc; rug = .6;
  // courants d'air qui s'enroulent autour du corps
  float a = atan(p.x, p.z + .001); float o = sin(p.y * 13. + a * 2. + sin(p.y * 5.) * 1.4);
  float onde = zone(o - .55) * step(p.y, 1.5); c = mix(c, bleu, onde); float li = trait(o - .55, .05) * step(p.y, 1.5); c = mix(c, argent, li); met = li * .6;
  float flanc = zone(abs(p.x) - .118 - (p.y - 1.1) * .12) * step(p.y, 1.42) * step(1., p.y); c = mix(c, fonce, flanc * step(abs(p.x), .21));
  vec2 e = vec2(p.x, p.y - 1.36); float r = length(e), sp = trait(sin(atan(e.y, e.x) + r * 85.), .35) * zone(.062 - r) * step(0., p.z); c = mix(c, vec3(.95), zone(.07 - r) * step(0., p.z)); c = mix(c, bleu, sp); lueur += sp * vec3(.02, .22, .24);
  float ce = trait(p.y - 1.0, .024); c = mix(c, fonce, ce);
  float bras = length(p.xy - vec2(sign(p.x) * .205, 1.435)); c = mix(c, fonce, zone(bras - .33) * step(.3, abs(p.x))); c = mix(c, argent, trait(bras - .33, .01) * step(.3, abs(p.x)));
  float hb = .42 + .05 * p.z * 10.; c = mix(c, fonce, zone(hb - p.y)); c = mix(c, argent, trait(p.y - hb, .01));
  if (p.y > 1.56) {   // casque ouvert sur le bas du visage
    float vis = zone(1.694 - p.y) * zone(p.z - .035) * zone(p.y - 1.585); c = mix(bleu, teinte(196., 142., 112.), vis); rug = mix(.4, .6, vis);
    vec2 y = vec2(abs(p.x) - .034, p.y - 1.728); float d = length(y / vec2(.03, .012)) - 1.; float v = zone(-d) * step(0., p.z); c = mix(c, vec3(.9, 1., 1.), v); lueur += v * vec3(.3, .7, .75);
    c = mix(c, argent, trait(p.x, .007) * step(1.74, p.y)); float b = trait(p.y - 1.652, .0025) * step(abs(p.x), .022) * step(.05, p.z); c = mix(c, teinte(130., 70., 60.), b);
  }`,
  },
};
