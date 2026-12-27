# Klussen om mee te beginnen

*English: five small starter tasks and one big expansion (skating to the Euroborg). Open an issue to claim one.*

## Klein
1. **Bouw je stamkroeg na.** Eén pand is één regel in `landmarks/pleinen/gevels.ts`; de werkwijze staat in de README daar.
2. **Verbeter een geschatte gevel.** `landmarks/pleinen/README.md` noemt onder "Inschatting" welke panden nog niet kloppen.
3. **Voeg een verhalenbord toe.** Tekst in het Nederlands en Engels in `game/src/stories.ts`. Inspreken mag later.
4. **Voeg een startplek toe** in `game/src/ui/spots.ts` en maak de postzegel met `node tools/postzegels.mjs <id>`.
5. **Verzin een winkel.** Voeg een naam toe aan `NAMES` in `look/src/shops.ts` (verzonnen namen).

## Groot: schaatsen van de stad naar de Euroborg
Er is al vraag naar. Het doel: de kaart zo uitbreiden dat je van de diepenring over het water naar het stadion schaatst.

Wat we al weten (25-12-2026, BGT-waterdata via PDOK): het water aan de oostkant van de ring hangt op de kaart samen met
water tot ongeveer 150 meter van de Euroborg. **Niet nagekeken:** of je onder alle bruggen door kunt, en hoe het zit met
sluizen en verschillende waterpeilen.

Opdelen kan zo:
1. De route uitzoeken: welke wateren, bruggen en sluizen.
2. Kaartdata langs die route ophalen en de kaart groter maken (zie [NIEUW-GEBIED.md](NIEUW-GEBIED.md); haal de afsluiting
   in `CUT` in `data/scripts/area.py` aan die kant weg).
3. Laadtijd en beeldsnelheid bewaken: de kaart wordt flink groter, dus waarschijnlijk in delen laden.
4. Het stadion als landmark, zonder clublogo's of sponsornamen tenzij daar toestemming voor is.
