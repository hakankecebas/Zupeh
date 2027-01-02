// Relevés de la vraie ville (tools/relever.py), par carrés de deux tuiles de côté : façades, arbres, murets, clôtures et haies.
// Un carré est demandé quand une de ses tuiles va être construite, et oublié quand le joueur est loin.
import { telecharger, ouvrir } from './donnees.js';
import { Plans } from './facades.js';

const ENSEMBLE = 6;                                         // téléchargements en même temps
export const COTE = 2;                                      // tuiles par côté de carré

export class Releves {
  // adresse(nom) : où lire un fichier de relevé. recu(carré, i, j) : appelé quand un carré arrive, avant la construction de ses tuiles.
  constructor(D, adresse, recu) { Object.assign(this, { D, adresse, recu, carres: new Map(), enCours: 0, plans: new Plans() }); }

  // Vrai si les tuiles du carré peuvent être construites. Sinon le demande, dès qu'une place est libre.
  pret(i, j) {
    if (!this.adresse) return true;
    const a = Math.floor(i / COTE), b = Math.floor(j / COTE), cle = b * 1000 + a, c = this.carres.get(cle);
    if (c !== undefined) return c !== 'route';
    if (this.enCours < ENSEMBLE) this.demander(a, b, cle);
    return false;
  }

  async demander(a, b, cle) {
    this.carres.set(cle, 'route'); this.enCours++; let r = null;
    try { r = ouvrir(await telecharger(this.adresse(`${a}-${b}.bin`))); if (r.contours !== this.D.contours.x.length) r = null; }      // fait pour une autre version de la ville
    catch (e) { console.warn('relevé', e); }      // sans relevé, la ville dessinée reste jouable
    this.enCours--; if (r) this.recu(r, a, b); this.carres.set(cle, r);
  }

  // Façades d'une tuile, à libérer avec elle.
  facades(i, j) { const c = this.carres.get(Math.floor(j / COTE) * 1000 + Math.floor(i / COTE)), t = c?.tuiles?.[j * 1000 + i]; return t ? this.plans.poser(t) : null; }

  oublier(loin) { for (const [k, c] of this.carres) if (c !== 'route' && loin(k % 1000, Math.floor(k / 1000))) this.carres.delete(k); }
}
