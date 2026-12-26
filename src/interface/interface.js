// Écrans et surcouche du jeu, avec les composants Lumen.
import { icone } from './icones.js';
import { Carte } from './carte.js';

const { btn, dialog, toast } = window.Lumen;

export class Interface {
  constructor(jeu, zone) { this.jeu = jeu; this.z = zone; this.vu = {}; this.plan = new Carte(jeu); }

  // ---------- accueil ----------
  accueil({ heros, villes, hero, ville, pret }) {
    this.z.className = ''; const seul = heros.length === 1;      // un seul héros : une carte pleine largeur, avec son texte
    this.z.innerHTML = `<section class="menu" aria-label="Accueil">
      <header><h1 class="headline">Zupeh</h1><button class="lm-ibtn" data-act="reglages" aria-label="Réglages" title="Réglages">${window.Lumen.icon('settings')}</button></header>
      <h2 class="label-large sh-soft">Ton héros</h2>
      <div class="liste${seul ? '' : ' liste--heros'}" data-liste="hero">${heros.map(h => this.carte(h.id, h.nom, seul ? h.texte : '', h.id === hero, `<span class="pastilles">${h.costume.couleurs.map(c => `<i style="background:${c}"></i>`).join('')}</span>`)).join('')}</div>
      <p class="body-small sh-soft" data-texte${seul ? ' hidden' : ''}>${heros.find(h => h.id === hero).texte}</p>
      <h2 class="label-large sh-soft">Ta ville</h2>
      <div class="liste" data-liste="ville">${villes.map(v => this.carte(v.id, v.nom, v.texte, v.id === ville, '<span hidden></span>')).join('')}</div>
      <div data-zone="bas">${pret ? btn('Jouer', 'filled', 'data-act="jouer" style="width:100%"') : this.jauge()}</div>
      <p class="label sh-soft sh-center">Plan de la ville : © contributeurs OpenStreetMap, IGN${villes.find(v => v.id === ville)?.sources ?? ''}</p></section>`;
    this.z.onclick = e => {
      const c = e.target.closest('.choix'), a = e.target.closest('[data-act]')?.dataset.act;
      if (c) { const l = c.parentElement; for (const b of l.children) b.setAttribute('aria-pressed', b === c), b.lastElementChild.hidden = b !== c; this.jeu.choisir(l.dataset.liste, c.dataset.id); if (l.dataset.liste === 'hero') this.z.querySelector('[data-texte]').textContent = heros.find(h => h.id === c.dataset.id).texte; }
      else if (a === 'jouer') this.jeu.jouer(); else if (a === 'reglages') window.Lumen.settings();
    };
  }
  carte(id, nom, texte, choisi, avant) { return `<button class="lm-card choix" data-id="${id}" aria-pressed="${choisi}">${avant}<span><b class="label-large">${nom}</b>${texte ? `<span class="body-small">${texte}</span>` : ''}</span><span ${choisi ? '' : 'hidden'}>${icone('coche')}</span></button>`; }
  jauge() { return '<div class="sh-stack" role="status"><p class="body-small sh-soft" data-txt>Chargement de la ville…</p><div class="sh-bar jauge"><i></i></div></div>'; }
  progres(p, texte) { const j = this.z.querySelector('.jauge i'); if (j) j.style.width = `${Math.round(p * 100)}%`; const t = this.z.querySelector('[data-txt]'); if (t && texte) t.textContent = texte; }
  pret() { const b = this.z.querySelector('[data-zone=bas]'); if (b) b.innerHTML = btn('Jouer', 'filled', 'data-act="jouer" style="width:100%"'); }
  erreur(texte) { const b = this.z.querySelector('[data-zone=bas]'); if (b) b.innerHTML = `<p class="body" role="alert">${texte}</p>${btn('Réessayer', 'filled', 'data-re style="width:100%"')}`; b?.querySelector('[data-re]')?.addEventListener('click', () => location.reload()); }

  // ---------- en jeu ----------
  partie(pouvoirs, tactile, energie) {
    this.z.className = tactile ? '' : 'souris'; this.z.onclick = null;
    const boutons = [{ b: 'saut', nom: 'Saut', icone: 'saut' }, ...pouvoirs.filter(p => p.bouton).map(p => ({ b: p.bouton, nom: p.constructor.libelle ?? p.constructor.nom, icone: p.constructor.icone }))];
    this.z.innerHTML = `<div class="voile" hidden></div><div class="haut"><div class="lieu"><div>${icone('fleche')}<span><b class="label-large" data-q></b><span class="label" data-l></span></span></div>${energie ? '<div class="energie" role="meter" aria-label="Énergie" aria-valuemin="0" aria-valuemax="100"><span class="label">Énergie</span><div class="sh-bar"><i></i></div></div>' : ''}<div class="vitesse label-large" hidden></div></div><div><button class="lm-ibtn lm-ibtn--tonal" data-act="pause" aria-label="Pause" title="Pause">${icone('pause')}</button><button class="mini" aria-label="Ouvrir la carte" title="Carte"><canvas></canvas></button></div></div>
      <div class="viseur" hidden>${icone('cible')}</div><div class="stick" hidden><i></i></div>
      <div class="actions ${pouvoirs.some(p => p.decoller) ? 'volant' : ''}">${boutons.map(o => `<button class="lm-ibtn lm-ibtn--tonal" data-b="${o.b}" aria-label="${o.nom}">${icone(o.icone)}</button>`).join('')}</div>`;
    const q = s => this.z.querySelector(s); this.e = { q: q('[data-q]'), l: q('[data-l]'), fl: q('.lieu svg'), viseur: q('.viseur'), stick: q('.stick'), en: q('.energie'), vit: q('.vitesse'), voile: q('.voile') }; this.vu = {};
    q('[data-act=pause]').onclick = () => this.jeu.pause(); q('.mini').onclick = () => this.jeu.carte(); this.plan.mini(q('.mini'));
    const E = this.jeu.entrees;
    for (const b of this.z.querySelectorAll('[data-b]')) {
      const n = b.dataset.b, etat = v => { b.classList.toggle('bas', v); E.bouton(n, v); }; let id = null, x = 0, y = 0;
      b.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; x = t.clientX; y = t.clientY; etat(true); }, { passive: false });
      // on peut tourner la vue sans lâcher le bouton
      b.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) { E.vue.x += (t.clientX - x) * .0055; E.vue.y += (t.clientY - y) * .0045; x = t.clientX; y = t.clientY; } }, { passive: false });
      for (const f of ['touchend', 'touchcancel']) b.addEventListener(f, () => etat(false));
      b.addEventListener('mousedown', () => etat(true)); b.addEventListener('mouseup', () => etat(false)); b.addEventListener('mouseleave', () => b.classList.contains('bas') && etat(false));
    }
    E.surStick = s => { const k = this.e.stick; k.hidden = !s; if (s) { k.style.left = s.x + 'px'; k.style.top = s.y + 'px'; k.firstElementChild.style.transform = `translate(${s.dx}px,${s.dy}px)`; } };
  }
  infos(quartier, but, angle) {
    const v = this.vu, e = this.e; if (!e) return; if (v.q !== quartier) e.q.textContent = v.q = quartier; if (v.l !== but) e.l.textContent = v.l = but;
    e.fl.style.transform = `rotate(${angle}rad)`;
  }
  energie(v) { const e = this.e?.en, p = Math.round((v ?? 0) * 100); if (!e || this.vu.en === p) return; this.vu.en = p; e.querySelector('i').style.width = p + '%'; e.setAttribute('aria-valuenow', p); }
  vitesse(v) { const e = this.e?.vit, t = v === null ? null : `${Math.round(v / 10) * 10}`.replace(/\B(?=(\d{3})+$)/g, ' ') + ' km/h'; if (!e || this.vu.vit === t) return; this.vu.vit = t; e.hidden = !t; if (t) e.textContent = t; }
  voile(oui) { if (this.e?.voile) this.e.voile.hidden = !oui; }
  viseur(p) { const v = this.e?.viseur; if (!v) return; v.hidden = !p; if (p) v.style.transform = `translate(${p.x}px,${p.y}px)`; }
  aide(texte, ms = 5200) { this.z.querySelector('.aide')?.remove(); if (!texte) return; const d = document.createElement('div'); d.className = 'lm-banner aide'; d.setAttribute('role', 'status'); d.innerHTML = `<span>${texte}</span>`; this.z.append(d); clearTimeout(this.minuteur); this.minuteur = setTimeout(() => d.remove(), ms); }
  eclat() { this.z.querySelector('.eclat')?.remove(); const d = document.createElement('div'); d.className = 'eclat'; this.z.append(d); setTimeout(() => d.remove(), 550); }
  // Paroles au-dessus d'un personnage.
  bulle(b) { let e = this.z.querySelector('.bulle'); if (!b) return void e?.remove(); if (!e) { e = document.createElement('div'); e.className = 'bulle body-small'; e.setAttribute('role', 'status'); this.z.append(e); } if (e.textContent !== b.texte) e.textContent = b.texte; const l = Math.min(110, innerWidth / 2 - 8); e.style.transform = `translate(${Math.max(l + 8, Math.min(innerWidth - l - 8, b.x))}px,${Math.max(230, b.y)}px) translate(-50%,-100%)`; }
  message(t) { toast(t); }

  pause(o) {
    dialog({ title: 'Pause', onClose: o.fermer, body: `<p>${o.lumignons}</p>`, buttons: [['Reprendre', 'filled', () => {}], ['Changer de lieu', 'tonal', o.lieux], ['Commandes', 'tonal', o.commandes], ['Réglages', 'tonal', o.reglages], ['Changer de héros', '', o.quitter]] });
  }
  lieux(liste, aller, fermer) { dialog({ title: 'Changer de lieu', sheet: true, onClose: fermer, buttons: [...liste.map(l => [l.nom, 'tonal', () => aller(l)]), ['Fermer', '', () => {}]] }); }
  commandes(pouvoirs, tactile, fermer) {
    const T = tactile ? { saut: 'Flèche', a: null, b: null, c: null, d: null, bas: null } : { saut: 'Espace', a: 'Clic gauche ou Maj', b: 'Clic droit ou E', c: 'F', d: 'R', bas: 'X' };
    const lignes = [['Bouger', tactile ? 'Pouce gauche, n’importe où à gauche.' : 'ZQSD ou les flèches.'], ['Carte', `${tactile ? 'Touche la mini-carte' : 'M'}, puis cherche une adresse ou pose des points.`], ['Regarder', tactile ? 'Glisse à droite, même en tenant un bouton.' : 'La souris.'], ['Sauter', `${tactile ? 'Bouton flèche' : 'Espace'}. Garde appuyé pour aller plus haut.`], ...pouvoirs.map(p => [p.constructor.nom, `${!tactile && T[p.bouton] ? T[p.bouton] + '. ' : ''}${p.constructor.geste}`])];
    dialog({ title: 'Commandes', onClose: fermer, body: `<dl class="touches body-small">${lignes.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`, buttons: [['Compris', 'filled', () => {}]] });
  }
}
