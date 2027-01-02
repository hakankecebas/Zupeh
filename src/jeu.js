// Point d'entrée : charge la ville et le héros choisis, puis fait tourner la boucle.
import * as THREE from 'three';
import { HEROS } from './heros/index.js';
import { VILLES, configurer, adresseDonnees, adresseRecherche, projeter } from './villes/index.js';
import { Donnees } from './ville/donnees.js';
import { Monde } from './ville/monde.js';
import { Acteur } from './heros/acteur.js';
import { Ciel, MOMENTS } from './rendu/ciel.js';
import { Fils } from './rendu/fils.js';
import { commun } from './rendu/materiaux.js';
import { Entrees } from './moteur/entrees.js';
import { Vue } from './moteur/vue.js';
import { Son } from './moteur/son.js';
import { choisir, NIVEAUX } from './moteur/qualite.js';
import { Interface } from './interface/interface.js';
import { Lumignons } from './lumignons.js';
import { Cibles } from './cibles.js';
import { Passants } from './passants.js';
import { Vie } from './vie/vie.js';
import { PERSONNAGES } from './personnages/index.js';
import { Combat } from './boss/combat.js';
import { Bande } from './mobs/bande.js';
import { niveau, bonus, gain } from './niveaux.js';
import { Progres } from './progres.js';
import { Tutoriel } from './tutoriel.js';
import { Eclats } from './rendu/eclats.js';
import { Reperes } from './reperes.js';
import { Adresses } from './adresses.js';
import { distance } from './interface/carte.js';

const lire = (k, d) => { try { return localStorage.getItem('zupeh-' + k) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem('zupeh-' + k, v); } catch { /* navigation privée */ } };
const PAS = 1 / 120;

class Jeu {
  constructor() {
    this.etat = 'accueil'; this.progres = new Progres(); this.evaluer(); this.heroId = HEROS.some(h => h.id === lire('heros')) ? lire('heros') : HEROS[0].id; this.villeId = VILLES.some(v => v.id === lire('ville')) ? lire('ville') : VILLES[0].id;
    this.moment = MOMENTS[lire('moment')] ? lire('moment') : 'jour'; this.qualite = choisir(new URLSearchParams(location.search).get('qualite') ?? lire('qualite'));
    this.zone = document.getElementById('scene'); this.ui = new Interface(this, document.getElementById('interface')); this.son = new Son(); this.son.volume = lire('son', '1') === '1' ? .7 : 0;
    const r = this.rendu = new THREE.WebGLRenderer({ canvas: this.zone, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = this.qualite.ombre > 0; r.shadowMap.type = THREE.PCFShadowMap; this.pixels = Math.min(devicePixelRatio, this.qualite.pixels);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 1, .12, 9000); this.entrees = new Entrees(this.zone); this.vue = new Vue(this, this.camera); this.fils = new Fils(this.scene); this.eclats = new Eclats(this.scene);
    this.entrees.rappel = (n, bas) => { if (this.etat !== 'jeu') return; if (n === 'saut' && bas) this.acteur.sauter(); this.acteur.bouton(n, bas); };
    const taille = () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); r.setPixelRatio(this.pixels); r.setSize(innerWidth, innerHeight, false); }; this.taille = taille; addEventListener('resize', taille); taille();
    addEventListener('keydown', e => { if (e.code === 'KeyP' && this.etat === 'jeu') this.pause(); else if (e.code === 'KeyM' && this.etat === 'jeu') this.carte(); else if (e.code === 'KeyT' && !e.repeat) this.transformer(); else if (e.code === 'Escape' || (e.code === 'KeyM' && e.target.tagName !== 'INPUT')) this.ui.plan.z && this.ui.plan.fermer(); });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.etat === 'jeu' && !this.entrees.tactile) this.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.etat === 'jeu') this.pause(); });
    this.reglages();
  }

  reglages() {
    const cycle = (cle, liste, apres) => () => { const i = (liste.indexOf(this[cle] ?? '') + 1) % liste.length; apres(liste[i]); };
    window.Lumen.opt.items = [
      [() => `Moment : ${MOMENTS[this.moment].nom}`, cycle('moment', Object.keys(MOMENTS), m => { this.moment = m; ecrire('moment', m); this.ciel?.regler(m); })],
      [() => `Image : ${NIVEAUX[this.qualite.id].nom}`, () => { const L = Object.keys(NIVEAUX), q = L[(L.indexOf(this.qualite.id) + 1) % L.length]; ecrire('qualite', q); this.qualite = { ...this.qualite, id: q }; this.recharger = true; }],
      [() => `Son : ${this.son.volume ? 'oui' : 'non'}`, () => { this.son.regler(this.son.volume ? 0 : .7); ecrire('son', this.son.volume ? '1' : '0'); }],
    ];
    window.Lumen.opt.onClose = () => { if (this.recharger) location.reload(); else if (this.etat === 'pause') this.reprendre(); };
  }

  async demarrer() {
    this.ui.accueil({ heros: HEROS, villes: VILLES, hero: this.heroId, ville: this.villeId, pret: false });
    try {
      const v = VILLES.find(x => x.id === this.villeId), ui = this.ui;
      const [D, ville] = await Promise.all([Donnees.charger(adresseDonnees(v), p => ui.progres(p * .5)), configurer(v)]);
      if (ville.hauteurs?.contours === D.contours.x.length) D.corriger(ville.hauteurs.hauteurs);
      const pj = p => projeter(p, ville.config.origine); for (const q of ville.config.quartiers) if (q.poly) q.xz = q.poly.map(pj); else q.xzCentre = pj(q.centre);
      this.lieux = ville.config.lieux.map(([nom, ...p]) => { const [x, z] = pj(p); return { nom, x, z }; });
      const [dx, dz] = pj(ville.config.depart); this.depart = { x: dx, z: dz, a: ville.config.depart[2] * Math.PI / 180 };
      ui.progres(.5, 'Peinture des façades…');
      this.monde = await Monde.creer(this.scene, this.rendu, D, ville, this.qualite, p => ui.progres(.5 + p * .15));
      this.ciel = new Ciel(this.scene, this.rendu, this.qualite); this.ciel.regler(this.moment);
      await this.charger(this.depart, p => ui.progres(.65 + p * .35, 'Construction des quartiers…'));
      this.lumignons = new Lumignons(this, this.lieux, v.id); this.lumignons.montrer(false); this.passants = new Passants(this, (ville.config.personnages ?? []).map(id => PERSONNAGES[id])); this.bande = new Bande(this); this.vie = new Vie(this); this.monde.trafic.klaxon = k => this.etat === 'jeu' && this.son.klaxon(k); this.cibles = new Cibles(this, this.passants.l); this.reperes = new Reperes(this, v.id); this.combat = new Combat(this, (ville.config.boss ?? []).map(b => { const [x, z] = pj(b.centre); return { id: b.id, lieu: b.lieu, x, z }; })); this.incarner(); this.noter('lumignons', this.lumignons.pris.size); this.noter('niveau', this.niveau.n); this.tutoriel = new Tutoriel(this); this.placer(this.depart); ui.progres(1, 'Repassage des tenues…'); await new Promise(r => setTimeout(r)); const h = this.acteur, C = h.fiche.civil; if (C) h.vetir('civil', C.habiller(this.progres.tenue(h.fiche)), false); this.rendu.compile(this.scene, this.camera); ui.pret(); this.pret = true;
      this.avant = performance.now(); this.rendu.setAnimationLoop(() => this.boucle());
    } catch (e) { console.error(e); this.ui.erreur('Le chargement a échoué. Vérifie ta connexion.'); }
  }

  // Construit la ville autour d'un lieu. Pendant ce temps, l'affichage ne doit pas la reconstruire autour du héros resté là-bas.
  async charger({ x, z }, progres = () => {}) {
    this.chargement = true; this.monde.derniere = null; let total = 0, reste;
    try { do { reste = this.monde.actualiser(x, z, 60); total = Math.max(total, reste); progres(1 - reste / (total || 1)); await new Promise(r => setTimeout(r)); } while (reste); }
    finally { this.chargement = false; }
  }

  choisir(quoi, id) {
    if (quoi === 'hero' && id !== this.heroId) { this.heroId = id; ecrire('heros', id); if (this.pret) { const p = this.acteur.p.clone(), a = this.acteur.angle; this.incarner(); this.acteur.placer(p.x, p.y, p.z, a); } }
    if (quoi === 'ville' && id !== this.villeId) { ecrire('ville', id); location.reload(); }      // une seule ville en mémoire
  }
  incarner() { this.acteur?.detruire(); this.viseur = null; this.acteur = new Acteur(this, HEROS.find(h => h.id === this.heroId)); this.cibles.montrer(this.acteur.pouvoirs.some(p => p.constructor.cibles)); }
  placer({ x, z, a }) { const y = this.monde.collisions.appui(x, z); this.acteur.placer(x, y + .02, z, a ?? 0); this.vue.lacet = a ?? 0; this.vue.tangage = .14; this.vue.poser(this.acteur.p); }

  jouer() {
    this.camera.clearViewOffset(); this.son.demarrer(); this.combat.montrer(true); this.bande.montrer(true); this.lumignons.montrer(true); this.reperes.montrer(true); this.passants.montrer(true); this.etat = 'jeu'; this.entrees.actif = true; document.activeElement?.blur?.(); this.surface(); this.acteur.angle += Math.PI; this.vue.lacet = this.acteur.angle; this.vue.d = 4;      // à l'accueil le héros nous fait face : il se retourne
  }
  surface() { this.tutoriel.en = null; const h = this.acteur; this.ui.partie(h.pouvoirs, this.entrees.tactile, h.energie !== null, h.civil, !!h.fiche.civil); }
  pause() {
    if (this.etat !== 'jeu') return; this.etat = 'pause'; this.entrees.relacher(); this.entrees.actif = false; this.eteindre(); if (document.pointerLockElement) document.exitPointerLock(); this.son.calmer();
    // chaque choix ferme la pause : on ne reprend que si aucun autre écran ne s'ouvre
    const suite = f => () => { this.etat = 'pause'; this.entrees.actif = false; f(); }, fermer = () => this.reprendre();
    const b = this.combat.l.filter(r => this.combat.battu(r)).length, n = this.combat.l.length;
    this.ui.pause({ texte: `Niveau ${this.niveau.n}. ${this.lumignons.texte()}${n ? ` ${b} boss battu${b > 1 ? 's' : ''} sur ${n}.` : ''}`, fermer, boss: n && suite(() => this.ui.listeBoss(this.combat.l.map(r => ({ ...r, battu: this.combat.battu(r) })), r => this.defier(r.id), fermer)), vestiaire: () => this.combat.actif ? (this.reprendre(), this.ui.message('Pas pendant un combat.')) : suite(() => this.vestiaire())(), lieux: suite(() => this.ui.lieux(this.lieux, l => this.aller(l), fermer)), commandes: suite(() => this.ui.commandes(this.acteur.pouvoirs, this.entrees.tactile, fermer, !!this.acteur.fiche.civil)), reglages: suite(() => window.Lumen.settings()), quitter: suite(() => this.quitter()) });
  }
  eteindre() { for (const p of this.acteur.pouvoirs) p.regler?.(false); }      // coupe les pouvoirs qui restent allumés
  reprendre() { this.etat = 'jeu'; this.entrees.actif = true; this.avant = performance.now(); }
  carte() {
    if (this.etat !== 'jeu') return; this.etat = 'pause'; this.entrees.relacher(); this.entrees.actif = false; if (document.pointerLockElement) document.exitPointerLock(); this.son.calmer();
    this.ui.plan.ouvrir(this.ui.z, () => this.reprendre());
  }
  quitter() { this.combat.montrer(false); this.bande.montrer(false); this.lumignons.montrer(false); this.reperes.montrer(false); this.passants.montrer(false); this.ui.plan.m = null; this.etat = 'accueil'; this.acteur.controle?.rendre(); this.eteindre(); for (const p of this.acteur.pouvoirs) p.changer?.(false); this.ui.accueil({ heros: HEROS, villes: VILLES, hero: this.heroId, ville: this.villeId, pret: true }); }
  // Vestiaire, depuis l'accueil ou la pause. Au retour, on reprend là où on était.
  vestiaire() {
    const accueil = this.etat === 'accueil', h = this.acteur, a = h.angle; this.eteindre(); for (const p of h.pouvoirs) p.changer?.(false); this.ui.bulle(null); this.etat = 'vestiaire'; this.entrees.actif = false; if (!accueil) { h.controle?.rendre(); h.angle = this.vue.lacet + Math.PI; }
    this.ui.vestiaire(() => { if (accueil) { this.etat = 'accueil'; this.ui.accueil({ heros: HEROS, villes: VILLES, hero: this.heroId, ville: this.villeId, pret: true }); return; } h.angle = a; this.camera.clearViewOffset(); this.surface(); this.reprendre(); });
  }
  // Enlever ou remettre le costume, en pleine partie.
  transformer() {
    const h = this.acteur; if (this.etat !== 'jeu' || !h.fiche.civil || performance.now() - (this.change ?? 0) < 500) return; this.change = performance.now(); h.changer(!h.civil); this.viseur = null; this.ui.viseur(null); this.ui.civil(h.civil); this.son.transformation(); this.ui.eclat();
    this.eclats.jaillir(h.p.clone().setY(h.p.y + 1), { nb: 60, couleur: h.civil ? '#3a1016' : '#ff3038', force: 7, taille: .07, duree: .9, poids: -.15, large: 1.3 }); if (!h.civil && h.air > .3) h.pouvoirs.find(p => p.decoller)?.decoller();
  }
  async defier(id) {
    const r = this.combat.l.find(r => r.id === id); if (this.combat.battu(r)) r.revanche = true; this.combat.sortir(); r.rai.visible = true; this.etat = 'pause'; this.entrees.actif = false; this.ui.message(`Direction ${r.lieu}…`); this.ui.eclat(); await this.charger(r);
    // on arrive d'où l'on vient, mais toujours avec le boss en vue
    const d = Math.atan2(this.acteur.p.x - r.x, this.acteur.p.z - r.z), W = this.monde.collisions, o = { x: r.x, y: W.appui(r.x, r.z) + 2.5, z: r.z }; let p;
    for (let i = 0; i < 16; i++) { const a = d + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .393, q = this.monde.degage(r.x + Math.sin(a) * 42, r.z + Math.cos(a) * 42); p ??= q; const v = new THREE.Vector3(q.x - o.x, q.y + 1.6 - o.y, q.z - o.z), l = v.length(); if (l > 36 && !W.rayon(o, v.divideScalar(l), l)) { p = q; break; } }
    this.placer({ ...p, a: Math.atan2(r.x - p.x, r.z - p.z) }); this.reprendre();
  }

  // ---------- progression ----------
  noter(c, v) { this.annoncer(this.progres.fixer(c, v, this.acteur.fiche)); }
  compter(c) { this.annoncer(this.progres.compter(c, this.acteur.fiche)); }
  evaluer() { const n = niveau(this.progres.valeur('xp')), avant = this.niveau?.n ?? n.n; this.niveau = n; this.bonus = bonus(n.n); return n.n > avant; }
  // p : là où les points sont gagnés ; mot : ce qui les a rapportés
  gagnerXp(q, p = null, mot = '') {
    this.progres.compter('xp', null, q); if (p) { const v = p.clone().project(this.camera); this.ui.points(`+${q}${mot ? ` ${mot}` : ''}`, v.z < 1 ? { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight } : null); }
    if (!this.evaluer()) return; const h = this.acteur, n = this.niveau.n; h.soigner(1); this.son.lumignon(); this.fils.onde(h.p.clone().setY(h.p.y + .3), new THREE.Vector3(0, 1, 0), '#ffd27a', 1.6); this.eclats.jaillir(h.p.clone().setY(h.p.y + 1), { nb: 40, couleur: '#ffd27a', force: 7, taille: .09, duree: 1, poids: -.2 }); if (this.etat === 'jeu') this.ui.message(`Niveau ${n}. ${gain(n)}`); this.noter('niveau', n);
  }
  annoncer(skins) { for (const s of skins) setTimeout(() => this.etat === 'jeu' && this.ui.message(`Costume gagné : ${s.nom}. Il est au vestiaire.`), 2600); }
  aPique(c) { const t = performance.now(); this.serie = t - (this.derniere ?? -1e9) < 6500 ? this.serie + 1 : 1; this.derniere = t; this.ui.serie(this.serie); if (this.serie > 2) this.acteur.gagner(.03 * Math.min(6, this.serie)); this.compter('piqures'); if (!c.boss && !c.mob) this.gagnerXp(2, c.p); }
  // Ralenti bref, pour sentir les coups. k : vitesse du temps, d : durée réelle en secondes.
  ralentir(k, d) { this.lent = { k, d }; }
  blesse(q, continu) { this.ui.coup(); this.son.coup(q * 3); if (!continu) { this.vue.secouer(.5); this.ralentir(.3, .08); } if (this.acteur.vie <= 0) this.assommer(); }
  // K.O. : il se réveille un peu plus loin, et le boss retourne à son repaire.
  assommer() {
    const h = this.acteur, r = this.combat.actif, a = r ? Math.atan2(h.p.x - r.x, h.p.z - r.z) : 0, d = r ? 48 : 0, x = (r?.x ?? h.p.x) + Math.sin(a) * d, z = (r?.z ?? h.p.z) + Math.cos(a) * d; this.combat.sortir(); this.bande.vider(12); this.combat.tirs.vider(); for (const p of h.pouvoirs) p.changer?.(false);
    this.ui.eclat(); this.son.rugir(.5); const p = this.monde.degage(x, z); this.placer({ ...p, a: r ? Math.atan2(r.x - p.x, r.z - p.z) : h.angle }); h.vie = 1; h.touche = 1.5; h.freine = 0; this.ui.message('K.O. ! Souffle un peu, puis retente ta chance.');
  }
  victoire(r, gains) {
    this.etat = 'pause'; this.entrees.relacher(); this.entrees.actif = false; document.querySelector('.sh-toast')?.remove(); this.ui.aide(null); if (document.pointerLockElement) document.exitPointerLock(); this.son.lumignon(); this.son.calmer();
    this.ui.victoire({ nom: r.nom, gains, fermer: () => this.reprendre(), mettre: s => { const h = this.acteur; this.progres.mettre(h.fiche, s.id); if (h.civil) this.transformer(); else { h.vetir('costume', h.fiche.habiller(s.id)); this.ui.eclat(); this.son.transformation(); } } });
  }
  async aller(l) { this.etat = 'pause'; this.entrees.actif = false; this.ui.message(`Direction ${l.nom}…`); await this.charger(l); this.placer({ ...this.monde.degage(l.x + 5, l.z + 5), a: this.vue.lacet }); this.reprendre(); }
  // Vraies adresses de la ville, lues au premier besoin.
  adresses() { const v = VILLES.find(x => x.id === this.villeId); return this.adr ??= fetch(adresseRecherche(v), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => new Adresses(d, this.lieux, v.nom, { quartiers: this.monde.ville.config.quartiers.map(q => q.nom), ajouts: this.monde.ville.config.adressesEnPlus })).catch(e => { this.adr = null; throw e; }); }
  // Disparaît ici, réapparaît au pied du lieu voulu, tourné vers lui.
  async teleporter({ titre, x, z }) {
    this.etat = 'pause'; this.entrees.actif = false; this.eteindre(); this.acteur.controle?.rendre(); this.son.teleport(); this.ui.message(`Direction ${titre}…`); this.ui.eclat(); await this.charger({ x, z }); const p = this.monde.degage(x, z), a = Math.hypot(x - p.x, z - p.z) > .8 ? Math.atan2(x - p.x, z - p.z) : this.vue.lacet;
    this.acteur.placer(p.x, p.y + .02, p.z, a); this.vue.lacet = a; this.vue.tangage = .14; this.vue.poser(this.acteur.p); this.ui.eclat(); this.reprendre(); this.fils.onde(this.acteur.p.clone().setY(p.y + .3), new THREE.Vector3(0, 1, 0), '#ff3038', 1.4);
  }
  signaler(quoi) { if (quoi === 'vide' && performance.now() - (this.dernierVide ?? 0) > 6000) { this.dernierVide = performance.now(); this.ui.aide('Rien à portée. Rapproche-toi d’un bâtiment.', 2200); } }

  boucle() {
    const n = performance.now(), brut = (n - this.avant) / 1000; this.avant = n; let k = 1; if (this.lent) { k = this.lent.k; if ((this.lent.d -= brut) <= 0) this.lent = null; } this.image(Math.min(.05, brut) * k); this.adapter(brut);
  }

  image(dt) {
    commun.uTemps.value += dt; const t = commun.uTemps.value, h = this.acteur;
    if (this.etat === 'jeu') {
      this.entrees.lire(dt); this.reste = (this.reste ?? 0) + dt; while (this.reste >= PAS) { h.pas(PAS); this.reste -= PAS; }
      h.animer(t, dt); this.vue.actualiser(dt, h); this.son.vent(h.v.length()); const nuee = h.pouvoirs.some(p => p.active && p.changer), vole = h.ailes && h.controle?.constructor.battement > 0; this.son.bourdon(vole || nuee ? Math.min(1, .12 + h.v.length() / 50) : 0, nuee); this.cibles.actualiser(dt, h.p); this.passants.actualiser(t, dt, h.p); this.bande.actualiser(t, dt, h); this.combat.actualiser(t, dt, h); this.tutoriel.actualiser(dt); this.vie.actualiser(dt, h.p); this.monde.trafic.actualiser(dt, h.p, this.camera); this.surcouche(t);
    } else {
      if (this.etat === 'accueil' || this.etat === 'vestiaire') { h.v.multiplyScalar(0); h.animer(t, dt); this.cameraAccueil(t); }
      if (this.etat === 'accueil') { this.vie.actualiser(dt, h.p, true); this.monde.trafic.actualiser(dt, h.p, this.camera); }
    }
    const vif = Math.hypot(h.v.x, h.v.z) > 90 ? .6 : 0; if (!this.chargement) this.monde.actualiser(h.p.x + h.v.x * vif, h.p.z + h.v.z * vif, vif ? 7 : 4);      // très vite : on construit devant lui
    this.eclats.actualiser(dt); this.fils.actualiser(dt, this.camera.position); this.ciel.suivre(h.p); this.rendu.render(this.scene, this.camera);
  }

  cameraAccueil(t) {
    const h = this.acteur, loge = this.etat === 'vestiaire', a = h.angle + Math.sin(t * (loge ? .5 : .16)) * (loge ? .8 : .55), portrait = innerWidth < innerHeight, c = this.camera; let d = portrait ? loge ? 6.5 : 5.2 : 4;
    const mur = this.monde.collisions.rayon({ x: h.p.x, y: h.p.y + 1.1, z: h.p.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, d + .3); if (mur) d = Math.max(1.2, mur.t - .3);
    c.position.set(h.p.x + Math.sin(a) * d, h.p.y + 1.05, h.p.z + Math.cos(a) * d); const y = this.monde.D.sol(c.position.x, c.position.z) + .4; c.position.y = Math.max(c.position.y, y);
    const dx = portrait ? 0 : -1.1; c.lookAt(h.p.x + Math.cos(a) * dx, h.p.y + 1.15, h.p.z - Math.sin(a) * dx);
    if (portrait) c.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (loge ? .255 : .3), innerWidth, innerHeight); else c.clearViewOffset();      // le menu couvre le bas de l'écran
    if (c.fov !== 55) { c.fov = this.vue.fov = 55; c.updateProjectionMatrix(); }
  }

  surcouche(t) {
    const h = this.acteur, l = this.lumignons.actualiser(t, h.p), suivi = this.reperes.cible(h.p), B = this.combat.proche, db = B ? Math.hypot(B.x - h.p.x, B.z - h.p.z) : 0, b = suivi ?? (B && this.combat.present(B) && db < 230 ? { nom: B.nom, x: B.x, z: B.z, d: db } : l); this.ui.plan.actualiser(); if ((this.k = (this.k ?? 0) + 1) % 6 === 0) {
      const a = b ? Math.atan2(b.x - h.p.x, b.z - h.p.z) - this.vue.lacet : 0; this.ui.infos(this.monde.quartier(h.p.x, h.p.z), b ? `${b.nom}, ${distance(b.d)}` : 'Tous les lumignons brillent', -a); this.ui.energie(h.energie); this.ui.vie(h.vie); this.ui.niveau(this.niveau); if (this.combat.actif) this.ui.boss(this.combat.boss.constructor.nom, this.combat.boss.vie / this.combat.boss.vieMax); if (this.serie && performance.now() - this.derniere > 6500) this.ui.serie(this.serie = 0);
    }
    const v = this.viseur; if (v && !h.civil && (!h.controle || h.controle.constructor.battement)) { const p = new THREE.Vector3(v.x, v.y, v.z).project(this.camera); this.ui.viseur(p.z < 1 ? { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight } : null); } else this.ui.viseur(null);
  }

  // Si l'appareil peine, on réduit la définition par petites étapes.
  adapter(dt) { if (dt > .25) return; this.moy = (this.moy ?? .016) * .97 + dt * .03; if (this.moy > .026 && this.pixels > .7 && performance.now() - (this.ajuste ?? 0) > 2500) { this.pixels *= .85; this.ajuste = performance.now(); this.moy = .02; this.taille(); } }
}

export const jeu = window.jeu = new Jeu();
jeu.demarrer();
