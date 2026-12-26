"""Photo aérienne et vrais arbres des quartiers listés dans `photos` de ville.json (IGN, Licence Ouverte 2.0).

Usage : python3 tools/photos.py <src/villes/xxx> [id du quartier]      (après preparer.py : lit les bâtiments dans ville.bin)
Sortie : photos/<id>-2048.jpg et -4096.jpg (BD ORTHO), photos/<id>-arbres.json (LiDAR HD) :
[x, z, hauteur, …] en décimètres, depuis le coin nord-ouest du quartier.
"""
import gzip, io, json, math, pathlib, sys
import numpy as np, requests
from PIL import Image, ImageDraw
from scipy import ndimage as nd

DOSSIER = pathlib.Path(sys.argv[1])
CFG = json.loads((DOSSIER / "ville.json").read_text())
LON0, LAT0 = CFG["origine"]
# même projection que tools/preparer.py
_s = math.sin(math.radians(LAT0)); _w = 1 - .00669438 * _s * _s
KX = math.radians(1) * 6378137 / math.sqrt(_w) * math.cos(math.radians(LAT0))
KZ = math.radians(1) * 6378137 * (1 - .00669438) / _w ** 1.5
TAILLES = {4096: 78, 2048: 80}      # côté en pixels : qualité JPEG

S = requests.Session(); S.mount("https://", requests.adapters.HTTPAdapter(max_retries=requests.adapters.Retry(6, backoff_factor=2, status_forcelist=[502, 503, 504])))


def carte(couche, p, n, format_):
    lon, lat = p["centre"]; dx, dz = p["cote"] / 2 / KX, p["cote"] / 2 / KZ
    r = S.get("https://data.geopf.fr/wms-r/wms", timeout=180, params={
        "SERVICE": "WMS", "VERSION": "1.3.0", "REQUEST": "GetMap", "LAYERS": couche, "STYLES": "", "CRS": "EPSG:4326",
        "BBOX": f"{lat - dz},{lon - dx},{lat + dz},{lon + dx}", "WIDTH": n, "HEIGHT": n, "FORMAT": format_})
    r.raise_for_status()
    return r.content


def batiments():
    """Contours des bâtiments de ville.bin, en mètres : [[anneau extérieur, cours…], …]."""
    o = (DOSSIER / "ville.bin").read_bytes()
    if o[:2] == b"\x1f\x8b": o = gzip.decompress(o)
    n = int.from_bytes(o[:4], "little"); meta = json.loads(o[4:4 + n])
    t = lambda k: np.frombuffer(o, meta["tableaux"][k][0], meta["tableaux"][k][2], 4 + n + meta["tableaux"][k][1])
    x, z = (np.cumsum(c.astype(np.int64)).astype(np.int16) / meta["q"] for c in np.split(t("contours"), 2))
    bat = t("bat").reshape(-1, 26); nb = (bat[:, 22].astype(int) | bat[:, 23].astype(int) << 8) & 15
    fins = np.cumsum(t("anneaux").astype(int)); a = 0
    for m in (m for l in meta["remplaces"].values() for m in l if m.get("contour")): yield [np.array(m["contour"])]      # monuments modélisés à part
    for k in nb:
        yield [np.stack([x[s:e], z[s:e]], 1) for s, e in ((fins[r - 1] if r else 0, fins[r]) for r in range(a, a + k))]
        a += k


def eclaircir(im, h):
    """Ombres portées adoucies : le jeu calcule déjà les siennes. À l'ombre, tout vire au bleu-vert et l'herbe ne se distingue plus
    du bitume : seuls les massifs d'arbres du relevé laser `h` y restent verts, le reste devient gris."""
    a = np.asarray(im, np.float32) / 255; l = a.mean(2, keepdims=True); o = np.clip(1 - l / .42, 0, 1); r, g, b = np.moveaxis(a, 2, 0)
    massif = np.clip((nd.gaussian_filter((h > 0).astype(np.float32), 9) - .5) * 4, 0, 1)
    massif = np.asarray(Image.fromarray(massif).resize(im.size, Image.BILINEAR))[..., None]
    herbe = np.clip((np.minimum(g / (r + .01), g / (b + .01) - .04) - 1) * 25, 0, 1)[..., None]
    terne = np.clip(1.6 - (a.max(2) - a.min(2)) / (a.max(2) + .01) * 4, 0, 1)[..., None]      # piscines, pistes et tuiles gardent leur couleur
    froid = np.clip((b - r) * 20, 0, 1)[..., None]
    gris = l * np.array([1.05, 1, .93], np.float32); vert = l * np.array([.92, 1.15, .6], np.float32)
    a += (gris - a) * np.maximum(o ** .4, froid * terne) * (1 - herbe); a += (vert - a) * massif * np.maximum(o ** .4, froid)
    return Image.fromarray((np.clip(a * (1 + .65 * o), 0, 1) * 255).astype(np.uint8))


def vegetation(p, bats):
    """Hauteur des arbres au mètre, d'après le relevé laser, hors bâtiments."""
    n = p["cote"]; h = np.frombuffer(carte("IGNF_LIDAR-HD_MNH_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93", p, n, "image/x-bil;bits=32"), "<f4").reshape(n, n).copy()
    x0, z0 = (p["centre"][0] - LON0) * KX - n / 2, -(p["centre"][1] - LAT0) * KZ - n / 2
    m = Image.new("L", (n, n)); d = ImageDraw.Draw(m)
    for b in bats:
        if len(b[0]) < 3 or np.abs(b[0][0] - [x0 + n / 2, z0 + n / 2]).max() > n: continue
        for k, r in enumerate(b): d.polygon([(u - x0, v - z0) for u, v in r], fill=int(k == 0))
    h[nd.binary_dilation(np.asarray(m) > 0, iterations=2)] = 0
    h[(h < 3.5) | (h > 40)] = 0
    # un pylône ou une grue n'a pas de houppier : il faut de la matière autour de la cime
    h[nd.uniform_filter((h > 0).astype(np.float32), 5) < .45] = 0
    return h


def arbres(h):
    """Un arbre par cime."""
    g = nd.gaussian_filter(h, 1); pris = np.zeros_like(h, bool); l = []
    for z, x in sorted(zip(*np.nonzero((g == nd.maximum_filter(g, 5)) & (h > 0))), key=lambda c: -g[c]):
        if pris[z, x]: continue
        r = int(max(3, min(6, h[z, x] * .3)))      # écart entre deux troncs, selon la taille de l'arbre
        pris[max(0, z - r):z + r + 1, max(0, x - r):x + r + 1] = True
        l += [int(x * 10 + 5), int(z * 10 + 5), int(h[z, x] * 10)]
    return l


if __name__ == "__main__":
    (DOSSIER / "photos").mkdir(exist_ok=True); bats = list(batiments())
    for p in CFG["photos"]:
        if sys.argv[2:] not in ([], [p["id"]]): continue
        h = vegetation(p, bats); im = eclaircir(Image.open(io.BytesIO(carte("HR.ORTHOIMAGERY.ORTHOPHOTOS", p, 4096, "image/jpeg"))).convert("RGB"), h)
        for cote, qualite in TAILLES.items():
            f = DOSSIER / "photos" / f"{p['id']}-{cote}.jpg"
            im.resize((cote, cote), Image.LANCZOS).save(f, quality=qualite, progressive=True, optimize=True)
            print(f, f.stat().st_size // 1024, "Ko")
        l = arbres(h); f = DOSSIER / "photos" / f"{p['id']}-arbres.json"
        f.write_text(json.dumps(l, separators=(",", ":"))); print(f, len(l) // 3, "arbres", f.stat().st_size // 1024, "Ko")
