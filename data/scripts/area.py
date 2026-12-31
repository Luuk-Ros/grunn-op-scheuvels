"""Speelgebied: diepenring + binnenstad + eerste rij bebouwing langs de buitenkant + stationsfront + alles tussen de Hereweg, de Europaweg en de Helperweg."""
from common import *
from shapely.strtree import STRtree
ICE_Y = .53      # streefpeil Eemskanaalboezem (NAP +0,53 m)
STATION = box(233440, 581090, 233860, 581240)
lokaal = lambda pts: Polygon([(OX + x, OY - z) for x, z in pts])
# Europapark, De Meeuwen, de Oosterpoort en het park bij de Helperweg, in lokale meters. Getekend op de luchtfoto, met de klok mee vanaf het Hereplein:
EUROPAPARK = lokaal([(900, 250), (1100, 60), (1165, -10),
    (1228, 95), (1300, 185), (1395, 292), (1490, 395), (1580, 490), (1660, 545),       # westkant van de Europaweg
    (1745, 625), (1800, 675), (1885, 765), (2020, 893), (2120, 985), (2215, 1085), (2190, 1205),
    (2130, 1300), (2142, 1540), (2165, 1632), (2075, 1686), (2020, 1722), (1915, 1790),    # voorbij het stadion, en langs de Helperweg
    (1660, 1745), (1560, 1690), (1565, 1590), (1545, 1455), (1470, 1395), (1395, 1335),    # het bos bij Groenendaal en de Helperzoom
    (1310, 1345), (1240, 1370), (1180, 1395), (1000, 1432), (855, 1455),                  # het pad door het Sterrebos
    (822, 1360), (803, 1310), (780, 1250), (747, 1150), (708, 1050), (677, 950), (648, 850), (622, 760), (604, 710), (588, 660), (573, 610), (560, 560)])  # Hereweg
SPOOR = lokaal([(355, 640), (600, 650), (640, 700), (640, 730), (355, 710)])          # het spoor tussen het station en de Hereweg: alleen te zien
EXTRA = unary_union([STATION, EUROPAPARK])              # stukken die er helemaal bij horen, ook verder van het ijs
# De N7 (Aanpak Ring Zuid, open sinds 2024) ligt hier in een bak onder de grond, met drie dekken. Het AHN is van voor die tijd: de oude weg op een dijk
# en een bouwput. Binnen WERK telt de hoogte daarom niet en loopt het maaiveld door van rand tot rand.
WERK = lokaal([(560, 1335), (640, 1300), (780, 1250), (850, 1225), (930, 1180), (1040, 1120), (1120, 1050), (1190, 970), (1255, 900), (1350, 835), (1440, 770), (1500, 715),
    (1570, 665), (1690, 605), (1745, 640), (1700, 672), (1600, 735), (1500, 815), (1400, 895), (1330, 960), (1240, 1050), (1150, 1140), (1080, 1215), (1070, 1275), (950, 1305), (800, 1360), (560, 1430)])
OPRIT = lokaal([(1590, 600), (1655, 648), (1728, 598), (1740, 550), (1600, 530)])          # de oprit vanaf het Europaplein ligt op straathoogte
HEREWEG = LineString([(OX + x, OY - z) for x, z in [(555, 545), (579, 600), (594, 650), (611, 700), (631, 760), (656, 850)]])   # as van de weg bij het viaduct over het spoor
# Hoogte van de rijbaan (NAP) naar lokale x: het laagste punt onder het diep, daarna omhoog naar het viaduct over de Europaweg.
# De -5,5 is gemeten in de bouwput (AHN4), het viaduct ook; het verloop ertussen is een schatting.
N7_WEG = ([500, 640, 780, 1000, 1200, 1485, 1745], [2.5, -2, -4, -5, -5.8, -5.5, 8])
n7_weg = lambda x: np.interp(x - OX, *N7_WEG)

def n7():
    """(open rijbanen, het dichte gebied eromheen, tunneldekken). Over een dek loop je gewoon over de weg heen."""
    vak = lokaal([(560, 1290), (1480, 700), (1690, 560), (1790, 640), (1700, 720), (1200, 1100), (950, 1330), (560, 1460)])
    baan = unary_union([g for g, p in bgt('wegdeel') if p['functie'] == 'rijbaan autoweg' and p['relatieve_hoogteligging'] == 0]).intersection(vak)
    dek = unary_union([g for g, p in bgt('wegdeel') if p['functie'] == 'rijbaan autoweg' and p['relatieve_hoogteligging'] < 0])
    baan = unary_union([p for p in polys(baan.buffer(3, join_style=2).buffer(-2, join_style=2).difference(dek)) if p.area > 300])
    baan = baan.buffer(4, join_style=2).buffer(-4, join_style=2).simplify(.8)          # de rijstroken eindigen niet precies gelijk: een rechte muur
    return baan, baan.buffer(6.7).buffer(-6).difference(dek), dek
# Afsluitingen van de zijtakken (RD). Sluisbrug en Plantsoenbrug zijn tevens de sluizen naar een ander peil.
CUT = [box(232000, 581900, 233045, 582120), box(232000, 581330, 233217, 581400), box(233230, 580000, 233340, 581110),
       box(234640, 581640, 237500, 582400),                 # Eemskanaal
       # Oude Winschoterdiep: twee zijtakken met lage bruggetjes, en het einde voorbij het stadion
       box(234850, 580760, 234988, 580840), box(234930, 580560, 235085, 580680), box(235605, 579500, 237500, 580800)]

def ice():
    w = unary_union([g for g, p in bgt('waterdeel') if g.area > 60 and p['type'] != 'greppel, droge sloot']).buffer(.3, join_style=2).buffer(-.3, join_style=2)
    w = w.difference(unary_union(CUT))
    p = max(polys(w), key=lambda g: g.area)
    return p.simplify(.05)

def build_area():
    i = ice()
    inner = Polygon(i.exterior)                               # ijs + eilanden (museum)
    holes = [Polygon(h) for h in i.interiors]
    city = max(holes, key=lambda h: h.area)                  # de binnenstad zelf
    return i, inner, city

def outer_row(i, inner, cand):
    """Panden buiten de ring die vrij zicht op het ijs hebben, hooguit 60 m ervandaan."""
    tree = STRtree(cand); keep = []
    for k, g in enumerate(cand):
        if g.intersects(inner): continue
        d = g.distance(i)
        if d > 60 or g.area < 9: continue
        c = g.simplify(1).exterior
        ok = False
        for f in np.linspace(0, 1, 24, endpoint=False):
            a = c.interpolate(f, normalized=True)
            if a.distance(i) > d + 6: continue
            b = i.exterior.interpolate(i.exterior.project(a))
            l = LineString([a, b])
            if not any(cand[j].intersection(l).length > .5 for j in tree.query(l) if j != k): ok = True; break
        if ok: keep.append(k)
    return keep
