// Expérience et niveaux. Tout se déduit du compteur « xp » de src/progres.js : rien d'autre n'est enregistré.
export const MAX = 30;
// Points à gagner pour passer du niveau n au suivant.
export const palier = n => 40 + 25 * (n - 1);

// xp total → { n, acquis, cout } : niveau, points déjà faits dans ce niveau, points qu'il demande
export function niveau(xp) { let n = 1; while (n < MAX && xp >= palier(n)) xp -= palier(n++); return n === MAX ? { n, acquis: 1, cout: 1 } : { n, acquis: xp, cout: palier(n) }; }

// Chaque niveau améliore une chose, à tour de rôle.
const TOURS = [['dard', 'Ton dard pique plus fort.', .1], ['vie', 'Tu encaisses mieux les coups.', .12], ['energie', 'Tu gagnes plus d’énergie.', .12]];
export const gain = n => TOURS[(n - 2) % 3][1];
// n → { dard, vie, energie } : multiplicateurs
export function bonus(n) { const b = {}; TOURS.forEach(([cle, , pas], i) => { b[cle] = 1 + pas * Math.max(0, Math.floor((n + 1 - i) / 3)); }); return b; }
