"""Télécharge les données réelles d'une ville : Overture Maps (dérivé d'OpenStreetMap) + relief.

Usage : python tools/telecharger.py <dossier_sortie> <ouest> <sud> <est> <nord> [release]

Lit les fichiers GeoParquet publics par plages HTTP : seuls les groupes de lignes
qui touchent la ville sont téléchargés.
"""
import io, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import requests
import pyarrow as pa, pyarrow.parquet as pq

BUCKET = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com"
THEMES = [("buildings", "building"), ("buildings", "building_part"), ("transportation", "segment"),
          ("base", "water"), ("base", "land_use"), ("base", "land"), ("base", "infrastructure"), ("places", "place"), ("addresses", "address"), ("divisions", "division"), ("divisions", "division_area")]
session = requests.Session()
session.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=48, max_retries=4))


class HttpFile(io.RawIOBase):
    """Fichier distant lisible par plages, avec la fin du fichier en cache (pied Parquet)."""
    def __init__(self, url, size):
        self.url, self.size, self.pos = url, size, 0
        self.tail_at = max(0, size - 1_500_000)
        self.tail = None

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def _get(self, a, b):
        r = session.get(self.url, headers={"Range": f"bytes={a}-{b - 1}"}, timeout=120)
        r.raise_for_status()
        return r.content

    def read(self, n=-1):
        n = self.size - self.pos if n is None or n < 0 else min(n, self.size - self.pos)
        if n <= 0: return b""
        a, b = self.pos, self.pos + n
        if a >= self.tail_at:
            if self.tail is None: self.tail = self._get(self.tail_at, self.size)
            data = self.tail[a - self.tail_at:b - self.tail_at]
        else:
            data = self._get(a, b)
        self.pos = b
        return data


def keys(prefix):
    token, out = None, []
    while True:
        p = {"list-type": 2, "prefix": prefix, **({"continuation-token": token} if token else {})}
        t = session.get(BUCKET + "/", params=p, timeout=60).text
        out += [(k, int(s)) for k, s in re.findall(r"<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>", t)]
        m = re.search(r"<NextContinuationToken>([^<]+)<", t)
        if not m: return out
        token = m.group(1)


def fetch(theme, typ, box, rel, out):
    w, s, e, n = box

    def one(ks):
        f = pq.ParquetFile(HttpFile(f"{BUCKET}/{ks[0]}", ks[1]))
        cols = {f.metadata.row_group(0).column(i).path_in_schema: i for i in range(f.metadata.num_columns)}
        hit = []
        for g in range(f.metadata.num_row_groups):
            rg = f.metadata.row_group(g)
            st = {k: rg.column(cols["bbox." + k]).statistics for k in ("xmin", "xmax", "ymin", "ymax")}
            if st["xmin"].min < e and st["xmax"].max > w and st["ymin"].min < n and st["ymax"].max > s: hit.append(g)
        if not hit: return None
        t = f.read_row_groups(hit)
        b = t["bbox"].combine_chunks().to_pylist()
        return t.filter(pa.array([q["xmin"] < e and q["xmax"] > w and q["ymin"] < n and q["ymax"] > s for q in b]))

    with ThreadPoolExecutor(24) as ex:
        ts = [t for t in ex.map(one, keys(f"release/{rel}/theme={theme}/type={typ}/")) if t is not None and len(t)]
    t = pa.concat_tables(ts, promote_options="permissive")
    pq.write_table(t, f"{out}/{typ}.parquet")
    print(typ, len(t), flush=True)


def relief(box, out, z=14):
    """Tuiles d'altitude Terrarium (Mapzen / AWS Open Data)."""
    from math import asinh, floor, pi, radians, tan
    X = lambda lon: floor((lon + 180) / 360 * 2 ** z)
    Y = lambda lat: floor((1 - asinh(tan(radians(lat))) / pi) / 2 * 2 ** z)
    w, s, e, n = box
    for x in range(X(w), X(e) + 1):
        for y in range(Y(n), Y(s) + 1):
            r = session.get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", timeout=60)
            r.raise_for_status()
            open(f"{out}/relief_{z}_{x}_{y}.png", "wb").write(r.content)
    print("relief ok")


GEOPF = "https://data.geopf.fr"


def ign_batiments(box, out):
    """Hauteurs et étages réels de chaque bâtiment (IGN, BD TOPO), page par page."""
    import json
    w, s, e, n = box
    P = {"SERVICE": "WFS", "VERSION": "2.0.0", "REQUEST": "GetFeature", "TYPENAMES": "BDTOPO_V3:batiment", "OUTPUTFORMAT": "application/json",
         "SRSNAME": "CRS:84", "BBOX": f"{w},{s},{e},{n},CRS:84", "COUNT": 5000, "SORTBY": "cleabs"}
    keep, i = [], 0
    while True:
        r = session.get(GEOPF + "/wfs/ows", params={**P, "STARTINDEX": i}, timeout=180)
        r.raise_for_status()
        f = r.json()["features"]
        for x in f:
            p = x["properties"]
            keep.append([p.get("hauteur"), p.get("nombre_d_etages"), p.get("altitude_minimale_sol"), p.get("materiaux_de_la_toiture"), x["geometry"]])
        i += len(f)
        print("BD TOPO", i, flush=True)
        if len(f) < 5000: break
    json.dump(keep, open(f"{out}/ign_batiments.json", "w"))


def ign_relief(box, out, pas=4):
    """Modèle de terrain RGE ALTI de l'IGN (précision 1 m), rééchantillonné. Grille régulière en longitude/latitude."""
    import numpy as np
    from math import cos, radians
    w, s, e, n = box
    nx, ny = round((e - w) * 111320 * cos(radians((s + n) / 2)) / pas), round((n - s) * 111200 / pas)
    grille, B = np.zeros((ny, nx), np.float32), 500

    def bloc(a):
        i, j = a
        lx, ly = min(B, nx - i), min(B, ny - j)
        bb = (n - (j + ly) * (n - s) / ny, w + i * (e - w) / nx, n - j * (n - s) / ny, w + (i + lx) * (e - w) / nx)
        r = session.get(GEOPF + "/wms-r/wms", timeout=180, params={"SERVICE": "WMS", "VERSION": "1.3.0", "REQUEST": "GetMap", "STYLES": "", "CRS": "EPSG:4326",
            "LAYERS": "ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES", "FORMAT": "image/x-bil;bits=32", "BBOX": ",".join(map(str, bb)), "WIDTH": lx, "HEIGHT": ly})
        r.raise_for_status()
        grille[j:j + ly, i:i + lx] = np.frombuffer(r.content, "<f4").reshape(ly, lx)

    with ThreadPoolExecutor(4) as ex: list(ex.map(bloc, [(i, j) for i in range(0, nx, B) for j in range(0, ny, B)]))
    np.savez_compressed(f"{out}/ign_relief.npz", h=grille, box=np.array(box))
    print("RGE ALTI", grille.shape, grille.min(), grille.max())


if __name__ == "__main__":
    out, box = sys.argv[1], tuple(map(float, sys.argv[2:6]))
    rel = sys.argv[6] if len(sys.argv) > 6 else "2026-12-16.0"
    os.makedirs(out, exist_ok=True)
    for theme, typ in THEMES:
        if not os.path.exists(f"{out}/{typ}.parquet"): fetch(theme, typ, box, rel, out)
    relief(box, out)
    if not os.path.exists(f"{out}/ign_batiments.json"): ign_batiments(box, out)
    if not os.path.exists(f"{out}/ign_relief.npz"): ign_relief(box, out)
