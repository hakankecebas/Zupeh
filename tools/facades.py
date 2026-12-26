"""Vraies façades des quartiers listés dans `photos` de ville.json, lues dans une maquette photo 3D Tiles (clé `maquette`).

Usage : python3 tools/facades.py <src/villes/xxx> <dossier_cache> [id du quartier]      (après preparer.py ; pip install embreex trimesh)
La clé `facades` nomme un quartier de ville.json à tracé (`poly`) pour n'habiller que lui, à 25 m près.
Chaque mur du jeu est vu de face dans la maquette, puis rangé dans une planche par tuile de 256 m.
Sortie : photos/<id>-facades.json (`murs` : sommet, x, y, largeur, hauteur ; `unis` : sommet, r, v, b pour un mur jamais vu), photos/<id>-<tuile>.jpg (20 cm par pixel) et photos/<id>-<tuile>-loin.jpg (40 cm).
"""
import gzip, hashlib, io, json, math, os, pathlib, struct, sys, urllib.parse
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np, requests, shapely, trimesh
from PIL import Image, ImageFilter
from scipy import ndimage as nd
from trimesh.ray.ray_pyembree import RayMeshIntersector

DOSSIER, CACHE = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
CFG = json.loads((DOSSIER / "ville.json").read_text())
LON0, LAT0 = CFG["origine"]
# même projection que tools/preparer.py
_s = math.sin(math.radians(LAT0)); _w = 1 - .00669438 * _s * _s
KX = math.radians(1) * 6378137 / math.sqrt(_w) * math.cos(math.radians(LAT0))
KZ = math.radians(1) * 6378137 * (1 - .00669438) / _w ** 1.5
PIXEL, FIN, LARGEUR, MARGE = .2, 2, 1024, 3      # mètres par pixel, sur-échantillonnage, largeur d'une planche, bord répété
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
    """{tuile: [(indice du sommet, ax, az, bx, bz, y0, y1, bâtiment)]}, comme dans src/ville/batiments.js."""
    M, X, Z, bat, anneaux, aretes, tuiles = lire_ville(); d = p["cote"] / 2
    cx, cz = (p["centre"][0] - LON0) * KX, -(p["centre"][1] - LAT0) * KZ
    zone = next((np.array(q["poly"]) for q in CFG["quartiers"] if q["nom"] == p.get("facades")), None)
    if zone is not None: zone = shapely.Polygon((zone - [LON0, LAT0]) * [KX, -KZ]).buffer(25)
    tuile = np.searchsorted(tuiles, np.arange(len(bat)), side="right") - 1; r = {}; an = k = 0
    for i, b in enumerate(bat):
        dedans = abs(b["c"][0] - cx) < d and abs(b["c"][1] - cz) < d and (zone is None or zone.contains(shapely.Point(b["c"]))); base = b["base"] / 20; haut = base + b["h"] / 20
        y0 = base + b["hMin"] / 20 if b["hMin"] else b["bas"] / 20; y1 = haut + (.7 if b["plat"] and b["h"] > 100 and not b["hMin"] else 0)
        for _ in range(b["m"] & 15):
            n = anneaux[an]; an += 1
            if dedans:
                for j in range(n):
                    q = k + (j + 1) % n
                    if aretes[k + j] != 2 and math.hypot(X[q] - X[k + j], Z[q] - Z[k + j]) > .6 and y1 - y0 > 1:
                        r.setdefault(int(tuile[i] // M["nx"] * 1000 + tuile[i] % M["nx"]), []).append((k + j, X[k + j], Z[k + j], X[q], Z[q], y0, y1, i))
            k += n
    return r, len(X)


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
def ranger(l):
    """Range les murs par étagères. Renvoie [(mur, x, y, largeur, hauteur)] et la hauteur de la planche."""
    t = []
    for m in l:
        w = max(2, min(LARGEUR - 2 * MARGE, round(math.hypot(m[3] - m[1], m[4] - m[2]) / PIXEL))); t.append((m, w, max(4, round((m[6] - m[5]) / PIXEL))))
    x = y = ligne = 0; r = []
    for m, w, h in sorted(t, key=lambda q: (-q[2], -q[1])):
        if x + w + 2 * MARGE > LARGEUR: x = 0; y += ligne; ligne = 0
        r.append((m, x + MARGE, y + MARGE, w, h)); x += w + 2 * MARGE; ligne = max(ligne, h + 2 * MARGE)
    return r, (y + ligne + 3) // 4 * 4


def planche(a):
    cle, l, fs, decalage, sortie = a; P, UV, T, IM, ims, n = [], [], [], [], [], 0
    m = np.array([q[1:5] for q in l]); x0, x1 = m[:, [0, 2]].min() - 4, m[:, [0, 2]].max() + 4; z0, z1 = m[:, [1, 3]].min() - 4, m[:, [1, 3]].max() + 4
    for f, w, no, e, s in fs:
        if w > x1 or e < x0 or no > z1 or s < z0: continue
        for p, uv, t, im in lire_b3dm(f, decalage): P.append(p); UV.append(uv); T.append(t + n); IM.append(np.full(len(t), len(ims))); ims.append(im); n += len(p)
    if not P: return cle, None
    P, UV, T, IM = map(np.concatenate, (P, UV, T, IM)); o = np.array([x0, 0, z0]); maille = trimesh.Trimesh(P - o, T, process=False); rayons = RayMeshIntersector(maille)
    N = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12

    def viser(O, n_, avant, portee):
        """Couleur de la première surface tournée vers l'extérieur, NaN sinon."""
        c = np.full((len(O), 3), np.nan, np.float32); d = np.broadcast_to(-n_, O.shape)
        k, r, loc = rayons.intersects_id(O + n_ * avant, d, multiple_hits=False, return_locations=True)
        if not len(k): return c
        ok = (np.einsum("ij,j->i", loc - O[r] - n_ * avant, -n_) < portee) & (N[k] @ n_ > .2); k, r, loc = k[ok], r[ok], loc[ok]
        if not len(k): return c
        b = trimesh.triangles.points_to_barycentric(maille.triangles[k], loc); uv = np.einsum("ij,ijk->ik", b, UV[T[k]])
        for i in np.unique(IM[k]):
            s = IM[k] == i; H, W = ims[i].shape[:2]; c[r[s]] = ims[i][np.clip(uv[s, 1] * H, 0, H - 1).astype(int), np.clip(uv[s, 0] * W, 0, W - 1).astype(int)] / 255.
        return c
    rang, _ = ranger(l); vues, teintes = {}, {}
    for (k, ax, az, bx, bz, y0, y1, bat), _, _, w, h in rang:
        L = math.hypot(bx - ax, bz - az); n_ = np.array([(bz - az) / L, 0, -(bx - ax) / L]); W, H = w * FIN, h * FIN
        u, v = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H)      # u de B vers A, v de haut en bas, comme les uv du jeu
        O = np.stack([bx + (ax - bx) * u, y1 + (y0 - y1) * v, bz + (az - bz) * u], -1).reshape(-1, 3) - o
        c = viser(O, n_, 1.8, 3.4); trou = np.isnan(c[:, 0])      # balcons compris, puis au ras du mur
        for avant, portee in ((.4, 2.6), (.2, 30)):      # le dernier essai va chercher les étages et les rez-de-chaussée en retrait
            if trou.any(): c[trou] = viser(O[trou], n_, avant, portee); trou = np.isnan(c[:, 0])
        c = c.reshape(h, FIN, w, FIN, 3); bon = ~np.isnan(c[..., 0]); nb = bon.sum((1, 3)); c = np.nansum(c, (1, 3)) / np.maximum(nb, 1)[..., None]; vide = nb == 0
        if vide.mean() > .55: continue
        vu = c[~vide]
        if ((vu[:, 1] > vu[:, 0] * 1.04) & (vu[:, 1] > vu[:, 2] * 1.12)).mean() > .3: continue      # caché derrière des arbres
        uni = np.percentile(vu, 60, axis=0)
        if vide.any():      # partie invisible : enduit uni, raccordé en douceur
            d, i = nd.distance_transform_edt(vide, return_indices=True); d = np.clip(d / 4, 0, 1)[..., None]; c = c[i[0], i[1]] * (1 - d) + uni * d
        # les murs photographiés à l'ombre sont éclaircis : le jeu calcule déjà la lumière
        g = float(np.clip(.66 / (np.percentile(c.mean(2), 60) + .02), .95, 3.2)); ombre = min(1, max(0, g - 1) / 1.2); ciel = 1 + ombre * np.array([.16, .01, -.17])      # à l'ombre, le mur est éclairé par le ciel bleu

        def clair(v):
            v = v * g * ciel; m = v.mean(-1, keepdims=True); v = np.maximum(0, m + (v - m) * (1 + .35 * ombre)); return 1 - np.exp(-1.3 * v ** 1.05) if g > 1.3 else np.clip(v, 0, 1)
        vues[k] = clair(c); teintes.setdefault(bat, []).append(clair(uni))
    # couleur d'un immeuble : celle de son mur le mieux éclairé, si elle est crédible
    teintes = {b: t for b, v in teintes.items() if (t := max(v, key=lambda u: u.mean())).mean() > .42}
    rang, H = ranger([q for q in l if q[0] in vues])
    if not rang: return cle, None
    A = np.zeros((H, LARGEUR, 3), np.float32); pris = np.zeros((H, LARGEUR), bool); index = []
    for q, x, y, w, h in rang: A[y:y + h, x:x + w] = vues[q[0]]; pris[y:y + h, x:x + w] = True; index += [q[0], x, y, w, h]
    i = nd.distance_transform_edt(~pris, return_distances=False, return_indices=True); im = Image.fromarray((A[i[0], i[1]] * 255).astype(np.uint8))
    im.filter(ImageFilter.UnsharpMask(1.2, 70, 2)).save(f"{sortie}-{cle}.jpg", quality=80, progressive=True, optimize=True); im.resize((LARGEUR // 2, H // 2), Image.BOX).save(f"{sortie}-{cle}-loin.jpg", quality=78, progressive=True, optimize=True)
    unis = [int(v) for q in l if q[0] not in vues and q[7] in teintes for v in (q[0], *(teintes[q[7]] * 255).astype(int).tolist())]
    return cle, {"h": H, "murs": index, "unis": unis}


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    for p in CFG["photos"]:
        if "maquette" not in p or sys.argv[3:] not in ([], [p["id"]]): continue
        l, total = murs(p); fs = feuilles(p); sortie = str(DOSSIER / "photos" / p["id"]); print(len(l), "tuiles", sum(map(len, l.values())), "murs", len(fs), "morceaux", flush=True)
        r = {}
        with ProcessPoolExecutor(4) as ex:
            for cle, t in ex.map(planche, [(c, l[c], fs, p["decalage"], sortie) for c in sorted(l, key=lambda c: -len(l[c]))]):
                if t: r[cle] = t; print(cle, t["h"], len(t["murs"]) // 5, "/", len(l[cle]), flush=True)
        pathlib.Path(f"{sortie}-facades.json").write_text(json.dumps({"contours": total, "largeur": LARGEUR, "tuiles": r}, separators=(",", ":"), default=int))
