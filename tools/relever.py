"""Relève la vraie ville, carré par carré : façades, photo aérienne, arbres, murets, clôtures et haies (clé `releves` de ville.json).

Usage : python3 tools/relever.py <src/villes/xxx> <dossier_cache> <infrastructure.parquet> [--precision 2] [carré…]
À lancer après preparer.py (pip install embreex trimesh). Un carré déjà relevé est sauté : la commande peut être interrompue et reprise.
`--precision 1` lit la maquette deux fois plus finement (6 cm par pixel), pour trois fois plus de téléchargement. Un carré nommé, « 6-4 », est refait.

Sorties dans releves/, par carré de deux tuiles de côté (i-j, depuis le nord-ouest) :
- i-j.webp : photo aérienne ;
- i-j.bin : gzip de [longueur du JSON, JSON, plan des façades (fonction `coder`)]. Le JSON contient
  contours : nombre de sommets de ville.bin, pour reconnaître un relevé périmé ;
  tuiles : {tuile: {murs: [sommet, cases], teintes: [sommet, r, v, b], balcons: [sommet, début, fin, dessus, saillie en 5 cm], cases}}, plans à la suite ;
  hauteurs : [sommet, 1/20 m] ; arbres : [x, z, hauteur] ; limites : voir `relever` dans limites.py (décimètres depuis le coin du carré).
Puis, pour toute la ville : hauteurs.json (lu au démarrage, sommets en différences) et loin.webp (photo d'ensemble).
"""
import argparse, gzip, io, json, os, pathlib, sys, time
from multiprocessing import Pool
import numpy as np, shapely
from PIL import Image

O = argparse.ArgumentParser(); O.add_argument("ville"); O.add_argument("cache"); O.add_argument("parquet"); O.add_argument("--precision", type=float, default=2); O.add_argument("--duree", type=float, default=1e9, help="s'arrête après tant de secondes"); O.add_argument("carres", nargs="*"); O = O.parse_args()
import facades, limites, photos      # noqa: E402  (ils lisent la ville donnée en premier argument)

CFG = facades.CFG["releves"]; SORTIE = pathlib.Path(O.ville) / "releves"
TUILES, MARGE = 2, 32                            # tuiles par côté de carré ; débord de lecture, pour que les carrés se raccordent
PHOTO, LOIN = 1024, 150                          # pixels par côté de carré, de près et dans la vue d'ensemble
PLACE = 25e9                                     # taille maximale du cache de la maquette, en octets
ENSEMBLE = (os.cpu_count() or 4) * 3 // 2         # carrés relevés en même temps : chacun attend souvent le réseau


def carre(c):
    i, j = c; debut = time.time(); M = VILLE[0]; T = M["tuile"]; C = T * TUILES; x0, z0 = M["x0"] + i * C, M["z0"] + j * C; zone = shapely.box(x0, z0, x0 + C, z0 + C)
    # photo et arbres
    n = C + 2 * MARGE; proches = ARBRE.query(shapely.box(x0 - MARGE, z0 - MARGE, x0 + C + MARGE, z0 + C + MARGE))
    h = photos.vegetation(x0 - MARGE, z0 - MARGE, n, [FICHES[b][5] for b in proches] + MONUMENTS); px = PHOTO * n // C
    im = photos.eclaircir(Image.open(io.BytesIO(photos.carte("HR.ORTHOIMAGERY.ORTHOPHOTOS", x0 - MARGE, z0 - MARGE, n, 2 * px, "image/jpeg"))).convert("RGB"), h)
    b = MARGE * 2 * px / n; im.resize((PHOTO, PHOTO), Image.LANCZOS, (b, b, 2 * px - b, 2 * px - b)).save(SORTIE / f"{i}-{j}.webp", quality=72, method=5)
    arbres = [int(v) for x, z, t in photos.arbres(h) if 0 <= x - MARGE < C and 0 <= z - MARGE < C for v in ((x - MARGE) * 10 + 5, (z - MARGE) * 10 + 5, t * 10)]
    # façades et délimitations, tuile par tuile
    traces, portails = limites.traces(O.parquet, zone); portails = [portails] if not portails.is_empty else []
    r = {"contours": len(VILLE[1]), "tuiles": {}, "hauteurs": [], "arbres": arbres, "limites": []}; plans = []
    for b in range(TUILES):
        for a in range(TUILES):
            cle = (j * TUILES + b) * 1000 + i * TUILES + a; l = MURS.get(cle, []); t = shapely.box(x0 + a * T, z0 + b * T, x0 + (a + 1) * T, z0 + (b + 1) * T); q = limites.decouper(traces, t)
            if not l and not q: continue
            P = np.concatenate([np.array([w[1:5] for w in l]).reshape(-1, 2), *(np.array(g.coords) for _, g in q)]); cadre = (*(P.min(0) - 4), *(P.max(0) + 4))
            m = facades.Maquette(facades.feuilles(CFG["maquette"], O.precision, *cadre), CFG["decalage"], *cadre)
            if m.vide: continue
            if l:
                f, plan = facades.planche(m, l, FICHES); r["hauteurs"] += f.pop("hauteurs"); r["tuiles"][cle] = {**f, "cases": len(plan)}; plans.append(plan)
            if q:
                exclu = [shapely.Polygon(FICHES[k][5][0], FICHES[k][5][1:]).buffer(0) for k in ARBRE.query(t.buffer(3)) if FICHES[k][4] and len(FICHES[k][5][0]) > 2]
                r["limites"] += limites.relever(m, q, shapely.union_all([shapely.union_all(exclu).buffer(.15), *portails]), x0, z0)
    texte = json.dumps(r, separators=(",", ":"), default=int).encode(); texte += b" " * (-len(texte) % 4)
    f = SORTIE / f"{i}-{j}.bin"; t = f.with_suffix(".part"); t.write_bytes(gzip.compress(len(texte).to_bytes(4, "little") + texte + b"".join(p.tobytes() for p in plans), 9, mtime=0)); t.rename(f)
    return c, f"{sum(len(t['murs']) // 2 for t in r['tuiles'].values())} murs, {len(arbres) // 3} arbres, {len(r['limites'])} délimitations, {f.stat().st_size // 1024} + {f.with_suffix('.webp').stat().st_size // 1024} Ko, {time.time() - debut:.0f} s"


def lire(f):
    o = gzip.decompress(f.read_bytes()); return json.loads(o[4:4 + int.from_bytes(o[:4], "little")])


def degager():
    """Efface les morceaux de maquette les plus anciens quand le cache déborde."""
    l = sorted(((s := f.stat()).st_mtime, s.st_size, f) for f in facades.CACHE.glob("*.b3dm")); trop = sum(x[1] for x in l) - PLACE
    for age, taille, f in l:
        if trop < 0 or time.time() - age < 600: break
        f.unlink(missing_ok=True); trop -= taille


def assembler(nx, nz):
    h = sorted(p for f in SORTIE.glob("*.bin") for p in zip(*[iter(lire(f)["hauteurs"])] * 2)); k = np.array(h, int).reshape(-1, 2); k[1:, 0] = np.diff(k[:, 0])
    (SORTIE / "hauteurs.json").write_text(json.dumps({"contours": len(VILLE[1]), "hauteurs": k.ravel().tolist()}, separators=(",", ":")))
    im = Image.new("RGB", (nx * LOIN, nz * LOIN))
    for j in range(nz):
        for i in range(nx): im.paste(Image.open(SORTIE / f"{i}-{j}.webp").resize((LOIN, LOIN), Image.BOX), (i * LOIN, j * LOIN))
    im.save(SORTIE / "loin.webp", quality=72, method=6); print(len(h), "hauteurs ; vue d'ensemble", (SORTIE / "loin.webp").stat().st_size // 1024, "Ko")


if __name__ == "__main__":
    debut = time.time(); SORTIE.mkdir(exist_ok=True); facades.CACHE.mkdir(parents=True, exist_ok=True)
    VILLE = facades.lire_ville(); MURS, FICHES = facades.murs(); facades._relief(); limites.barrieres(O.parquet); MONUMENTS = photos.monuments()
    ARBRE = shapely.STRtree([shapely.box(*f[5][0].min(0), *f[5][0].max(0)) for f in FICHES.values()]); nx, nz = VILLE[0]["nx"] // TUILES, VILLE[0]["nz"] // TUILES
    a_jour = lambda f: f.exists() and lire(f)["contours"] == len(VILLE[1])
    tous = [(i, j) for j in range(nz) for i in range(nx)]; faire = [tuple(map(int, c.split("-"))) for c in O.carres] or [c for c in tous if not a_jour(SORTIE / f"{c[0]}-{c[1]}.bin")]
    print(len(faire), "carrés à relever", flush=True); rates = []
    with Pool(ENSEMBLE, maxtasksperchild=8) as ex:
        attente = {c: ex.apply_async(carre, (c,)) for c in faire[:ENSEMBLE + 2]}; suite = iter(faire[ENSEMBLE + 2:])
        while attente:
            for c, x in list(attente.items()):
                if not x.ready(): continue
                del attente[c]
                try: print("%d-%d :" % c, x.get()[1], flush=True)
                except Exception as e: rates.append(c); print("%d-%d : raté," % c, repr(e)[:200], flush=True)
                if time.time() - debut < O.duree and (n := next(suite, None)): attente[n] = ex.apply_async(carre, (n,))
                degager()
            time.sleep(.3)
    if all((SORTIE / f"{i}-{j}.bin").exists() for i, j in tous): assembler(nx, nz)
    print("fini en", round(time.time() - debut), "s ;", len(rates), "ratés"); sys.exit(bool(rates))
