"""Haalt alle brondata op naar raw/. Bestaande bestanden worden overgeslagen."""
import json, gzip, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests, pyogrio
from pyproj import Transformer
RAW = Path(__file__).resolve().parents[2] / 'raw'
BB = (232400, 579600, 236300, 582900)          # RD, ruim om het spelgebied
S = requests.Session(); S.headers['User-Agent'] = 'open-data-fetch/1.0'

def save(path, data):
    """Eerst naast het doel schrijven: een afgebroken download telt dan niet als klaar."""
    t = path.with_name(path.name + '.deel'); t.write_bytes(data); t.replace(path)

def get(url, **kw):
    for i in range(5):
        try:
            r = S.get(url, timeout=180, **kw)
            if r.status_code < 500 and r.status_code != 429:
                r.raise_for_status(); return r
        except requests.ConnectionError: pass
        time.sleep(2 ** i)
    raise RuntimeError(url)

def ogc(base, coll, extra=''):
    out = RAW / f"{base.split('/')[-3]}_{coll}.json"
    if out.exists(): return
    crs = 'http://www.opengis.net/def/crs/EPSG/0/28992'
    url = f"{base}/collections/{coll}/items?f=json&limit=1000&bbox={','.join(map(str, BB))}&bbox-crs={crs}&crs={crs}{extra}"
    feats = []
    while url:
        d = get(url).json(); feats += d['features']
        url = next((l['href'] for l in d['links'] if l['rel'] == 'next'), None)
    save(out, json.dumps(feats).encode()); print(coll, len(feats), flush=True)

def ahn(k, i, j, x0, x1, y0, y1):
    p = RAW / f'{k}_{i}{j}.tif'
    if p.exists(): return
    r = get('https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage'
            f'&coverageId={k}_05m&format=image/tiff&subset=x({x0},{x1})&subset=y({y0},{y1})')
    assert 'tiff' in r.headers.get('content-type', ''), r.text[:300]
    save(p, r.content); print(p.name, len(r.content), flush=True)

def gemeente(name, layer):
    p = RAW / f'{name}.json'
    if p.exists(): return
    r = get('https://maps.groningen.nl/geoserver/geo-data/ows', params=dict(service='WFS', version='1.0.0', request='GetFeature',
        typeName='geo-data:' + layer, outputFormat='application/json', srsName='EPSG:28992',
        bbox=','.join(map(str, BB)) + ',EPSG:28992'))
    save(p, r.content); print(name, len(r.json()['features']), flush=True)

def tile(u):
    q = RAW / 'cj' / u.split('/')[-1]
    if not q.exists(): save(q, get(u).content); print(q.name, q.stat().st_size, flush=True)

def soft(base, c):
    try: ogc(base, c)
    except requests.HTTPError as e: print('overgeslagen', c, e, flush=True)

def main():
    (RAW / 'cj').mkdir(parents=True, exist_ok=True)
    bgt, bag = 'https://api.pdok.nl/lv/bgt/ogc/v1', 'https://api.pdok.nl/kadaster/bag/ogc/v2'
    jobs = [(soft, bgt, c) for c in ['waterdeel', 'ondersteunendwaterdeel', 'wegdeel', 'ondersteunendwegdeel', 'begroeidterreindeel',
              'onbegroeidterreindeel', 'overbruggingsdeel', 'kunstwerkdeel_vlak', 'kunstwerkdeel_lijn', 'pand',
              'overigbouwwerk', 'scheiding_vlak', 'scheiding_lijn', 'spoor', 'paal', 'mast', 'vegetatieobject_punt',
              'straatmeubilair', 'openbareruimtelabel', 'waterinrichtingselement_vlak', 'waterinrichtingselement_lijn',
              'ongeclassificeerdobject', 'tunneldeel']]
    jobs += [(ogc, 'https://api.pdok.nl/rws/nationaal-wegenbestand-wegen/ogc/v1', 'wegvakken')]
    jobs += [(soft, bag, c) for c in ['adres', 'verblijfsobject', 'pand', 'ligplaats', 'standplaats', 'openbare_ruimte']]
    jobs += [(gemeente, 'bomen', 'Bomen gemeente Groningen'), (gemeente, 'lichtmasten', 'Lichtmasten gemeente Groningen')]
    for k in ('dtm', 'dsm'):                     # WCS geeft hooguit 4000 px per as: negen stukken
        for i, (x0, x1) in enumerate([(BB[0], 233600), (233600, 234900), (234900, BB[2])]):
            for j, (y0, y1) in enumerate([(BB[1], 581000), (581000, 581800), (581800, BB[3])]): jobs.append((ahn, k, i, j, x0, x1, y0, y1))
    idx = RAW / 'tile_index.fgb'
    if not idx.exists(): save(idx, get('https://data.3dbag.nl/latest/tile_index.fgb').content)
    meta, _, geom, fields = pyogrio.raw.read(idx, bbox=BB)
    cols = list(meta['fields']); print(cols, len(geom), flush=True)
    col = next(i for i, c in enumerate(cols) if 'cj' in c and 'download' in c)
    jobs += [(tile, u) for u in fields[col]]
    # De bronnen staan los van elkaar: een paar tegelijk, zonder de servers te bestoken.
    with ThreadPoolExecutor(8) as pool:
        for f in [pool.submit(*j) for j in jobs]: f.result()
main()
