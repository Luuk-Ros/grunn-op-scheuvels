# Zelf een gebied toevoegen (voorbeeld: de Euroborg)

Het spel is nu gebouwd rond één gebied: de diepenring en de binnenstad. Een tweede gebied kan, maar is meer dan een
instelling. Deze uitleg is uit de code afgeleid; **een nieuw gebied is nog niet van begin tot eind uitgeprobeerd.**

## Eerst kiezen: welke route?
| route | wanneer | werk |
|---|---|---|
| A. Een gebouw erbij | de plek ligt al binnen de kaart | klein |
| B. Een eigen kaart van een ander gebied | de plek ligt erbuiten, zoals de Euroborg | groot |
| C. De kaart van het centrum groter maken | je wilt er vanaf de stad naartoe kunnen, zoals naar de Euroborg | groot |

De Euroborg ligt rond RD x=235410, y=580700. Dat is buiten het gebied dat nu wordt opgehaald
(x 232400 tot 234900, y 580600 tot 582900), dus dat is route B of C. Voor schaatsen van de stad naar het stadion is het route C:
de stappen van B, maar dan met een grotere rechthoek en het nulpunt, de startplekken en de landmarks van het centrum behouden.
Zie ook [KLUSSEN.md](KLUSSEN.md).

## A. Een gebouw toevoegen
1. Maak `landmarks/<naam>/index.ts` die `landmarks` exporteert. Die map wordt vanzelf geladen. De vorm staat in
   [ARCHITECTUUR.md](ARCHITECTUUR.md); `landmarks/centrum/` is een goed voorbeeld.
2. Zoek in `data/out/buildings.json` de BAG-pand-id's die je model vervangt en zet ze in `replaces`.
3. `npm run bake && npm run dev` in `game/`, en ga erheen met `?x=..&z=..` in het adres.
   Lokale coördinaten: `x = RD_x - 233500`, `z = -(RD_y - 581800)`.

## B. Een nieuw gebied
Werk op een eigen fork of branch: je vervangt de kaart van het centrum.

### 1. Kaartdata maken
```sh
python -m venv .venv && . .venv/bin/activate
pip install -r data/requirements.txt
python data/scripts/fetch.py         # ruwe data naar raw/
python data/scripts/build_core.py    # water, bruggen, gebouwen
python data/scripts/build_rest.py    # maaiveld, straten, bomen, lampen, adressen
python data/scripts/preview.py       # plaatje ter controle: raw/prev.png
```

Pas vóór het draaien deze vaste waarden aan:

| bestand | wat | voor de Euroborg |
|---|---|---|
| `data/scripts/fetch.py` `BB` en de stukken in `x0, x1` / `y0, y1` voor AHN | op te halen rechthoek (RD) | bijvoorbeeld `(234900, 580200, 235900, 581200)` |
| `data/scripts/common.py` `BB`, `OX`, `OY` | zelfde rechthoek; nieuw nulpunt in het midden | `OX, OY = 235400, 580700` |
| `data/scripts/common.py` `raster()` | rastergrootte `(4600, 5000)` = hoogte en breedte van `BB` in halve meters | `(2000, 2000)` |
| `data/scripts/build_core.py` `load3d()` | filter op een vaste rechthoek | je nieuwe rechthoek |
| `data/scripts/bruggen.json`, `KLUNEN` en `BUKKEN` in `build_core.py` | de bruggen met hun plek, en waar je eromheen of eronderdoor gaat | eigen lijst (mag leeg) |
| `data/scripts/area.py` `ICE_Y`, `CUT`, `STATION` | waterpeil, afsluitingen van zijtakken, extra gebied | eigen waarden |

Verwijder `raw/` als je van rechthoek wisselt: bestaande downloads worden overgeslagen.

### 2. Het water: hier zit het echte werk
`area.py` neemt het grootste aaneengesloten water als ijsbaan en verwacht dat dat water een **ring om een stuk land** is
(de binnenstad). Bij de Euroborg is dat niet zo. `ice()` en `build_area()` moet je dan zelf aanpassen, bijvoorbeeld door de
beloopbare rechthoek zelf op te geven in plaats van het eiland in de ring, en in `outer_row` en `build_rest.py` de panden en
het loopvlak daarop te baseren. Het spel zelf zet de speler bij de start op het ijs (`player.placeOnIce` in `game/src/main.ts`),
dus zorg voor wat water of een aangelegde ijsbaan, of start op het land.

### 3. Spelinhoud van het centrum vervangen
Deze verwijzen naar plekken in het centrum:

| bestand | inhoud |
|---|---|
| `game/src/ui/spots.ts` | startplekken (de eerste is waar je begint) |
| `game/src/stories.ts` | verhalenborden |
| `game/src/dressing.ts` | kramen, boten, lichtjes |
| `game/src/lanterns.ts` | uitzonderingen voor lantaarns |
| `game/src/museum/door.ts` | ingang van het museum |
| `game/tools/drive.mjs` | de tests rijden over vaste plekken en moeten mee veranderen |
| `landmarks/*` | haal de mappen van het centrum weg |

### 4. Het stadion zelf
Heeft 3DBAG een model van het stadion, dan komt dat met de kaartdata mee. Voor tribunes, lichtmasten en de groene gevel maak je een landmark
(route A). Clublogo's en sponsornamen zijn merken: teken die niet na zonder toestemming.

### 5. Controleren
```sh
cd game && npm run bake && npm run build && npm test
npm run bot    # loopt de hele kaart af en meldt waar je vastloopt
```

Houd de naamsvermelding voor 3DBAG en de gemeente in beeld (`game/src/ui/`), en werk `BRONNEN.md` bij.
