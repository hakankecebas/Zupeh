"""Murets, murs de soutènement, clôtures et haies d'un carré de ville (tracés IGN BD TOPO et OpenStreetMap). Module de tools/relever.py.

Le tracé vient des cartes ; position exacte, hauteur et couleur sont mesurées sur la maquette photo 3D.
"""
import functools
import numpy as np, pyarrow.parquet as pq, shapely
from scipy import ndimage as nd
from facades import KX, KZ, LAT0, LON0, relief, telecharger

MUR, CLOTURE, HAIE = 0, 1, 2
OSM = {"wall": MUR, "retaining_wall": MUR, "city_wall": MUR, "fence": CLOTURE, "hedge": HAIE}
HAUTEUR = {MUR: (.35, .9, 6), CLOTURE: (1, 1.6, 2.4), HAIE: (.8, 1.5, 2.5)}      # plus bas, par défaut, plus haut (mètres)
DEFAUT = {MUR: (.74, .70, .62), CLOTURE: (.25, .32, .28), HAIE: (.30, .40, .18)}
PAS, ECART = 3, np.arange(-2.5, 2.51, .25)      # un point tous les 3 m ; profil en travers


def metres(g): return shapely.transform(g, lambda c: (c - [LON0, LAT0]) * [KX, -KZ])


@functools.cache
def barrieres(parquet):
    """Barrières d'OpenStreetMap, en mètres : arbre de recherche, géométries et classes."""
    t = pq.read_table(parquet, columns=["class", "geometry"], filters=[("subtype", "==", "barrier")]).to_pylist()
    g = [metres(shapely.from_wkb(x["geometry"])) for x in t]; return shapely.STRtree(g), g, [x["class"] for x in t]


def traces(parquet, zone):
    """[(genre, ligne en mètres)] et les portails. OpenStreetMap, plus précis, passe avant la BD TOPO."""
    arbre, G, classes = barrieres(parquet); r, portails = [], []
    for i in sorted(arbre.query(zone, "intersects")):
        g, c = G[i], classes[i]
        if c in ("gate", "entrance", "lift_gate", "swing_gate", "kissing_gate", "cycle_barrier"): portails.append(g.buffer(2))
        elif c in OSM and g.geom_type != "Point": r.append((OSM[c], g.boundary if "Polygon" in g.geom_type else g))
    deja = shapely.union_all([g.buffer(3) for *_, g in r])
    x0, z0, x1, z1 = zone.bounds; boite = f"{LON0 + x0 / KX},{LAT0 - z1 / KZ},{LON0 + x1 / KX},{LAT0 - z0 / KZ},CRS:84"
    for couche in ("construction_lineaire", "haie"):
        f = telecharger("https://data.geopf.fr/wfs/ows", SERVICE="WFS", VERSION="2.0.0", REQUEST="GetFeature", TYPENAMES="BDTOPO_V3:" + couche,
            OUTPUTFORMAT="application/json", SRSNAME="CRS:84", BBOX=boite, COUNT=5000)
        for x in f.json()["features"]:
            nature = x["properties"].get("nature")
            if couche == "haie" or nature in ("Mur", "Mur de soutènement"): r.append((HAIE if couche == "haie" else MUR, metres(shapely.force_2d(shapely.geometry.shape(x["geometry"]))).difference(deja)))
    return r, shapely.union_all(portails)


def lisser(v, n=1):
    v = np.pad(v, n, mode="edge"); return np.median([v[i:len(v) - 2 * n + i] for i in range(2 * n + 1)], axis=0)


def mesurer(m, genre, ligne):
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
    k = 4 + int(note[4:-4].argmax()); k = k if note[k] > .25 else len(ECART) // 2; P = P + N * ECART[k]; s = relief(P)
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


def decouper(traces_, zone):
    """Morceaux d'un seul tenant dans la zone : [(genre, ligne)]."""
    return [(g, shapely.LineString(q.coords)) for g, t in traces_ for q in shapely.get_parts(shapely.line_merge(shapely.intersection(t, zone))) if q.geom_type in ("LineString", "LinearRing") and q.length > 1.5]


def relever(m, morceaux, exclu, x0, z0):
    """Ouvrages mesurés dans la maquette : [[genre, r, v, b, x, z, hauteur, x, z, hauteur, …]], en décimètres depuis le coin (x0, z0)."""
    r = []
    for genre, q in morceaux:
        v = mesurer(m, genre, q)
        if v is None: continue
        P, h, coul = v; coul = DEFAUT[genre] if coul is None or genre != MUR else coul
        # la ligne recalée est coupée aux portails et aux bâtiments
        dedans = shapely.contains_xy(exclu, P[:, 0], P[:, 1]); s = []
        for i in range(len(P) + 1):
            if i < len(P) and not dedans[i] and not (s and exclu.intersects(shapely.LineString([P[i - 1], P[i]]))): s.append(i); continue
            if len(s) > 1: r.append([genre, *(int(v * 255) for v in coul), *(int(round(v)) for j in s for v in ((P[j, 0] - x0) * 10, (P[j, 1] - z0) * 10, h[j] * 10))])
            s = [i] if i < len(P) and not dedans[i] else []
    return r
