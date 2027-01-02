// Mefstique, l'homme moustique. « Quand le mystère devient puissance. »
// Son visage, son armure, ses costumes à débloquer et ses tenues de ville sont dans mefstique/.
import { VolInsecte } from '../pouvoirs/volinsecte.js';
import { Piqure } from '../pouvoirs/piqure.js';
import { Essaim } from '../pouvoirs/essaim.js';
import { VisionSang } from '../pouvoirs/visionsang.js';
import { Supersonique } from '../pouvoirs/supersonique.js';
import { Accroche } from '../pouvoirs/accroche.js';
import { shader, pieces, morphologie } from './mefstique/armure.js';
import { SKINS } from './mefstique/skins.js';
import { CIVIL } from './mefstique/civil.js';

const AILES = [
  { racine: [.05, 1.42, -.1], attaque: [[0, 0], [.3, .2], [.7, .38], [1.12, .46]], fuite: [[0, -.14], [.3, -.2], [.42, -.08], [.66, -.04], [.76, .1], [.95, .2], [1.12, .46]] },
  { racine: [.045, 1.3, -.1], decalage: .8, attaque: [[0, 0], [.26, -.12], [.5, -.42], [.62, -.82]], fuite: [[0, -.12], [.1, -.34], [.2, -.4], [.3, -.62], [.42, -.66], [.62, -.82]] },
];

export default {
  id: 'mefstique',
  nom: 'Mefstique',
  texte: 'L’homme moustique. Il vole, pique et boit l’énergie.',
  couleurs: ['#17131a', '#b0121f', '#ff3038'],
  mouvement: { marche: 3.2, course: 11, saut: 11, gravite: 21 },
  energie: .5,
  pouvoirs: [
    { classe: VolInsecte, bouton: 'bas' },
    { classe: Piqure, bouton: 'a', options: { enchaine: VolInsecte } },
    { classe: Essaim, bouton: 'c' },
    { classe: VisionSang, bouton: 'd' },
    { classe: Supersonique, bouton: 'b', options: { enchaine: VolInsecte } },
    { classe: Accroche, bouton: null },
  ],
  skins: SKINS,
  // Le corps en costume : ce que le moteur fabrique et anime.
  habiller(id) {
    const s = SKINS.find(s => s.id === id) ?? SKINS[0], P = s.palette;
    return { id: `mefstique-${s.id}`, morphologie, accessoires: { pieces: pieces(P, s.options), ailes: { veine: P.veine, voile: P.voile, paires: AILES } }, costume: { vernis: .35, glsl: shader(P, s.motif) } };
  },
  civil: CIVIL,
};
