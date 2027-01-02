// Ce que le joueur a gagné et choisi : compteurs, costumes débloqués, costume porté, tenues de ville. Tout reste sur l'appareil.
const CLE = 'zupeh-progres';

export class Progres {
  constructor(stock = globalThis.localStorage) {
    this.stock = stock; this.d = { compteurs: {}, costume: {}, tenue: {}, tenues: {}, vus: {} };
    try { const s = JSON.parse(stock.getItem(CLE)); for (const k in this.d) if (s?.[k] && typeof s[k] === 'object') this.d[k] = s[k]; } catch { /* rien d'enregistré */ }
  }
  garder() { try { this.stock.setItem(CLE, JSON.stringify(this.d)); } catch { /* stockage indisponible */ } }
  valeur(c) { return this.d.compteurs[c] ?? 0; }
  // Ajoute au compteur et renvoie les costumes que cela débloque.
  compter(c, hero, n = 1) { return this.fixer(c, this.valeur(c) + n, hero); }
  fixer(c, v, hero) { const avant = (hero?.skins ?? []).filter(s => this.ouvert(s)); if (this.valeur(c) === v) return []; this.d.compteurs[c] = v; this.garder(); return (hero?.skins ?? []).filter(s => this.ouvert(s) && !avant.includes(s)); }
  ouvert(s) { return !s.defi || this.valeur(s.defi.compteur) >= s.defi.seuil; }

  costume(hero) { const s = hero.skins?.find(s => s.id === this.d.costume[hero.id]); return s && this.ouvert(s) ? s.id : hero.skins?.[0]?.id; }
  mettre(hero, id) { const s = hero.skins.find(s => s.id === id); if (!s || !this.ouvert(s)) return false; this.d.costume[hero.id] = id; this.garder(); return true; }

  // Plusieurs tenues par héros, l'une d'elles portée.
  rangTenue(hero) { return Math.min(hero.civil.defaut.length - 1, this.d.tenue[hero.id] ?? 0); }
  tenue(hero, i = this.rangTenue(hero)) { return { ...hero.civil.defaut[i], ...this.d.tenues[hero.id]?.[i] }; }
  choisirTenue(hero, i) { this.d.tenue[hero.id] = i; this.garder(); }
  modifier(hero, cle, valeur) { const i = this.rangTenue(hero), T = this.d.tenues[hero.id] ??= {}; T[i] = { ...T[i], [cle]: valeur }; this.garder(); }

  vu(c) { return !!this.d.vus[c]; }
  marquer(c) { this.d.vus[c] = 1; this.garder(); }
}
