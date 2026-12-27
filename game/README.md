# Het spel

```sh
npm install
npm run bake          # leest ../data/out en schrijft public/world/ (niet in git)
npm run dev           # http://localhost:5173
npm run build && npm test   # speelt het spel zonder scherm na; -- --foto map maakt ook screenshots
```

Besturing: W of pijl omhoog schaatst of loopt, A en D sturen, S remt, shift is rennen of harder schaatsen, spatie springt, E stapt de kade op of af en leest een verhalenbord
(tegen de kade aan blijven duwen werkt ook), slepen met de muis kijkt rond (omhoog slepen tot aan de torenspitsen), scrollen zoomt.

T wisselt de tijd van de dag, G het geluid, M opent de kaart en Esc het menu. Op een aanraakscherm staan er een duimstick en knoppen.

Bij het laden bouwt het spel de gebouwen al terwijl `world.bin` binnenkomt, zet het achter het laadscherm de shaders en de stad klaar
(`look.prepare`) en gaat het startscherm pas open als het beeld soepel loopt; op 'Automatisch' kiest het daar ook de kwaliteit. De lichamen van
de speler en de mensen staan vooraf gebouwd in `public/world/bodies-*.bin` (`tools/bodies.mjs`, onderdeel van `bake`): na een wijziging
aan een lichaam in `look/` dus opnieuw bakken. Lantaarns zonder mast krijgen hun muur of kabel in `src/lanterns.ts`; `npm test` controleert dat niets zweeft.

`src/ui/` is alles bovenop het 3D-beeld: startscherm, menu, kaart, adreszoeker, borden en teksten (Nederlands en Engels in `i18n.ts`).
De startplekken staan in `src/ui/spots.ts`. Is een plek of gebouw veranderd, maak dan de postzegels opnieuw met
`npm run build && node tools/postzegels.mjs [id]` en bouw daarna nog een keer. Voor de portretten van de twee hoofdpersonen is dat `node tools/postzegels.mjs man vrouw`; `node tools/og.mjs` ververst de linkvoorvertoning. De verplichte bronvermelding staat rechtsonder en in het menu.

De verhalenborden bij de landmarks: teksten en plekken in `src/stories.ts`, het bord zelf in `src/storyboards.ts`, het kaartje in `src/ui/story.ts`.
De ingesproken versie is `../audio/verhalen/verhaal-<id>.mp3`; staat het bestand er, dan komt de voorleesknop vanzelf (opnieuw bouwen).

Het Groninger Museum kun je in: `src/museum/` bouwt de tentoonstelling "Bowie was hier" zodra je in de buurt komt en zet je bij de voordeur
(`door.ts`) over naar de zalen, die ver buiten de kaart liggen. Plattegrond, zaalteksten en bijschriften staan in `plan.ts`; `bake.ts` rekent het
licht in de zalen uit en `outside.ts` maakt de banieren en de sterren op de toren. Het is een eerbetoon met alleen eigen werk: voeg geen foto's, opnames,
songteksten, logo's of nagemaakte kostuums toe. De muziek per zaal staat in `../audio/museum.ts`.

`npm run bot` (na `bake` en `build`, ongeveer 5 minuten) laat de testbot de hele kaart aflopen en schrijft
`bot-rapport/kaart.png`, `rapport.md` en `rapport.json`: genummerde plekken met positie en hoe je ze nadoet.
Opties: `-- --cel 2 --minuten 180 --uit bot-rapport`.

`node tools/beeld.mjs map [--q low] [--t schemer,nacht] [--only vismarkt,ijs] [--dist map]` maakt vanaf 27 vaste plekken een beeld en
telt draw calls en driehoeken; met `--dist` vergelijk je twee builds vanaf precies dezelfde plek.

`look/` en `landmarks/*/` worden vanzelf geladen als ze een `index.ts` hebben; ontbreekt er iets, dan gebruikt het spel
`src/placeholder.ts`. Handig bij testen: `?x=..&z=..&h=..` zet je ergens neer zonder startscherm, `?kwaliteit=low` rekent lichter.

## Online zetten (Cloudflare Workers, alleen bestanden)

Eenmalig in het Cloudflare-dashboard: **Workers & Pages → Create application → GitHub → je eigen repo**.

| veld | waarde |
|---|---|
| Project name | gelijk aan `name` in `wrangler.jsonc` |
| Build command | `npm run bake && npm run build` |
| Deploy command | `npx wrangler deploy` (staat al goed) |
| Root directory (onder Advanced) | `game` |

Cloudflare voert zelf eerst `npm ci` uit. Daarna gaat elke wijziging op `main` vanzelf live.
Lokaal nakijken zoals Cloudflare het serveert: `npm run bake && npm run build && npx wrangler dev`.

- Deze site (scheuvels.grunn.cc) draait op de Worker `groningen-winter` met de build-variabele `SITE_URL=https://scheuvels.grunn.cc`.
  Een eigen versie krijgt een eigen naam in `wrangler.jsonc` en een eigen adres.
- Naam en tekst van de linkvoorvertoning staan in `site.json`, de afbeelding in `public/og.jpg`. Zet in `url` het adres
  van de site (of de build-variabele `SITE_URL`); zonder adres verschijnt er geen afbeelding bij een gedeelde link.
  De naam zit ook in het logo (`src/ui/logo.ts`).
- Caching: `public/_headers`. Cloudflare comprimeert `world.bin` niet zelf; het bestand is daarom al gzip.
