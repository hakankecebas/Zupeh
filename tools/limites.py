"""Murets, murs de soutènement, clôtures et haies des quartiers listés dans `photos` de ville.json (tracés IGN BD TOPO et OpenStreetMap).

Usage : python3 tools/limites.py <src/villes/xxx> <cache de la maquette> <infrastructure.parquet> [id du quartier]      (après preparer.py ; mêmes dépendances que facades.py)
Le tracé vient des cartes ; position exacte, hauteur et couleur sont mesurées sur la maquette photo 3D.
Sortie : photos/<id>-limites.json, une liste par ouvrage : [genre, r, v, b, x, z, hauteur, x, z, hauteur, …]
genre 0 mur, 1 clôture, 2 haie ; x et z en décimètres depuis le coin nord-ouest du quartier, hauteur en décimètres au-dessus du sol.
"""
import gzip, json, math, sys
import numpy as np, pyarrow.parquet as pq, requests, shapely
from scipy import ndimage as nd
from facades import CFG, DOSSIER, KX, KZ, LAT0, LON0, Maquette, feuilles, lire_ville

MUR, CLOTURE, HAIE = 0, 1, 2
OSM = {"wall": MUR, "retaining_wall": MUR, "city_wall": MUR, "fence": CLOTURE, "hedge": HAIE}
HAUTEUR = {MUR: (.35, .9, 6), CLOTURE: (1, 1.6, 2.4), HAIE: (.8, 1.5, 2.5)}      # plus bas, par défaut, plus haut (mètres)
PAS, ECART = 3, np.arange(-2.5, 2.51, .25)      # un point tous les 3 m ; profil en travers


def traces(p, zone):
    """[(genre, ligne en mètres)] et les portails. OpenStreetMap, plus précis, passe avant la BD TOPO."""
    m = lambda g: shapely.transform(g, lambda c: (c - [LON0, LAT0]) * [KX, -KZ]); r, portails = [], []
    t = pq.read_table(sys.argv[3], columns=["subtype", "class", "geometry"], filters=[("subtype", "==", "barrier")])
    for x in t.to_pylist():
        g = m(shapely.from_wkb(x["geometry"]))
        if not g.intersects(zone): continue
        if x["class"] in ("gate", "entrance", "lift_gate", "swing_gate", "kissing_gate", "cycle_barrier"): portails.append(g.buffer(2))
        elif x["class"] in OSM and g.geom_type != "Point": r.append((OSM[x["class"]], g.boundary if "Polygon" in g.geom_type else g))
    deja = shapely.union_all([g.buffer(3) for *_, g in r])
    lon, lat = p["centre"]; dx, dz = p["cote"] / 2 / KX, p["cote"] / 2 / KZ
    for couche in ("construction_lineaire", "haie"):
        f = requests.get("https://data.geopf.fr/wfs/ows", timeout=120, params={"SERVICE": "WFS", "VERSION": "2.0.0", "REQUEST": "GetFeature", "TYPENAMES": "BDTOPO_V3:" + couche,
            "OUTPUTFORMAT": "application/json", "SRSNAME": "CRS:84", "BBOX": f"{lon - dx},{lat - dz},{lon + dx},{lat + dz},CRS:84", "COUNT": 5000}); f.raise_for_status()
        for x in f.json()["features"]:
            nature = x["properties"].get("nature")
            if couche == "haie" or nature in ("Mur", "Mur de soutènement"): r.append((HAIE if couche == "haie" else MUR, m(shapely.force_2d(shapely.geometry.shape(x["geometry"]))).difference(deja)))
    return r, shapely.union_all(portails)


def interieurs(zone):
    """Emprise des bâtiments du jeu dans la zone."""
    _, X, Z, bat, anneaux, *_ = lire_ville(); an = k = 0; r = []; w, s, e, n = zone.bounds
    for b in bat:
        a = []
        for _ in range(b["m"] & 15): a.append(np.stack([X[k:k + anneaux[an]], Z[k:k + anneaux[an]]], 1)); k += anneaux[an]; an += 1
        if a and w < b["c"][0] < e and s < b["c"][1] < n and len(a[0]) > 2 and not b["hMin"]: r.append(shapely.Polygon(a[0], a[1:]).buffer(0))
    return shapely.union_all(r).buffer(.15)


def lisser(v, n=1):
    v = np.pad(v, n, mode="edge"); return np.median([v[i:len(v) - 2 * n + i] for i in range(2 * n + 1)], axis=0)


def terrain():
    """Altitude du sol affiché par le jeu, en mètres."""
    o = (DOSSIER / "ville.bin").read_bytes(); o = gzip.decompress(o) if o[:2] == b"\x1f\x8b" else o
    n = int.from_bytes(o[:4], "little"); M = json.loads(o[4:4 + n]); d, a, t = M["tableaux"]["relief"][:3]; w = M["nx"] * M["tuile"] // M["pas"] + 1
    H = np.cumsum(np.frombuffer(o, d, t, 4 + n + a).reshape(-1, w).astype(int), 1) / 20
    return lambda P: nd.map_coordinates(H, [(P[:, 1] - M["z0"]) / M["pas"], (P[:, 0] - M["x0"]) / M["pas"]], order=1, mode="nearest")


def mesurer(m, sol, genre, ligne):
    """Recale la ligne sur la maquette. Renvoie les points [x, z], la hauteur au-dessus du sol et la couleur."""
    n = max(1, round(ligne.length / PAS)); d = np.unique(np.concatenate([np.linspace(0, ligne.length, n + 1), [ligne.project(shapely.Point(c)) for c in ligne.coords]]))
    d = d[np.concatenate([[True], np.diff(d) > .3])]; P = shapely.get_coordinates(ligne.interpolate(d))
    if len(P) < 2: return None
    t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; N = np.stack([-t[:, 1], t[:, 0]], 1)
    Y = m.dessus((P[:, None] + N[:, None] * ECART[:, None]).reshape(-1, 2)).reshape(len(P), -1)
    if np.isnan(Y).mean() > .2: return None
    Y = np.where(np.isnan(Y), np.nanmedian(Y, axis=1, keepdims=True), Y); bas, defaut, plafond = HAUTEUR[genre]
    # crête (muret, haie) ou marche (soutènement) la plus nette, au même écart pour toute la ligne
    G, D = np.stack([np.roll(Y, k, 1) for k in (3, 4)]).min(0), np.stack([np.roll(Y, -k, 1) for k in (3, 4)]).min(0)
    note = np.median(np.clip(Y - np.maximum(G, D), 0, 2) + (np.clip(np.abs(G - D), 0, 3) if genre == MUR else 0), axis=0) - np.abs(ECART) * .06
    k = 4 + int(note[4:-4].argmax()); k = k if note[k] > .25 else len(ECART) // 2; P = P + N * ECART[k]; s = sol(P)
    # au-delà du plafond, c'est un arbre qui dépasse : la hauteur y est déduite des points voisins
    h = Y[:, k - 1:k + 2].max(1) - s; bon = h < plafond; x = np.arange(len(P))
    if bon.sum() < max(2, .15 * len(P)): h = np.full(len(P), float(defaut))
    else:
        h = np.interp(x, x[bon], h[bon]); typique = max(bas, float(np.percentile(h[bon], 40))); marge = max(.8, .5 * typique) if genre == MUR else .15
        h = np.clip(lisser(lisser(h, 3), 2), max(bas, typique - marge), typique + marge)
    c, ou = [], np.unique(np.linspace(0, len(P) - 1, 10).astype(int))
    for q in (1, -1):      # couleur : ce qu'on voit du mur, d'un côté puis de l'autre
        for i in ou: c.append(m.viser(np.stack([np.full(3, P[i, 0]), s[i] + h[i] * np.array([.35, .6, .85]), np.full(3, P[i, 1])], 1), np.array([N[i, 0] * q, 0, N[i, 1] * q]), .9, 1.6))
    c = np.concatenate(c); c = c[~np.isnan(c[:, 0])]; c = np.percentile(c, 65, axis=0) if len(c) > 5 else None
    if c is not None: c = np.clip(c * np.clip(.62 / (c.mean() + .02), 1, 2.4), 0, 1); c = c.mean() + (c - c.mean()) * .8
    return P, h, c


if __name__ == "__main__":
    sol = terrain(); defaut = {MUR: (.74, .70, .62), CLOTURE: (.25, .32, .28), HAIE: (.30, .40, .18)}
    for p in CFG["photos"]:
        if "maquette" not in p or sys.argv[4:] not in ([], [p["id"]]): continue
        cx, cz, d = (p["centre"][0] - LON0) * KX, -(p["centre"][1] - LAT0) * KZ, p["cote"] / 2; zone = shapely.box(cx - d + 5, cz - d + 5, cx + d - 5, cz + d - 5)
        l, portails = traces(p, zone); exclu = shapely.union(interieurs(zone), portails); fs = feuilles(p); r, metres = [], [0, 0, 0]
        morceaux = [(g, shapely.LineString(q.coords)) for g, t in l for q in shapely.get_parts(shapely.line_merge(shapely.intersection(t, zone))) if q.geom_type in ("LineString", "LinearRing") and q.length > 1.5]
        # par carrés de 300 m, pour ne pas garder toute la maquette en mémoire
        carre = lambda q: tuple(int(v // 300) for v in q.interpolate(.5, normalized=True).coords[0])
        for c in sorted({carre(q) for *_, q in morceaux}):
            ici = [x for x in morceaux if carre(x[1]) == c]; b = shapely.union_all([q for *_, q in ici]).bounds; m = Maquette(fs, p["decalage"], b[0] - 4, b[1] - 4, b[2] + 4, b[3] + 4)
            if m.vide: continue
            for genre, q in ici:
                v = mesurer(m, sol, genre, q)
                if v is None: continue
                P, h, coul = v; coul = defaut[genre] if coul is None or genre != MUR else coul
                # la ligne recalée est coupée aux portails et aux bâtiments
                dedans = shapely.contains_xy(exclu, P[:, 0], P[:, 1]) if len(P) else []; s = []
                for i in range(len(P) + 1):
                    if i < len(P) and not dedans[i] and not (s and exclu.intersects(shapely.LineString([P[i - 1], P[i]]))): s.append(i); continue
                    if len(s) > 1:
                        metres[genre] += float(np.linalg.norm(np.diff(P[s], axis=0), axis=1).sum())
                        r.append([genre, *(int(v * 255) for v in coul), *(int(round(v)) for j in s for v in ((P[j, 0] - cx + d) * 10, (P[j, 1] - cz + d) * 10, h[j] * 10))])
                    s = [i] if i < len(P) and not dedans[i] else []
        f = DOSSIER / "photos" / f"{p['id']}-limites.json"; f.write_text(json.dumps(r, separators=(",", ":"))); print(f, len(r), "ouvrages ;", "murs, clôtures, haies :", [round(v) for v in metres], "m ;", f.stat().st_size // 1024, "Ko", flush=True)
