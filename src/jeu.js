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
import { PERSONNAGES } from './personnages/index.js';
import { Reperes } from './reperes.js';
import { Adresses } from './adresses.js';
import { distance } from './interface/carte.js';

const lire = (k, d) => { try { return localStorage.getItem('zupeh-' + k) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem('zupeh-' + k, v); } catch { /* navigation privée */ } };
const PAS = 1 / 120;

class Jeu {
  constructor() {
    this.etat = 'accueil'; this.heroId = HEROS.some(h => h.id === lire('heros')) ? lire('heros') : HEROS[0].id; this.villeId = VILLES.some(v => v.id === lire('ville')) ? lire('ville') : VILLES[0].id;
    this.moment = MOMENTS[lire('moment')] ? lire('moment') : 'jour'; this.qualite = choisir(new URLSearchParams(location.search).get('qualite') ?? lire('qualite'));
    this.zone = document.getElementById('scene'); this.ui = new Interface(this, document.getElementById('interface')); this.son = new Son(); this.son.volume = lire('son', '1') === '1' ? .7 : 0;
    const r = this.rendu = new THREE.WebGLRenderer({ canvas: this.zone, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = this.qualite.ombre > 0; r.shadowMap.type = THREE.PCFShadowMap; this.pixels = Math.min(devicePixelRatio, this.qualite.pixels);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 1, .12, 9000); this.entrees = new Entrees(this.zone); this.vue = new Vue(this, this.camera); this.fils = new Fils(this.scene);
    this.entrees.rappel = (n, bas) => { if (this.etat !== 'jeu') return; if (n === 'saut' && bas) this.acteur.sauter(); this.acteur.bouton(n, bas); };
    const taille = () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); r.setPixelRatio(this.pixels); r.setSize(innerWidth, innerHeight, false); }; this.taille = taille; addEventListener('resize', taille); taille();
    addEventListener('keydown', e => { if (e.code === 'KeyP' && this.etat === 'jeu') this.pause(); else if (e.code === 'KeyM' && this.etat === 'jeu') this.carte(); else if (e.code === 'Escape' || (e.code === 'KeyM' && e.target.tagName !== 'INPUT')) this.ui.plan.z && this.ui.plan.fermer(); });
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
      for (const { facades: F } of ville.photos) if (F?.contours === D.contours.x.length) D.corriger(Object.values(F.tuiles).flatMap(t => t.hauteurs));
      const pj = p => projeter(p, ville.config.origine); for (const q of ville.config.quartiers) if (q.poly) q.xz = q.poly.map(pj); else q.xzCentre = pj(q.centre);
      this.lieux = ville.config.lieux.map(([nom, ...p]) => { const [x, z] = pj(p); return { nom, x, z }; });
      const [dx, dz] = pj(ville.config.depart); this.depart = { x: dx, z: dz, a: ville.config.depart[2] * Math.PI / 180 };
      ui.progres(.5, 'Peinture des façades…');
      this.monde = await Monde.creer(this.scene, D, ville, this.qualite, p => ui.progres(.5 + p * .15));
      this.ciel = new Ciel(this.scene, this.rendu, this.qualite); this.ciel.regler(this.moment);
      await this.charger(this.depart, p => ui.progres(.65 + p * .35, 'Construction des quartiers…'));
      this.lumignons = new Lumignons(this, this.lieux, v.id); this.lumignons.montrer(false); this.passants = new Passants(this, (ville.config.personnages ?? []).map(id => PERSONNAGES[id])); this.cibles = new Cibles(this, this.passants.l); this.reperes = new Reperes(this, v.id); this.incarner(); this.placer(this.depart); ui.pret(); this.pret = true;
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
    this.camera.clearViewOffset(); this.son.demarrer(); this.lumignons.montrer(true); this.reperes.montrer(true); this.passants.montrer(true); this.etat = 'jeu'; this.entrees.actif = true; document.activeElement?.blur?.(); this.ui.partie(this.acteur.pouvoirs, this.entrees.tactile, this.acteur.energie !== null); this.acteur.angle += Math.PI; this.vue.lacet = this.acteur.angle; this.vue.d = 4;      // à l'accueil le héros nous fait face : il se retourne
    const principal = this.acteur.pouvoirs.find(p => p.decoller) ?? this.acteur.pouvoirs.find(p => p.bouton === 'a'); if (principal) this.ui.aide(`<b>${principal.constructor.nom}</b> : ${principal.constructor.geste}`, 7000);
  }
  pause() {
    if (this.etat !== 'jeu') return; this.etat = 'pause'; this.entrees.relacher(); this.entrees.actif = false; this.eteindre(); if (document.pointerLockElement) document.exitPointerLock(); this.son.vent(0); this.son.bourdon(0);
    // chaque choix ferme la pause : on ne reprend que si aucun autre écran ne s'ouvre
    const suite = f => () => { this.etat = 'pause'; this.entrees.actif = false; f(); }, fermer = () => this.reprendre();
    this.ui.pause({ lumignons: this.lumignons.texte(), fermer, lieux: suite(() => this.ui.lieux(this.lieux, l => this.aller(l), fermer)), commandes: suite(() => this.ui.commandes(this.acteur.pouvoirs, this.entrees.tactile, fermer)), reglages: suite(() => window.Lumen.settings()), quitter: suite(() => this.quitter()) });
  }
  eteindre() { for (const p of this.acteur.pouvoirs) p.regler?.(false); }      // coupe les pouvoirs qui restent allumés
  reprendre() { this.etat = 'jeu'; this.entrees.actif = true; this.avant = performance.now(); }
  carte() {
    if (this.etat !== 'jeu') return; this.etat = 'pause'; this.entrees.relacher(); this.entrees.actif = false; if (document.pointerLockElement) document.exitPointerLock(); this.son.vent(0); this.son.bourdon(0);
    this.ui.plan.ouvrir(this.ui.z, () => this.reprendre());
  }
  quitter() { this.lumignons.montrer(false); this.reperes.montrer(false); this.passants.montrer(false); this.ui.plan.m = null; this.etat = 'accueil'; this.acteur.controle?.rendre(); this.eteindre(); for (const p of this.acteur.pouvoirs) p.changer?.(false); this.ui.accueil({ heros: HEROS, villes: VILLES, hero: this.heroId, ville: this.villeId, pret: true }); }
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
    const n = performance.now(), brut = (n - this.avant) / 1000; this.avant = n; this.image(Math.min(.05, brut)); this.adapter(brut);
  }

  image(dt) {
    commun.uTemps.value += dt; const t = commun.uTemps.value, h = this.acteur;
    if (this.etat === 'jeu') {
      this.entrees.lire(dt); this.reste = (this.reste ?? 0) + dt; while (this.reste >= PAS) { h.pas(PAS); this.reste -= PAS; }
      h.animer(t, dt); this.vue.actualiser(dt, h); this.son.vent(h.v.length()); const nuee = h.pouvoirs.some(p => p.active && p.changer), vole = h.accessoires && h.controle?.constructor.battement > 0; this.son.bourdon(vole || nuee ? Math.min(1, .12 + h.v.length() / 50) : 0, nuee); this.cibles.actualiser(dt, h.p); this.passants.actualiser(t, dt, h.p); this.monde.trafic.actualiser(dt, h.p); this.surcouche(t);
    } else {
      if (this.etat === 'accueil') { h.v.multiplyScalar(0); h.animer(t, dt); this.cameraAccueil(t); }
      if (this.etat === 'accueil') this.monde.trafic.actualiser(dt, h.p);
    }
    const vif = Math.hypot(h.v.x, h.v.z) > 90 ? .6 : 0; if (!this.chargement) this.monde.actualiser(h.p.x + h.v.x * vif, h.p.z + h.v.z * vif, vif ? 7 : 4);      // très vite : on construit devant lui
    this.fils.actualiser(dt, this.camera.position); this.ciel.suivre(h.p); this.rendu.render(this.scene, this.camera);
  }

  cameraAccueil(t) {
    const h = this.acteur, a = h.angle + Math.sin(t * .16) * .55, portrait = innerWidth < innerHeight, c = this.camera, d = portrait ? 5.2 : 4;
    c.position.set(h.p.x + Math.sin(a) * d, h.p.y + 1.05, h.p.z + Math.cos(a) * d); const y = this.monde.D.sol(c.position.x, c.position.z) + .4; c.position.y = Math.max(c.position.y, y);
    const dx = portrait ? 0 : -1.1; c.lookAt(h.p.x + Math.cos(a) * dx, h.p.y + 1.15, h.p.z - Math.sin(a) * dx);
    if (portrait) c.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .3, innerWidth, innerHeight); else c.clearViewOffset();      // le menu couvre le bas de l'écran
    if (c.fov !== 55) { c.fov = this.vue.fov = 55; c.updateProjectionMatrix(); }
  }

  surcouche(t) {
    const h = this.acteur, l = this.lumignons.actualiser(t, h.p), b = this.reperes.cible(h.p) ?? l; this.ui.plan.actualiser(); if ((this.k = (this.k ?? 0) + 1) % 6 === 0) {
      const a = b ? Math.atan2(b.x - h.p.x, b.z - h.p.z) - this.vue.lacet : 0; this.ui.infos(this.monde.quartier(h.p.x, h.p.z), b ? `${b.nom}, ${distance(b.d)}` : 'Tous les lumignons brillent', -a); this.ui.energie(h.energie);
    }
    const v = this.viseur; if (v && (!h.controle || h.controle.constructor.battement)) { const p = new THREE.Vector3(v.x, v.y, v.z).project(this.camera); this.ui.viseur(p.z < 1 ? { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight } : null); } else this.ui.viseur(null);
  }

  // Si l'appareil peine, on réduit la définition par petites étapes.
  adapter(dt) { if (dt > .25) return; this.moy = (this.moy ?? .016) * .97 + dt * .03; if (this.moy > .026 && this.pixels > .7 && performance.now() - (this.ajuste ?? 0) > 2500) { this.pixels *= .85; this.ajuste = performance.now(); this.moy = .02; this.taille(); } }
}

export const jeu = window.jeu = new Jeu();
jeu.demarrer();
