# Zupeh : règles pour les agents

Jeu de super-héros 3D dans de vraies villes de France. Site statique, sans build : `index.html` + modules ES. Le README décrit l'organisation des dossiers.

- Code, commentaires, textes et commits en français. Tutoiement et phrases courtes dans l'interface.
- **Héros, pouvoirs et villes restent séparés.** Le moteur (`src/moteur`, `src/ville`, `src/rendu`) ne nomme jamais un héros ni une ville : ce qui leur est propre va dans leur fichier.
- **Interface : Lumen.** Couleurs, rayons et espaces via `var(--…)`, composants `lm-*`. `lumen/` est une copie, ne pas la modifier ici.
- **Collisions = triangles affichés.** Tout solide ajouté passe par `Batisseur` (`src/ville/batisseur.js`) ou `Decor.collisions`.
- Textures fabriquées au chargement (`src/rendu/textures.js`), aucune ressource externe. Seule exception : les relevés de `src/villes/<id>/releves/`, générés par `tools/relever.py`, un carré de 512 m par fichier, chargés autour du joueur (`src/ville/releves.js`, `src/ville/photos.js`). Les refaire tous si `ville.bin` change : les façades sont repérées par numéro de sommet. Aucune photo sur les murs : le relevé contient un plan (position et genre de chaque ouverture) que `src/rendu/facades.js` dessine.
- `ville.bin` est généré par `tools/preparer.py` : ne pas l'éditer. Tout changement de format se répercute dans `src/ville/donnees.js`.
- GitHub Pages laisse le navigateur garder les fichiers dix minutes : le jeu démarre par `src/demarrage.js`, qui vérifie chaque module, et tout `fetch` de données passe `cache: 'no-cache'`. Sinon deux versions se mélangent et le chargement échoue.
- Passants, animaux et cyclistes (`src/vie/`) : une `Troupe` par genre, donc un seul appel de dessin, et des membres pliés dans le shader (`vivant.js`). Ne pas leur donner de squelette ni de collisions un par un.
- Un shader de corps est mis en cache par `id` : chaque costume, tenue, passant ou boss doit avoir un `id` unique.
- Costumes, tenues et boss : voir `src/heros/mefstique/` et `src/boss/`. Un boss ne nomme pas la ville : son repaire est dans `ville.json` (« boss »). Tout ce que le joueur gagne passe par `src/progres.js`.
- Budget téléphone (qualité « Équilibrée ») : environ 1 million de triangles et 130 appels de dessin par image.

Avant de conclure : `npm test`, puis une partie au format iPhone (390 × 664, tactile), en clair et en sombre.
