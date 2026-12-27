# Pleinen en kroegen

`index.ts` exporteert `landmarks` volgens de afspraak in `docs/ARCHITECTUUR.md`.

- De gevels zijn schillen die 0,4 m voor de 3DBAG-panden hangen. `replaces` is daarom leeg: het 3DBAG-pand (dak, zijmuren, botsing) blijft staan.
- `colliders` is leeg bij gevels en gevuld bij kramen, bomen, terras, banken en fietsen.
- `vismarkt-bomen` staat op de echte plekken uit het bomenregister en heeft lichtjes. Sla in `trees.json` de bomen over met x 95 tot 230 en z -75 tot 30, anders staan ze dubbel. Lantaarns op de pleinen komen uit `lamps.json`.
- Neonletters: `neon: true` in de letterstijl laat de tekst zelf licht geven.
- `kit.ts` bouwdoos, `facade.ts` parametrische gevel, `textures.ts` canvastexturen (geen externe bestanden), `gevels.ts` de panden, `oost.ts` de oostwand van de Grote Markt (Vindicat, Market Hotel, Merckt: elk een eigen tekening), `decor.ts` aankleding, `grond.ts` maaiveld.
- Per landmark hooguit 8 draw calls; materialen worden gedeeld. Verlichte ramen heten `window-lit`, lampjes `bulb`.

## Bronnen
- Gevelposities: BAG (Kadaster) via PDOK. Hoogtes: AHN DSM/DTM 0,5 m via PDOK (CC0).
- Adressen, dateringen en gevelbeschrijvingen: Rijksmonumentenregister, Wikipedia-lijst van rijksmonumenten, visitgroningen.nl, powerhouse-company.com, zi-online.info, hmdb.org.
- Texturen en modellen: eigen werk, in code gemaakt.
- De oostwand is nagebouwd naar beelden die alleen als voorbeeld zijn bekeken; ze staan niet in de repo en niet in het spel.
- Bomen: bomenregister gemeente Groningen (via `data/out/trees.json`).
- Foto's op Wikimedia Commons, alleen bekeken als voorbeeld en niet als textuur gebruikt: 20111212 Vismarkt 9-11 (vm modehuis Gerzon) Groningen NL.jpg, 20120220 Vismarkt 41 Stoeldraaierstraat 1 (vm. modehuis Meijering) Groningen NL.jpg, 20120411 Vismarkt 40 Groningen NL.jpg, 20120909 Vismarkt 16 Groningen NL.jpg, 20130401 Vismarkt 38 (Marktkantoor) Groningen NL.jpg, 20160404 Huis de Beurs Groningen Folkingestraat34.jpg, Grand Theatre Groningen.jpg, Groningen - Grote Markt 48-54.jpg, Groningen Grote Markt 35.JPG, Groningen Vismarkt 1.jpg, Groningen Vismarkt 12-1.JPG, Groningen Vismarkt 2.jpg, Groningen Vismarkt 20-20a.JPG, Groningen Vismarkt 26-26a.JPG, Groningen Vismarkt 3.jpg, Groningen Vismarkt 34-34a.JPG, Groningen Vismarkt 4.jpg, Groningen Vismarkt 48.JPG, Groningen Vismarkt 52.JPG, Groningen Vismarkt 54-54a.JPG, Groningen Vismarkt 56.jpg, Groningen Vismarkt 6.JPG, GroningenVismarkt2016.jpg, Grote Markt - horeca.jpg, Grote Markt - zuidzijde.jpg, Grote Markt 34-34b.jpg, Grote Markt 39.JPG, Grote Markt 45-45a.jpg, Grote Markt 49.jpg, Grote Markt zuidzijde.jpg, GroteMarkt42.JPG, Huis de Beurs bij avond.jpg, Kleine Kromme Elleboog bij avond (2).jpg, LG-Groningen- Poelestraat 30.JPG, Noordwand Maart 2014.JPG, Poelestraat 28 Groningen.jpg, Turftorenstraat Groningen 1510-114.jpg, Turftorenstraat Groningen 1510-115.jpg, Vismarkt 28.jpg, Vismarkt 3-1.jpg, Vismarkt 30-30a.jpg, Vismarkt 32-32a.jpg, Vismarkt 33.jpg, Vismarkt Groningen (2022).jpg, Vismarkt richting gemeentehuis.jpg, Vismarkt22.jpg, Zuidwand Juni 2014 (2).JPG, Zuidzijde Grote Markt Groningen NL.jpg.
- Inschatting: winkelpuien zonder foto, de zijgevels van de oostwand die niet op de voorbeeldbeelden staan, de panden Vismarkt 2, 8, 10, 18, 42, 44 en noordzijde 3 tot 7 en 15 tot 31, de noordzijde van de Grote Markt (op grove foto's), Café Mulder, Café Wolthoorn en de pui van De Pintelier.

## Zuidzijde Grote Markt (2026-12-27)
- `zuid.ts`: eigen tekeningen voor Snack Hoek (ronde hoek), Werkman, het pand met Søstrene Grene, de kelder van Ribhouse Bronco (nr. 36b) en de terrassen met zitmuren. De rest staat nog in `gevels.ts`.
- Dat Bronco het "restaurant waar je naar beneden gaat" is, is een inschatting.
- De referentiebeelden staan bewust niet in de repo.
