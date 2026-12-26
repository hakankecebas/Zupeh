"""Transforme les données téléchargées en fichiers légers pour le jeu.

Usage : python tools/preparer.py <dossier_donnees> <src/villes/xxx>
Dépendances : numpy scipy shapely pyarrow pillow mapbox_earcut, et Node + straight-skeleton (toits).
Repère du jeu : mètres, x vers l'est, z vers le sud, y = altitude réelle moins ville.json/eau.
"""
import gzip, hashlib, json, math, os, struct, subprocess, sys, tempfile
import numpy as np, shapely, pyarrow.parquet as pq, mapbox_earcut as earcut
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, LineString, Point

SRC, DST = sys.argv[1], sys.argv[2]
CFG = json.load(open(f"{DST}/ville.json"))
LON0, LAT0 = CFG["origine"]
_s = math.sin(math.radians(LAT0)); _w = 1 - 0.00669438 * _s * _s
KX = math.radians(1) * 6378137 / math.sqrt(_w) * math.cos(math.radians(LAT0))
KZ = math.radians(1) * 6378137 * (1 - 0.00669438) / _w ** 1.5
Q = CFG.get("precision", 6)     # unités par mètre : ±32767 / Q doit couvrir la ville
CELL = 8         # pas du relief
SDFM = CFG.get("solPas", 3.2)  # pas de la carte du sol, diviseur de 256
STYLES = ["vieux", "presquile", "canut", "moderne", "bureau", "industrie", "monument", "maison"]


def to_xz(a):
    a = np.asarray(a)[..., :2]
    return np.stack([(a[..., 0] - LON0) * KX, -(a[..., 1] - LAT0) * KZ], -1)


def load(t):
    r = pq.read_table(f"{SRC}/{t}.parquet").to_pylist()
    g = shapely.transform(shapely.from_wkb([x["geometry"] for x in r]), to_xz)
    return r, g


def name(x): return (x["names"] or {}).get("primary") or ""
def rnd(i, k=0): return int(hashlib.md5(f"{i}{k}".encode()).hexdigest()[:8], 16) / 2 ** 32


W, S, E, N = CFG["emprise"]
(X0, Z1), (X1, Z0) = to_xz([[W, S], [E, N]])
X0, Z0 = [math.floor(v / 256) * 256 for v in (X0, Z0)]
NX, NZ = math.ceil((X1 - X0) / 256), math.ceil((Z1 - Z0) / 256)
X1, Z1 = X0 + NX * 256, Z0 + NZ * 256
BOX = shapely.box(X0, Z0, X1, Z1)
print("emprise", X0, Z0, X1, Z1, "tuiles", NX, NZ)
out = {}

# ---------- eau ----------
wr, wg = load("water")
water = []
for x, g in zip(wr, wg):
    if g.geom_type in ("Polygon", "MultiPolygon") and x["class"] in ("river", "lake", "water", "canal", "basin", "pond", "reservoir") and g.area > 150:
        g = shapely.make_valid(g).intersection(BOX)
        for p in getattr(g, "geoms", [g]):
            if p.geom_type == "Polygon" and p.area > 150: water.append((x, p))
big = [p for x, p in water if x["class"] in ("river", "lake") or p.area > 8000]
bigU = shapely.unary_union(big)


def raster(polys, step, fill=1, lines=()):
    im = Image.new("L", (round((X1 - X0) / step), round((Z1 - Z0) / step)), 0)
    d = ImageDraw.Draw(im)
    T = lambda c: [((x - X0) / step, (z - Z0) / step) for x, z in np.asarray(c)[:, :2]]
    for p in polys:
        d.polygon(T(p.exterior.coords), fill=fill)
        for h in p.interiors: d.polygon(T(h.coords), fill=0)
    return np.asarray(im).astype(bool)


# ---------- relief ----------
z = 14
xs, zs = np.arange(X0, X1 + 1, CELL), np.arange(Z0, Z1 + 1, CELL)
gx, gz = np.meshgrid(xs, zs)
lon, lat = LON0 + gx / KX, LAT0 - gz / KZ
px = (lon + 180) / 360 * 2 ** z * 256
py = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * 2 ** z * 256
tx0, ty0 = int(px.min() // 256), int(py.min() // 256)
tx1, ty1 = int(px.max() // 256), int(py.max() // 256)
M = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
for i in range(tx0, tx1 + 1):
    for j in range(ty0, ty1 + 1):
        a = np.asarray(Image.open(f"{SRC}/relief_{z}_{i}_{j}.png").convert("RGB")).astype(np.float32)
        M[(j - ty0) * 256:(j - ty0 + 1) * 256, (i - tx0) * 256:(i - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
H = nd.map_coordinates(M, [py - ty0 * 256 - .5, px - tx0 * 256 - .5], order=1, mode="nearest")
raw = H.copy()
# Le relief source contient des bosses de bâtiments : ouverture morphologique puis lissage, plus fort en plaine.
op = nd.gaussian_filter(nd.grey_opening(nd.gaussian_filter(H, 2), size=(13, 13)), 5)
steep = np.clip((nd.gaussian_filter(nd.maximum_filter(H, 25) - nd.minimum_filter(H, 25), 6) - 14) / 25, 0, 1)
H = op * (1 - steep) + nd.gaussian_filter(H, 2.2) * steep
IGN = os.path.exists(f"{SRC}/ign_relief.npz")
if IGN:   # terrain nu de l'IGN : précis au mètre, aucun nettoyage à faire
    t_ = np.load(f"{SRC}/ign_relief.npz"); g_, (w_, s_, e_, n_) = t_["h"], t_["box"]
    H = nd.map_coordinates(nd.gaussian_filter(g_, .8), [(n_ - lat) / (n_ - s_) * g_.shape[0] - .5, (lon - w_) / (e_ - w_) * g_.shape[1] - .5], order=1, mode="nearest"); raw = H.copy()
wm = nd.zoom(raster(big, 4).astype(np.float32), 1, order=0)
wmask = nd.map_coordinates(wm, [(gz - Z0) / 4, (gx - X0) / 4], order=1, mode="nearest") > .3
print("altitude dans l'eau", np.percentile(raw[wmask], [2, 25, 50, 75, 98]).round(1), "ville", H.min(), H.max())
# Surface « rives » : continue par-dessus l'eau (les quais et les ponts s'appuient dessus).
wide = nd.binary_dilation(wmask, iterations=1 if IGN else 2)
idx = nd.distance_transform_edt(wide, return_distances=False, return_indices=True)
B = np.where(wide, H[idx[0], idx[1]], H)
sm = B.copy()
for _ in range(60): sm = np.where(wide, nd.uniform_filter(sm, 5), B)
B = sm
EAU = CFG["eau"]
near = nd.gaussian_filter(nd.binary_dilation(wmask, iterations=5).astype(np.float32), 4)
B = np.maximum(B, EAU + 1.2 + (0 if IGN else 4.0) * np.clip(near * 1.6, 0, 1))
HG = B - EAU
Hq = np.clip(np.round(HG * 20), 0, 65535).astype(np.uint16)
HG = Hq / 20


def ground(p):
    p = np.atleast_2d(p)
    return nd.map_coordinates(HG, [(p[:, 1] - Z0) / CELL, (p[:, 0] - X0) / CELL], order=1, mode="nearest")


# ---------- bâtiments ----------
br, bg = load("building"); pr, pg = load("building_part")
ptree = shapely.STRtree(pg)
rows = []
special = {}
for x, g in zip(br, bg):
    n = name(x)
    if x["is_underground"] or x["class"] in ("roof", "carport") or (x["level"] or 0) < 0: continue
    n = next((k for k, (lo, la, ray) in CFG.get("remplacesZone", {}).items() if g.centroid.distance(Point(to_xz([lo, la]))) < ray), n)
    if n in CFG["remplaces"] or n in CFG.get("remplacesZone", {}):
        c = g.centroid; special.setdefault(n, []).append({"x": round(c.x, 1), "z": round(c.y, 1), "sol": round(float(ground([c.x, c.y])[0]), 1), "contour": [[round(a, 1), round(b, 1)] for a, b in g.exterior.coords][:-1] if g.geom_type == "Polygon" else None, "aire": round(g.area)})
        continue
    items = [(x, g, None)]
    if x["has_parts"]:
        ps = [i for i in ptree.query(g) if pg[i].area > 2 and pg[i].intersection(g).area > .8 * pg[i].area]
        ok = [i for i in ps if pr[i]["height"] or pr[i]["num_floors"]]
        if ok and sum(pg[i].area for i in ok) > .55 * g.area:
            items = [(pr[i], pg[i], x) for i in ok]
    for a, q, parent in items: rows.append((a, q, parent))

polys = []
for a, g, parent in rows:
    for p in getattr(g, "geoms", [g]):
        if p.geom_type != "Polygon" or not BOX.contains(p): continue
        p = shapely.set_precision(p.simplify(.15), 1 / Q)
        for q in getattr(p, "geoms", [p]):
            if q.geom_type != "Polygon" or q.area < 9: continue
            q = Polygon(q.exterior, [h for h in q.interiors if Polygon(h).area > 6])
            polys.append((a, shapely.geometry.polygon.orient(q, 1), parent))
print("bâtiments", len(polys))
G = np.array([p for _, p, _ in polys], dtype=object); tree = shapely.STRtree(G)
C = np.array([[p.centroid.x, p.centroid.y] for p in G]); A = shapely.area(G)

fl = np.array([a["num_floors"] or 0 for a, _, _ in polys], float)
cls = [(a.get("class") or (b or {}).get("class") or "") for a, _, b in polys]
sub = [(a.get("subtype") or (b or {}).get("subtype") or "") for a, _, b in polys]
par = [b for _, _, b in polys]
quart = [(Polygon(to_xz(q["poly"])), q["style"]) for q in CFG["quartiers"] if "poly" in q]
centres = [q for q in CFG["quartiers"] if "centre" in q]; kq = cKDTree(to_xz([q["centre"] for q in centres])) if centres else None   # ailleurs : le centre le plus proche
qstyle = [next((s for p, s in quart if p.contains(Point(c))), centres[kq.query(c)[1]].get("style") if centres else None) for c in C]
SMALL = {"garage", "garages", "service", "shed", "hut", "kiosk", "toilets", "greenhouse", "allotment_house", "guardhouse", "storage_tank", "transportation"}

# Étages inconnus : médiane des voisins connus de taille comparable (estimation assumée).
hign, eign, toitign = np.zeros(len(polys)), np.zeros(len(polys)), [None] * len(polys)
if os.path.exists(f"{SRC}/ign_batiments.json"):   # hauteurs mesurées (à la gouttière) et étages de la BD TOPO
    ib = json.load(open(f"{SRC}/ign_batiments.json"))
    ig_ = shapely.force_2d(np.array([shapely.geometry.shape(x[4]) for x in ib], dtype=object)); ig_ = shapely.transform(ig_, to_xz)
    q_ = shapely.STRtree(ig_).query(shapely.point_on_surface(G), predicate="within")
    for i, j in q_.T:
        if (ib[j][0] or 0) > hign[i]: hign[i], eign[i], toitign[i] = ib[j][0], ib[j][1] or 0, ib[j][3]
    print("hauteurs IGN", int((hign > 0).sum()), "sur", len(polys))
known = np.where((fl > 0) & (A > 70))[0]; kt = cKDTree(C[known])
dist, nb = kt.query(C, k=12)
est = fl.copy(); known_h = 0
voisin = np.zeros(len(polys), bool); _p = tree.query(G, predicate="dwithin", distance=.5); voisin[_p[0][_p[0] != _p[1]]] = True
for i in range(len(polys)):
    if fl[i]: known_h += 1; continue
    if hign[i] >= 2 and not bigU.contains(Point(C[i])): est[i] = eign[i] or max(1, round((hign[i] - .8) / 3.25)); continue
    if bigU.contains(Point(C[i])): est[i] = 1; cls[i] = "boat"; continue   # péniches
    if cls[i] in SMALL or A[i] < 45: est[i] = 1; continue
    if not voisin[i] and A[i] < 180: est[i] = 1 if A[i] < 90 else 2; continue   # petit bâtiment isolé : kiosque, pavillon
    k = known[nb[i]]; w = np.exp(-dist[i] / 60) / (1 + np.abs(np.log(A[k] / A[i])))
    v = fl[k]; o = np.argsort(v); cs = np.cumsum(w[o]); m = v[o][np.searchsorted(cs, cs[-1] / 2)]
    if A[i] < 110 and m > 3: m = max(2, m - 1 - round(rnd(polys[i][0]["id"])))
    if cls[i] in ("house", "detached", "semidetached_house"): m = min(m, 2)
    if sub[i] in ("industrial", "agricultural"): m = min(m, 2)
    if sub[i] in ("education", "medical", "civic"): m = min(m, 5)
    est[i] = max(1, min(m, 12))

# Arêtes mitoyennes
top0 = np.zeros(len(polys))
FH = {"vieux": 3.2, "presquile": 3.55, "canut": 3.7, "moderne": 2.9, "bureau": 3.5, "industrie": 4.6, "monument": 4.5, "maison": 2.9}
recs = []
for i, (a, p, b) in enumerate(polys):
    nm = name(a) or name(b or {"names": None})
    c, s, f = cls[i], sub[i], est[i]
    q = qstyle[i]
    if c == "boat": st = "industrie"
    elif s == "religious" or c in ("church", "cathedral", "chapel") or nm in ("Palais Saint-Pierre", "Palais de Justice Historique de Lyon", "Grand Hôtel-Dieu"): st = "monument"
    elif c in ("house", "detached", "semidetached_house", "terrace") and f <= 3: st = "maison"
    elif s == "industrial" or c in ("garages", "garage", "warehouse", "hangar", "parking", "retail", "supermarket", "service", "shed", "train_station"): st = "industrie"
    elif c in ("office",) or (s == "commercial" and A[i] > 700) or "Tour" in nm and f > 20: st = "bureau"
    elif q in ("vieux", "presquile", "canut") and f <= 7 and A[i] < 2500: st = q
    elif f >= 8 or A[i] > 1500 or q == "moderne": st = "moderne"
    elif q == "maison": st = "maison" if f <= 3 else "presquile"
    else: st = "maison" if f <= 2 and A[i] < 260 else ("presquile" if rnd(a["id"], 1) < .55 else "moderne")
    h = a["height"] or CFG["hauteurs"].get(nm)
    if not h and hign[i] >= 2 and c != "boat" and not (b and fl[i]): h = hign[i]
    if not h or (h < 4 and f > 1): h = f * FH[st] + (1.0 if st in ("presquile", "vieux", "canut") else .3)
    mh = a["min_height"] or 0
    rs = a["roof_shape"] or (b or {}).get("roof_shape")
    flat = rs == "flat" if rs else (st in ("bureau", "industrie", "moderne") or A[i] > 1800 and st != "monument" or f >= 8 or A[i] < 30)
    if not rs and toitign[i] and st != "monument": flat = toitign[i][0] == "4" or (flat and toitign[i][0] != "1")
    if h > 45: flat = True
    pts = ground(np.asarray(p.exterior.coords))
    base, low = float(np.median(pts)), float(pts.min())
    recs.append(dict(st=st, h=float(h), mh=float(mh), flat=flat, base=base, low=low, rs=rs, nm=nm, f=max(1, round((h - mh) / FH[st])) if not fl[i] or not 2.4 < (h - mh) / fl[i] < 5.5 else int(fl[i])))
    top0[i] = base + h

edges = []
for i, p in enumerate(G):
    fl_ = []
    for ring in (p.exterior, *p.interiors):
        c = np.asarray(ring.coords)
        for u, v in zip(c[:-1], c[1:]):
            d = v - u; L = np.hypot(*d); n = np.array([d[1], -d[0]]) / max(L, 1e-6) * .35
            fl_.append((u + d * .12 + n, u + d * .5 + n, u + d * .88 + n))
    edges.append(fl_)
allp = np.array([q for e in edges for t in e for q in t])
hit = tree.query(shapely.points(allp), predicate="within")
cover = [[] for _ in range(len(allp))]
own = np.repeat(np.arange(len(G)), [3 * len(e) for e in edges])
for a_, b_ in hit.T:
    if own[a_] != b_: cover[a_].append(b_)
flags, k = [], 0
for i, e in enumerate(edges):
    o = []
    for _ in e:
        cs = cover[k:k + 3]; k += 3
        n_ = sum(bool(c) for c in cs)
        if n_ < 2: o.append(0); continue
        hid = n_ == 3 and all(any(top0[j] >= top0[i] + (0 if recs[j]["flat"] else -.2) and recs[j]["mh"] == 0 for j in c) for c in cs)
        # un voisin nettement plus bas ne rend pas le mur aveugle : il garde ses fenêtres
        haut_ = max(top0[j] - recs[i]["base"] for c in cs for j in c)
        o.append(2 if hid else 1 if haut_ > .6 * recs[i]["h"] else 0)
    flags.append(o)
print("arêtes", sum(map(len, flags)), "mitoyennes", sum(f == 1 for o in flags for f in o), "cachées", sum(f == 2 for o in flags for f in o))

# Toits en pente
jobs, jid = [], []
for i, p in enumerate(G):
    if recs[i]["flat"]: continue
    rings = [np.asarray(r.coords)[:-1].tolist() for r in (p.exterior, *p.interiors)]
    g_ = [f > 0 for f in flags[i]]
    if recs[i]["rs"] == "gabled" and not any(g_) and len(rings[0]) == 4:
        L = [np.hypot(*(np.subtract(rings[0][j], rings[0][(j + 1) % 4]))) for j in range(4)]
        sh = 0 if L[0] < L[1] else 1; g_ = [j % 2 == sh for j in range(4)]
    jobs.append({"rings": rings, "gable": g_}); jid.append(i)
with tempfile.TemporaryDirectory() as t:
    json.dump(jobs, open(f"{t}/a.json", "w"))
    subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "toits.mjs"), f"{t}/a.json", f"{t}/b.json"], check=True)
    roofs = dict(zip(jid, json.load(open(f"{t}/b.json"))))

PITCH = {"vieux": .5, "presquile": .45, "canut": .42, "maison": .55, "monument": .75}


def tri(p):
    v = np.concatenate([np.asarray(r.coords)[:-1] for r in (p.exterior, *p.interiors)])
    ends = np.cumsum([len(r.coords) - 1 for r in (p.exterior, *p.interiors)]).astype(np.uint32)
    return v, earcut.triangulate_float64(v, ends).reshape(-1, 3)


FACADE = {  # teintes relevées dans l'esprit du nuancier lyonnais : ocres, roses, beiges, gris pierre
    "vieux": ["#d9a066", "#c98a5a", "#d8b07c", "#c97f62", "#e0c08e", "#cf9a78", "#b98062", "#e3cda4", "#c9a37a"],
    "presquile": ["#ddd0b4", "#d6c6a6", "#cfc3ad", "#e2d6bd", "#d9c3a0", "#c9bda8", "#d8c9b6", "#e0cfae", "#ccb898"],
    "canut": ["#d9c7a3", "#cdbb9a", "#d8b78e", "#cfa988", "#dccfb5", "#c8b79c", "#d6a98a"],
    "moderne": ["#d8d5cd", "#c9c5bb", "#e2dfd8", "#bfb8ab", "#d5c8b2", "#c4c8c9", "#d9c0a4"],
    "bureau": ["#9fb0ba", "#8a9ba6", "#aab4b8", "#7f8f98", "#b5bcbd"],
    "industrie": ["#b9b6ae", "#a7a39a", "#c6bfb0", "#9c9a94", "#b08f7a"],
    "monument": ["#d9cfb9", "#cfc4ac", "#ded5c2"],
    "maison": ["#e0cda8", "#d9b98c", "#e6dcc8", "#d6c2a2", "#cfa27e"],
}
TILE = ["#b5633f", "#a8583a", "#bd7049", "#9d5439", "#b06a4c", "#a7624a", "#c07a55"]
FLATC = ["#8d8b86", "#9c9992", "#7d7c79", "#a5a097", "#86827a"]
hexc = lambda s: [int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16)]
order = sorted(range(len(G)), key=lambda i: (int((C[i][1] - Z0) // 256), int((C[i][0] - X0) // 256)))
head, ringn, xz, eflag, rv, rt, nroof = [], [], [], [], [], [], 0
tiles = np.zeros(NX * NZ + 1, np.uint32); labels = []
clean = lambda c: c if isinstance(c, str) and len(c) == 7 and c[0] == "#" and c not in ("#000000", "#FFFFFF", "#ffffff") else None
for i in order:
    a, p, b = polys[i]; r = recs[i]; rid = a["id"]
    t = int((C[i][1] - Z0) // 256) * NX + int((C[i][0] - X0) // 256); tiles[t + 1] += 1
    rings = [p.exterior, *p.interiors]
    ro = roofs.get(i); flat = ro is None
    if flat:
        v, tr = tri(p); vv = np.column_stack([v, np.zeros(len(v))])
    else:
        vv = np.array(ro["v"]); m = PITCH.get(r["st"], .45); hh = vv[:, 2] * m
        mx = 4.2 if r["st"] != "monument" else 9
        vv[:, 2] = np.where(hh > mx, mx + (hh - mx) * .25, hh)
        tr = []
        for f in ro["f"]:
            q = vv[f][:, :2]
            t3 = earcut.triangulate_float64(q, np.array([len(q)], np.uint32)).reshape(-1, 3)
            tr += [[f[x] for x in y] for y in t3]
        tr = np.array(tr).reshape(-1, 3); nroof += 1
        d1, d2 = vv[tr[:, 1], :2] - vv[tr[:, 0], :2], vv[tr[:, 2], :2] - vv[tr[:, 0], :2]
    # orientation : normale vers le haut (x,z avec z au sud)
    P = vv[:, :2]; cr = (P[tr[:, 1], 0] - P[tr[:, 0], 0]) * (P[tr[:, 2], 1] - P[tr[:, 0], 1]) - (P[tr[:, 1], 1] - P[tr[:, 0], 1]) * (P[tr[:, 2], 0] - P[tr[:, 0], 0])
    tr = np.where((cr > 0)[:, None], tr[:, [0, 2, 1]], tr)
    fc = clean(a["facade_color"]) or FACADE[r["st"]][int(rnd(rid, 2) * len(FACADE[r["st"]]))]
    rc = clean(a["roof_color"]) or (FLATC if flat else TILE)[int(rnd(rid, 3) * (5 if flat else 7))]
    head.append(struct.pack("<hhHHHHBBBBBBBBBBHH", int(round(C[i][0] * 1)), int(round(C[i][1] * 1)), round(r["base"] * 20), round(max(0, r["low"] - .5) * 20),
        round(r["h"] * 20), round(r["mh"] * 20), STYLES.index(r["st"]), min(255, r["f"]), 1 if flat else 0, int(rnd(rid, 4) * 255), *hexc(fc), *hexc(rc), len(rings) + (len(vv) << 4) if len(vv) < 4096 else 0, len(tr)))
    assert len(vv) < 4096
    for g in rings:
        c = np.round(np.asarray(g.coords)[:-1] * Q).astype(np.int32); ringn.append(len(c)); xz.append(c)
    eflag += flags[i]
    rv.append(np.column_stack([np.round(vv[:, :2] * Q), np.round(vv[:, 2] * 20)]).astype(np.int32)); rt.append(tr.astype(np.uint16))
    if r["nm"] and A[i] > 150: labels.append([r["nm"], round(C[i][0]), round(C[i][1]), round(top0[i], 1)])


def delta(l):
    a = np.concatenate(l); d = np.diff(a, axis=0, prepend=a[:1] * 0)
    d[0] = a[0]  # les coordonnées tiennent sur 16 bits : le débordement du delta s'annule à la lecture
    assert np.abs(a).max() < 32768
    return (d & 0xffff).astype(np.uint16).view(np.int16).T.copy()


out["bat"] = np.frombuffer(b"".join(head), np.uint8)
out["anneaux"] = np.array(ringn, np.uint16); out["contours"] = delta(xz); out["aretes"] = np.array(eflag, np.uint8)
out["toitS"] = delta(rv); out["toitT"] = np.concatenate(rt)
out["tuiles"] = np.cumsum(tiles).astype(np.uint32)
print("toits en pente", nroof, "sommets", sum(map(len, xz)), sum(map(len, rv)), "triangles toit", sum(map(len, rt)), "étages OSM", known_h)

# ---------- rues ----------
sr, sg = load("segment")
WIDTH = {"motorway": 16, "trunk": 13, "primary": 11, "secondary": 9.5, "tertiary": 8, "unclassified": 6.5, "residential": 7.2, "living_street": 5.5, "service": 3.8, "unknown": 5}
road, pave, marks, rails, traffic, bridges = [], [], [], [], [], []


def flagged(x, key, rail=False):
    out_ = []
    for f in x["rail_flags" if rail else "road_flags"] or []:
        if key in f["values"]: out_.append(f["between"] or [0, 1])
    return out_


def cut(g, spans):
    keep, a = [], 0
    for s_, e_ in sorted(spans):
        if s_ > a: keep.append((a, s_))
        a = max(a, e_)
    if a < 1: keep.append((a, 1))
    return [shapely.ops.substring(g, s_, e_, normalized=True) for s_, e_ in keep if e_ - s_ > 1e-4]


import shapely.ops
for x, g in zip(sr, sg):
    if g.geom_type != "LineString" or not g.intersects(BOX): continue
    if x["subtype"] == "rail":
        if x["class"] not in ("standard_gauge", "tram", "narrow_gauge", "funicular"): continue
        for q in cut(g, flagged(x, "is_tunnel", True)):
            rails.append((0 if x["class"] != "tram" else 1, q))
            if x["class"] != "tram":
                for b_ in flagged(x, "is_bridge", True): bridges.append(shapely.ops.substring(g, *b_, normalized=True).buffer(2.6, cap_style="flat"))
        continue
    if x["subtype"] != "road": continue
    c = x["class"]
    wd = next((w["value"] for w in x["width_rules"] or []), None)
    for q in cut(g, flagged(x, "is_tunnel") + flagged(x, "is_indoor")):
        if c in WIDTH:
            w = max(WIDTH[c], wd or 0); road.append(q.buffer(w / 2, cap_style="round"))
            if c in ("primary", "secondary", "tertiary", "trunk"): marks.append((w, q))
            if c in ("primary", "secondary", "tertiary", "residential", "trunk") and q.length > 12: traffic.append((w, q))
        elif c == "pedestrian": pave.append(q.buffer(max(6, wd or 0) / 2))
    for b_ in flagged(x, "is_bridge"):
        w = WIDTH.get(c, 3) + (5 if c in ("primary", "secondary", "tertiary") else 1)
        bridges.append(shapely.ops.substring(g, *b_, normalized=True).buffer(w / 2, cap_style="flat"))

lr, lg = load("land_use"); nr, ng = load("land"); ir, ig = load("infrastructure")
green, sand = [], []
for x, g in list(zip(lr, lg)) + list(zip(nr, ng)):
    for p in getattr(g, "geoms", [g]):
        if p.geom_type != "Polygon": continue
        c = x["class"]
        if c in ("grass", "garden", "flowerbed", "park", "dog_park", "pitch", "allotments", "cemetery", "meadow", "wood", "forest", "scrub", "grassland", "orchard", "vineyard", "farmland", "shrubbery", "nature_reserve", "greenfield") and p.area < 1.5e6: green.append(p)
        elif c in ("pedestrian", "plaza"): pave.append(p)
for x, g in zip(ir, ig):
    if x["class"] == "bridge":
        for p in getattr(g, "geoms", [g]):
            if p.geom_type == "Polygon": bridges.append(p)

# Ponts : seulement ce qui franchit l'eau
br_ = [p for p in getattr(shapely.unary_union([shapely.make_valid(b_) for b_ in bridges]), "geoms", []) if p.geom_type == "Polygon" and p.intersection(bigU).area > 60]
pont = []
for p in br_:
    p = shapely.set_precision(p.simplify(.3), 1 / Q).intersection(BOX)
    for q in getattr(p, "geoms", [p]):
        if q.geom_type == "Polygon" and q.area > 60: pont.append(q)
pontU = shapely.unary_union(pont)
print("ponts", len(pont), [round(p.area) for p in pont][:40])


def sdf(mask):
    d = nd.distance_transform_edt(mask) - nd.distance_transform_edt(~mask)
    d = d - np.sign(d) * .5
    h, w = d.shape; d = d.reshape(h // 2, 2, w // 2, 2).mean((1, 3)) * (SDFM / 2)
    return np.clip(np.round(128 + d * 10), 0, 255).astype(np.uint8)


_f = SDFM / 2   # masques deux fois plus fins que la carte
wm1 = raster([p for _, p in water], _f); rd = raster(road, _f); gr = raster(green, _f) & ~rd; pv = raster(pave, _f) & ~rd & ~gr
S4 = np.stack([sdf(rd), sdf(gr), sdf(pv), sdf(wm1)])
sd = S4.astype(np.int16); sd[:, :, 1:] -= S4[:, :, :-1].astype(np.int16)
out["sol"] = (sd & 255).astype(np.uint8)
hd = Hq.astype(np.int32); hd[:, 1:] -= Hq[:, :-1].astype(np.int32); out["relief"] = hd.astype(np.int16)


def lines(ls, tol=.2):
    n, c, a = [], [], []
    for w, g in ls:
        g = g.intersection(BOX)
        for q in getattr(g, "geoms", [g]):
            if q.geom_type != "LineString" or q.length < 4: continue
            k = np.round(np.asarray(q.simplify(tol).coords)[:, :2] * Q).astype(np.int32); n.append(len(k)); c.append(k); a.append(round(w * 10))
    return np.array(n, np.uint16), delta(c), np.array(a, np.uint8)


out["marqN"], out["marqP"], out["marqL"] = lines(marks)
out["trafN"], out["trafP"], out["trafL"] = lines(traffic, .4)
out["railN"], out["railP"], out["railT"] = lines([(t_ / 10, g) for t_, g in rails])

# Berges et ponts (contours)
wl = []
for x, p in water:
    lvl = 0.0
    n_ = name(x)
    if n_ in CFG["eaux"]: lvl = CFG["eaux"][n_] - EAU
    elif x["class"] not in ("river",) and p.area < 8000 and not p.buffer(5).intersects(bigU if p not in big else Point(1e9, 0)): lvl = max(0, float(ground(np.asarray(p.exterior.coords)).min()) - .6)
    lv = round(lvl * 20)
    for g in (p.exterior, *p.interiors): wl.append((lv, g))
lvl_ = np.array([l for l, _ in wl], np.uint16)
a_, b_, _ = lines([(0, LineString(g.coords)) for _, g in wl], .5)
if len(a_) != len(lvl_):  # certains anneaux coupés : on refait en gardant le niveau
    a_, b2, lv2 = [], [], []
    for l, g in wl:
        k = np.round(np.asarray(LineString(g.coords).simplify(.5).coords) * Q).astype(np.int32)
        if len(k) > 3: a_.append(len(k)); b2.append(k); lv2.append(l)
    a_, b_, lvl_ = np.array(a_, np.uint16), delta(b2), np.array(lv2, np.uint16)
out["eauN"], out["eauP"], out["eauY"] = a_, b_, lvl_
pn, pc = [], []
ps_, pt_ = [], []
for p in pont:  # tablier découpé en mailles de 16 m pour suivre la pente
    for g in (p.exterior, *p.interiors):
        d = LineString(g.coords).segmentize(10); k = np.round(np.asarray(d.coords) * Q).astype(np.int32); pn.append(len(k)); pc.append(k)
    x0, z0, x1, z1 = p.bounds
    for ax in np.arange(math.floor(x0 / 16) * 16, x1, 16):
        for az in np.arange(math.floor(z0 / 16) * 16, z1, 16):
            q = shapely.box(ax, az, ax + 16, az + 16).intersection(p)
            for r_ in getattr(q, "geoms", [q]):
                if r_.geom_type != "Polygon" or r_.area < .05: continue
                r_ = shapely.geometry.polygon.orient(r_, 1); v, t_ = tri(r_)
                for y in t_:
                    q3 = v[y]; cr = (q3[1, 0] - q3[0, 0]) * (q3[2, 1] - q3[0, 1]) - (q3[1, 1] - q3[0, 1]) * (q3[2, 0] - q3[0, 0])
                    ps_.append(np.round((q3 if cr < 0 else q3[[0, 2, 1]]) * Q).astype(np.int32))
out["pontN"], out["pontP"] = np.array(pn, np.uint16), delta(pc)
out["pontT"] = delta(ps_)

# ---------- arbres, lampadaires, passages piétons ----------
bu = shapely.STRtree(G)


def pts(gs, clear=.4):
    P = np.array([[g.x, g.y] for g in gs if g.geom_type == "Point" and BOX.contains(g)])
    bad = set(bu.query(shapely.points(P), predicate="dwithin", distance=clear)[0].tolist())
    iy, ix = ((P[:, 1] - Z0) / 1).astype(int), ((P[:, 0] - X0) / 1).astype(int)
    ok = ~wm1[np.clip(iy, 0, wm1.shape[0] - 1), np.clip(ix, 0, wm1.shape[1] - 1)]
    return P[[i for i in range(len(P)) if i not in bad and ok[i]]]


def spts(P):
    P = P[np.lexsort((P[:, 0] // 32, P[:, 1] // 32))]
    return delta([np.round(P * Q).astype(np.int32)])


tr_ = [g for x, g in zip(nr, ng) if x["class"] == "tree"]
rng = np.random.default_rng(1); gen = []
for x, g in zip(nr, ng):
    if x["class"] == "tree_row" and g.geom_type == "LineString": gen += [g.interpolate(d) for d in np.arange(4, g.length, 8)]
    if x["class"] in ("wood", "forest", "scrub") and "Polygon" in g.geom_type:  # bois : arbres semés, positions inventées
        g = g.intersection(BOX); x0, z0, x1, z1 = g.bounds if not g.is_empty else (0, 0, 0, 0); n_ = int((x1 - x0) * (z1 - z0) / 70)
        cand = shapely.points(np.column_stack([rng.uniform(x0, x1, n_), rng.uniform(z0, z1, n_)])); gen += list(cand[shapely.contains(g, cand)])
kt = cKDTree(np.array([[g.x, g.y] for g in tr_])); gen = [g for g in gen if kt.query([g.x, g.y])[0] > 4]
out["arbres"] = spts(pts(tr_ + gen, 1.2))
out["lampes"] = spts(pts([g for x, g in zip(ir, ig) if x["class"] == "street_lamp"]))
mt = shapely.STRtree([g for _, g in marks]); cw = []
for x, g in zip(ir, ig):
    if x["class"] != "crossing" or g.geom_type != "Point" or not BOX.contains(g): continue
    j = mt.nearest(g); w, l = marks[j]
    if l.distance(g) > 2: continue
    s_ = l.project(g); a1, a2 = l.interpolate(max(0, s_ - 2)), l.interpolate(min(l.length, s_ + 2))
    cw.append([g.x * Q, g.y * Q, math.degrees(math.atan2(a2.y - a1.y, a2.x - a1.x)) * 10, w * 10])
cw = np.array(cw); cw = cw[np.lexsort((cw[:, 0] // 256, cw[:, 1] // 256))]
out["passages"] = delta([np.round(cw).astype(np.int32)])
print("arbres", len(tr_), "+", len(gen), "passages", len(cw), "lampes", out["lampes"].shape)

# ---------- écriture ----------
meta = {"x0": X0, "z0": Z0, "nx": NX, "nz": NZ, "tuile": 256, "pas": CELL, "solPas": SDFM, "q": Q, "styles": STYLES, "eau": EAU,
        "nbBat": len(G), "noms": labels, "remplaces": special, "tableaux": {}, "source": "Overture Maps 2026-12-16 / © contributeurs OpenStreetMap (ODbL) ; relief et hauteurs IGN" if IGN else "© contributeurs OpenStreetMap (ODbL), Overture Maps ; relief Terrain Tiles"}
blob = b""
for k_, v in out.items():
    v = np.ascontiguousarray(v); blob += b"\0" * (-len(blob) % 4)
    meta["tableaux"][k_] = [v.dtype.name, len(blob), int(v.size), list(v.shape)]; blob += v.tobytes()
h = json.dumps(meta, ensure_ascii=False, separators=(",", ":")).encode(); h += b" " * (-(len(h) + 4) % 4)
data = gzip.compress(struct.pack("<I", len(h)) + h + blob, 9, mtime=0)
open(f"{DST}/ville.bin", "wb").write(data)
print("ville.bin", len(data) / 1e6, "Mo (brut", len(blob) / 1e6, ")")
for k_, v in out.items(): print("  ", k_, v.shape, round(len(gzip.compress(np.ascontiguousarray(v).tobytes(), 6)) / 1e3), "ko")
if os.environ.get("APERCU"):
    Image.fromarray(np.stack([S4[0], S4[1], S4[3]], -1)).save(os.environ["APERCU"] + "/sol.png")
    Image.fromarray(np.clip(HG * 1.8, 0, 255).astype(np.uint8)).save(os.environ["APERCU"] + "/relief.png")
