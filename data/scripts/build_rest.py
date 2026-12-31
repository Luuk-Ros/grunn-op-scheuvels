"""Maaiveld, oppervlakken, looppolygoon, bomen, lantaarns, boten/steigers, straatnamen, adressen, manifest. Draai na build_core.py."""
from area import *
import warnings, re, collections, datetime; warnings.filterwarnings('ignore')
from scipy import ndimage
from shapely import prepare
CELL, TILE = 2, 200
unloc = lambda q: Polygon([(x + OX, OY - z) for x, z in q['outer']], [[(x + OX, OY - z) for x, z in h] for h in q.get('holes', [])]).buffer(0)
read = lambda n: json.loads((OUT / n).read_text())

def cut(p, out):
    """Knipt een vlak in tegels door het steeds te halveren: elk stuk wordt zo snel klein, ook als het hele wegennet een enkel vlak is."""
    x0, y0, x1, y1 = p.bounds
    i0, i1, j0, j1 = int((x0 - OX) // TILE), int((x1 - OX - 1e-6) // TILE), int((OY - y1) // TILE), int((OY - y0 - 1e-6) // TILE)
    if i0 >= i1 and j0 >= j1: out[(i0, j0)].append(p); return
    if i1 - i0 >= j1 - j0:
        m = OX + (i0 + i1 + 1) // 2 * TILE; halves = box(x0 - 1, y0 - 1, m, y1 + 1), box(m, y0 - 1, x1 + 1, y1 + 1)
    else:
        m = OY - (j0 + j1 + 1) // 2 * TILE; halves = box(x0 - 1, m, x1 + 1, y1 + 1), box(x0 - 1, y0 - 1, x1 + 1, m)
    for h in halves:
        for q in polys(p.intersection(h)): cut(q, out)

def tiled(kind_geoms, **extra):
    out = []
    for kind, g in kind_geoms:
        T_ = collections.defaultdict(list)
        for p in polys(g): cut(p, T_)
        for (i, j), ps in sorted(T_.items()):
            for p in ps:
                p = p.simplify(.06)
                if p.area > .4 and p.geom_type == 'Polygon': out.append({**({'kind': kind} if kind else {}), 'tile': f'{i}_{j}', **pj(p)})
    return out

def viaduct(f, dsm, x0, y1):
    """De Hereweg over het spoor: een viaduct ontbreekt in het maaiveld. De hoogte komt daar van de rijbaan zelf (DSM langs de as), met een talud ernaast."""
    T2 = from_origin(x0 - 1, y1 + 1, CELL, CELL); f = f.copy()
    s = np.arange(0, HEREWEG.length + 1, 4); p = [HEREWEG.interpolate(v) for v in s]
    h = ndimage.gaussian_filter1d(ndimage.median_filter([np.percentile(sample(dsm, q.buffer(2.5)), 30) for q in p], 5), 1.5)
    for r, c in np.argwhere(~geometry_mask([HEREWEG.buffer(16, cap_style=2)], f.shape, T2)):
        q = Point(x0 + c * CELL, y1 - r * CELL)
        f[r, c] = max(f[r, c], np.interp(HEREWEG.project(q), s, h) - max(0, HEREWEG.distance(q) - 10) / 1.2)
    return f

def ring_zuid(f, baan, x0, y1):
    """Haalt de oude dijk en de bouwput van de N7 weg: van rand tot rand loopt het maaiveld door. Naar het viaduct over de Europaweg ligt de weg wel op een dijk."""
    from scipy.interpolate import griddata
    T2 = from_origin(x0 - 1, y1 + 1, CELL, CELL); m = ~geometry_mask([WERK], f.shape, T2)
    rand = ndimage.binary_dilation(m, iterations=2) & ~m; q = np.argwhere(rand); smooth = ndimage.uniform_filter(np.where(m, np.nan, f), 1)
    f = f.copy(); f[m] = griddata(q, ndimage.median_filter(smooth[rand], 9), np.argwhere(m), 'linear')
    f[np.isnan(f)] = 2.
    g = ndimage.gaussian_filter(f, 3); f[m] = g[m]
    hoofd = baan.difference(OPRIT)
    for r, c in np.argwhere(~geometry_mask([hoofd.buffer(22)], f.shape, T2)):
        x, y = x0 + c * CELL, y1 - r * CELL; h = n7_weg(x)
        if x > OX + 1600: f[r, c] = max(f[r, c], h - max(0, hoofd.distance(Point(x, y)) - 2) / 1.8)
    return f

def vijvers(far, i):
    """Vijvers die groot genoeg zijn om op te schaatsen, los van het diep."""
    return [q.simplify(.15) for q in polys(far.intersection(EUROPAPARK.buffer(-6))) if q.distance(i) > 5 and q.area > 1400 and q.buffer(-4).area > 500]

def main():
    i, inner, city = build_area(); dsm, dtm = raster('dsm'), raster('dtm'); baan, dicht, dek = n7()
    B = read('buildings.json'); foot = [unloc(b) for b in B]; tree = STRtree(foot)
    allb = unary_union(foot); br = read('bridges.json'); decks = unary_union([unloc(b) for b in br])
    outer = unary_union([f for f in foot if not f.intersects(inner)])
    ground = unary_union([inner, i.buffer(48), EXTRA, EUROPAPARK.buffer(30), SPOOR, outer.buffer(4)]).buffer(6).buffer(-6)
    ground = Polygon(max(polys(ground), key=lambda g: g.area).exterior)
    # -- maaiveld
    x0, y1 = math.floor(ground.bounds[0] / 2) * 2 - 10, math.ceil(ground.bounds[3] / 2) * 2 + 10
    nx, nz = int((ground.bounds[2] + 10 - x0) // CELL) + 1, int((y1 - ground.bounds[1] + 10) // CELL) + 1
    wat = unary_union([g for g, _ in bgt('waterdeel')])
    a = dtm.copy(); a[~geometry_mask([wat.buffer(.8), decks.buffer(.5)], a.shape, T)] = np.nan
    # vast raster van rasterpunten: mediaan van 2x2 m rond elk punt
    rr, cc = int((BB[3] - y1) * 2) - 2, int((x0 - BB[0]) * 2) - 2          # linkerbovenhoek van het eerste blokje van 4 x 4 pixels
    b = np.full((nz * 4, nx * 4), np.nan, 'f4'); t, l = max(-rr, 0), max(-cc, 0); src = a[max(rr, 0):rr + nz * 4, max(cc, 0):cc + nx * 4]
    b[t:t + src.shape[0], l:l + src.shape[1]] = src
    b = b.reshape(nz, 4, nx, 4).transpose(0, 2, 1, 3).reshape(nz, nx, 16)
    g = np.where((~np.isnan(b)).sum(-1) > 2, np.nanmedian(b, -1), np.nan).astype('f4')
    hole = np.isnan(g); ix = ndimage.distance_transform_edt(hole, return_distances=False, return_indices=True); f = g[tuple(ix)]
    s = ndimage.gaussian_filter(f, 2.0); f = np.where(hole, s, ndimage.gaussian_filter(f, .5))
    f = ring_zuid(viaduct(f, dsm, x0, y1), baan, x0, y1); f = np.maximum(f, ICE_Y + .35)
    (OUT / 'terrain.bin').write_bytes(np.round(f * 100).astype('<i2').tobytes())
    (OUT / 'terrain.json').write_text(json.dumps({'x0': x0 - OX, 'z0': OY - y1, 'cell': CELL, 'nx': nx, 'nz': nz, 'unit': 'cm NAP', 'file': 'terrain.bin'}))
    print('terrain', nx, nz, f.min(), f.max())
    H = lambda x, y: float(f[min(max(round((y1 - y) / CELL), 0), nz - 1), min(max(round((x - x0) / CELL), 0), nx - 1)])
    # -- oppervlakken
    far = unary_union([g_ for g_, p in bgt('waterdeel') if g_.area > 60 and p['type'] != 'greppel, droge sloot']).intersection(ground).difference(i.buffer(.4)).buffer(-1).buffer(1)
    # bruggetjes en duikers over ander water dan het diep: daar loopt de grond door, anders zit er een gat in de weg
    far = far.difference(unary_union([g_ for g_, p in bgt('overbruggingsdeel') if p['type_overbruggingsdeel'] != 'pijler' and g_.distance(decks) > 1]).buffer(.4))
    ponds = vijvers(far, i); far = unary_union([q for q in polys(far.difference(unary_union(ponds).buffer(.1))) if q.area > 40])      # water voorbij de afsluitingen: wel te zien, niet te schaatsen
    dump('water.json', read('water.json')[:1] + [{'id': f'vijver-{k + 1}', 'name': 'Vijver', **pj(q)} for k, q in enumerate(ponds)])
    ice_ = unary_union([i, *ponds])
    bak = baan.intersection(box(OX, 0, OX + 1630, 1e6))                   # hier ligt de weg onder het maaiveld
    land = ground.difference(ice_).difference(far).difference(bak); K = collections.defaultdict(list)
    fn = {'voetpad': 'pavement', 'voetpad op trap': 'pavement', 'fietspad': 'cycle', 'voetgangersgebied': 'square', 'spoorbaan': 'rail'}
    for g_, p in bgt('wegdeel'):
        if p['relatieve_hoogteligging'] >= 0: K[fn.get(p['functie'], 'road')].append(g_)
    for g_, p in bgt('ondersteunendwegdeel'): K['grass' if p['functie'] == 'berm' and 'groen' in str(p.get('fysiek_voorkomen')) else 'pavement'].append(g_)
    for g_, p in bgt('begroeidterreindeel'): K['grass'].append(g_)
    for g_, p in bgt('onbegroeidterreindeel'): K['square' if p['fysiek_voorkomen'] in ('open verharding', 'gesloten verharding') else 'yard'].append(g_)
    for g_, p in bgt('scheiding_vlak') + bgt('ondersteunendwaterdeel'):
        if p['type'] in ('kademuur', 'oever, slootkant'): K['quay'].append(g_)
    pv = unary_union(K['pavement']); sq = pv.buffer(-8).buffer(8.5).intersection(pv)    # brede stukken voetpad zijn pleinen
    K['square'].append(sq); K['pavement'] = [pv.difference(sq)]
    done, surf = ice_, [('ice-far', far), ('motorway', bak)]
    for k in ['quay', 'rail', 'road', 'cycle', 'pavement', 'square', 'grass', 'yard']:
        u = unary_union([q for q in K[k] if q.intersects(land)]).intersection(land).difference(done)
        done = done.union(u.buffer(.01)); surf.append((k, u)); print(k, round(u.area))
    rest = land.difference(done).difference(allb).buffer(-.15).buffer(.15); surf.append(('yard', rest)); print('rest->yard', round(rest.area))
    S = tiled(surf); dump('surfaces.json', S)
    # -- looppolygoon: grond zonder gebouwen, met brugdekken; alleen wat vanaf de kade bereikbaar is
    reach = unary_union([inner, i.buffer(45), EXTRA]).intersection(ground)
    walk = unary_union([reach.difference(ice_).difference(far).difference(dicht), decks]).difference(allb).buffer(-.3).buffer(.3)
    parts = [p for p in polys(walk) if p.area > 25]
    pub = [unloc(q) for q in S if q['kind'] not in ('ice-far', 'motorway', 'grass', 'yard')]; pubs = STRtree(pub)
    def public(p):
        n = 0
        for k in sorted(pubs.query(p, 'intersects'), key=lambda k: -pub[k].area):
            n += p.intersection(pub[k]).area
            if n > 15: return True                          # meer hoeven we niet te weten
        return False
    parts = [p for p in parts if public(p)]
    dump('walkable.json', tiled([(None, MultiPolygon(parts))])); print('loopvlak', round(sum(p.area for p in parts)), len(parts))
    # -- bomen, lantaarns
    hh = {'tot 6 m.': 5, '6 tot 9 m.': 7.5, '9 tot 12 m.': 10.5, '12 tot 15 m.': 13.5, '15 tot 18 m.': 16.5, '18 tot 24 m.': 21, '24 m. en hoger': 26, None: 9}
    tr = []; stand = land.difference(dicht)
    for q in (stand, decks, ground, near := ground.buffer(5)): prepare(q)          # duizenden punten tegen dezelfde grote vlakken
    for x in features('bomen'):
        q = shape(x['geometry']); p = x['properties']
        if not stand.contains(q) or any(foot[k].contains(q) for k in tree.query(q)): continue
        tr.append({**dict(zip('xz', loc([(q.x, q.y)])[0])), 'y': round(H(q.x, q.y), 2), 'h': hh[p['BOOMHOOGTE']], 'soort': p['BOOMSOORT']})
    dump('trees.json', tr)
    la = []
    for x in features('lichtmasten'):
        q = shape(x['geometry']); k = {'Lichtmast': 'mast', 'Wandverlichting': 'wall', 'Overspanningsverlichting': 'span'}.get(x['properties']['LICHTPUNT_SOORT'])
        if k and (stand.contains(q) or decks.contains(q)):
            if k == 'mast' and any(foot[j].buffer(-.3).contains(q) for j in tree.query(q)): k = 'wall'
            la.append({**dict(zip('xz', loc([(q.x, q.y)])[0])), 'y': round(H(q.x, q.y), 2), 'kind': k})
    dump('lamps.json', la)
    # -- obstakels op het ijs
    ob = []
    for x in json.loads((RAW / 'bag_ligplaats.json').read_text()):
        g_ = shape(x['geometry']); p = x['properties']
        if p['status'] != 'Plaats aangewezen' or g_.intersection(i).area < .5 * g_.area: continue
        g_ = g_.intersection(i).buffer(-.2); v = sample(dsm, g_.buffer(-.8)) if not g_.is_empty else []
        v = v[v < 8] if len(v) else v
        for q in polys(g_)[:1]:
            ob.append({'kind': 'boat', 'id': p['identificatie'], 'name': f"{p['openbare_ruimte_naam']} {p['huisnummer']}", **pj(q), 'y0': ICE_Y, 'y1': round(max(float(np.percentile(v, 75)), ICE_Y + 1.4), 2) if len(v) > 8 else 3.1})
    for g_, p in bgt('kunstwerkdeel_vlak'):
        if p['type'] == 'steiger' and g_.intersects(i):
            v = sample(dsm, g_); 
            for q in polys(g_.intersection(i)):
                if q.area > 2: ob.append({'kind': 'pier', **pj(q), 'y0': ICE_Y, 'y1': round(float(np.percentile(v, 30)), 2) if len(v) else 1.2})
    for g_, p in bgt('overbruggingsdeel'):
        if p['type_overbruggingsdeel'] == 'pijler':
            for q in polys(g_.intersection(i)):
                if q.area > .5: ob.append({'kind': 'pillar', **pj(q), 'y0': ICE_Y, 'y1': 2.5})
    for o in ob: o.pop('holes', None)
    dump('obstacles.json', ob); print(collections.Counter(o['kind'] for o in ob))
    # -- straatnamen
    st = collections.defaultdict(list)
    for x in json.loads(next(RAW.glob('*wegvakken.json')).read_text()):
        n = x['properties']['stt_naam']; g_ = shape(x['geometry'])
        if n and g_.intersects(near): st[n].append(g_.intersection(near))
    from shapely.ops import linemerge
    lines = []
    for n, gs in sorted(st.items()):
        u = unary_union(gs); m = linemerge(u) if u.geom_type != 'LineString' else u
        for l in getattr(m, 'geoms', [m]):
            if l.geom_type == 'LineString' and l.length > 3: lines.append({'name': n, 'line': loc(l.simplify(.3).coords)})
    for g_, p in bgt('openbareruimtelabel'):
        if p['openbareruimtetype'] == 'Water' and g_.distance(i) < 5:
            x, z = loc([(g_.x, g_.y)])[0]; lines.append({'name': p['openbareruimtenaam'], 'kind': 'water', 'line': [[x, z], [x, z]]})
    dump('streets.json', lines)
    # -- adressen: alleen geldige, gekoppeld aan het pand
    vb = {}
    for t in ('verblijfsobject', 'ligplaats'):
        for x in json.loads((RAW / f'bag_{t}.json').read_text()):
            if 'ingetrokken' not in x['properties']['status'] and 'Niet gerealiseerd' not in x['properties']['status']: vb[x['properties']['identificatie']] = shape(x['geometry']).representative_point()
    ad = collections.defaultdict(dict)
    for x in json.loads((RAW / 'bag_adres.json').read_text()):
        p = x['properties']; q = vb.get(p['adresseerbaar_object_identificatie'])
        if q is None or p['status'] != 'Naamgeving uitgegeven' or not ground.contains(q): continue
        k = next((int(j) for j in tree.query(q) if foot[j].covers(q)), -1)
        if k < 0 and p['adresseerbaar_object_type'] != 'Ligplaats': continue
        nr = f"{p['huisnummer']}{p['huisletter'] or ''}" + (f"-{p['toevoeging']}" if p['toevoeging'] else '')
        ad[p['openbare_ruimte_naam']][nr] = [nr, p['postcode'], *loc([(q.x, q.y)])[0], k]
    key = lambda r: (int(re.match(r'\d+', r[0]).group()), r[0])
    dump('addresses.json', {s: sorted(v.values(), key=key) for s, v in sorted(ad.items())}); print('adressen', sum(map(len, ad.values())))
    dump('ground.json', [pj(ground.simplify(.5))])
    # -- hoe ver je kunt lopen buiten de strook langs het diep, en de snelweg die daar een hap uit neemt
    flat = lambda g_: [pj(q.simplify(.1)) for q in polys(g_)]
    dump('reach.json', {'open': flat(EUROPAPARK), 'closed': flat(dicht), 'trench': flat(bak), 'tunnel': flat(dek), 'road': [list(N7_WEG[0]), list(N7_WEG[1])]})
    b = ground.bounds; sizes = {q.name: q.stat().st_size for q in OUT.iterdir() if q.is_file() and q.name != 'manifest.json'}
    m = {'version': 1, 'built': datetime.date.today().isoformat(), 'crs': 'EPSG:28992', 'origin': [OX, OY], 'bounds': {'minX': round(b[0] - OX, 1), 'minZ': round(OY - b[3], 1), 'maxX': round(b[2] - OX, 1), 'maxZ': round(OY - b[1], 1)}, 'iceY': ICE_Y,
         'files': {k.split('.')[0] if k != 'terrain.bin' else 'terrainBin': k for k in sizes}, 'tileSize': TILE, 'tiles': sorted(q.stem for q in (OUT / 'tiles').glob('*.glb')),
         'sources': [
            {'name': '3DBAG', 'license': 'CC BY 4.0', 'licenseUrl': 'https://creativecommons.org/licenses/by/4.0/', 'credit': '© 3DBAG by tudelft3d and 3DGI', 'url': 'https://docs.3dbag.nl/en/copyright/', 'modified': True, 'required': True},
            {'name': 'Gemeente Groningen, open data', 'license': 'CC BY 4.0', 'licenseUrl': 'https://creativecommons.org/licenses/by/4.0/', 'credit': 'Bomen en verlichting: Gemeente Groningen (CC BY 4.0), bewerkt', 'url': 'https://data.groningen.nl', 'modified': True, 'required': True},
            {'name': 'BGT, AHN, BAG (PDOK/Kadaster) en NWB (Rijkswaterstaat)', 'license': 'CC0 / publiek domein', 'credit': 'BGT, AHN, BAG en NWB via PDOK', 'url': 'https://www.pdok.nl', 'required': False}]}
    (OUT / 'manifest.json').write_text(json.dumps(m, indent=1, ensure_ascii=False)); print(m['bounds'])
main()
