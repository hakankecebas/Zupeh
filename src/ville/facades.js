// Vraies façades : une planche de photos par tuile, en deux finesses. La légère habille le quartier, la fine sert tout près.
// Fabriquées par tools/facades.py. Corniches, murets de toit et murs sans photo prennent la couleur relevée sur l'immeuble.
import * as THREE from 'three';

const PARALLELES = 3;

export class Facades {
  constructor(D, zones, qualite) {
    this.q = qualite; this.tuiles = new Map(); this.murs = new Map(); this.teintes = new Map(); this.enCours = 0;
    for (const { facades: F, adresse } of zones) {
      if (!F || F.contours !== D.contours.x.length) continue;      // relevé fait pour une autre version de la ville
      for (const [cle, { h, murs, teintes }] of Object.entries(F.tuiles)) {
        this.tuiles.set(+cle, { adresse: loin => adresse(cle + (loin ? '-loin' : '')) });
        for (let i = 0; i < murs.length; i += 5) { const [k, x, y, l, e] = murs.slice(i, i + 5); this.murs.set(k, [x / F.largeur, y / h, (x + l) / F.largeur, (y + e) / h]); }
        for (let i = 0; i < teintes.length; i += 4) this.teintes.set(teintes[i], teintes.slice(i + 1, i + 4));
      }
    }
  }

  // Emplacement de la photo d'un mur, repéré par son premier sommet : [gauche, haut, droite, bas].
  mur(k) { return this.murs.get(k); }
  // Couleur relevée d'un bâtiment, repéré par le premier sommet de son contour.
  teinte(k) { return this.teintes.get(k); }

  // Suit une tuile affichée. Renvoie vrai tant qu'elle n'a encore aucune photo mais en attend une.
  actualiser(t, d) {
    const s = this.tuiles.get(t.cle); if (!s || !t.bati) return false;
    const f = t.facades ??= { niveau: 0, voulu: 0, echec: 0 }, F = this.q.facades, voulu = d < F || (f.niveau === 2 && d < F + 120) ? 2 : 1;
    if (voulu !== f.niveau && !f.voulu && f.echec < 2 && this.enCours < PARALLELES) this.charger(t, f, s, f.niveau ? voulu : 1);
    return !f.niveau && f.echec < 2 && d < 350;      // plus loin, la photo arrive pendant le jeu
  }

  async charger(t, f, s, niveau) {
    f.voulu = niveau; this.enCours++;
    try {
      const r = await fetch(s.adresse(niveau === 1), { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
      const image = await createImageBitmap(await r.blob()); if (f.fini) return image.close();
      const x = new THREE.Texture(image); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; x.needsUpdate = true; x.onUpdate = () => { image.close(); x.onUpdate = null; };
      const u = t.bati.material.facades; u.value?.dispose(); u.value = x; t.bati.material.presence.value = 1; f.niveau = niveau;
    } catch (e) { console.warn('façades', e); f.echec++; } finally { f.voulu = 0; this.enCours--; }
  }

  liberer(t) { if (t.facades) { t.facades.fini = true; t.bati.material.facades.value?.dispose(); t.bati.material.dispose(); } }
}
