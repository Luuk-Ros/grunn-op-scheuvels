# Herkenningspunten langs het diep

`index.ts` geeft 48 landmarks volgens het contract in `docs/ARCHITECTUUR.md`. Samen vervangen ze 75 panden uit de BAG.

| bestand | wat |
|---|---|
| `museum*.ts` | Groninger Museum: gouden toren, west, oost, plein en de loopbrug (H.N. Werkmanbrug) |
| `station*.ts` | Hoofdstation (hoofdgebouw, oost, west) en het Peerd van Ome Loeks |
| `pakhuizen*.ts` | Gevels en pakhuizen Hoge der A 5 t/m 35 en Lage der A 1 t/m 33 |
| `noorderhaven*.ts` | Zeven rijen schepen in de Noorderhaven, twee schepen in de A, pakhuizen Engeland en Albion, Hoek van Ameland |
| `bruggen*.ts` | Zeventien bruggen van de ring, met een echte onderkant |
| `kit.ts`, `types.ts` | Gedeelde bouwstenen |

## Bruggen: hoogte boven het ijs
De hoogte van het dek is gemeten (AHN). De vrije hoogte eronder is een **keuze van het spel, geen meting**:
bij de Eelder-, Maagden-, St. Jans- en Museumbrug ga je eromheen (1,0 m), onder de A-, Bonte-, Visser-, Plantsoen-, Katten-,
Poele- en Steentilbrug duik je (1,65 m), de andere zijn ruim (ongeveer 1 m onder het dek).

**Klunen.** Bij de Eelder-, Maagden-, St. Jans- en Museumbrug zijn muur, leuning en meerpalen open op de plek van de planken en de loper.
Die plekken staan als `RAMPS` boven in `bruggen-kit.ts` en zijn overgenomen uit `game/public/world/world.json`. Verschuift `npm run bake`
een plank, pas dan `RAMPS` aan. De test "klunen om lage bruggen" laat zien of het klopt.

## Dubbele boten
Alle 94 ligplaatsen uit `obstacles.json` in de Noorderhaven (x -365 tot -130, z -412 tot -255) vallen samen met de rijen schepen hier.
Sla ze over bij het tekenen en botsen. Verder raakt nummer 213 de Eelderbrug en nummer 218 de Oosterbrug.

## Gemeten en geschat
- Gemeten: plattegronden, goot- en nokhoogtes, dekhoogtes van de bruggen en de ligging van de schepenrijen.
- Naar foto's getekend: gevels, kleuren en ornamenten. Van de gevels die in `pakhuizen.ts` met `guess` beginnen was geen goede foto.
- De schepen zijn typen die er passen, geen portretten van de schepen die er nu liggen.
- De Visserbrug ontbreekt op de nieuwste luchtfoto en is naar oudere foto's gemaakt.
- Het beeldhouwwerk op de stationsgevel is vereenvoudigd, en het logo van de NS is weggelaten.

## Bronnen
Alle modellen en texturen zijn eigen werk in code. Er zitten geen foto's of modellen van anderen in.

| bron | gebruikt voor | licentie |
|---|---|---|
| BAG en BGT via PDOK | plattegronden, water, brugdekken | publiek domein / CC0 |
| AHN via PDOK | hoogtes | CC0 |
| Luchtfoto via PDOK | nameten en controleren | CC BY 4.0 (niet meegeleverd) |
| Wikimedia Commons | alleen bekeken als voorbeeld | per foto verschillend (niet meegeleverd) |
