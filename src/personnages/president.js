// Le Président Quenelle, patron du FC Traboules : un personnage inventé, bavard et très susceptible.
const COSTUME = { couleur: '#232a4a', rug: .7 }, CREME = { couleur: '#e9e2d2', rug: .7 }, OR = { couleur: '#d6a332', rug: .3, met: .7 }, VIOLET = { couleur: '#6a3fa0', rug: .8 }, JAUNE = { couleur: '#f0c040', rug: .8 }, PEAU = { couleur: '#d09a7c', rug: .55 }, GRIS = { couleur: '#e6e3de', rug: .9 }, NOIR = { couleur: '#15151a', rug: .35 };

function pieces({ J, V, boule, cone, piece, THREE }) {
  // ventre bien rempli, veste boutonnée
  boule('dos', V(0, 1.1, .045), V(.2, .185, .185), COSTUME); boule('torse', V(0, 1.25, .035), V(.185, .15, .15), COSTUME);
  for (const y of [1.02, 1.1, 1.18]) boule('dos', V(0, y, .232 - Math.abs(y - 1.1) * .22), .011, OR, 1);
  // écharpe du club, violette et jaune
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, b = (i + 1) / 22 * Math.PI * 2, P = t => V(Math.sin(t) * .1, 1.5 + Math.cos(t) * -.018, Math.cos(t) * .098); cone('torse', P(a), P(b), .034, .034, i % 4 < 2 ? VIOLET : JAUNE, 7); }
  for (const c of [1, -1]) for (let i = 0; i < 7; i++) cone('torse', V(c * .07, 1.47 - i * .055, .125 + Math.sin(i / 6 * 2.4) * .07), V(c * .072, 1.415 - i * .055, .125 + Math.sin((i + 1) / 6 * 2.4) * .07), .03, .03, i % 2 ? VIOLET : JAUNE, 6);
  // tête : crâne lisse, couronne et grosse moustache blanches, joues rondes
  for (const c of [1, -1]) {
    boule('tete', V(c * .083, 1.69, .004), V(.012, .028, .018), PEAU); boule('tete', V(c * .043, 1.668, .078), V(.028, .024, .024), { couleur: '#d98a74', rug: .5 }, 2);
    for (let i = 0; i < 9; i++) boule('tete', V(c * (.078 - i * .0085), 1.7 - (i % 2) * .02, -.03 - i * .0085), V(.022, .026, .022), GRIS, 1);
    for (let i = 0; i < 6; i++) boule('tete', V(c * (.006 + i * .011), 1.648 - i * i * .0008 + (i === 5 ? .012 : 0), .117 - i * .0055), V(.012, .012 - i * .001, .011), GRIS, 1);
    boule('tete', V(c * .033, 1.722, .094), V(.013, .012, .008), { couleur: '#f7f5f0', rug: .2 }, 2); boule('tete', V(c * .032, 1.721, .101), .0055, NOIR, 1); cone('tete', V(c * .014, 1.747, .102), V(c * .055, 1.756, .088), .008, .006, GRIS, 5);
    const s = c > 0 ? 'G' : 'D'; cone('main' + s, J['main' + s].p.clone().add(V(-c * .012, .014, 0)), J['main' + s].p.clone().add(V(c * .004, -.004, 0)), .036, .034, CREME, 9); boule('pied' + s, V(J['pied' + s].p.x, .05, .06), V(.05, .045, .15), NOIR);
  }
  boule('tete', V(0, 1.685, .113), V(.02, .02, .02), { couleur: '#d5826c', rug: .45 });
  // montre à gousset
  const m = new THREE.TorusGeometry(.05, .004, 4, 16, Math.PI); m.rotateZ(Math.PI); m.translate(.07, 1.06, .218); piece('dos', m, OR);
}

export default {
  id: 'president',
  nom: 'Président Quenelle',
  morphologie: { epaules: 1.02, hanches: 1.2, muscle: 1, jambes: 1 }, taille: .95,
  saluts: ['Bonjour jeune homme !', 'Tu n’aurais pas vu un moustique ?', 'Jolie tenue. Combien pour le maillot ?', 'Je signe un autographe ?', 'Toi, tu as une tête de numéro 10.', 'Ta voiture bloque ma statue.'],
  repliques: ['Aïe ! Je porte réclamation !', 'Un moustique ? En décembre ?', 'Je convoque la presse !', 'C’est un complot des Verts !', 'Pas sur le costume !', 'Mon avocat adore les insectes.', 'Ça gratte ! Ça gratte !', 'Je ferai un communiqué !', 'Et la vidéo, elle dit quoi ?'],
  accessoires: { pieces, vernis: 0 },
  costume: {
    vernis: 0, couleurs: ['#232a4a', '#6a3fa0', '#f0c040'],
    glsl: `
  vec3 bleu = teinte(35., 42., 74.), creme = teinte(236., 230., 216.), peau = teinte(208., 154., 124.); c = bleu; rug = .75;
  float ray = trait(fract(p.x * 32.) - .5, .035); c = mix(c, bleu * 1.9, ray * step(p.y, 1.5) * (1. - smoothstep(.2, .7, fwidth(p.x * 32.))));
  c = mix(c, creme, zone(.012 + (p.y - 1.3) * .38 - abs(p.x)) * step(1.3, p.y) * step(p.y, 1.5) * step(0., p.z));
  float bras = length(p.xy - vec2(sign(p.x) * .19, 1.435)); c = mix(c, peau, zone(bras - .47) * step(.3, abs(p.x)));
  c = mix(c, vec3(.012), zone(.075 - p.y)); if (p.y > 1.52) { c = peau; rug = .5; c = mix(c, peau * vec3(1.04, .72, .64), .5 * zone(1. - length((vec2(abs(p.x), p.y) - vec2(.045, 1.67)) / vec2(.03, .025))) * step(0., p.z)); c = mix(c, teinte(120., 50., 48.), zone(1. - length((p.xy - vec2(0., 1.63)) / vec2(.02, .007))) * step(.05, p.z)); }`,
  },
};
