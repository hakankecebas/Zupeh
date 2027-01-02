// Le vestiaire : costumes à débloquer, et tenues du mode normal à composer. Le héros pose au-dessus du panneau.
import { icone } from './icones.js';

const { btn, icon } = window.Lumen;
export class Vestiaire {
  // fin() est appelé quand le joueur a terminé.
  constructor(jeu, zone, fin) {
    this.jeu = jeu; this.h = jeu.acteur; this.f = this.h.fiche; this.onglet = this.h.civil ? 'civil' : 'costume'; zone.className = '';
    zone.innerHTML = `<section class="menu vestiaire" aria-label="Vestiaire"><header><h1 class="headline">Vestiaire</h1>${btn('Terminé', 'filled lm-btn--48', 'data-act="fin"')}</header>
      ${this.f.civil ? `<div class="sh-seg" role="group" aria-label="Rayon"><button class="lm-btn lm-btn--48" data-rayon="costume">Costumes</button><button class="lm-btn lm-btn--48" data-rayon="civil">Mode normal</button></div>` : ''}
      <div class="rayon" tabindex="-1"></div></section>`;
    this.s = zone.firstElementChild; this.r = this.s.querySelector('.rayon');
    zone.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset, P = jeu.progres;
      if (d.act === 'fin') { this.revenir(); return fin(); }
      if (d.rayon) { this.onglet = d.rayon; this.r.scrollTop = 0; this.montrer(); } else if (d.skin) this.essayer(d.skin);
      else if (d.tenue) { P.choisirTenue(this.f, +d.tenue); this.montrer(); } else if (d.cle) { P.modifier(this.f, d.cle, d.valeur); this.montrer(); }
    };
    this.montrer();
  }
  // Un costume verrouillé s'essaie, mais ne se garde pas.
  essayer(id) { const s = this.f.skins.find(s => s.id === id); this.vu = id; if (this.jeu.progres.ouvert(s)) this.jeu.progres.mettre(this.f, id); this.h.vetir('costume', this.f.habiller(id)); this.panneau(); this.jeu.son.transformation(); }
  revenir() { if (this.vu && !this.h.civil) this.h.vetir('costume', this.f.habiller(this.jeu.progres.costume(this.f))); this.vu = null; }
  montrer() {
    const civil = this.onglet === 'civil'; if (!civil) this.vu ??= this.jeu.progres.costume(this.f);
    if (civil !== this.h.civil) this.h.changer(civil); else if (civil) this.h.vetir('civil', this.f.civil.habiller(this.jeu.progres.tenue(this.f))); if (!civil) this.h.vetir('costume', this.f.habiller(this.vu)); this.panneau();
  }
  panneau() {
    for (const b of this.s.querySelectorAll('[data-rayon]')) { const oui = b.dataset.rayon === this.onglet; b.setAttribute('aria-pressed', oui); b.classList.toggle('lm-btn--tonal', oui); b.classList.toggle('lm-btn--outlined', !oui); }
    const foyer = this.r.contains(document.activeElement) ? [...this.r.querySelectorAll('button')].indexOf(document.activeElement) : -1, defile = [...this.r.querySelectorAll('.choix-ligne')].map(l => l.scrollLeft);
    this.r.innerHTML = this.onglet === 'civil' ? this.tenues() : this.costumes(); this.r.querySelectorAll('.choix-ligne').forEach((l, i) => l.scrollLeft = defile[i] ?? 0); if (foyer >= 0) this.r.querySelectorAll('button')[foyer]?.focus({ preventScroll: true });
  }
  costumes() {
    const P = this.jeu.progres, porte = P.costume(this.f);
    return `<div class="costumes">${this.f.skins.map(s => {
      const ouvert = P.ouvert(s), c = s.palette, n = s.defi && Math.min(s.defi.seuil, P.valeur(s.defi.compteur));
      return `<button class="lm-card choix" data-skin="${s.id}" aria-pressed="${this.vu === s.id}"><span class="pastilles">${[c.cuir, c.plaque, c.filet, c.vif].map(x => `<i style="background:${x}"></i>`).join('')}</span><span><b class="label-large">${s.nom}</b><span class="body-small">${ouvert ? s.texte : `${s.defi.texte}${s.defi.seuil > 1 ? ` ${n} sur ${s.defi.seuil}.` : ''}`}</span></span>${!ouvert ? icon('lock') : porte === s.id ? icone('coche') : ''}</button>`;
    }).join('')}</div>`;
  }
  tenues() {
    const P = this.jeu.progres, C = this.f.civil, t = P.tenue(this.f), i = P.rangTenue(this.f);
    return `<div class="sh-seg">${C.defaut.map((_, k) => `<button class="lm-btn lm-btn--48 lm-btn--${k === i ? 'tonal' : 'outlined'}" data-tenue="${k}" aria-pressed="${k === i}">Tenue ${k + 1}</button>`).join('')}</div>${C.options.map(o => `<div class="sh-section"><h2 class="label-large">${o.nom}</h2><div class="choix-ligne">${o.choix.map(([v, n]) => `<button class="lm-btn lm-btn--48 lm-btn--${t[o.cle] === v ? 'tonal' : 'outlined'}" data-cle="${o.cle}" data-valeur="${v}" aria-pressed="${t[o.cle] === v}">${n}</button>`).join('')}</div>${o.couleur && t[o.cle] !== 'rien' ? `<div class="choix-ligne" role="group" aria-label="Couleur : ${o.nom}">${C.couleurs.map(([c, n]) => `<button class="teinte" data-cle="${o.couleur}" data-valeur="${c}" aria-pressed="${t[o.couleur] === c}" aria-label="${n}" title="${n}"><i style="background:${c}"></i></button>`).join('')}</div>` : ''}</div>`).join('')}`;
  }
}
