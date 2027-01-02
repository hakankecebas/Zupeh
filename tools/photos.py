"""Photo aérienne et vrais arbres d'un carré de ville (IGN, Licence Ouverte 2.0). Module de tools/relever.py."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from facades import KX, KZ, LAT0, LON0, lire_ville, telecharger


def carte(couche, x0, z0, cote, n, format_):
    """Carré de `cote` mètres depuis son coin nord-ouest, en n × n pixels."""
    return telecharger("https://data.geopf.fr/wms-r/wms", SERVICE="WMS", VERSION="1.3.0", REQUEST="GetMap", LAYERS=couche, STYLES="", CRS="EPSG:4326",
        BBOX=f"{LAT0 - (z0 + cote) / KZ},{LON0 + x0 / KX},{LAT0 - z0 / KZ},{LON0 + (x0 + cote) / KX}", WIDTH=n, HEIGHT=n, FORMAT=format_).content


def monuments():
    """Contours des monuments modélisés à part, absents des bâtiments de ville.bin."""
    return [[np.array(m["contour"])] for l in lire_ville()[0]["remplaces"].values() for m in l if m.get("contour")]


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


def vegetation(x0, z0, n, bats):
    """Hauteur des arbres au mètre, d'après le relevé laser, hors bâtiments (contours [[extérieur, cours…], …] en mètres)."""
    h = np.frombuffer(carte("IGNF_LIDAR-HD_MNH_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93", x0, z0, n, n, "image/x-bil;bits=32"), "<f4").reshape(n, n).copy()
    m = Image.new("L", (n, n)); d = ImageDraw.Draw(m)
    for b in bats:
        if len(b[0]) < 3: continue
        for k, r in enumerate(b): d.polygon([(u - x0, v - z0) for u, v in r], fill=int(k == 0))
    h[nd.binary_dilation(np.asarray(m) > 0, iterations=2)] = 0
    h[(h < 3.5) | (h > 40)] = 0
    # un pylône ou une grue n'a pas de houppier : il faut de la matière autour de la cime
    h[nd.uniform_filter((h > 0).astype(np.float32), 5) < .45] = 0
    return h


def arbres(h):
    """Un arbre par cime : [(x, z, hauteur)] en mètres."""
    g = nd.gaussian_filter(h, 1); pris = np.zeros_like(h, bool); l = []
    for z, x in sorted(zip(*np.nonzero((g == nd.maximum_filter(g, 5)) & (h > 0))), key=lambda c: -g[c]):
        if pris[z, x]: continue
        r = int(max(3, min(6, h[z, x] * .3)))      # écart entre deux troncs, selon la taille de l'arbre
        pris[max(0, z - r):z + r + 1, max(0, x - r):x + r + 1] = True
        l.append((int(x), int(z), float(h[z, x])))
    return l

