// Lance le jeu avec des modules tous de la même version.
// L'hébergeur laisse le navigateur garder chaque fichier dix minutes : juste après une mise à jour, d'anciens modules se mêlaient aux nouveaux
// et le chargement échouait. On demande donc d'abord, module par module, s'il a changé (réponse vide quand il est à jour).
const vus = new Set();

async function verifier(adresse) {
  if (vus.has(adresse)) return; vus.add(adresse);
  const r = await fetch(adresse, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${adresse} : ${r.status}`);
  const suite = [...(await r.text()).matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+\.js)['"]/g)].map(m => new URL(m[1], adresse).href);
  await Promise.all(suite.map(verifier));
}

const jeu = new URL('./jeu.js', import.meta.url).href;
await verifier(jeu).catch(e => console.warn('vérification des modules', e));      // hors connexion, on joue avec ce qu'on a
import(jeu).catch(e => { console.error(e); document.querySelector('#interface').innerHTML = '<p class="body-small sh-center" role="alert">Le jeu n’a pas pu démarrer. Recharge la page.</p>'; });
