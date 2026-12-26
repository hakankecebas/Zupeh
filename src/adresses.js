// Recherche d'une adresse réelle dans la ville. Tout se passe dans le navigateur, rien n'est envoyé.
const ABREGES = { av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', boul: 'boulevard', pl: 'place', r: 'rue', ch: 'chemin', chem: 'chemin', imp: 'impasse', mte: 'montee', crs: 'cours', st: 'saint', ste: 'sainte', gal: 'general', dr: 'docteur', pr: 'professeur', pdt: 'president', mal: 'marechal' };
const VIDES = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'a', 'au', 'aux', 'et', 'france']);
const VOIES = new Set(['rue', 'avenue', 'boulevard', 'place', 'chemin', 'impasse', 'montee', 'cours', 'quai', 'allee', 'passage', 'square', 'route', 'esplanade']);
export const mots = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').split(/[^a-z0-9]+/).filter(Boolean).map(m => ABREGES[m] ?? m);

// Une seule faute de frappe d'écart (lettre en trop, manquante, changée ou inversée).
function proche(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

// Deux fautes sont permises dans un mot long (« sakharoff » pour « sakharov »).
function presque(a, b) {
  if (Math.min(a.length, b.length) < 7 || a[0] !== b[0] || Math.abs(a.length - b.length) > 2) return false; let L = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const M = [i]; for (let j = 1; j <= b.length; j++) M[j] = Math.min(M[j - 1] + 1, L[j] + 1, L[j - 1] + (a[i - 1] !== b[j - 1])); L = M; }
  return L[b.length] <= 2;
}

export class Adresses {
  constructor({ communes, rues }, lieux = [], ville = '', { quartiers = [], ajouts = [] } = {}) {
    this.quartiers = new Set(quartiers.flatMap(mots).filter(m => !VIDES.has(m)));
    this.ville = mots(ville)[0];
    this.rues = rues.map(([nom, cp, c, n, xz]) => { const commune = communes[c]; return { nom, cp, commune, mots: mots(nom), zone: mots(commune), num: n.split(' '), xz }; });
    // Numéros connus sur place mais absents de la base : [rue, code postal, numéro, rue qui porte ce numéro dans la base].
    for (const [nom, cp, n, autre] of ajouts) { const r = this.rues.find(r => r.nom === nom && r.cp === cp), p = this.rues.filter(r => r.nom === autre && r.cp === cp).flatMap(r => this.points(r)).find(p => p.n === n); if (r && p && !this.points(r).some(p => p.n === n)) r.pts.push({ ...p }); }
    this.lieux = lieux.map(l => ({ ...l, mots: mots(l.nom) }));
  }
  points(r) { let x = 0, z = 0; return r.pts ??= r.num.map((n, i) => ({ n, x: x += r.xz[i * 2], z: z += r.xz[i * 2 + 1] })); }

  // Renvoie au plus `max` résultats {titre, detail, x, z, exact}.
  chercher(texte, max = 6) {
    let q = mots(texte), numero = null, zone = null;
    if (/^\d{1,4}([a-z]|bis|ter|quater)?$/.test(q[0] ?? '') && q.length > 1) { numero = q.shift(); if (['bis', 'ter', 'quater'].includes(q[0])) numero += q.shift(); else if (/^[b-e]$/.test(q[0]) && q.length > 1) numero += q.shift(); }
    q = q.filter(m => { if (/^\d{5}$/.test(m)) { zone = m; return false; } if (/^([1-9])(e|er|eme)?$/.test(m) && q.length > 1) { zone = '6900' + m[0]; return false; } return m !== this.ville && m !== 'arrondissement'; });
    const utiles = q.filter(m => !VIDES.has(m)); if (!utiles.length) return [];
    const noter = (M, plus = []) => { let s = 0, nom = false; for (const m of utiles) { let k = 0; for (const w of M) k = Math.max(k, w === m ? 3 : w.startsWith(m) ? 2 : m.length > 4 && (proche(m, w) || proche(m, w.slice(0, m.length)) || presque(m, w)) ? 1 : 0); if (k && !VOIES.has(m)) nom = true; if (!k && (plus.some(w => w.startsWith(m)) || (plus.length && this.quartiers.has(m)))) k = 1; if (!k && !(VOIES.has(m) && utiles.length > 1)) return 0; s += k;      // « avenue » au lieu de « rue » : on pardonne
      } if (!nom && utiles.some(m => !VOIES.has(m))) return 0; return s - M.filter(w => !VIDES.has(w)).length * .3 + (utiles[0] === M[0] ? .5 : 0); };
    const L = []; if (!numero) for (const l of this.lieux) { const s = noter(l.mots); if (s) L.push({ s: s + 1, titre: l.nom, detail: 'Lieu', x: l.x, z: l.z, exact: true }); }
    for (const r of this.rues) {
      const s = noter(r.mots, r.zone); if (!s || (zone && r.cp !== zone)) continue; const P = this.points(r), detail = `${r.cp} ${r.commune}`; let p = null, exact = true;
      if (numero) { p = P.find(p => p.n === numero); if (!p) { exact = false; const v = parseInt(numero), pair = v % 2; p = P.reduce((a, b) => { const e = q => Math.abs(parseInt(q.n) - v) + (parseInt(q.n) % 2 === pair ? 0 : 1.5); return e(b) < e(a) ? b : a; }); } }
      else { const mx = P.reduce((t, a) => t + a.x, 0) / P.length, mz = P.reduce((t, a) => t + a.z, 0) / P.length; p = P.reduce((a, b) => Math.hypot(b.x - mx, b.z - mz) < Math.hypot(a.x - mx, a.z - mz) ? b : a); }
      L.push({ s: s + (exact ? .4 : 0) - (exact || !numero ? 0 : Math.min(.3, Math.abs(parseInt(p.n) - parseInt(numero)) / 100)), titre: numero ? `${ecrire(p.n)} ${r.nom}` : r.nom, detail, x: p.x, z: p.z, exact, voulu: numero && !exact ? ecrire(numero) : null });
    }
    L.sort((a, b) => b.s - a.s || a.titre.localeCompare(b.titre));
    // Numéro absent de la base : la rue a pu changer de nom, on propose aussi le même numéro juste à côté.
    const t = L[0]; if (t?.voulu) { const V = []; for (const r of this.rues) { const p = this.points(r).find(p => p.n === numero), d = p && Math.hypot(p.x - t.x, p.z - t.z); if (d < 250) V.push({ d, titre: `${ecrire(p.n)} ${r.nom}`, detail: `${r.cp} ${r.commune}, même numéro à côté`, x: p.x, z: p.z, exact: true, voulu: null }); } L.splice(1, 0, ...V.sort((a, b) => a.d - b.d).slice(0, 2)); }
    return L.slice(0, max);
  }
}
const ecrire = n => n.replace(/^(\d+)(\D+)$/, '$1 $2');
