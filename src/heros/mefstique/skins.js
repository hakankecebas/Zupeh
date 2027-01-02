// Les costumes de Mefstique. Le premier est porté d'office ; les autres se gagnent : `defi` = { compteur, seuil, texte }, suivi par src/progres.js.
// palette : cuir (fond), plaque (armure), filet (liserés), vif (ce qui brille), ailes.
const ligne = (n, l) => `trait(${n}, ${l})`;

export const SKINS = [
  { id: 'origine', nom: 'Origine', texte: 'Noir et rouge sang.', palette: { cuir: '#1b171e', plaque: '#24202a', filet: '#b0101d', vif: '#ff2a35', veine: '#ff3038', voile: '#5a0a12' } },
  { id: 'tigre', nom: 'Moustique tigre', texte: 'Rayé, rapide et pénible.', defi: { compteur: 'piqures', seuil: 15, texte: 'Réussis 15 piqûres.' },
    palette: { cuir: '#141417', plaque: '#1c1c20', filet: '#e9e6df', vif: '#ffffff', corne: '#ece8df', lunettes: '#e9a400', veine: '#e9e6df', voile: '#2b2b33', lueur: .05 },
    motif: `float ray = max(zone(sin(p.y * 92. + sin(p.z * 14.) * .8) - .25) * max(jambe * step(.1, p.y), bras), zone(sin(p.y * 74. + ax * 30.) - .45) * buste * (1. - devant * step(1.28, p.y)) * step(.06, ax)); c = mix(c, teinte(228., 224., 214.), ray * .92); met *= 1. - ray; rug = mix(rug, .5, ray);` },
  { id: 'lumieres', nom: 'Fête des Lumières', texte: 'Il brille comme un 8 décembre.', defi: { compteur: 'lumignons', seuil: 5, texte: 'Allume 5 lumignons.' },
    palette: { cuir: '#101a38', plaque: '#1a2a5a', filet: '#ff9a2e', vif: '#ffd27a', lunettes: '#ff8a1e', veine: '#ffb04a', voile: '#16224c', lueur: '.9' },
    motif: `vec2 lu = vec2(p.x + p.z, p.y) * 26.; vec2 li = floor(lu), lf = fract(lu) - .5; float h = fract(sin(dot(li, vec2(41.3, 289.1))) * 43758.), pt = smoothstep(.16, .0, length(lf)) * step(.55, h) * (.45 + .55 * sin(uTemps * (1. + h * 2.) + h * 40.)); lueur += vec3(1., .55, .18) * pt * 1.3 * step(p.y, 1.5); c = mix(c, vec3(1., .6, .25), pt * .6);` },
  { id: 'mach', nom: 'Mur du son', texte: 'Profilé, chromé, sans une pique.', defi: { compteur: 'mach', seuil: 3, texte: 'Passe 3 fois le mur du son.' }, options: { piques: 0 },
    palette: { cuir: '#39424e', plaque: '#dfe5ea', filet: '#1577ff', vif: '#5cc4ff', corne: '#dfe5ea', lunettes: '#0a4fd0', veine: '#6cc6ff', voile: '#9fb6c8', rug: '.16', met: '.9', lueur: '.35' } },
  { id: 'antidote', nom: 'Antidote', texte: 'Trempé dans l’insecticide, et toujours là.', defi: { compteur: 'boss-fumigateur', seuil: 1, texte: 'Bats le Fumigateur.' },
    palette: { cuir: '#1d2a1c', plaque: '#3c4a2a', filet: '#8ee000', vif: '#c8ff3a', lunettes: '#5aa800', veine: '#a8f000', voile: '#1d3a10', lueur: '.5' },
    motif: `float co = texture2D(uBruit, vec2(p.x + p.z, p.y * .55 - uTemps * .004) * 1.7).r, cl = smoothstep(.5, .54, co) * smoothstep(.75, 1.25, p.y + co * .4) * step(p.y, 1.5); c = mix(c, teinte(126., 210., 20.), cl * .85); rug = mix(rug, .08, cl); met *= 1. - cl; relief += cl * .003; lueur += vec3(.25, .6, .02) * cl * .25;` },
  { id: 'tension', nom: 'Haute tension', texte: 'Chargé à bloc.', defi: { compteur: 'boss-grillator', seuil: 1, texte: 'Bats Grillator.' }, options: { piques: 1.25 },
    palette: { cuir: '#1a1430', plaque: '#2b2050', filet: '#9a4dff', vif: '#7df3ff', lunettes: '#2ad4ff', veine: '#8ce8ff', voile: '#2a1660', lueur: '.9' },
    motif: `float ar = 0.; for (int i = 0; i < 2; i++) { float s = float(i), z = (texture2D(uBruit, vec2(p.y * 1.3 + s * .3, floor(uTemps * 9. + s * 3.) * .137)).r - .5) * .34; ar += ${ligne('p.x + p.z * .5 - z - .05 + s * .1', '.0016')}; } ar *= step(p.y, 1.5) * step(.1, p.y); lueur += vec3(.35, .85, 1.) * ar * 1.6; c = mix(c, vec3(.7, .95, 1.), min(1., ar));` },
  { id: 'soie', nom: 'Soie des canuts', texte: 'Brodé main, au fil d’or.', defi: { compteur: 'boss-tisseuse', seuil: 1, texte: 'Bats la Tisseuse.' }, options: { piques: .7, foulard: '#8e1230' },
    palette: { cuir: '#e6dcc6', plaque: '#f3ead6', filet: '#c8922a', vif: '#ffc64a', corne: '#c8922a', lunettes: '#7a1024', veine: '#d8a84a', voile: '#efe2c4', rug: '.45', met: '.15', lueur: '.08' },
    motif: `vec2 br = vec2(p.x + p.z * .6, p.y) * 9.; br.x += .5 * mod(floor(br.y), 2.); vec2 bf = fract(br) - .5; float ba = atan(bf.y, bf.x), bd = length(bf), da = zone((.3 + .1 * cos(ba * 6.)) * .9 - bd) - zone((.18 + .07 * cos(ba * 6.)) - bd) + 0.; da = clamp(da, 0., 1.) * step(p.y, 1.5); c = mix(c, teinte(200., 146., 42.), da * .9); met = mix(met, .85, da); rug = mix(rug, .28, da); relief += da * .0008;` },
  { id: 'ombre', nom: 'Ombre', texte: 'On ne voit que ses yeux.', defi: { compteur: 'niveau', seuil: 10, texte: 'Atteins le niveau 10.' }, options: { piques: 1.15 },
    palette: { cuir: '#0b0b0e', plaque: '#15151a', filet: '#3a3c46', vif: '#f4f6ff', lunettes: '#f4f6ff', veine: '#8d93a8', voile: '#0c0c12', rug: '.6', met: '.1', lueur: '.5' } },
  { id: 'royal', nom: 'Sang royal', texte: 'Le roi des moustiques.', defi: { compteur: 'victoires', seuil: 6, texte: 'Gagne 6 combats de boss.' }, options: { piques: 1.3, couronne: '#f0b93a' },
    palette: { cuir: '#4a0712', plaque: '#8e0c1e', filet: '#f0b93a', vif: '#ffd45e', corne: '#f0b93a', lunettes: '#d89a10', veine: '#ffc64a', voile: '#7a0a1c', rug: '.2', met: '.75', lueur: '.2' } },
];
