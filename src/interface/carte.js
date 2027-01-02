// Mini-carte et grande carte. Le fond est peint une fois à partir des données de la ville.
import { icone } from './icones.js';

const rvb = c => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return x.getImageData(0, 0, 1, 1).data; };
const melange = (a, b, k) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k);

export class Carte {
  constructor(jeu) { this.jeu = jeu; this.n = 0; }

  couleurs() {
    const c = n => window.Lumen.color(n), sol = rvb(c('surface-container-high')), sombre = sol[0] < 128;
    return { cle: c('surface'), sol, route: rvb(c(sombre ? 'outline' : 'surface')), eau: melange(sol, rvb(c('light-blue')), .5), vert: melange(sol, rvb(c('light-green')), .38), bati: c('outline-variant'), traitBati: c('surface-container-high'), moi: c('primary'), surMoi: c('on-primary'), texte: c('on-surface'), halo: c('surface'), lampe: c('light-yellow'), cible: c('light-red'), mob: c('light-orange') };
  }

  fond() {
    const C = this.couleurs(); if (this.f && this.C.cle === C.cle) return this.f; this.C = C;
    // mètres par pixel : assez fin pour les rues, sans dépasser la taille de toile permise par iOS
    const D = this.jeu.monde.D, M = this.M = Math.max(2.5, Math.sqrt(D.largeur * D.hauteur / 11e6)), S = D.carteSol, W = D.sw, H = D.sh, p = document.createElement('canvas'); p.width = W; p.height = H;
    const x = p.getContext('2d'), I = x.createImageData(W, H), A = I.data;
    for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k += 4) { const s = (j * D.sw + i) * 4, t = S[s + 3] > 128 ? C.eau : S[s] > 126 ? C.route : S[s + 1] > 128 ? C.vert : C.sol; A[k] = t[0]; A[k + 1] = t[1]; A[k + 2] = t[2]; A[k + 3] = 255; }
    x.putImageData(I, 0, 0);
    const f = this.f ?? document.createElement('canvas'); f.width = Math.round(D.largeur / M); f.height = Math.round(D.hauteur / M); const c = f.getContext('2d'), e = 1 / D.q / M; c.drawImage(p, 0, 0, f.width, f.height); p.width = 0;
    c.fillStyle = C.bati; c.beginPath(); const { x: X, z: Z } = D.contours, ox = D.x0 / M, oz = D.z0 / M;
    let lot = 0; for (const b of D.bat) { if (++lot % 100 === 0) { c.fill(); c.beginPath(); } let k = b.contour; for (let a = 0; a < b.nbAnneaux; a++) { const n = D.t.anneaux[b.anneau + a]; for (let i = 0; i < n; i++, k++) i ? c.lineTo(X[k] * e - ox, Z[k] * e - oz) : c.moveTo(X[k] * e - ox, Z[k] * e - oz); c.closePath(); } }
    c.fill(); return this.f = f;
  }

  // Dessine la carte centrée sur (x, z). ech : pixels par mètre ; tourne : angle de la vue, ou null pour garder le nord en haut.
  peindre(c, w, h, dpr, { x, z, ech, tourne = null, marge = 0, noms = false }) {
    const f = this.fond(), M = this.M, D = this.jeu.monde.D, C = this.C, a = tourne === null ? 0 : tourne + Math.PI, ca = Math.cos(a), sa = Math.sin(a), k = ech * M;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = `rgb(${C.sol})`; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h / 2); c.rotate(a); c.scale(k, k); c.imageSmoothingQuality = 'high';
    const r = Math.hypot(w, h) / 2 / k + 2, cx = (x - D.x0) / M, cz = (z - D.z0) / M, sx = Math.max(0, cx - r), sz = Math.max(0, cz - r), sw = Math.min(f.width, cx + r) - sx, sh = Math.min(f.height, cz + r) - sz;
    if (sw > 0 && sh > 0) c.drawImage(f, sx, sz, sw, sh, sx - cx, sz - cz, sw, sh); c.restore(); if (noms && ech > .5) { this.contours(c, w, h, x, z, ech); this.rues(c, w, h, x, z, ech); }
    const R = Math.min(w, h) / 2 - marge, vers = (px, pz) => { const u = (px - x) * ech, v = (pz - z) * ech; let X = u * ca - v * sa, Y = u * sa + v * ca, dehors = false; if (marge) { const l = Math.hypot(X, Y); if (l > R) { X *= R / l; Y *= R / l; dehors = true; } } return [w / 2 + X, h / 2 + Y, dehors]; };
    c.textAlign = 'center'; c.textBaseline = 'middle'; const police = getComputedStyle(document.body).fontFamily, J = this.jeu;
    const ecrire = (t, X, Y, s = 12) => { c.font = `500 ${s}px ${police}`; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = C.halo; c.strokeText(t, X, Y); c.fillStyle = C.texte; c.fillText(t, X, Y); };
    // lieux : losange plein quand le lumignon est allumé
    for (const l of J.lumignons.l) { const [X, Y, d] = vers(l.x, l.z); if (d) continue; const s = noms ? 6 : 4; c.beginPath(); c.moveTo(X, Y - s); c.lineTo(X + s, Y); c.lineTo(X, Y + s); c.lineTo(X - s, Y); c.closePath(); c.fillStyle = J.lumignons.pris.has(l.nom) ? C.lampe : C.halo; c.fill(); c.lineWidth = 1.5; c.strokeStyle = C.texte; c.stroke(); if (noms && ech > .16) ecrire(l.nom, X, Y - 14); }
    if (J.cibles.halo.visible) for (const t of J.cibles.toutes) if (t.etat === 'vol') { const [X, Y, d] = vers(t.p.x, t.p.z); if (d) continue; c.beginPath(); c.arc(X, Y, 3, 0, 7); c.fillStyle = C.cible; c.fill(); }
    // petits ennemis : points orange
    for (const m of J.bande.l) { if (m.etat === 'mort') continue; const [X, Y, d] = vers(m.p.x, m.p.z); if (d) continue; c.fillStyle = C.mob; c.strokeStyle = C.halo; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, noms ? 5 : 3.2, 0, 7); c.fill(); c.stroke(); }
    // repaires des boss : rond rouge cornu
    for (const b of J.combat.l) { if (!J.combat.present(b)) continue; const [X, Y, d] = vers(b.x, b.z); if (d) continue; const s = noms ? 9 : 6; c.fillStyle = C.cible; c.strokeStyle = C.halo; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X - s, Y - s * 1.7); c.lineTo(X - s * .2, Y - s * .8); c.lineTo(X + s * .2, Y - s * .8); c.lineTo(X + s, Y - s * 1.7); c.lineTo(X + s * .95, Y); c.arc(X, Y, s, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); if (noms) ecrire(b.nom, X, Y + s + 10); }
    // points posés par le joueur
    for (const p of J.reperes.l) {
      const [X, Y, d] = vers(p.x, p.z), s = noms ? 13 : d ? 6 : 8, suivi = J.reperes.suivi === p.n; c.beginPath(); c.arc(X, Y, s, 0, 7); c.fillStyle = C.moi; c.fill(); c.lineWidth = suivi ? 3 : 1.5; c.strokeStyle = suivi ? C.lampe : C.halo; c.stroke();
      if (!d || suivi) { c.font = `700 ${noms ? 13 : 9}px ${police}`; c.fillStyle = C.surMoi; c.fillText(p.n, X, Y + .5); }
      if (noms && this.choisi === p.n) { c.beginPath(); c.arc(X, Y, s + 5, 0, 7); c.lineWidth = 2; c.strokeStyle = C.moi; c.stroke(); }
    }
    if (noms && this.trouve) { const [X, Y] = vers(this.trouve.x, this.trouve.z); c.beginPath(); c.moveTo(X, Y); c.arc(X, Y - 20, 11, Math.PI * .82, Math.PI * .18); c.closePath(); c.fillStyle = C.moi; c.fill(); c.lineWidth = 2; c.strokeStyle = C.halo; c.stroke(); c.beginPath(); c.arc(X, Y - 20, 4, 0, 7); c.fillStyle = C.surMoi; c.fill(); }
    // le héros : une pointe dans le sens où il regarde
    const H = J.acteur, [X, Y] = vers(H.p.x, H.p.z), an = J.vue.lacet - (tourne === null ? 0 : tourne), s = noms ? 11 : 8; c.save(); c.translate(X, Y); c.rotate(tourne === null ? Math.PI - an : -an); c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .72, s * .8); c.lineTo(0, s * .4); c.lineTo(-s * .72, s * .8); c.closePath(); c.fillStyle = C.texte; c.fill(); c.lineWidth = 2; c.strokeStyle = C.halo; c.stroke(); c.restore();
    if (marge) { const nx = -Math.sin(-a), ny = -Math.cos(-a); ecrire('N', w / 2 + nx * (R - 2), h / 2 + ny * (R - 2), 11); }
  }

  // Vue rapprochée : les bâtiments sont retracés, car le fond serait flou.
  contours(c, w, h, x, z, ech) {
    const D = this.jeu.monde.D, { x: X, z: Z } = D.contours, e = ech / D.q, ox = w / 2 - x * ech, oz = h / 2 - z * ech, lx = w / 2 / ech + 60, lz = h / 2 / ech + 60; c.fillStyle = this.C.bati; c.strokeStyle = this.C.traitBati; c.lineWidth = 1;
    for (const b of D.bat) { if (Math.abs(b.x - x) > lx || Math.abs(b.z - z) > lz) continue; c.beginPath(); for (let a = 0, k = b.contour; a < b.nbAnneaux; a++) { const n = D.t.anneaux[b.anneau + a]; for (let i = 0; i < n; i++, k++) i ? c.lineTo(X[k] * e + ox, Z[k] * e + oz) : c.moveTo(X[k] * e + ox, Z[k] * e + oz); c.closePath(); } c.fill(); c.stroke(); }
  }

  // Noms des rues le long de leur tracé, puis numéros quand on s'approche encore.
  rues(c, w, h, x, z, ech) {
    const A = this.adr; if (!A) return; const police = getComputedStyle(document.body).fontFamily, pris = [], libre = (X, Y, l, a) => { const n = Math.max(1, Math.ceil(l / 16)), P = []; for (let i = 0; i <= n; i++) P.push([X + (i / n - .5) * l * Math.cos(a), Y + (i / n - .5) * l * Math.sin(a)]); if (P.some(([u, v]) => pris.some(([s, t]) => Math.hypot(u - s, v - t) < 15))) return false; pris.push(...P); return true; };
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = this.C.halo; c.fillStyle = this.C.texte; const V = [];
    for (const r of A.rues) { const P = A.points(r).map(p => [w / 2 + (p.x - x) * ech, h / 2 + (p.z - z) * ech, p.n]).filter(([X, Y]) => X > 0 && Y > 0 && X < w && Y < h); if (P.length) V.push([r, P]); }
    c.font = `500 11px ${police}`;
    for (const [r, P] of V.sort((a, b) => b[1].length - a[1].length)) {
      const n = P.length, mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n; let xx = 0, yy = 0, xy = 0; for (const [X, Y] of P) { xx += (X - mx) ** 2; yy += (Y - my) ** 2; xy += (X - mx) * (Y - my); }
      const a = n > 2 ? Math.atan2(2 * xy, xx - yy) / 2 : 0, l = c.measureText(r.nom).width; if (!libre(mx, my, l, a)) continue; c.save(); c.translate(mx, my); c.rotate(a); c.strokeText(r.nom, 0, 0); c.fillText(r.nom, 0, 0); c.restore();
    }
    if (ech < 1) return; c.font = `400 10px ${police}`; for (const [, P] of V) for (const [X, Y, n] of P) if (libre(X, Y, 8, 0)) { c.strokeText(n, X, Y); c.fillText(n, X, Y); }
  }

  toile(c) { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio), w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return [c.getContext('2d'), r.width, r.height, d]; }

  // ---------- mini-carte ----------
  mini(bouton) { this.m = bouton.querySelector('canvas'); this.taille = null; }
  actualiser() { if (!this.m || this.n++ % 3) return; const [c, w, h, d] = this.taille ??= this.toile(this.m), H = this.jeu.acteur; this.peindre(c, w, h, d, { x: H.p.x, z: H.p.z, ech: w / 420, tourne: this.jeu.vue.lacet, marge: 10 }); }

  // ---------- grande carte ----------
  ouvrir(zone, fermer) {
    const H = this.jeu.acteur, z = this.z = document.createElement('section'); z.className = 'carte'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Carte'); const { btn } = window.Lumen;
    z.innerHTML = `<canvas></canvas><header><input class="sh-field" type="search" placeholder="Chercher une adresse" aria-label="Chercher une adresse" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button class="lm-ibtn lm-ibtn--tonal" data-c="fermer" aria-label="Fermer" title="Fermer">${icone('croix')}</button><div class="resultats" aria-live="polite" hidden></div></header><footer><p class="body-small" role="status"></p>${btn('Se téléporter', 'filled', 'data-c="teleporter" hidden')}<div class="sh-row" data-act-point hidden>${btn('Suivre', 'tonal', 'data-c="suivre"')}${btn('Supprimer', 'text', 'data-c="supprimer"')}</div></footer>`;
    zone.append(z); this.vue = { x: H.p.x, z: H.p.z, ech: .32 }; this.choisi = null; this.trouve = null; const c = z.querySelector('canvas'), R = this.jeu.reperes, doigts = new Map(); let bouge = 0, ecart = 0;
    const peindre = this.repeindre = () => { const [x, w, h, d] = this.toile(c); this.peindre(x, w, h, d, { ...this.vue, noms: true }); };
    const texte = () => { const p = R.l.find(p => p.n === this.choisi), t = this.trouve, a = d => `À ${distance(Math.hypot(d.x - H.p.x, d.z - H.p.z))}.`; z.querySelector('footer p').textContent = t ? `${t.voulu ? `Pas de ${t.voulu} dans cette rue. Le plus proche : ` : ''}${t.titre}, ${t.detail}. ${a(t)}` : p ? `Point ${p.n}, ${this.jeu.monde.quartier(p.x, p.z)}. ${a(p)}` : R.l.length ? 'Touche la carte pour poser un point, ou un point pour le choisir.' : 'Cherche une adresse ou touche la carte pour poser un point.'; const b = z.querySelector('[data-act-point]'); b.hidden = !p && !t; z.querySelector('[data-c=teleporter]').hidden = !p && !t; b.lastElementChild.hidden = !p; if (t) b.firstElementChild.textContent = 'Poser un point'; else if (p) b.firstElementChild.textContent = R.suivi === p.n ? 'Ne plus suivre' : 'Suivre'; peindre(); };
    const monde = e => { const r = c.getBoundingClientRect(); return { x: this.vue.x + (e.clientX - r.left - r.width / 2) / this.vue.ech, z: this.vue.z + (e.clientY - r.top - r.height / 2) / this.vue.ech }; };
    const borner = () => { const D = this.jeu.monde.D, v = this.vue; v.ech = Math.min(2.4, Math.max(.035, v.ech)); v.x = Math.min(D.x0 + D.largeur, Math.max(D.x0, v.x)); v.z = Math.min(D.z0 + D.hauteur, Math.max(D.z0, v.z)); peindre(); };
    const zoomer = (e, k) => { const a = monde(e); this.vue.ech = Math.min(2.4, Math.max(.035, this.vue.ech * k)); const b = monde(e); this.vue.x += a.x - b.x; this.vue.z += a.z - b.z; borner(); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture?.(e.pointerId); if (!doigts.size) bouge = 0; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (doigts.size > 1) { bouge = 99; const [a, b] = [...doigts.values()]; ecart = Math.hypot(a.x - b.x, a.y - b.y); } });
    c.addEventListener('pointermove', e => {
      const p = doigts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; bouge += Math.hypot(dx, dy); if (bouge < 8) return;
      this.vue.x -= dx / this.vue.ech / doigts.size; this.vue.z -= dy / this.vue.ech / doigts.size;
      if (doigts.size === 2) { const [a, b] = [...doigts.values()], l = Math.hypot(a.x - b.x, a.y - b.y); if (ecart) zoomer({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }, l / ecart); ecart = l; } else borner();
    });
    c.addEventListener('pointerup', e => {
      const p = doigts.get(e.pointerId); doigts.delete(e.pointerId); ecart = 0; if (!p || bouge >= 8 || doigts.size) return; this.trouve = null; montrer([]); champ.blur(); const m = monde(e), proche = R.l.map(q => [Math.hypot(q.x - m.x, q.z - m.z) * this.vue.ech, q]).sort((a, b) => a[0] - b[0])[0];
      if (proche && proche[0] < 26) this.choisi = proche[1].n; else { const n = R.ajouter(m.x, m.z); if (n) this.choisi = n; else return void (z.querySelector('footer p').textContent = `Pas plus de ${R.max} points. Supprimes-en un d’abord.`); } texte();
    });
    c.addEventListener('pointercancel', e => { doigts.delete(e.pointerId); ecart = 0; }); c.addEventListener('wheel', e => { e.preventDefault(); zoomer(e, Math.exp(-e.deltaY * .0015)); }, { passive: false });
    this.fermer = () => { if (!this.z) return; removeEventListener('resize', peindre); this.z.remove(); this.z = null; this.taille = null; fermer(); };
    z.addEventListener('click', e => { const a = e.target.closest('[data-c]')?.dataset.c; if (a === 'fermer') this.fermer(); else if (a === 'teleporter') { const but = this.trouve ?? (p => ({ titre: `Point ${p.n}`, x: p.x, z: p.z }))(R.l.find(p => p.n === this.choisi)); this.fermer(); this.jeu.teleporter(but); }
      else if (a === 'suivre' && this.trouve) { const n = R.ajouter(this.trouve.x, this.trouve.z); if (!n) return void (z.querySelector('footer p').textContent = `Pas plus de ${R.max} points. Supprimes-en un d’abord.`); this.trouve = null; this.choisi = n; texte(); }
      else if (a === 'suivre') { const oui = R.suivi !== this.choisi; R.suivre(oui ? this.choisi : null); if (oui) this.fermer(); else texte(); } else if (a === 'supprimer') { R.supprimer(this.choisi); this.choisi = null; texte(); } });
    // recherche d'adresse
    this.jeu.adresses().then(A => { this.adr = A; if (this.z === z) peindre(); }).catch(() => {});
    const champ = z.querySelector('input'), liste = z.querySelector('.resultats'); let L = [];
    const montrer = (l, vide = '') => { L = l; liste.hidden = !l.length && !vide; liste.replaceChildren(...l.map((r, i) => { const b = document.createElement('button'), t = document.createElement('b'), d = document.createElement('span'); b.dataset.r = i; t.className = 'label-large'; t.textContent = r.titre; d.className = 'body-small sh-soft'; d.textContent = r.voulu ? `${r.detail}, au plus près du ${r.voulu}` : r.detail; b.append(t, d); return b; })); if (vide) { const p = document.createElement('p'); p.className = 'body-small sh-soft'; p.textContent = vide; liste.append(p); } };
    const choisir = r => { this.trouve = r; this.choisi = null; champ.value = r.titre; champ.blur(); montrer([]); this.vue = { x: r.x, z: r.z, ech: 1.1 }; texte(); };
    const chercher = async () => { const t = champ.value.trim(); if (t.length < 2) return montrer([]); let A; try { A = await this.jeu.adresses(); } catch { return montrer([], 'Les adresses n’ont pas pu être chargées. Vérifie ta connexion.'); } if (champ.value.trim() !== t || !this.z) return; const l = A.chercher(t); montrer(l, l.length ? '' : 'Aucune adresse trouvée dans la zone du jeu.'); };
    champ.addEventListener('focus', () => this.jeu.adresses().catch(() => {})); champ.addEventListener('input', chercher); champ.addEventListener('keydown', e => { if (e.key === 'Enter') chercher().then(() => L[0] && choisir(L[0])); });
    liste.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) choisir(L[b.dataset.r]); });
    addEventListener('resize', peindre); texte(); z.querySelector('[data-c=fermer]').focus({ preventScroll: true });
  }
}
export const distance = d => d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km';
