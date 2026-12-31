"""Station Groningen Europapark: het verdiepte plein en de sporen, uit AHN en BGT. Schrijft landmarks/europapark/station-data.ts.

De hoogtekaart van het spel begint pas net boven het ijs en kent geen tunnels. Het plein aan beide kanten van het station ligt lager
(tot -1,8 m NAP) en loopt onder het spoor door. Daarom krijgt dit stuk zijn eigen hoogten, op het grondraster van het spel (4 m).
"""
import io, json
from pathlib import Path
import numpy as np, requests
from PIL import Image
from scipy.ndimage import distance_transform_edt, label
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, unary_union

ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'data/out'; OX, OY = 233500, 581800; CEL = 4
S = requests.Session(); S.headers['User-Agent'] = 'open-data-fetch/1.0'
read = lambda n: json.loads((OUT / f'{n}.json').read_text())
# Stelsel van het station: s langs het spoor (naar het zuidoosten), n dwars erop (naar de Helperzoom).
A, U = np.array([1548, 1330]), np.array([.79005, .61304]); N = np.array([-U[1], U[0]])
sn = lambda x, z: ((x - A[0]) * U[0] + (z - A[1]) * U[1], (x - A[0]) * N[0] + (z - A[1]) * N[1])
west = lambda n: 33.5 + (n + 2.5) * .131                                   # tunnelwanden: ze staan iets schuin op het spoor
oost = lambda n: 49.1 + (n + 2.5) * .062

def spoor():
    url = ('https://api.pdok.nl/lv/bgt/ogc/v1/collections/spoor/items?f=json&limit=1000&bbox=234050,579950,235700,581200'
           '&bbox-crs=http://www.opengis.net/def/crs/EPSG/0/28992&crs=http://www.opengis.net/def/crs/EPSG/0/28992'); f = []
    while url:
        d = S.get(url, timeout=90).json(); f += d['features']; url = next((l['href'] for l in d['links'] if l['rel'] == 'next'), None)
    lijn = [LineString([(p[0] - OX, OY - p[1]) for p in g['geometry']['coordinates']]) for g in f if not g['properties'].get('eind_registratie')]
    m = linemerge(unary_union(lijn)); return [l for l in getattr(m, 'geoms', [m]) if l.length > 15]

def ahn(x0, x1, z0, z1):
    r = S.get('https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&coverageId=dtm_05m&format=image/tiff'
              f'&subset=x({OX + x0},{OX + x1})&subset=y({OY - z1},{OY - z0})', timeout=180); r.raise_for_status()
    a = np.array(Image.open(io.BytesIO(r.content))); return np.where(np.abs(a) > 500, np.nan, a)

def main():
    b, water = read('manifest')['bounds'], unary_union([Polygon(w['outer'], w['holes']).buffer(0) for w in read('water')])
    x0, z0 = b['minX'] + CEL * round((1400 - b['minX']) / CEL), b['minZ'] + CEL * round((1160 - b['minZ']) / CEL); nx, nz = 72, 76
    a = ahn(x0 - 8, x0 + nx * CEL + 8, z0 - 8, z0 + nz * CEL + 8)
    gat = np.isnan(a); i = distance_transform_edt(gat, return_distances=False, return_indices=True); vol = a[tuple(i)]
    X, Z = x0 + np.arange(nx) * CEL, z0 + np.arange(nz) * CEL
    h = np.array([[np.median(vol[int((z - z0 + 8) * 2) - 1:int((z - z0 + 8) * 2) + 2, int((x - x0 + 8) * 2) - 1:int((x - x0 + 8) * 2) + 2]) for x in X] for z in Z])
    laag = h < 1.3
    for j, z in enumerate(Z):
        for k, x in enumerate(X):
            if water.distance(Point(x, z)) < 9: laag[j, k] = False
    s, n = sn(*np.meshgrid(X, Z))
    # Alleen het plein zelf, dus wat aan de tunnel vastzit.
    tunnel = (s > west(n) - 5.8) & (s < oost(n) + 5.8) & (n > -27) & (n < 24); deel, _ = label(laag | tunnel); plein = np.isin(deel, np.unique(deel[tunnel & (deel > 0)]))
    out = np.full(h.shape, np.nan); out[plein] = h[plein]
    perron = (s > -200) & (s < 141) & (n > -17) & (n < 15.6); luifel = (s > -7) & (s < 33) & (n > 12) & (n < 23.5) | (s > 49) & (s < 90) & (n > -25) & (n < -13)
    out[(perron | luifel) & ~(tunnel & plein)] = 2.3; out[tunnel & plein] = np.minimum(out[tunnel & plein], -1.95)
    # Onder het spoor ligt de vloer van de tunnel in het model; ook onder de trappen blijft de grond weg.
    for t in ((21, 36, 17, 25), (47, 63, -27, -19), (21, 35, -5, 3.5)): out[(s > t[0]) & (s < t[1]) & (n > t[2]) & (n < t[3])] = -1.95
    buiten = tunnel & plein & ((n < -19) & (s < 47) | (n > 18) & (s > 37)); out[buiten] = -1.82
    pl = plein & ~tunnel; out[pl] = np.maximum(out[pl], -1.85)
    # Onder het Sportcentrum loopt de grond gelijk op van de ene gevel naar de andere; het pand zelf kent maar één hoogte.
    cm = [None if np.isnan(v) else round(v * 100) for v in out.ravel()]

    t = read('terrain'); H = np.fromfile(OUT / 'terrain.bin', '<i2').reshape(t['nz'], t['nx']) / 100
    def grond(x, z):
        k, j = round((x - x0) / CEL), round((z - z0) / CEL)
        if 0 <= k < nx and 0 <= j < nz and -170 < sn(x, z)[0] < 141: return 2.5
        return float(np.median(H[max(0, int((z - t['z0']) / 2) - 1):int((z - t['z0']) / 2) + 3, max(0, int((x - t['x0']) / 2) - 1):int((x - t['x0']) / 2) + 3]))
    sporen = []
    for l in spoor():
        l = l.intersection(box(655, 600, 2085, 1735))
        for g in getattr(l, 'geoms', [l]):
            if g.geom_type != 'LineString' or g.length < 15: continue
            n_ = max(1, round(g.length / 20)); p = [g.interpolate(k / n_, normalized=True) for k in range(n_ + 1)]
            y = np.array([grond(q.x, q.y) for q in p]); y = np.array([y[max(0, k - 2):k + 3].mean() for k in range(len(y))])
            sporen.append([[round(q.x, 2), round(q.y, 2), round(v, 2)] for q, v in zip(p, y)])
    sporen.sort(key=lambda l: l[0])
    (ROOT / 'landmarks/europapark/station-data.ts').write_text(
        '// Gemaakt door data/scripts/station_europapark.py uit AHN en BGT (PDOK). Niet met de hand aanpassen.\n'
        '/** Hoogte van de grond in cm NAP op een raster van 4 m, rij voor rij; null = de gewone hoogtekaart. */\n'
        f'export const GROND = {{ x0: {x0}, z0: {z0}, cell: {CEL}, nx: {nx}, nz: {nz}, cm: {json.dumps(cm, separators=(",", ":"))} as (number | null)[] }};\n'
        '/** Hartlijnen van de sporen tussen de Hereweg en de Helperweg: [x, z, hoogte van de grond]. */\n'
        f'export const SPOREN: [number, number, number][][] = {json.dumps(sporen, separators=(",", ":"))};\n')
    print(x0, z0, len(sporen), sum(map(len, sporen)))
    for r in out[::2]: print(' '.join('  . ' if np.isnan(v) else f'{v:4.1f}' for v in r[::2]))
main()
