"""Relevé des façades réelles des quartiers listés dans `photos` de ville.json, d'après une maquette photo 3D Tiles (clé `maquette`).

Usage : python3 tools/facades.py <src/villes/xxx> <dossier_cache> [id du quartier]      (après preparer.py ; pip install embreex trimesh)
La clé `facades` nomme un quartier de ville.json à tracé (`poly`) pour n'habiller que lui, à 25 m près.
Chaque mur du jeu est regardé de face dans la maquette. On y mesure étages, fenêtres, loggias, vitrines, balcons, volets fermés et couleurs :
le jeu redessine ensuite la façade à partir de ces mesures, aucune photo n'est gardée. Un mur caché reprend le rythme de son immeuble.
Sortie : photos/<id>-facades.json (`murs` : sommet, place dans le plan ; `teintes` : premier sommet du bâtiment, r, v, b ; `hauteurs` : premier sommet,
hauteur en 1/20 m ; `balcons` : sommet, début, fin, dessus de dalle, saillie en 5 cm) et photos/<id>-facades.bin (le plan, décrit dans `coder`).
"""
import gzip, hashlib, io, json, math, os, pathlib, struct, sys, urllib.parse
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np, requests, shapely, trimesh
from PIL import Image
from scipy import ndimage as nd
from trimesh.ray.ray_pyembree import RayMeshIntersector

DOSSIER, CACHE = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
CFG = json.loads((DOSSIER / "ville.json").read_text())
LON0, LAT0 = CFG["origine"]
# même projection que tools/preparer.py
_s = math.sin(math.radians(LAT0)); _w = 1 - .00669438 * _s * _s
KX = math.radians(1) * 6378137 / math.sqrt(_w) * math.cos(math.radians(LAT0))
KZ = math.radians(1) * 6378137 * (1 - .00669438) / _w ** 1.5
PIXEL = .1                                       # finesse de la mesure, en mètres
ACROTERE = .7                                    # muret des toits plats, ajouté par le jeu
PRECISION = 1.0                                  # niveau de détail lu dans la maquette (environ 6 cm par pixel)


# ---------- murs du jeu ----------
def lire_ville():
    o = (DOSSIER / "ville.bin").read_bytes()
    if o[:2] == b"\x1f\x8b": o = gzip.decompress(o)
    n = int.from_bytes(o[:4], "little"); M = json.loads(o[4:4 + n])
    t = lambda k: np.frombuffer(o, M["tableaux"][k][0], M["tableaux"][k][2], 4 + n + M["tableaux"][k][1])
    x, z = (np.cumsum(c.astype(np.int64)).astype(np.int16) / M["q"] for c in np.split(t("contours"), 2))
    bat = np.frombuffer(t("bat").tobytes(), np.dtype([("c", "<i2", 2), ("base", "<u2"), ("bas", "<u2"), ("h", "<u2"), ("hMin", "<u2"), ("style", "u1"), ("etages", "u1"), ("plat", "u1"), ("reste", "u1", 7), ("m", "<u2"), ("nt", "<u2")]))
    return M, x, z, bat, t("anneaux").astype(int), t("aretes"), t("tuiles")


def murs(p):
    """{tuile: [(indice du sommet, ax, az, bx, bz, y0, y1, bâtiment, arête)]} comme dans src/ville/batiments.js, et {bâtiment: (premier sommet, base, hauteur, plat, posé au sol, anneaux)}."""
    M, X, Z, bat, anneaux, aretes, tuiles = lire_ville(); d = p["cote"] / 2
    cx, cz = (p["centre"][0] - LON0) * KX, -(p["centre"][1] - LAT0) * KZ
    zone = next((np.array(q["poly"]) for q in CFG["quartiers"] if q["nom"] == p.get("facades")), None)
    if zone is not None: zone = shapely.Polygon((zone - [LON0, LAT0]) * [KX, -KZ]).buffer(25)
    tuile = np.searchsorted(tuiles, np.arange(len(bat)), side="right") - 1; r = {}; fiches = {}; an = k = 0
    for i, b in enumerate(bat):
        dedans = abs(b["c"][0] - cx) < d and abs(b["c"][1] - cz) < d and (zone is None or zone.contains(shapely.Point(b["c"]))); base = b["base"] / 20; haut = base + b["h"] / 20
        if dedans: fiches[i] = (k, base, b["h"] / 20, bool(b["plat"]), not b["hMin"], [], int(b["etages"]), int(b["style"]))
        y0 = base + b["hMin"] / 20 if b["hMin"] else b["bas"] / 20; y1 = haut + (ACROTERE if b["plat"] and b["h"] > 100 and not b["hMin"] else 0)
        for _ in range(b["m"] & 15):
            n = anneaux[an]; an += 1
            if dedans:
                fiches[i][5].append(np.stack([X[k:k + n], Z[k:k + n]], 1))
                for j in range(n):
                    q = k + (j + 1) % n
                    if aretes[k + j] != 2 and math.hypot(X[q] - X[k + j], Z[q] - Z[k + j]) > .6 and y1 - y0 > 1:
                        r.setdefault(int(tuile[i] // M["nx"] * 1000 + tuile[i] % M["nx"]), []).append((k + j, X[k + j], Z[k + j], X[q], Z[q], y0, y1, i, int(aretes[k + j])))
            k += n
    return r, fiches, len(X)


# ---------- maquette ----------
S = requests.Session(); S.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=16, max_retries=4))


def fichier(url):
    f = CACHE / (hashlib.md5(url.encode()).hexdigest() + os.path.splitext(url)[1])
    if not f.exists():
        r = S.get(url, timeout=60); r.raise_for_status(); t = f.with_suffix(".part"); t.write_bytes(r.content); t.rename(f)
    return f


def feuilles(p):
    """Morceaux de maquette qui touchent le quartier : [(fichier, ouest, sud, est, nord)] en mètres."""
    d = p["cote"] / 2; lon, lat = p["centre"]; w, e = (math.radians(lon + s * d / KX) for s in (-1, 1)); s_, n = (math.radians(lat + s * d / KZ) for s in (-1, 1))
    pris = []

    def pas(j):
        url, t = j; v = t["boundingVolume"]["region"]
        if v[0] > e or v[2] < w or v[1] > n or v[3] < s_: return []
        uri = (t.get("content") or {}).get("uri"); enfants = t.get("children", [])
        if uri and uri.endswith(".json"): u = urllib.parse.urljoin(url, uri); return [(u, json.loads(fichier(u).read_text())["root"])]
        if uri and (t["geometricError"] <= PRECISION or not enfants): pris.append((urllib.parse.urljoin(url, uri), v)); return []
        return [(url, c) for c in enfants]
    with ThreadPoolExecutor(12) as ex:
        jobs = [(p["maquette"], json.loads(fichier(p["maquette"]).read_text())["root"])]
        while jobs: jobs = [x for l in ex.map(pas, jobs) for x in l]
        fs = list(ex.map(lambda x: fichier(x[0]), pris))
    m = lambda lo, la: ((math.degrees(lo) - LON0) * KX, -(math.degrees(la) - LAT0) * KZ)
    return [(f, *m(v[0], v[3]), *m(v[2], v[1])) for f, (_, v) in zip(fs, pris)]


def vers_jeu(P, decalage):
    """Coordonnées géocentriques → repère du jeu."""
    a, f = 6378137., 1 / 298.257223563; b = a * (1 - f); e2 = f * (2 - f); ep = (a * a - b * b) / b ** 2
    x, y, z = P.T; p = np.hypot(x, y); t = np.arctan2(z * a, p * b)
    la = np.arctan2(z + ep * b * np.sin(t) ** 3, p - e2 * a * np.cos(t) ** 3); N = a / np.sqrt(1 - e2 * np.sin(la) ** 2)
    return np.stack([(np.degrees(np.arctan2(y, x)) - LON0) * KX, p / np.cos(la) - N - decalage, -(np.degrees(la) - LAT0) * KZ], 1)


def lire_b3dm(f, decalage):
    """glTF 1.0 binaire : [(sommets, uv, triangles, image)]."""
    o = f.read_bytes(); g = o[28 + sum(struct.unpack("<4I", o[12:28])):]; n = struct.unpack("<I", g[12:16])[0]
    j = json.loads(g[20:20 + n]); B = g[20 + n:]; bv = j["bufferViews"]

    def tab(k):
        a = j["accessors"][k]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        return np.frombuffer(B, {5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]], a["count"] * c, bv[a["bufferView"]]["byteOffset"] + a["byteOffset"]).reshape(-1, c)
    centre = np.array(j["extensions"]["CESIUM_RTC"]["center"])
    for m in j["meshes"].values():
        for q in m["primitives"]:
            t = j["textures"][j["materials"][q["material"]]["values"]["diffuse"]]["source"]; v = bv[j["images"][t]["extensions"]["KHR_binary_glTF"]["bufferView"]]
            im = np.asarray(Image.open(io.BytesIO(B[v["byteOffset"]:v["byteOffset"] + v["byteLength"]])).convert("RGB"))
            yield vers_jeu(tab(q["attributes"]["POSITION"]).astype(float) + centre, decalage), tab(q["attributes"]["TEXCOORD_0"]), tab(q["indices"]).reshape(-1, 3).astype(np.int64), im


# ---------- prise de vue ----------
class Maquette:
    """Morceaux de maquette réunis autour d'une zone (mètres), pour y lancer des rayons."""

    def __init__(self, fs, decalage, x0, z0, x1, z1):
        P, UV, T, IM, self.images, n = [], [], [], [], [], 0
        for f, w, no, e, s in fs:
            if w > x1 or e < x0 or no > z1 or s < z0: continue
            for p, uv, t, im in lire_b3dm(f, decalage): P.append(p); UV.append(uv); T.append(t + n); IM.append(np.full(len(t), len(self.images))); self.images.append(im); n += len(p)
        self.vide = not P
        if self.vide: return
        P, self.UV, self.T, self.IM = map(np.concatenate, (P, UV, T, IM)); T = self.T; self.o = np.array([x0, 0, z0])
        self.maille = trimesh.Trimesh(P - self.o, T, process=False); self.rayons = RayMeshIntersector(self.maille)
        N = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); self.N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

    def viser(self, O, n_, avant, portee, fond=None):
        """Couleur de la première surface tournée vers l'extérieur, NaN sinon. `fond`, si donné, reçoit sa saillie devant le mur."""
        O = O - self.o; c = np.full((len(O), 3), np.nan, np.float32); d = np.broadcast_to(-n_, O.shape)
        k, r, loc = self.rayons.intersects_id(O + n_ * avant, d, multiple_hits=False, return_locations=True)
        if not len(k): return c
        ok = (np.einsum("ij,j->i", loc - O[r] - n_ * avant, -n_) < portee) & (self.N[k] @ n_ > .2); k, r, loc = k[ok], r[ok], loc[ok]
        if not len(k): return c
        if fond is not None: fond[r] = np.einsum("ij,j->i", loc - O[r], n_)
        b = trimesh.triangles.points_to_barycentric(self.maille.triangles[k], loc); uv = np.einsum("ij,ijk->ik", b, self.UV[self.T[k]])
        for i in np.unique(self.IM[k]):
            s = self.IM[k] == i; H, W = self.images[i].shape[:2]; c[r[s]] = self.images[i][np.clip(uv[s, 1] * H, 0, H - 1).astype(int), np.clip(uv[s, 0] * W, 0, W - 1).astype(int)] / 255.
        return c

    def dessus(self, xz):
        """Altitude de la surface vue du ciel en chaque point [x, z], NaN sans maquette."""
        O = np.stack([xz[:, 0] - self.o[0], np.full(len(xz), 900.), xz[:, 1] - self.o[2]], 1); y = np.full(len(xz), np.nan)
        k, r, loc = self.rayons.intersects_id(O, np.broadcast_to([0., -1, 0], O.shape), multiple_hits=False, return_locations=True)
        y[r] = loc[:, 1]; return y


def mesurer(m, fiche, murs_):
    """Vraie hauteur d'un bâtiment, ou None si celle de la carte convient ou si la mesure est douteuse. Toit en pente : au bord du toit."""
    _, base, h, plat, pose, anneaux, *_ = fiche
    if not pose or h < 3: return None
    if plat:
        q = shapely.Polygon(anneaux[0], anneaux[1:]).buffer(0).buffer(-1); a, b, c, d = q.bounds if not q.is_empty else (0, 0, 0, 0)
        n = max(1, math.sqrt(max(1, (c - a) * (d - b)) / 150)); g = np.stack(np.meshgrid(np.arange(a, c, n), np.arange(b, d, n)), -1).reshape(-1, 2); pts = g[shapely.contains_xy(q, g[:, 0], g[:, 1])] if len(g) else g
    else:
        pts = []
        for _, ax, az, bx, bz, *_, arete in murs_:
            L = math.hypot(bx - ax, bz - az)
            if arete == 0 and L > 2: t = np.linspace(.2, .8, max(2, int(L / 2)))[:, None]; pts.append(np.array([ax, az]) + t * [bx - ax, bz - az] - .6 * np.array([bz - az, ax - bx]) / L)
        pts = np.concatenate(pts) if pts else np.zeros((0, 2))
    if len(pts) < 4: return None
    y = m.dessus(pts); y = y[~np.isnan(y)] - base
    if len(y) < 4: return None
    v = float(np.median(y)) - (0 if plat else .3); etendue = np.subtract(*np.percentile(y, [75, 25]))
    return v if etendue < max(1, h * .12) and abs(v - h) > .5 and v > 2.5 and .5 < v / h < 1.8 else None


# ---------- lecture d'une façade ----------
FENETRE, PORTE_FENETRE, LOGGIA, VITRINE, PORTE, ARC, CINTREE = 1, 2, 3, 4, 5, 6, 7
MONUMENT = 6                                     # style de bâtiment, voir src/ville/batisseur.js


def photographier(m, q):
    """Façade vue de face, une ligne par 10 cm du haut vers le bas, une colonne par 10 cm de B vers A : couleur, saillie, partie visible."""
    k, ax, az, bx, bz, y0, y1, *_ = q; L = math.hypot(bx - ax, bz - az); n_ = np.array([(bz - az) / L, 0, -(bx - ax) / L])
    w, h = max(3, round(L / PIXEL)), max(4, round((y1 - y0) / PIXEL)); u, v = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    O = np.stack([bx + (ax - bx) * u, y1 + (y0 - y1) * v, bz + (az - bz) * u], -1).reshape(-1, 3); fond = np.full(len(O), np.nan); c = m.viser(O, n_, 1.8, 3.4, fond); trou = np.isnan(c[:, 0])
    if trou.any(): f = np.full(int(trou.sum()), np.nan); c[trou] = m.viser(O[trou], n_, .4, 2.6, f); fond[trou] = f
    c = c.reshape(h, w, 3); vu = ~np.isnan(c[..., 0]); c = np.nan_to_num(c)
    vert = (c[..., 1] > c[..., 0] * 1.015) & (c[..., 1] > c[..., 2] * 1.07); vert = nd.binary_dilation(nd.binary_opening(vert, iterations=3), iterations=4)      # feuillage devant le mur
    return c, np.nan_to_num(fond.reshape(h, w)), vu & ~vert


def ouvertures(c, vu):
    """Ce qui n'est pas du mur : plus sombre que l'enduit voisin (vitres, loggias), ou d'une autre couleur (volets, stores). Renvoie le masque et la couleur du mur."""
    l = c.mean(2); fond = np.where(vu, l, np.nan)
    ref = float(np.nanpercentile(fond, 60)); petit = np.where(vu, l, ref)[::4, ::4]
    ton = np.asarray(Image.fromarray(nd.percentile_filter(petit, 62, size=(13, 13), mode="nearest").astype(np.float32)).resize(l.shape[::-1], Image.BILINEAR)); ton = np.clip(ton, ref * .35, ref * 1.6)
    enduit = vu & (np.abs(l / ton - 1) < .12); mur = np.median(c[enduit], axis=0) if enduit.sum() > 30 else np.percentile(c[vu], 60, axis=0)
    t = c / (c.sum(2, keepdims=True) + .02); teinte = np.abs(t - mur / (mur.sum() + .02)).sum(2)
    # indice d'ouverture sans seuil, plus sûr une fois moyenné : sombre, d'une autre teinte, ou plein de petits détails (châssis, balustres)
    r = np.where(vu, l / ton, 1.); lisse = nd.uniform_filter(r, 5); detail = np.sqrt(np.maximum(nd.uniform_filter(r * r, 5) - lisse ** 2, 0)); relief = np.where(vu, np.clip(1 - r, -.15, .5) + 1.2 * np.clip(teinte, 0, .3) + .5 * np.clip(detail, 0, .4), 0)
    # seuils réglés sur le grain du mur : une façade lisse à l'ombre a des fenêtres peu contrastées, une pierre rugueuse en montre de fausses
    grain, gt = (float(np.median(np.abs(v))) for v in ((l / ton - 1)[vu], teinte[vu])); seuil = np.clip(3.2 * grain, .13, .27)
    m = vu & ((l < ton * (1 - seuil)) | ((teinte > np.clip(3.2 * gt, .06, .14)) & (l > .12)) | (l > ton * 1.45))
    return nd.binary_closing(nd.binary_opening(m, np.ones((3, 3))), np.ones((3, 3))) & vu, mur, ton, grain, relief


def etager(profils, H, prevus, ancien):
    """Hauteur du rez-de-chaussée et d'un étage courant, d'après la part d'ouvertures à chaque hauteur (10 cm) sur tout l'immeuble."""
    P0 = H / max(1, prevus)
    if H < 4.2: return H, 3.
    n = int(H / PIXEL); R = np.zeros(n); W = np.full(n, 1e-6)
    for r, p in profils: k = min(n, len(r)); R[:k] += r[:k]; W[:k] += p[:k]
    R = nd.gaussian_filter1d(R / W, 1.5); R *= .35 / max(.02, np.subtract(*np.percentile(R, [92, 8]))); y = (np.arange(n) + .5) * PIXEL; mieux = (-9, min(max(P0, 2.6), 4), min(max(P0, 2.6), 4))
    for P in np.arange(2.5, 4.7 if ancien else 3.7, .05):
        for rdc in np.arange(2.4, min(6, H), .1):
            v = (y - rdc) / P; bon = (v > -.12) & (v < math.floor((H - .3 - rdc) / P + .15)); 
            if bon.sum() < 20: continue
            f = v[bon] % 1; r = R[bon]; milieu, ligne = (f > .32) & (f < .72), (f < .1) | (f > .93)
            if not milieu.any() or not ligne.any(): continue
            s = r[milieu].mean() - r[ligne].mean() - .09 * abs(P - P0) - .03 * abs(rdc - (P + .4 * ancien))
            if s > mieux[0]: mieux = (s, rdc, P)
    return float(mieux[1]), float(mieux[2])


def segments(v, seuil, mini):
    """Intervalles [début, fin[ où v dépasse le seuil, trous de 2 cases bouchés."""
    b = np.flatnonzero(np.diff(np.concatenate([[0], nd.binary_closing(np.pad(v > seuil, 3), np.ones(3))[3:-3].astype(int), [0]]))); return [(a, c) for a, c in zip(b[::2], b[1::2]) if c - a >= mini]


def creneaux(v, large, mini):
    """Intervalles où un profil dépasse la mi-hauteur de ses pics voisins (fenêtre glissante de `large` cases)."""
    v = nd.gaussian_filter1d(v, 1); hi, lo = nd.maximum_filter1d(v, large), nd.minimum_filter1d(v, large); hi, lo = nd.uniform_filter1d(hi, large // 2), nd.uniform_filter1d(lo, large // 2); e = hi - lo
    return segments((v > lo + .5 * e) & (e > max(.04, .4 * np.percentile(e, 80))), .5, mini)


def regulier(c, ton, S, vu, H, rdc, P):
    """Façade en damier : les fenêtres d'une même travée et d'un même étage s'additionnent, ce qui les fait sortir du bruit."""
    h, w = S.shape; n = max(0, int((H - .3 - rdc) / P + .15)); haut = lambda y: int(np.clip(round((H - y) / PIXEL), 0, h)); p = int(round(P / PIXEL))
    if n < 1 or w < 15: return []
    R, W = np.zeros(p), np.full(p, 1e-6)
    for f in range(n):
        b = haut(rdc + f * P); a = max(0, b - p); q = S[a:b].sum(1)[::-1]; R[:len(q)] += q; W[:len(q)] += vu[a:b].sum(1)[::-1]
    R = nd.gaussian_filter1d(R / W, 1.5); l = [x for x in segments(R > (R.max() + R.min()) / 2, .5, 8) if x[1] > .3 * p]
    if not l: return []
    s0, s1 = max(l, key=lambda x: R[x[0]:x[1]].sum()); s0, s1 = max(2, s0), min(p - 3, s1); lignes = np.zeros(h, bool)
    for f in range(n): lignes[haut(rdc + f * P + s1 * PIXEL):haut(rdc + f * P + s0 * PIXEL)] = True
    V = vu[lignes].sum(0); C = np.where(V > 4, S[lignes].sum(0) / np.maximum(V, 1), np.nan)
    if np.isnan(C).mean() > .5: return []
    C = np.where(np.isnan(C), np.nanmedian(C), C); r = []
    for x0, x1 in creneaux(C, 44, 5):
        if x1 - x0 > 36: continue
        tour = np.r_[max(0, x0 - 7):max(0, x0 - 2), min(w, x1 + 2):min(w, x1 + 7)]; ecarts = []
        for f in range(n):
            a, b = haut(rdc + f * P + s1 * PIXEL), haut(rdc + f * P + s0 * PIXEL); v = vu[a:b, x0:x1]
            ecarts.append(np.nan if b - a < 4 or not len(tour) or v.mean() < .5 else S[a:b, x0:x1].mean() - S[a:b][:, tour].mean())

        def volet(f):      # surface unie, claire ou colorée : volet fermé
            a, b = haut(rdc + f * P + s1 * PIXEL) + 2, haut(rdc + f * P + s0 * PIXEL) - 2; i, j = x0 + 2, x1 - 2; v = vu[a:b, i:j]
            if v.sum() < 25: return 0., None
            q = c[a:b, i:j][v] / ton[a:b, i:j][v][:, None]; m = np.median(q, axis=0); return (1., m) if q.mean(1).std() < .11 and m.mean() > .55 else (0., None)
        t = np.nanmedian(ecarts) if not np.all(np.isnan(ecarts)) else 0; ok = [bool(np.isnan(e) or e > .25 * t) for e in ecarts]
        if t > .025: r.append((x0 * PIXEL, x1 * PIXEL, s0 * PIXEL, s1 * PIXEL, [volet(f) if k or sum(ok) > .6 * n else None for f, k in enumerate(ok)]))
    if len(r) > 2:      # travées à la même largeur
        l = float(np.median([e[1] - e[0] for e in r])); r = [((e[0] + e[1] - l) / 2, (e[0] + e[1] + l) / 2, *e[2:]) if abs(e[1] - e[0] - l) < .45 * l else e for e in r]
        r = [(max(.05, e[0]), min(w * PIXEL - .05, e[1]), *e[2:]) for e in r]
    return [e for i, e in enumerate(r) if i == 0 or e[0] > r[i - 1][1] + .1]


def accord(etages, S, vu, H, rdc, P):
    """Ressemblance entre des ouvertures supposées et ce qui est vu (corrélation)."""
    h, w = S.shape; M = np.zeros((h, w)); haut = lambda y: int(np.clip(round((H - y) / PIXEL), 0, h)); Z = vu.copy(); Z[haut(rdc):] = False
    for x0, x1, s, t, k in etages:
        for f, q in enumerate(k):
            if q: M[haut(rdc + f * P + t):haut(rdc + f * P + s), int(x0 / PIXEL):int(x1 / PIXEL)] = 1
    return float(np.corrcoef(M[Z], S[Z])[0, 1]) if Z.sum() > 50 and 0 < M[Z].mean() < 1 else 0.


def lire(c, m, ton, S, vu, saillie, H, rdc, P, ancien):
    """Ouvertures d'un mur, rangées par colonnes communes à tous les étages. Renvoie {etages:[…], rdc:[…]} et les balcons."""
    h, w = m.shape; haut = lambda y: int(np.clip(round((H - y) / PIXEL), 0, h)); n = max(0, int((H - .3 - rdc) / P + .15)); l = c.mean(2); brut = []

    def bande(y0, y1, f):
        a, b = haut(y1), haut(y0)
        if b - a < 8: return []
        M, V = m[a:b], vu[a:b]; r = []; vis = V.mean(0)
        for x0, x1 in segments(np.where(vis > .3, M.sum(0) / np.maximum(V.sum(0), 1), 0), min(.24, .55 / PIXEL / (b - a)), 4):
            lig = segments(M[:, x0:x1].mean(1), .42, 4)
            if not lig: continue
            i, j = max(lig, key=lambda s: s[1] - s[0]); Z = M[i:j, x0:x1]; col = segments(Z.mean(0), .4, 4)
            for u, v in col:
                Q = c[a + i:a + j, x0 + u:x0 + v][Z[:, u:v]]; T = ton[a + i:a + j, x0 + u:x0 + v].mean()
                clairs = Q[Q.mean(1) > T * .66]; r.append([f, (x0 + u) * PIXEL, (x0 + v) * PIXEL, (b - a - j) * PIXEL, (b - a - i) * PIXEL, len(clairs) / max(1, len(Q)), np.median(clairs, axis=0) / T if len(clairs) > 8 else None])
        return r
    for f in range(n): brut += bande(rdc + f * P + .02, min(H, rdc + (f + 1) * P - .05), f)
    colonnes = []
    for o in sorted(brut, key=lambda o: (o[1] + o[2])):
        for g in colonnes[::-1][:3]:
            if abs(np.median([q[1] + q[2] for q in g]) - o[1] - o[2]) < 1. and .5 < (o[2] - o[1]) / np.median([q[2] - q[1] for q in g]) < 2: g.append(o); break
        else: colonnes.append([o])
    vus = [f for f in range(n) if vu[haut(rdc + (f + .8) * P):haut(rdc + (f + .3) * P)].mean() > .4]; pris, etages = [], []
    for g in sorted(colonnes, key=lambda g: -len({q[0] for q in g})):
        x0, x1, s, t = (float(np.median([q[i] for q in g])) for i in (1, 2, 3, 4)); nf = len({q[0] for q in g})
        if nf < max(1, .24 * len(vus)) or t - s < .5 or any(x0 < b + .2 and x1 > a - .2 for a, b in pris): continue
        pris.append((x0, x1)); cases = []
        for f in range(n):
            q = next((q for q in g if q[0] == f), None); a, b = haut(rdc + f * P + t), haut(rdc + f * P + s); i, j = int(x0 / PIXEL), max(int(x0 / PIXEL) + 1, int(x1 / PIXEL)); v = vu[a:b, i:j]
            cache = not v.size or v.mean() < .4; present = q is not None or (cache and nf >= .5 * max(1, len(vus))) or (v.size and not cache and m[a:b, i:j].mean() > (.15 if nf > .6 * len(vus) else .35))
            cases.append((q[5], q[6]) if q else (0., None) if present else None)
        if sum(k is not None for k in cases) >= .55 * n: cases = [k or (0., None) for k in cases]      # travée régulière : une fenêtre mal lue y a sa place
        etages.append((x0, x1, s, t, cases))
    # même menuiserie partout où les mesures se ressemblent
    if len(etages) > 2:
        lm, sm, tm = (float(np.median([v(e) for e in etages])) for v in (lambda e: e[1] - e[0], lambda e: e[2], lambda e: e[3]))
        for i, (x0, x1, s, t, k) in enumerate(etages):
            if abs(x1 - x0 - lm) < .3 * lm: x0, x1 = (x0 + x1 - lm) / 2, (x0 + x1 + lm) / 2
            etages[i] = (max(.05, x0), min(w * PIXEL - .05, x1), sm if abs(s - sm) < .4 else s, tm if abs(t - tm) < .4 else t, k)
    etages.sort(key=lambda e: e[0]); etages = [e for i, e in enumerate(etages) if i == 0 or e[0] > etages[i - 1][1] + .1]; a, b = haut(min(rdc, H)), haut(0); visible = b > a and vu[a:b].mean() > .45
    bas_ = [(o[1], o[2], o[3], o[4], [(o[5], o[6])]) for o in bande(.05, min(rdc, H) - .1, 0) if o[4] - o[3] > .5] if visible else None
    damier = regulier(c, ton, S, vu, H, rdc, P)
    a, b = accord(damier, S, vu, H, rdc, P), accord(etages, S, vu, H, rdc, P); note = max(a, b)
    if a * (1.25 if ancien else .85) > b: etages = damier
    if bas_ is not None and ancien:      # rez-de-chaussée ancien : portes, arcs et devantures montent toutes à la même hauteur
        a, b = haut(rdc - .6), haut(.3); V = vu[a:b].sum(0); C = np.where(V > 4, S[a:b].sum(0) / np.maximum(V, 1), np.nan)
        bas_ = [(x0 * PIXEL, x1 * PIXEL, 0., min(rdc - .55, 3.1), [(0., None)], VITRINE if x1 - x0 > 19 else ARC) for x0, x1 in creneaux(np.where(np.isnan(C), np.nanmedian(C), C), 50, 8) if x1 - x0 < 60 and x0 > 0 and x1 < w] if b - a > 8 and np.isnan(C).mean() < .4 else []
        bas_ = bas_ or None
    elif bas_ is not None: bas_ = [e for e in bas_ if e[1] - e[0] > .55 and (e[1] - e[0]) * (e[3] - e[2]) > .6]
    # balcons : dalles en saillie au niveau d'un plancher, devant une colonne
    balcons = []
    for f in range(n):
        a, b = haut(rdc + f * P + 1), haut(rdc + f * P - .15); z = saillie[a:b]
        if z.shape[0] < 6: continue
        av = np.where(vu[a:b].mean(0) > .5, np.percentile(z, 60, axis=0), 0)
        for i, j in segments(av, .55, 12):
            if j - i < .8 * w or w < 80: balcons.append((i * PIXEL, j * PIXEL, rdc + f * P, float(np.clip(np.median(av[i:j]), .6, 1.6))))
    return {"etages": etages, "rdc": bas_, "n": n, "vus": len(vus), "note": note}, balcons


def coder(L, rdc, P, n, etages, bas, murs_, coul_bas, cadre, ancien, monument):
    """Plan d'un mur, en cases de 4 octets lues par le shader (src/rendu/facades.js) :
    0 : colonnes, colonnes du rez-de-chaussée, étages au-dessus, options (1 encadrements, 2 ancien) ; 1 : rez-de-chaussée (2 cm, 16 bits), étage (2 cm), cases de bandes
    2 : couleur du mur, suite du nombre de cases ; 3 : couleur du rez-de-chaussée, puis une case pour deux bandes de 25 cm (numéro de colonne + 1 : étages, rez-de-chaussée, étages, rez-de-chaussée),
    puis pour chaque colonne et étage, rez-de-chaussée d'abord, deux cases : milieu (5 cm, 16 bits), demi-largeur (2,5 cm), genre + 8 × part fermée ; allège (2 cm), hauteur (2 cm), couleur 5-6-5."""
    B = max(1, math.ceil(L / .25)); o = lambda v, m=255: int(np.clip(round(v), 0, m)); rgb = lambda c: [o(v * 255) for v in c]; r16 = o(rdc / .02, 65535)
    t = [[len(etages), len(bas), n, int(cadre) + 2 * int(ancien)], [r16 & 255, r16 >> 8, o(P / .02), B + 1 >> 1 & 255], [*rgb(murs_), B + 1 >> 9], [*rgb(coul_bas), 0]]
    bandes = np.zeros((B + B % 2, 2), int)
    for r, l in ((0, etages), (1, bas)):
        for i, e in enumerate(l):
            a = 0 if i == 0 else (l[i - 1][1] + e[0]) / 2; b = L if i == len(l) - 1 else (e[1] + l[i + 1][0]) / 2; bandes[int(round(a / .25)):int(math.ceil(b / .25)) if i == len(l) - 1 else int(round(b / .25)), r] = i + 1
    t += bandes.reshape(-1, 4).tolist()

    def case(e, f, sol):
        x0, x1, s, h_, cases, *_ = e; k = cases[f]
        if k is None: return [[0] * 4, [0] * 4]
        ferme, c = k; larg, haut = x1 - x0, h_ - s; x = o((x0 + x1) / 2 / .05, 65535)
        g = e[5] if len(e) > 5 else VITRINE if sol and larg > 1.7 and haut > 1.5 else PORTE if sol and s < .35 and haut > 1.8 else LOGGIA if not (sol or ancien) and larg > 2 and haut > 1.55 else CINTREE if monument and not sol and haut > 2.6 and haut > 1.7 * larg else PORTE_FENETRE if not sol and s < .45 and haut > 1.9 else FENETRE
        q = np.clip(np.array(c) * murs_, 0, 1) if c is not None else np.array([.8, .78, .74]); q = o(q[0] * 31, 31) << 11 | o(q[1] * 63, 63) << 5 | o(q[2] * 31, 31)
        return [[x & 255, x >> 8, o(larg / 2 / .025), g + 8 * o(ferme * 31 if ferme > .3 else 0, 31)], [o(s / .02), o(haut / .02), q & 255, q >> 8]]
    for e in bas: t += case(e, 0, True)
    for e in etages:
        for f in range(n): t += case(e, f, False)
    return np.array(t, np.uint8)


def planche(a):
    cle, l, fiches, fs, decalage = a
    m = np.array([q[1:5] for q in l]); m = Maquette(fs, decalage, m[:, [0, 2]].min() - 4, m[:, [1, 3]].min() - 4, m[:, [0, 2]].max() + 4, m[:, [1, 3]].max() + 4)
    if m.vide: return cle, None
    hauteurs, murs_, teintes, balcons, plan, place = {}, [], {}, [], [], 0
    for b in sorted({q[7] for q in l}):
        ici = [q for q in l if q[7] == b]; k0, base, h, plat, _, _, prevus, style = fiches[b]; ancien = style <= 2 or style == MONUMENT; v = mesurer(m, fiches[b], ici)
        if v: hauteurs[b] = round(v * 20); prevus = max(1, round(prevus * v / h)); h = hauteurs[b] / 20
        pan = {}
        for q in ici:
            q = (*q[:6], base + h, *q[7:]) if q[5] < base + h - 1 else q; c, sail, vu = photographier(m, q)
            if vu.mean() < .3 or vu.sum() < 60: continue
            pan[q[0]] = (q, c, sail, vu, *ouvertures(c, vu))
        if not pan: continue
        # hauteurs comptées depuis le sol du bâtiment
        prof = []
        for q, c, _, vu, *_, S in pan.values():
            if c.shape[1] > 25: bas = int(round((base - q[5]) / PIXEL)); M, V = S[::-1], vu[::-1]; M, V = (M[bas:], V[bas:]) if bas >= 0 else (np.pad(M, ((-bas, 0), (0, 0))), np.pad(V, ((-bas, 0), (0, 0)))); prof.append((M.sum(1), V.sum(1)))
        rdc, P = etager(prof, h, prevus, ancien); lus = {}
        for k, (q, c, sail, vu, o, mur, ton, grain, S) in pan.items():
            # un mur à l'ombre est éclairci et réchauffé : le jeu calcule déjà la lumière
            g = float(np.clip(.66 / (mur.mean() + .02), .95, 3.2)); ombre = min(1, max(0, g - 1) / 1.2); w = mur * g * (1 + ombre * np.array([.16, .01, -.17])); w = w.mean() + (w - w.mean()) * (1 + .35 * ombre)
            r, bal = lire(c, o, ton, S, vu, sail, h, rdc, P, ancien); lum = float(w.mean()); bord = nd.binary_dilation(o, iterations=2) & ~o & vu; cadre = bord.sum() > 200 and c[bord].mean() > mur.mean() * 1.02
            zone = vu[-int(min(rdc, h) / PIXEL):] & ~o[-int(min(rdc, h) / PIXEL):]; cb = np.median(c[-int(min(rdc, h) / PIXEL):][zone], axis=0) / (mur + .02) if zone.sum() > 150 else np.ones(3)
            lus[k] = (r, np.clip(w, 0, .95), np.clip(cb, .45, 1.35), cadre, c.shape[0] * c.shape[1], ancien and c.shape[1] > 35 and (grain > .07 or vu.mean() < .75)); balcons += [(k, *x) for x in bal if x[1] - x[0] > 1.2]
        # couleur d'immeuble : moyenne des murs, pondérée par la surface ; chaque mur garde un peu de la sienne
        S = np.array([v[4] for v in lus.values()], float); T = np.average([v[1] for v in lus.values()], axis=0, weights=S); teintes[b] = T
        modele = max(((k, v) for k, v in lus.items() if v[0]["etages"]), key=lambda x: len(x[1][0]["etages"]) * min(1, x[1][0]["vus"] / 2 + .1) * x[1][4] ** .3, default=None)
        if style == MONUMENT and (not modele or modele[1][0]["note"] < .22):      # église, ruine : pas d'étages, la façade générique lui va mieux
            balcons = [x for x in balcons if x[0] not in lus]; continue
        for q in ici:
            k, L = q[0], math.hypot(q[3] - q[1], q[4] - q[2]); n = max(0, int((h - .3 - rdc) / P + .15))
            if k in lus:
                r, w, cb, cadre, _, douteux = lus[k]; et, bas = r["etages"], r["rdc"]; aire = sum((e[1] - e[0]) * (e[3] - e[2]) * sum(c is not None for c in e[4]) for e in et); w = w * .4 + T * .6
                if douteux and aire < .07 * L * n * P: et = None      # ruelle mal vue d'avion
            else: et, bas, w, cb, cadre = None, None, T, np.ones(3), False
            if et is None and modele and not q[8] and L > 1.6:      # mur jamais vu : le rythme de la plus belle façade de l'immeuble
                r, _, cb, cadre, *_ = modele[1]; E = r["etages"]; larg, s, t = (float(np.median([f(e) for e in E])) for f in (lambda e: e[1] - e[0], lambda e: e[2], lambda e: e[3]))
                pas = float(np.median(np.diff([(e[0] + e[1]) / 2 for e in E]))) if len(E) > 1 else larg + 1.8; larg = min(larg, L - .6); nb = max(1, round(L / max(pas, larg + .6))); et = [((i + .5) * L / nb - larg / 2, (i + .5) * L / nb + larg / 2, s, t, [(0., None)] * n) for i in range(nb)]
            et = et or []
            if bas is None:      # rez-de-chaussée caché : une devanture en arc ou une porte sous chaque colonne en ville ancienne, sinon les fenêtres du dessus
                if ancien and not q[8]: bas = [(e[0] - .25, e[1] + .25, 0., min(rdc - .5, 2.9), [(0., None)], ARC) for e in et if e[1] - e[0] < 3]; bas = [b_ for i, b_ in enumerate(bas) if b_[0] > .1 and b_[1] < L - .1 and (i == 0 or b_[0] > bas[i - 1][1] + .2)]
                else: bas = [(e[0], e[1], max(.1, e[2]), min(e[3], rdc - .3), [(0., None)]) for e in et if e[3] - .3 < rdc]
            t = coder(L, rdc, P, n, et[:250], bas[:250], w, np.clip(w * cb, 0, .95), cadre, ancien, style == MONUMENT); murs_ += [k, place]; plan.append(t); place += len(t)
    return cle, {"murs": murs_, "teintes": [int(v) for b, t in teintes.items() for v in (fiches[b][0], *(t * 255).astype(int))], "hauteurs": [int(v) for b, h in hauteurs.items() for v in (fiches[b][0], h)],
                 "balcons": [int(v) for k, a, b, y, p in balcons for v in (k, round(a / .05), round(b / .05), round(y / .05), round(p / .05))]}, np.concatenate(plan) if plan else np.zeros((0, 4), np.uint8)


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    for p in CFG["photos"]:
        if "maquette" not in p or sys.argv[3:] not in ([], [p["id"]]): continue
        l, fiches, total = murs(p); fs = feuilles(p); sortie = str(DOSSIER / "photos" / p["id"]); print(len(l), "tuiles", sum(map(len, l.values())), "murs", len(fs), "morceaux", flush=True)
        r, plans, place = {"contours": total, "murs": [], "teintes": [], "hauteurs": [], "balcons": []}, [], 0
        with ProcessPoolExecutor() as ex:
            for t in ex.map(planche, [(c, l[c], {q[7]: fiches[q[7]] for q in l[c]}, fs, p["decalage"]) for c in sorted(l, key=lambda c: -len(l[c]))]):
                if t[1] is None: continue
                cle, t, plan = t; t["murs"][1::2] = [v + place for v in t["murs"][1::2]]; place += len(plan); plans.append(plan)
                for k, v in t.items(): r[k] += v
                print(cle, len(t["murs"]) // 2, "/", len(l[cle]), "murs,", len(t["hauteurs"]) // 2, "hauteurs,", len(t["balcons"]) // 5, "balcons", flush=True)
        pathlib.Path(f"{sortie}-facades.json").write_text(json.dumps(r, separators=(",", ":"), default=int)); pathlib.Path(f"{sortie}-facades.bin").write_bytes(gzip.compress(np.concatenate(plans).tobytes(), 9, mtime=0)); print(place, "cases")
