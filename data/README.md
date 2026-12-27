# Kaartdata

Scripts in `scripts/`, resultaat in `out/`. Alles volgens het contract in `docs/ARCHITECTUUR.md`, in lokale meters.
Opnieuw bouwen: `python data/scripts/fetch.py`, `build_core.py`, `build_rest.py` (Python 3.12 met numpy, shapely, pyproj, pyogrio,
rasterio, requests, scipy, mapbox-earcut). Ruwe downloads komen in `raw/` (ongeveer 1 GB, niet in git).

## Bronnen en verplichte naamsvermelding
| bron | gebruikt voor | licentie | vermelding |
|---|---|---|---|
| 3DBAG (levering met referentiedatum 2026-12-14) | gebouwen in 3D | CC BY 4.0 | **© 3DBAG by tudelft3d and 3DGI**, met link naar https://docs.3dbag.nl/en/copyright/ en de melding dat de data is bewerkt |
| Gemeente Groningen, open data | bomen, lantaarns | CC BY 4.0 | **Bomen en verlichting: Gemeente Groningen (CC BY 4.0), bewerkt** |
| BGT via PDOK | water, straten, brugdekken, steigers | CC0 | niet verplicht |
| AHN4 via PDOK (ingewonnen 2020-2022) | maaiveld, hoogte van brugdekken | CC0 | niet verplicht |
| BAG via PDOK (Kadaster) | adressen, bouwjaar, ligplaatsen | publiek domein | niet verplicht |
| Nationaal Wegenbestand via PDOK (Rijkswaterstaat) | straatnamen | CC0 | niet verplicht |

De twee vetgedrukte regels moeten zichtbaar in de game staan (3DBAG vraagt bij een kaart: rechtsonder).

## Goed om te weten
- IJs ligt op NAP +0,53 m, het streefpeil van de Eemskanaalboezem. Het ijs is een aaneengesloten vlak onder alle bruggen door.
- `bridges.json` heeft extra velden: `headroom` (meter tussen ijs en onderkant), `endsY` (weghoogte aan beide kanten),
  `clearanceSource` en `deckSource`. De vrije hoogte is een spelkeuze, geen meting (zie `scripts/build_core.py`). **Onder veel bruggen past geen schaatser van 1,8 m**: zie `headroom`.
- Visserbrug en Kattenbrug zijn naamloos in de bron en ontbreken in BGT als dek; naam zelf toegevoegd, vorm uit AHN afgeleid.
- De GLB-tegels gebruiken `KHR_mesh_quantization` voor de normalen (Three.js leest dat zonder extra's). Attribuutnamen worden
  in Three.js kleine letters: `_building`, `_surface`. Y is hoogte in NAP.
- `buildings.json`: `src: "extrusie"` betekent een blokje uit de BAG-omtrek, omdat 3DBAG geen model heeft. Ondergrondse garages zijn weggelaten.
- `surfaces.json` is per tegel van 200 m geknipt (veld `tile`), anders wordt het trianguleren traag. Extra soorten: `yard` (erven en
  binnenterreinen) en `ice-far` (water voorbij de afsluitingen: tekenen op `iceY`, niet beschaatsbaar).
- Extra bestanden: `walkable.json` (loopvlak: grond en brugdekken zonder gebouwen), `ground.json` (omtrek van alle grond),
  `addresses.json` (`{ straat: [[huisnummer, postcode, x, z, index in buildings.json of -1 voor een ligplaats], ...] }`).
- `streets.json` heeft ook namen van het water: `kind: "water"`, een los punt in plaats van een lijn.
- `trees.json` en `lamps.json` hebben `y` (maaiveld). Lampsoorten: `mast`, `wall` (aan een gevel), `span` (boven de straat gehangen).
  Boomhoogtes zijn het midden van de hoogteklasse van de gemeente.
- `obstacles.json`: `boat` is een officiële ligplaats uit de BAG met de hoogte uit AHN, dus de plek klopt maar de vorm is een blok.
- Waar water, bruggen of gebouwen het maaiveld verbergen, is de hoogte aangevuld vanuit de omgeving.
