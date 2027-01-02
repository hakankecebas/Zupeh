# Zupeh

Un jeu de super-héros dans les vraies villes de France, jouable dans le navigateur (téléphone et ordinateur). Première ville : **Lyon**.

## Jouer en local

```sh
npm start        # puis http://localhost:8000
npm test         # vérifie le moteur de collisions sur les données de Lyon
```

Aucune étape de construction : les fichiers du dépôt sont ceux du site.

| Action | Téléphone | Ordinateur |
| --- | --- | --- |
| Bouger | pouce gauche | ZQSD ou flèches |
| Regarder | glisser à droite | souris |
| Sauter, puis voler et monter | bouton flèche, deux fois | Espace, deux fois |
| Descendre et se poser | flèche vers le bas | X |
| Pouvoir principal | grand bouton | clic gauche ou Maj |
| Autres pouvoirs | petits boutons | clic droit ou E, F, R |
| Mode normal ou costume | bonhomme sous la carte | T |
| Carte, adresses et points | toucher la mini-carte | M |

Le site en ligne se met à jour tout seul à chaque envoi sur `main` : https://hakankecebas.github.io/Zupeh/

## Héros

- **Mefstique**, l'homme moustique : il vole, passe le mur du son, pique des drones et des présidents de club, boit leur énergie, s'accroche aux murs et aux plafonds, se change en essaim et voit les drones à travers les murs.

Il a neuf costumes : un porté d'office, huit à débloquer (piqûres, lumignons, mur du son, niveau, boss). En mode normal, il redevient un humain sans pouvoirs, avec trois tenues à composer au vestiaire.

Le jeu n'a qu'un héros pour l'instant. Trois pouvoirs restent prêts pour un prochain : balancier, traction et rafale.

## Boss

| Boss | Où | Ce qu'il fait |
| --- | --- | --- |
| Le Fumigateur | La Duchère | jets de gaz, grenades, bond et onde de choc |
| Grillator | Parc de la Tête d'Or | éclairs, rayons tournants, lumière qui attire |
| La Tisseuse | Place Bellecour | soie qui ralentit, rideaux de fils, bond |

Ils sont signalés par une lumière rouge et sur la carte. Une piqûre retire 1 point, 3 quand le boss est à découvert. Un boss battu peut être défié à nouveau depuis Pause, puis Boss.

## Petits ennemis et niveaux

Des bandes de trois à cinq rôdent dans les rues, en orange sur la carte. Chaque ennemi piqué rapporte de l'expérience, et une bande vaincue une prime.

| Ennemi | Dès le niveau | Ce qu'il fait |
| --- | --- | --- |
| Bombe | 1 | garde ses distances et crache de l'insecticide |
| Raquette | 2 | vole autour du héros, puis fonce |
| Fileuse | 4 | court, bondit et ralentit |

Chaque niveau améliore à tour de rôle le dard, la résistance et l'énergie, et rend toute la vie. Le niveau maximum est 30. Les boss et les lumignons rapportent aussi des points, les drones et les présidents un peu.

## La vie de la ville

- **Passants** : ils longent les rues, traversent sur les passages piétons, bavardent et promènent leur chien. Ils saluent le héros et fuient les combats.
- **Circulation** : voitures, camionnettes, bus et vélos. Ils laissent passer les piétons, klaxonnent si on bloque la rue et allument leurs phares la nuit.
- **Animaux** : pigeons qui s'envolent quand on approche, chats errants, cygnes sur l'eau, oiseaux au-dessus des toits.

Leur nombre dépend de la qualité d'image (`passants` et `voitures` dans `src/moteur/qualite.js`). La nuit, il y a moitié moins de passants.

## Organisation

| Dossier | Rôle |
| --- | --- |
| `src/heros/` | une fiche par héros : corps, costume, vitesse, liste de pouvoirs |
| `src/pouvoirs/` | un fichier par pouvoir, réutilisable d'un héros à l'autre |
| `src/boss/` | une fiche par boss, leurs projectiles et le déroulé d'un combat |
| `src/mobs/` | un fichier par petit ennemi, et la bande qui les fait naître |
| `src/niveaux.js` | points par niveau et bonus |
| `src/villes/` | un dossier par ville : réglages, données, monuments |
| `src/ville/` | construit n'importe quelle ville : bâtiments, sol, quais, ponts, arbres, circulation |
| `src/vie/` | passants, animaux, et où ils marchent |
| `src/personnages/` | une fiche par passant : corps, costume, répliques |
| `src/moteur/` | collisions, caméra, commandes, son, qualité graphique |
| `src/rendu/` | textures, matériaux, ciel, corps et animations |
| `src/interface/` | écrans et surcouche, avec le design system Lumen (`lumen/`) |
| `tools/` | fabrique les données d'une ville |

### Ajouter un héros

1. Copier `src/heros/mefstique.js`, changer `id`, `nom`, `morphologie`, `costume`, `pouvoirs` et `accessoires` (ailes, piques, lunettes).
2. L'ajouter à la liste de `src/heros/index.js`.

`habiller(id)` renvoie le corps d'un costume, `skins` la liste des costumes et de leurs défis, `civil` les vêtements du mode normal. Les trois sont facultatifs : sans eux, `morphologie`, `costume` et `accessoires` se mettent directement dans la fiche.

### Ajouter un boss

1. Créer `src/boss/<id>.js` : une classe qui étend `src/boss/base.js`, dont l'en-tête explique les méthodes à remplir.
2. L'ajouter à `src/boss/index.js`, puis lui donner un repaire dans `ville.json` (« boss »), sur une place dégagée.

### Ajouter un petit ennemi

1. Créer `src/mobs/<id>.js` : une classe qui étend `src/mobs/base.js`, avec sa forme et sa façon d'attaquer.
2. L'ajouter à `src/mobs/index.js`, par niveau d'apparition croissant.

Un nouveau pouvoir est une classe qui étend `src/pouvoirs/base.js` : le fichier explique les méthodes à remplir.

### Ajouter une ville

1. Créer `src/villes/<id>/ville.json` (centre, emprise, quartiers, lieux, personnages, adresses à ajouter) et `monuments.js`.
2. Fabriquer les données :

```sh
pip install numpy scipy shapely pyarrow pillow mapbox_earcut requests
npm install --no-save straight-skeleton
python3 tools/telecharger.py donnees/<id> <ouest> <sud> <est> <nord>
python3 tools/preparer.py donnees/<id> src/villes/<id>
python3 tools/adresses.py donnees/<id> src/villes/<id>
# facultatif, si une maquette photo 3D de la ville existe (clé `releves` de ville.json) ; environ 2 h pour Lyon, peut être interrompu :
pip install embreex trimesh
python3 tools/relever.py src/villes/<id> donnees/maquette donnees/<id>/infrastructure.parquet
```

3. L'ajouter à `src/villes/index.js`. Une seule ville est chargée à la fois.

## Ce qui est réel, ce qui est estimé

- **Réel** : emprise des bâtiments, rues, passages piétons, fleuves, ponts, parcs, lampadaires, relief (terrain de l'IGN), hauteur mesurée de 92 % des bâtiments (84 291 sur 92 068).
- **Réel et mesuré dans toute la ville** : sol et toits en photo aérienne, position et hauteur des arbres mesurées au laser, hauteur, étages, fenêtres, loggias, balcons et couleurs des immeubles mesurés sur la maquette photo de l'été 2023 puis redessinés par le jeu, murets, clôtures et haies cartographiés par l'IGN et OpenStreetMap puis mesurés sur cette maquette. Un mur que la maquette ne montre pas reprend le rythme de son immeuble. Menuiseries, rideaux, portes et devantures sont inventés.
- **Estimé** : la hauteur des bâtiments restants, d'après leurs voisins comparables. Une façade que la maquette ne montre pas du tout est dessinée selon le quartier et le type de bâtiment.
- **Inventé** : passants, animaux, voitures, bus et vélos. Les monuments sont modélisés à la main, de façon simplifiée.

## Sources

- Bâtiments, rues, eau, arbres : © contributeurs OpenStreetMap (ODbL), via Overture Maps.
- Adresses : Base Adresse Nationale (Licence Ouverte 2.0), via Overture Maps.
- Hauteur des bâtiments et relief : IGN, BD TOPO et RGE ALTI (Licence Ouverte 2.0).
- Photos aériennes et arbres de La Duchère et du Vieux Lyon : IGN, BD ORTHO et LiDAR HD (Licence Ouverte 2.0).
- Façades de ces deux quartiers : Métropole de Lyon, [photomaillage 3D 2023](https://www.data.gouv.fr/datasets/6752312729bbdda4ba8f637f) (Licence Ouverte 2.0).
- Relief de secours, si l'IGN ne répond pas : Terrain Tiles (AWS Open Data).
- Rendu 3D : [three.js](https://threejs.org) (MIT). Police Roboto (OFL).
