// Écrans et surcouche du jeu, avec les composants Lumen.
import { icone } from './icones.js';
import { Carte } from './carte.js';
import { Vestiaire } from './vestiaire.js';

const { btn, dialog, toast } = window.Lumen;

export class Interface {
  constructor(jeu, zone) { this.jeu = jeu; this.z = zone; this.vu = {}; this.plan = new Carte(jeu); }

  // ---------- accueil ----------
  accueil({ heros, villes, hero, ville, pret }) {
    this.z.className = ''; const seul = heros.length === 1;      // un seul héros : une carte pleine largeur, avec son texte
    this.z.innerHTML = `<section class="menu" aria-label="Accueil">
      <header><h1 class="headline">Zupeh</h1><button class="lm-ibtn" data-act="reglages" aria-label="Réglages" title="Réglages">${window.Lumen.icon('settings')}</button></header>
      <h2 class="label-large sh-soft">Ton héros</h2>
      <div class="liste${seul ? '' : ' liste--heros'}" data-liste="hero">${heros.map(h => this.carte(h.id, h.nom, seul ? h.texte : '', h.id === hero, `<span class="pastilles">${h.couleurs.map(c => `<i style="background:${c}"></i>`).join('')}</span>`)).join('')}</div>
      <p class="body-small sh-soft" data-texte${seul ? ' hidden' : ''}>${heros.find(h => h.id === hero).texte}</p>
      <h2 class="label-large sh-soft">Ta ville</h2>
      <div class="liste" data-liste="ville">${villes.map(v => this.carte(v.id, v.nom, v.texte, v.id === ville, '<span hidden></span>')).join('')}</div>
      <div data-zone="bas">${pret ? this.depart() : this.jauge()}</div>
      <p class="label sh-soft sh-center">Plan de la ville : © contributeurs OpenStreetMap, IGN${villes.find(v => v.id === ville)?.sources ?? ''}</p></section>`;
    this.z.onclick = e => {
      const c = e.target.closest('.choix'), a = e.target.closest('[data-act]')?.dataset.act;
      if (c) { const l = c.parentElement; for (const b of l.children) b.setAttribute('aria-pressed', b === c), b.lastElementChild.hidden = b !== c; this.jeu.choisir(l.dataset.liste, c.dataset.id); if (l.dataset.liste === 'hero') this.z.querySelector('[data-texte]').textContent = heros.find(h => h.id === c.dataset.id).texte; }
      else if (a === 'jouer') this.jeu.jouer(); else if (a === 'vestiaire') this.jeu.vestiaire(); else if (a === 'reglages') window.Lumen.settings();
    };
  }
  carte(id, nom, texte, choisi, avant) { return `<button class="lm-card choix" data-id="${id}" aria-pressed="${choisi}">${avant}<span><b class="label-large">${nom}</b>${texte ? `<span class="body-small">${texte}</span>` : ''}</span><span ${choisi ? '' : 'hidden'}>${icone('coche')}</span></button>`; }
  depart() { return `<div class="sh-row">${btn('Vestiaire', 'tonal', 'data-act="vestiaire" style="flex:1"')}${btn('Jouer', 'filled', 'data-act="jouer" style="flex:1"')}</div>`; }
  jauge() { return '<div class="sh-stack" role="status"><p class="body-small sh-soft" data-txt>Chargement de la ville…</p><div class="sh-bar jauge"><i></i></div></div>'; }
  progres(p, texte) { const j = this.z.querySelector('.jauge i'); if (j) j.style.width = `${Math.round(p * 100)}%`; const t = this.z.querySelector('[data-txt]'); if (t && texte) t.textContent = texte; }
  pret() { const b = this.z.querySelector('[data-zone=bas]'); if (b) b.innerHTML = this.depart(); }
  vestiaire(fin) { this.plan.m = null; this.e = null; this.vu = {}; new Vestiaire(this.jeu, this.z, fin); }
  erreur(texte) { const b = this.z.querySelector('[data-zone=bas]'); if (b) b.innerHTML = `<p class="body" role="alert">${texte}</p>${btn('Réessayer', 'filled', 'data-re style="width:100%"')}`; b?.querySelector('[data-re]')?.addEventListener('click', () => location.reload()); }

  // ---------- en jeu ----------
  partie(pouvoirs, tactile, energie, civil = false, change = false) {
    this.z.className = tactile ? '' : 'souris'; this.z.onclick = null;
    const boutons = [{ b: 'saut', nom: 'Saut', icone: 'saut' }, ...pouvoirs.filter(p => p.bouton).map(p => ({ b: p.bouton, nom: p.constructor.libelle ?? p.constructor.nom, icone: p.constructor.icone }))];
    this.z.innerHTML = `<div class="voile" hidden></div><div class="haut"><div class="lieu"><div>${icone('fleche')}<span><b class="label-large" data-q></b><span class="label" data-l></span></span></div><div class="jauges"><span class="label" data-niv></span><div class="sh-bar" data-xp role="meter" aria-label="Expérience" aria-valuemin="0" aria-valuemax="100"><i></i></div><span class="label">Vie</span><div class="sh-bar" data-vie role="meter" aria-label="Vie" aria-valuemin="0" aria-valuemax="100"><i></i></div>${energie ? '<span class="label">Énergie</span><div class="sh-bar" data-energie role="meter" aria-label="Énergie" aria-valuemin="0" aria-valuemax="100"><i></i></div>' : ''}</div><div class="boss" hidden><div>${icone('boss')}<b class="label-large"></b></div><div class="sh-bar" role="meter" aria-label="Vie du boss" aria-valuemin="0" aria-valuemax="100"><i></i></div></div><div class="vitesse label-large" data-vitesse hidden></div><div class="vitesse label-large" data-serie hidden></div></div><div><button class="lm-ibtn lm-ibtn--tonal" data-act="pause" aria-label="Pause" title="Pause">${icone('pause')}</button><button class="mini" aria-label="Ouvrir la carte" title="Carte"><canvas></canvas></button>${change ? '<button class="lm-ibtn lm-ibtn--tonal" data-act="tenue"></button>' : ''}</div></div>
      <div class="viseur" hidden>${icone('cible')}</div><div class="stick" hidden><i></i></div>
      <div class="actions ${pouvoirs.some(p => p.decoller) ? 'volant' : ''} ${civil ? 'civil' : ''}">${boutons.map(o => `<button class="lm-ibtn lm-ibtn--tonal" data-b="${o.b}" aria-label="${o.nom}">${icone(o.icone)}</button>`).join('')}</div>`;
    const q = s => this.z.querySelector(s); this.e = { q: q('[data-q]'), l: q('[data-l]'), fl: q('.lieu svg'), viseur: q('.viseur'), stick: q('.stick'), en: q('[data-energie]'), vie: q('[data-vie]'), niv: q('[data-niv]'), xp: q('[data-xp]'), vit: q('[data-vitesse]'), serie: q('[data-serie]'), boss: q('.boss'), tenue: q('[data-act=tenue]'), actions: q('.actions'), voile: q('.voile') }; this.vu = {};
    q('[data-act=pause]').onclick = () => this.jeu.pause(); q('.mini').onclick = () => this.jeu.carte(); this.plan.mini(q('.mini'));
    if (this.e.tenue) { this.e.tenue.onclick = () => this.jeu.transformer(); this.civil(civil); }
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
  barre(nom, e, v) { const p = Math.round((v ?? 0) * 100); if (!e || this.vu[nom] === p) return; this.vu[nom] = p; e.querySelector('i').style.width = p + '%'; e.setAttribute('aria-valuenow', p); }
  energie(v) { this.barre('en', this.e?.en, v); }
  vie(v) { this.barre('vie', this.e?.vie, v); }
  niveau({ n, acquis, cout }) { if (this.e && this.vu.niv !== n) { this.vu.niv = n; this.e.niv.textContent = `Niveau ${n}`; } this.barre('xp', this.e?.xp, acquis / cout); }
  // Points gagnés, affichés là où la cible est tombée.
  points(t, p) { if (!p) return; const d = document.createElement('div'); d.className = 'points label-large'; d.setAttribute('aria-hidden', 'true'); d.textContent = t; d.style.left = `${Math.max(48, Math.min(innerWidth - 48, p.x))}px`; d.style.top = `${Math.max(120, Math.min(innerHeight - 120, p.y))}px`; this.z.append(d); setTimeout(() => d.remove(), 1000); }
  // nom null : le combat est fini
  boss(nom, v) { const b = this.e?.boss; if (!b) return; if (this.vu.boss !== nom) { this.vu.boss = nom; b.hidden = !nom; if (nom) b.querySelector('b').textContent = nom; } if (nom) this.barre('bossVie', b.lastElementChild, v); }
  serie(n) { const e = this.e?.serie; if (!e) return; e.hidden = n < 3; if (n >= 3) e.textContent = `Série de ${n}`; }
  civil(oui) { const e = this.e; if (!e?.tenue) return; const n = oui ? 'Remettre le costume' : 'Passer en mode normal'; e.tenue.innerHTML = icone(oui ? 'moustique' : 'humain'); e.tenue.title = n; e.tenue.setAttribute('aria-label', n); e.actions.classList.toggle('civil', oui); }
  coup() { this.z.querySelector('.coup')?.remove(); const d = document.createElement('div'); d.className = 'coup'; this.z.append(d); setTimeout(() => d.remove(), 460); }
  get aideVisible() { return !!this.z.querySelector('.aide'); }
  vitesse(v) { const e = this.e?.vit, t = v === null ? null : `${Math.round(v / 10) * 10}`.replace(/\B(?=(\d{3})+$)/g, ' ') + ' km/h'; if (!e || this.vu.vit === t) return; this.vu.vit = t; e.hidden = !t; if (t) e.textContent = t; }
  voile(oui) { if (this.e?.voile) this.e.voile.hidden = !oui; }
  viseur(p) { const v = this.e?.viseur; if (!v) return; v.hidden = !p; if (p) v.style.transform = `translate(${p.x}px,${p.y}px)`; }
  aide(texte, ms = 5200) { this.z.querySelector('.aide')?.remove(); if (!texte) return; const d = document.createElement('div'); d.className = 'lm-banner aide'; d.setAttribute('role', 'status'); d.innerHTML = `<span>${texte}</span>`; this.z.append(d); clearTimeout(this.minuteur); this.minuteur = setTimeout(() => d.remove(), ms); }
  eclat() { this.z.querySelector('.eclat')?.remove(); const d = document.createElement('div'); d.className = 'eclat'; this.z.append(d); setTimeout(() => d.remove(), 550); }
  // Paroles au-dessus d'un personnage.
  bulle(b) { let e = this.z.querySelector('.bulle'); if (!b) return void e?.remove(); if (!e) { e = document.createElement('div'); e.className = 'bulle body-small'; e.setAttribute('role', 'status'); this.z.append(e); } if (e.textContent !== b.texte) e.textContent = b.texte; const l = Math.min(110, innerWidth / 2 - 8); e.style.transform = `translate(${Math.max(l + 8, Math.min(innerWidth - l - 8, b.x))}px,${Math.max(230, b.y)}px) translate(-50%,-100%)`; }
  message(t) { toast(t); }

  pause(o) {
    dialog({ title: 'Pause', onClose: o.fermer, body: `<p data-pause>${o.texte}</p>`, buttons: [['Reprendre', 'filled', () => {}], ...(o.boss ? [['Boss', 'tonal', o.boss]] : []), ['Vestiaire', 'tonal', o.vestiaire], ['Lieux', 'tonal', o.lieux], ['Commandes', 'tonal', o.commandes], ['Réglages', 'tonal', o.reglages], ['Accueil', 'tonal', o.quitter]] });
  }
  // l : [{ nom, texte, lieu, battu }]
  listeBoss(l, aller, fermer) {
    const b = dialog({ title: 'Boss', sheet: true, onClose: fermer, body: l.map((r, i) => `<button class="lm-card choix" data-boss="${i}"><span><b class="label-large">${r.nom}</b><span class="body-small">${r.battu ? 'Battu. Touche pour une revanche.' : r.classe.texte} ${r.lieu}.</span></span>${icone(r.battu ? 'coche' : 'fleche')}</button>`).join(''), buttons: [['Fermer', '', () => {}]] });
    b.addEventListener('click', e => { const c = e.target.closest('[data-boss]'); if (c) { window.Lumen.close(); aller(l[c.dataset.boss]); } });
  }
  victoire({ nom, gains, mettre, fermer }) {
    const s = gains[0]; dialog({ title: 'Victoire !', dismiss: false, onClose: fermer, body: `<p>${nom} est battu.${s ? ` Tu gagnes ${gains.length > 1 ? 'les costumes' : 'le costume'} ${gains.map(g => `<b>${g.nom}</b>`).join(' et ')}.` : ''}</p>`, buttons: s ? [['Le mettre', 'filled', () => mettre(s)], ['Plus tard', '', () => {}]] : [['Continuer', 'filled', () => {}]] });
  }
  lieux(liste, aller, fermer) { dialog({ title: 'Changer de lieu', sheet: true, onClose: fermer, buttons: [...liste.map(l => [l.nom, 'tonal', () => aller(l)]), ['Fermer', '', () => {}]] }); }
  commandes(pouvoirs, tactile, fermer, civil = false) {
    const T = tactile ? { saut: 'Flèche', a: null, b: null, c: null, d: null, bas: null } : { saut: 'Espace', a: 'Clic gauche ou Maj', b: 'Clic droit ou E', c: 'F', d: 'R', bas: 'X' };
    const lignes = [['Bouger', tactile ? 'Pouce gauche, n’importe où à gauche.' : 'ZQSD ou les flèches.'], ['Carte', `${tactile ? 'Touche la mini-carte' : 'M'}, puis cherche une adresse ou pose des points.`], ['Regarder', tactile ? 'Glisse à droite, même en tenant un bouton.' : 'La souris.'], ['Sauter', `${tactile ? 'Bouton flèche' : 'Espace'}. Garde appuyé pour aller plus haut.`], ...(civil ? [['Mode normal', `${tactile ? 'Touche le bonhomme, sous la carte' : 'T'}. Tu enlèves ou remets ton costume.`]] : []), ...pouvoirs.map(p => [p.constructor.nom, `${!tactile && T[p.bouton] ? T[p.bouton] + '. ' : ''}${p.constructor.geste}`])];
    dialog({ title: 'Commandes', onClose: fermer, body: `<dl class="touches body-small">${lignes.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`, buttons: [['Compris', 'filled', () => {}]] });
  }
}
