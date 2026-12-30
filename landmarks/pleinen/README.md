# Squares and pubs

`index.ts` exports `landmarks` following `docs/ARCHITECTURE.md`.

- The facades are shells hanging 0.4 m in front of the 3DBAG buildings. So `replaces` is empty: the 3DBAG building (roof, side walls, collision) stays.
- `colliders` is empty for facades and filled for stalls, trees, terraces, benches and bicycles.
- `vismarkt-bomen` stands at the real places from the tree register and has lights. Skip the trees in `trees.json` with x 95 to 230 and z -75 to 30, or they are doubled. Lanterns on the squares come from `lamps.json`.
- Neon letters: `neon: true` in the letter style makes the text glow.
- `kit.ts` building kit, `facade.ts` parametric facade, `textures.ts` canvas textures (no external files), `gevels.ts` the buildings, `oost.ts` the east side of the Grote Markt (Vindicat, Market Hotel, Merckt: each its own drawing), `pintelier.ts` De Pintelier (gable on the lane, terrace side, wing), `uurwerk.ts` the Uurwerkersplein with its glass fronts, tables and trees, `binnenkijk.ts` painted pub scenes behind the glass, `decor.ts` dressing, `grond.ts` ground.
- At most 8 draw calls per landmark; materials are shared. Lit windows are called `window-lit`, little lamps `bulb`.

## Sources
- Facade positions: BAG (Kadaster) via PDOK. Heights: AHN DSM/DTM 0.5 m via PDOK (CC0).
- Addresses, dates and facade descriptions: national monument register, Wikipedia list of national monuments, visitgroningen.nl, powerhouse-company.com, zi-online.info, hmdb.org.
- Textures and models: own work, made in code.
- The east side was rebuilt from images that were only looked at as reference; they are not in the repo or in the game.
- Trees: tree register of the municipality of Groningen (via `data/out/trees.json`).
- Photos on Wikimedia Commons, only looked at as reference and not used as textures: 20111212 Vismarkt 9-11 (vm modehuis Gerzon) Groningen NL.jpg, 20120220 Vismarkt 41 Stoeldraaierstraat 1 (vm. modehuis Meijering) Groningen NL.jpg, 20120411 Vismarkt 40 Groningen NL.jpg, 20120909 Vismarkt 16 Groningen NL.jpg, 20130401 Vismarkt 38 (Marktkantoor) Groningen NL.jpg, 20160404 Huis de Beurs Groningen Folkingestraat34.jpg, Grand Theatre Groningen.jpg, Groningen - Grote Markt 48-54.jpg, Groningen Grote Markt 35.JPG, Groningen Vismarkt 1.jpg, Groningen Vismarkt 12-1.JPG, Groningen Vismarkt 2.jpg, Groningen Vismarkt 20-20a.JPG, Groningen Vismarkt 26-26a.JPG, Groningen Vismarkt 3.jpg, Groningen Vismarkt 34-34a.JPG, Groningen Vismarkt 4.jpg, Groningen Vismarkt 48.JPG, Groningen Vismarkt 52.JPG, Groningen Vismarkt 54-54a.JPG, Groningen Vismarkt 56.jpg, Groningen Vismarkt 6.JPG, GroningenVismarkt2016.jpg, Grote Markt - horeca.jpg, Grote Markt - zuidzijde.jpg, Grote Markt 34-34b.jpg, Grote Markt 39.JPG, Grote Markt 45-45a.jpg, Grote Markt 49.jpg, Grote Markt zuidzijde.jpg, GroteMarkt42.JPG, Huis de Beurs bij avond.jpg, Kleine Kromme Elleboog bij avond (2).jpg, LG-Groningen- Poelestraat 30.JPG, Noordwand Maart 2014.JPG, Poelestraat 28 Groningen.jpg, Turftorenstraat Groningen 1510-114.jpg, Turftorenstraat Groningen 1510-115.jpg, Vismarkt 28.jpg, Vismarkt 3-1.jpg, Vismarkt 30-30a.jpg, Vismarkt 32-32a.jpg, Vismarkt 33.jpg, Vismarkt Groningen (2022).jpg, Vismarkt richting gemeentehuis.jpg, Vismarkt22.jpg, Zuidwand Juni 2014 (2).JPG, Zuidzijde Grote Markt Groningen NL.jpg.
- De Pintelier and the Uurwerkersplein: from the maintainer's reference photos, only looked at and not in the repo. The clock, the text "'T IS TIED" and the sign "Uurwerkersplein" are our own; the café there carries no company name.
- Estimates: shop fronts without a photo, the side walls of the east side that are not in the reference images, the buildings Vismarkt 2, 8, 10, 18, 42, 44 and north side 3 to 7 and 15 to 31, the north side of the Grote Markt (from coarse photos), Café Mulder and Café Wolthoorn.

## South side of the Grote Markt (2026-12-27)
- `zuid.ts`: own drawings for Snack Hoek (round corner), Werkman, the building with Søstrene Grene, the cellar of Ribhouse Bronco (no. 36b) and the terraces with seat walls. The rest is still in `gevels.ts`.
- That Bronco is the "restaurant you walk down into" is an estimate.
- The reference images are deliberately not in the repo.
