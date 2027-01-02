// Le visage de Mefstique, le même avec ou sans costume : peau, barbe, yeux, boucles et lunettes.
export const PEAU = { couleur: '#b98062', rug: .55 }, CHEVEUX = { couleur: '#1f1613', rug: .6 };

export const glVisage = `
  if (p.y > 1.553 && abs(p.x) < .13) {
    vec3 peau = teinte(192., 140., 108.); c = peau; rug = .48; met = 0.; lueur = vec3(0.); relief = 0.;
    float ax = abs(p.x), face = smoothstep(.0, .05, p.z), g = texture2D(uBruit, p.xy * 9. + p.z * 4.).r, n = fract(sin(dot(floor(p.xy * 700.), vec2(12.9, 78.2))) * 43758.); vec2 q = vec2(ax, p.y);
    float loin = 1. - smoothstep(.0006, .002, fwidth(p.y)); relief += (g - .5) * .0006 * loin;
    c *= .94 + .12 * g; c = mix(c, peau * vec3(1.08, .8, .74), .5 * smoothstep(1., .1, length((q - vec2(.046, 1.68)) / vec2(.026, .022))) * face);      // joues
    c = mix(c, peau * vec3(1.04, .78, .72), .45 * smoothstep(1., .2, length((p - vec3(0., 1.69, .118)) / vec3(.018, .014, .014))));      // nez
    c *= 1. - .3 * smoothstep(1., .3, length((q - vec2(.033, 1.722)) / vec2(.03, .018))) * face;      // paupières
    c = mix(c, peau * vec3(.95, .7, .66), .5 * smoothstep(.07, .082, ax) * step(1.66, p.y) * step(p.y, 1.735));      // oreilles
    vec3 poil = teinte(30., 21., 18.);
    float barbe = smoothstep(1.672, 1.64, p.y + ax * -.3) * smoothstep(-.02, .03, p.z) * smoothstep(1.575, 1.6, p.y); c = mix(c, c * vec3(.62, .58, .58), barbe * .55);
    // moustache et bouc
    q += (vec2(n, fract(n * 7.7)) - .5) * .0022;
    float mo = zone(.0052 - abs(q.y - (1.6675 - ax * ax * 9.))) * step(ax, .031) * smoothstep(.001, .004, ax), bc = zone(1. - length((q - vec2(0., 1.617)) / vec2(.019, .0145))) + trait(ax - .032 + (q.y - 1.634) * .1, .0034) * step(1.612, q.y) * step(q.y, 1.662) + trait(q.y - 1.606 - ax * ax * 9., .0045) * step(ax, .032) + zone(.0045 - ax) * step(1.62, q.y) * step(q.y, 1.637);
    float pb = min(1., mo + bc) * step(.03, p.z) * (.72 + .28 * n); c = mix(c, poil * (.7 + .6 * n), pb * .9); relief += pb * (.0012 + .0009 * n * loin); rug = mix(rug, .75, pb);
    // lèvres
    float sl = zone(1. - length((q - vec2(0., 1.6512)) / vec2(.0235, .0105))) * step(.06, p.z) * (1. - pb); c = mix(c, teinte(158., 88., 78.), sl * .8); rug = mix(rug, .32, sl); c *= 1. - .6 * trait(p.y - 1.6514 - ax * ax * 3., .0009) * step(ax, .023) * step(.06, p.z);
    // sourcils, tempes, dessous des cheveux
    float so = trait(q.y - 1.7445 - ax * .14 + max(0., ax - .043) * 1.1, .0042 - ax * .02) * step(.014, ax) * step(ax, .064) * step(.02, p.z); c = mix(c, poil, so * .95); relief += so * .0011;
    float ch = max(zone(1. - length((p - vec3(0., 1.722, -.012)) / vec3(.2, .062, .05))) * step(p.z, .018), step(1.772 - max(0., -p.z) * 1.2, p.y)) * step(1.655, p.y); ch = max(ch, step(p.z, -.05) * step(1.64, p.y)) * (1. - step(.0805, ax) * step(p.y, 1.735)); c = mix(c, poil, ch); rug = mix(rug, .8, ch);
  }`;

// o : atelier (accessoires.js). casquette : couvre le haut du crâne, on n'y met pas de boucles.
export function tete(o, { couvert = false, lunettes = '#7d0512', monture = '#17131a', verre = .55 } = {}) {
  const { V, piece, boule, cone, THREE } = o; let g = 7; const hasard = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const N = 560;
  for (let i = 0; i < N; i++) {
    const y = 1 - i / N * 1.3, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > .3 && y < .5 || z > -.12 && y < .1 || couvert && y > .3) continue;
    const e = 1.02 + hasard() * .14, t = .0085 + hasard() * .006, b = new THREE.TorusGeometry(t, .0021 + hasard() * .0011, 3, 6, 5.2); b.rotateX(hasard() * 6); b.rotateY(hasard() * 6); b.translate(x * .081 * e, 1.716 + y * .104 * e, -.004 + z * .099 * e);
    piece('tete', b, { couleur: ['#1f1613', '#2a1d18', '#15100e'][i % 3], rug: .5 });
  }
  for (const c of [1, -1]) {
    // yeux : globe, iris, pupille, paupière
    boule('tete', V(c * .0325, 1.7205, .077), .0128, { couleur: '#efe9e2', rug: .15 }, 3); boule('tete', V(c * .0322, 1.7205, .0857), V(.0056, .0056, .0046), { couleur: '#4a2a16', rug: .1 }, 2); boule('tete', V(c * .0321, 1.7205, .0884), V(.0026, .0026, .0023), { couleur: '#050303', rug: .05 }, 2);
    const pau = new THREE.SphereGeometry(.0139, 14, 6, 0, Math.PI * 2, 0, 1.34); pau.rotateX(.2); pau.translate(c * .0325, 1.7205, .077); piece('tete', pau, { couleur: '#a8745a', rug: .5 });
    const bas = new THREE.SphereGeometry(.0136, 14, 5, 0, Math.PI * 2, 2.05, 1.09); bas.rotateX(.1); bas.translate(c * .0325, 1.7205, .077); piece('tete', bas, { couleur: '#b07a60', rug: .5 });
    if (!lunettes) continue;
    const v = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); v.rotateX(Math.PI / 2); v.scale(.0335, .019, .013); v.rotateZ(c * .16); v.rotateY(c * .3); v.translate(c * .0375, 1.7215, .1015); piece('tete', v, { couleur: lunettes, rug: .05, met: .35, lueur: verre });
    const m = new THREE.TorusGeometry(1, .1, 6, 26); m.scale(.0345, .0198, .03); m.rotateZ(c * .16); m.rotateY(c * .3); m.translate(c * .0375, 1.7215, .1015); piece('tete', m, { couleur: monture, rug: .25, met: .6 });
    cone('tete', V(c * .069, 1.729, .089), V(c * .083, 1.716, 0), .0036, .0028, { couleur: monture, rug: .25, met: .6 }, 5); if (c > 0) cone('tete', V(.008, 1.7225, .111), V(-.008, 1.7225, .111), .0032, .0032, { couleur: monture, rug: .25, met: .6 }, 5);
  }
}
