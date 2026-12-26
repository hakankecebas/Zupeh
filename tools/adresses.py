"""Range les vraies adresses d'une ville (Base Adresse Nationale, via Overture Maps) dans un petit fichier de recherche.

Usage : python tools/adresses.py <dossier_donnees> <src/villes/xxx>
Sortie : adresses.json = {"communes": [...], "rues": [[nom, code postal, commune, "1 3 5bis…", [x, z, dx, dz…]], …]} en mètres, repère du jeu.
"""
import json, math, re, sys
from collections import defaultdict
import pyarrow.parquet as pq, shapely

SRC, DST = sys.argv[1], sys.argv[2]
CFG = json.load(open(f"{DST}/ville.json"))
(LON0, LAT0), (W, S, E, N) = CFG["origine"], CFG["emprise"]
_s = math.sin(math.radians(LAT0)); _w = 1 - 0.00669438 * _s * _s
KX = math.radians(1) * 6378137 / math.sqrt(_w) * math.cos(math.radians(LAT0))
KZ = math.radians(1) * 6378137 * (1 - 0.00669438) / _w ** 1.5

rues, communes = defaultdict(dict), []
for a in pq.read_table(f"{SRC}/address.parquet").to_pylist():
    p = shapely.from_wkb(a["geometry"])
    if not a["street"] or not a["number"] or not (W < p.x < E and S < p.y < N): continue
    commune = (a["address_levels"] or [{}])[-1].get("value") or a["postal_city"] or CFG["nom"]
    if commune not in communes: communes.append(commune)
    numero = re.sub(r"\s+", "", a["number"]).lower()
    rues[a["street"].strip(), a["postcode"] or "", communes.index(commune)].setdefault(numero, (round((p.x - LON0) * KX), round(-(p.y - LAT0) * KZ)))

L = []
for (nom, cp, c), n in sorted(rues.items()):
    q = sorted(n.items(), key=lambda t: (int(re.match(r"\d+", t[0])[0]) if t[0][0].isdigit() else 0, t[0])); xz, ax, az = [], 0, 0
    for _, (x, z) in q: xz += [x - ax, z - az]; ax, az = x, z
    L.append([nom, cp, c, " ".join(k for k, _ in q), xz])
t = json.dumps({"communes": communes, "rues": L}, ensure_ascii=False, separators=(",", ":"))
open(f"{DST}/adresses.json", "w").write(t)
print(len(L), "rues", sum(len(r[3].split()) for r in L), "adresses", len(t.encode()) // 1000, "ko", communes)
