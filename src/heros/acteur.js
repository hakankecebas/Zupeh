// Le héros en jeu : déplacements de base, pouvoirs de sa fiche, corps et animation.
import * as THREE from 'three';
import { creerCorps } from '../rendu/corps.js';
import { Animateur } from '../rendu/animation.js';
import { Tissu } from '../rendu/tissu.js';
import { Accessoires } from '../rendu/accessoires.js';

const V = THREE.Vector3;

export class Acteur {
  constructor(jeu, fiche) {
    this.jeu = jeu; this.fiche = fiche; this.m = fiche.mouvement; this.gravite = this.m.gravite;
    Object.assign(this, { p: new V(), v: new V(), rayon: .36, taille: 1.8, angle: 0, sol: null, mur: null, envie: new V(), controle: null, phase: 0, air: 0, reception: 0, saute: 0 });
    this.energie = fiche.energie ?? null; this.vie = 1; this.civil = false; this.garde = new Map(); this.pouvoirs = [];
    this.vetir('costume', fiche.habiller?.(jeu.progres.costume(fiche)) ?? fiche);
    this.pouvoirs = fiche.pouvoirs.map(({ classe, bouton, options }) => Object.assign(new classe(this, options), { bouton }));
  }
  // Donne un corps au héros. Un corps est gardé par genre (costume, civil) : repasser de l'un à l'autre est immédiat.
  // f : ce que renvoie `habiller` dans la fiche. Le corps n'est refait que si sa forme change, les pièces que si leurs détails changent.
  vetir(genre, f, montrer = true) {
    const forme = f.id + (f.forme ?? ''), details = f.details ?? forme, scene = this.jeu.scene; let g = this.garde.get(genre);
    if (g?.forme !== forme) {
      if (g) this.jeter(g); const corps = creerCorps(f, this.jeu.qualite.peau); g = { forme, corps, anim: new Animateur(corps), tissu: f.tissu ? new Tissu(corps, f.tissu) : null }; this.garde.set(genre, g); corps.racine.visible = false; scene.add(corps.racine); if (g.tissu) scene.add(g.tissu.maille);
    }
    if (g.details !== details) { g.acc?.detruire(); g.acc = f.accessoires ? new Accessoires(g.corps, f.accessoires) : null; g.details = details; }
    if (montrer) this.porter(genre); return g;
  }
  porter(genre) {
    const g = this.garde.get(genre), vu = this.racine?.visible ?? true; for (const x of this.garde.values()) { x.corps.racine.visible = false; if (x.tissu) x.tissu.maille.visible = x === g; }
    Object.assign(this, { corps: g.corps, anim: g.anim, racine: g.corps.racine, tissu: g.tissu, accessoires: g.acc, ailes: !!g.acc?.mAile }); this.racine.visible = vu; this.majCorps(); this.tissu?.recaler();
  }
  jeter(g) { g.acc?.detruire(); this.jeu.scene.remove(g.corps.racine); g.corps.maille.geometry.dispose(); g.corps.maille.material.dispose(); if (g.tissu) { this.jeu.scene.remove(g.tissu.maille); g.tissu.maille.geometry.dispose(); } }
  detruire() { this.controle?.liberer(); for (const p of this.pouvoirs) p.detruire(); for (const g of this.garde.values()) this.jeter(g); }

  // Mode normal : sans costume, donc sans pouvoirs, et plus lent.
  changer(civil) {
    const f = this.fiche; if (!f.civil || civil === this.civil) return; this.controle?.rendre(); for (const p of this.pouvoirs) { p.regler?.(false); p.changer?.(false); }
    this.civil = civil; this.m = civil ? f.civil.mouvement : f.mouvement; this.gravite = this.m.gravite;
    if (civil) this.vetir('civil', f.civil.habiller(this.jeu.progres.tenue(f))); else this.vetir('costume', f.habiller(this.jeu.progres.costume(f)));
  }
  // q : part de vie perdue ; d : direction du coup. continu : dégâts répétés (gaz), sans recul.
  blesser(q, d, continu = false) {
    if (this.touche > 0 && !continu || this.vie <= 0) return; q *= 1.35 / this.bonus.vie; this.vie = Math.max(0, this.vie - q); this.calme = 0; if (!continu) this.touche = .7; this.jeu.blesse(q, continu);
    if (d && !continu) { const l = Math.hypot(d.x, d.y, d.z) || 1; this.v.x += d.x / l * 13; this.v.z += d.z / l * 13; this.v.y = Math.max(this.v.y, 5); this.sol = null; }
  }
  get bonus() { return this.jeu.bonus; }      // selon le niveau du joueur
  soigner(q) { this.vie = Math.min(1, this.vie + q); }

  placer(x, y, z, angle = 0) { this.controle?.rendre(); this.ancre = null; this.p.set(x, y, z); this.v.set(0, 0, 0); this.angle = angle; this.precedent = null; this.majCorps(); this.tissu?.recaler(); }
  bouger(dt) { this.jeu.monde.collisions.avancer(this, dt); }
  cap() { return this.envie.lengthSq() > .04 ? Math.atan2(this.envie.x, this.envie.z) : Math.hypot(this.v.x, this.v.z) > 5 ? Math.atan2(this.v.x, this.v.z) : this.jeu.vue.cap(); }
  contreMur() { return this.mur && this.envie.x * -this.mur.x + this.envie.z * -this.mur.z > .45; }
  angleVers(x, z, k = .15) { if (Math.hypot(x, z) < .01) return; const d = Math.atan2(x, z) - this.angle; this.angle += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); }
  versLocal(d) { const c = Math.cos(-this.angle), s = Math.sin(-this.angle); return new V(d.x * c + d.z * s, d.y, -d.x * s + d.z * c); }
  main(c) { const os = this.corps.os['main' + c]; return () => os.getWorldPosition(new V()); }
  epaule(c) { return this.corps.os['bras' + c].getWorldPosition(new V()); }

  bouton(nom, etat) { if (!this.civil || !etat) for (const p of this.pouvoirs) if (p.bouton === nom) etat ? p.debut() : p.fin(); }

  // Énergie, de 0 à 1, pour les héros qui en ont une. Elle remonte seule jusqu'à un petit fond.
  gagner(q) { if (this.energie !== null) this.energie = Math.min(1, this.energie + q * this.bonus.energie); }
  depenser(q) { if (this.energie !== null) this.energie = Math.max(0, this.energie - q); }

  // Un pas de physique (1/120 s).
  pas(dt) {
    const e = this.jeu.entrees, a = this.jeu.vue.cap(), f = Math.min(1, Math.hypot(e.axe.x, e.axe.y));
    this.envie.set(Math.sin(a) * e.axe.y - Math.cos(a) * e.axe.x, 0, Math.cos(a) * e.axe.y + Math.sin(a) * e.axe.x); if (f > 1) this.envie.normalize();
    if (!this.civil) for (const p of this.pouvoirs) p.veille(dt); if (this.energie !== null && this.energie < (this.civil ? .6 : .25)) this.gagner(dt * (this.civil ? .05 : .03));
    this.touche = Math.max(0, (this.touche ?? 0) - dt); this.calme = (this.calme ?? 9) + dt; if (this.calme > 5 && this.vie < 1 && this.vie > 0) this.soigner(dt * .07);
    if (this.freine > 0) { this.freine -= dt; const k = Math.exp(-dt * 2.6); this.v.x *= k; this.v.z *= k; if (this.v.y > 0) this.v.y *= k; }      // pris dans la soie
    this.attenteSaut = Math.max(0, (this.attenteSaut ?? 0) - dt);
    if (this.controle) { this.air = .2; this.ancre = null; return this.controle.piloter(dt); }

    if (this.attenteSaut && this.sol) this.bondir();      // saut demandé juste avant de toucher le sol
    const v = this.v, M = this.m, vmax = this.eau ? 3.5 : f < .55 ? M.marche * f / .5 : M.marche + (M.course - M.marche) * (f - .55) / .45;
    if (this.sol) {
      const k = 1 - Math.exp(-dt * (f > .05 ? 9 : 13)); v.x += (this.envie.x / (f || 1) * vmax - v.x) * k; v.z += (this.envie.z / (f || 1) * vmax - v.z) * k;
      // plaqué au sol dans les descentes
      const n = this.sol; if (!this.eau) v.y = Math.min(v.y, -(v.x * n.x + v.z * n.z) / n.y - 1.5);
      if (f > .05) this.angleVers(this.envie.x, this.envie.z, dt * 13);
      if (f > .3 && this.contreMur()) this.enjamber();
    } else {
      const dir = new V(this.envie.x, 0, this.envie.z), vh = Math.hypot(v.x, v.z);
      if (f > .05) { v.addScaledVector(dir, 20 * dt); const n = Math.hypot(v.x, v.z), lim = Math.max(vh, M.course); if (n > lim) { v.x *= lim / n; v.z *= lim / n; } }
      if (this.saute > 0 && e.saut.bas) { v.y += 30 * dt; this.saute -= dt; } else this.saute = 0;
      v.y = Math.max(-58, v.y - this.gravite * dt); if (vh > 2) this.angleVers(v.x, v.z, dt * 6);
    }
    // À l'arrêt, il tient sur place, même sur un toit en pente. Une poussée (voiture) le déplace quand même.
    const fixe = this.sol && !this.eau && f <= .05 && Math.hypot(v.x, v.z) < 1.2, ancre = fixe ? (this.ancre ??= this.p.clone()) : (this.ancre = null); if (fixe) v.x = v.z = 0;
    const chute = v.y, vx = v.x, vz = v.z; this.bouger(dt); if (chute > 2) this.sol = null;      // il décolle
    if (this.sol && !this.mur) { v.x = vx; v.z = vz; }      // une pente ne donne pas d'élan : sans ça, on file vers la gouttière
    if (ancre) { if (this.sol && this.p.distanceTo(ancre) < .06) { this.p.copy(ancre); v.set(0, 0, 0); } else this.ancre = null; }
    if (this.sol) {
      if (this.air > .3 && chute < -9) { this.reception = Math.min(.55, .12 - chute * .009); this.jeu.son.impact(Math.min(1, -chute / 40)); this.jeu.vue.secouer(Math.min(1, -chute / 45)); this.jeu.eclats.jaillir(this.p, { nb: Math.min(26, -chute), couleur: '#b9ad98', force: Math.min(9, -chute * .25), taille: .1, duree: .6, poids: .4, large: 1.8 }); }
      this.air = 0; this.saute = 0;
    } else this.air += dt;
    this.reception = Math.max(0, this.reception - dt * (f > .5 ? 2 : 1));
  }

  // Muret, acrotère, capot de voiture : on passe par-dessus sans appuyer sur Saut.
  enjamber() {
    const n = this.mur, W = this.jeu.monde.collisions, r = W.rayon({ x: this.p.x - n.x * .65, y: this.p.y + 1.7, z: this.p.z - n.z * .65 }, { x: 0, y: -1, z: 0 }, 1.6, false);
    if (!r || r.ny < .6) return; const h = r.y - this.p.y; if (h < .12 || h > 1.35) return;
    this.v.y = Math.sqrt(2 * this.gravite * (h + .22)); this.v.x -= n.x * 2; this.v.z -= n.z * 2; this.sol = null; this.air = .13;
  }

  sauter() {
    if (this.controle?.sauter) return this.controle.sauter();
    if (this.controle) return; if (this.air > .15) { this.attenteSaut = .16; if (!this.civil) this.pouvoirs.find(p => p.decoller)?.decoller(); return; }
    this.bondir();
  }
  bondir() {
    this.attenteSaut = 0; this.v.y = this.m.saut; this.saute = .24; this.sol = null; this.air = .2; this.jeu.son.souffle(.25);
  }

  majCorps() { this.racine.position.copy(this.p); this.racine.rotation.y = this.angle; this.racine.updateMatrixWorld(true); }

  // Une image.
  animer(t, dt) {
    const vh = Math.hypot(this.v.x, this.v.z); let pose = this.controle?.pose(), vif = 13;
    if (!pose) {
      if (this.eau) pose = ['nage'];
      else if (this.air < .12) { const av = this.phase; this.phase += dt * (vh < 4 ? 2.2 + vh * 1.35 : 5.2 + vh * .78); if (vh > 1 && Math.sin(av) * Math.sin(this.phase) <= 0) this.jeu.son.pas(vh / 12); pose = this.reception > .05 ? ['accroupi'] : vh > .6 ? ['course', { phase: this.phase, vitesse: vh }] : ['repos']; if (this.reception > .05 || vh > .6) vif = 22; }
      else if (this.v.y > 1) pose = ['saut']; else if (this.v.y < -34) { pose = ['pique']; vif = 4; } else { pose = ['chute', { vy: this.v.y }]; vif = 7; }
    }
    this.majCorps(); this.anim.actualiser(t, dt, pose[0], pose[1], vif); this.racine.updateMatrixWorld(true); this.tissu?.actualiser(dt, this.v);
    this.accessoires?.actualiser(dt, this.controle?.constructor.battement ?? 0); for (const p of this.pouvoirs) p.animer(dt);
  }
}
