# look/: wintersfeer, ijs, gevels en mensen
Ingang voor de game: `index.ts` (volgt het contract in `../docs/ARCHITECTUUR.md`). Voorbeeld van alles samen: `demo/index.ts`.

- `npm i && npm run dev` opent de demo; `?t=ochtend|middag|schemer|nacht`, `?q=high|medium|low`, `?view=achter|voor|zij|kade`.
- `npm run shot -- index uit.jpg "t=schemer" 5` maakt een schermbeeld zonder videokaart (Playwright globaal nodig).

## Wat de game moet weten
- `createLook({renderer, scene, camera, quality, time?, iceY?})`. Per beeld: `player.update`, `look.tracks.update(player.feet, mode)`, camera zetten, `look.update(dt, t, focus)`, `look.render()`. De spiegeling wordt in `render()` getekend. Geen eigen licht, mist of toneMapping.
- Meshes met `materials.ice` worden elke 60 beelden opgezocht; allemaal op één hoogte.
- Vertexkleur: gevel = baksteenkleur, dak = pankleur (grijs wordt lei), overige = tint met wit als neutraal.
- `turn` in rad/s, positief = links. `duck` 0..1, `climb` 0..1 of null; de game verplaatst het personage zelf.
- Leg tussen `road` en `snow` een stoeprand (12 cm), anders is de overgang een harde lijn.
- `look.setShore(water.json)` = meer sneeuw langs de kades. `look.skipReflection(o)` scheelt tekenwerk.
- Bouwtijd personage en mensen samen 1 tot 3 s; doe dat achter het laadscherm.
- Stadslicht (`src/city-light.ts`): lantaarns, etalages en lage ramen staan samen in één lichtkaart, dus er zijn geen puntlichten. `look.setCity()` maakt die kaart; hij kent ook de afstand tot de gevel en waar sneeuw of straat ligt.
- `look.dress()` geeft ruiten met materiaal `window-lit` een kamer, etalage of glas-in-lood en meldt welk licht ze geven (`src/windows.ts`).
- `look.pace(ms)` past de scherpte aan de videokaart aan; is er weinig tijd, dan verversen schaduw en spiegeling om en om (`src/post.ts`).
- Woonboten, lichtsnoeren en schoorsteenrook: `src/dressing.ts`. Boten hebben drie niveaus van detail; bouw losse vormen één keer en kloon ze, dat scheelt laadtijd.
- `addSnowCap(materiaal, {amount})` legt sneeuw op alles wat omhoog wijst, ook op herkenningspunten.

## Bekende beperkingen
- Gemeten op een M1 (1792×1344, 2026-12-26): high 18 tot 25 ms per beeld met aangepaste scherpte, 40 ms op volle scherpte; medium 24, low 12.
- Alle gevels tellen als voorgevel, dus ook zij- en achtermuren krijgen ramen en deuren.
- Op 'low' zijn de lichtvlekken in het ijs verzonnen; ze horen niet bij echte ramen.

Alles is eigen werk of in code gemaakt, op één uitzondering na: de baksteentextuur in `../game/public/tex/` komt van Poly Haven (CC0).

## Mensen in eigen stijl
- `createCharacter({ who: 'man' | 'vrouw' })`: de twee hoofdpersonen, `PLAYERS` in `src/character-body.ts`, kleuren in `WARDROBE` (`src/character.ts`).
- Een lichaam is een `BodySpec`: `top: 'trui'` met een `motif`, `breeches` (kniebroek), `hat: 'punt' | 'pet' | 'baret'`, `shawl`, `beard`, `hair: 'los'` en `face` (plek in `FACES`: neus, kaak, kin, wenkbrauwen, ogen, sproeten). De zeven voorbijgangers staan in `BODIES` in `src/people.ts`.
- Breipatronen (Peerd van Ome Loeks, Martinitoren, ster) staan als steken in `src/knitting.ts`. Het patroon zit in de materiaalsoort (20 en hoger), zodat iedereen één materiaal blijft delen.
- Na elke wijziging aan een lichaam: `npm run bake` in `game/`, anders bouwt het spel de lichamen tijdens het laden.
- Eierballenkramen: `createStalls`; bietenslee en bietenlichtje: `src/groningen.ts`.
