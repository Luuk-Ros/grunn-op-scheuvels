# Grunn op scheuvels

**Skate across the frozen canals of Groningen and walk through the snow in the city centre. A 3D game in your browser.**

### ▶ [Play it: scheuvels.grunn.cc](https://scheuvels.grunn.cc)

![Scenes from the game](docs/beeld/trailer.webp)

The city is built from Dutch open map data, with landmarks and bridges recreated by hand in code: the Martinitoren,
the Forum, Der Aa-kerk, the Grote Markt and more. Three.js, TypeScript and Vite. Desktop and phone, Dutch and English.

## Run it yourself
Needs Node 22 or newer.

```sh
cd game
npm ci
npm run bake    # builds public/world/ from ../data/out
npm run dev     # http://localhost:5173
```

`npm run build && npm test` plays the game headlessly (needs Chrome or Chromium; set `CHROMIUM=/path/to/chrome` if needed).

## Join in
- Small first tasks and the big one, **skating to the Euroborg stadium**: [docs/KLUSSEN.md](docs/KLUSSEN.md)
- How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md)
- How the parts fit together: [docs/ARCHITECTUUR.md](docs/ARCHITECTUUR.md)
- Adding an area: [docs/NIEUW-GEBIED.md](docs/NIEUW-GEBIED.md)

Forking to make your own city or version is welcome too. Most docs and code comments are in Dutch; issues and pull
requests are fine in English or Dutch.

| folder | contents |
|---|---|
| `game/` | the game: controls, collision, menu, map, museum |
| `data/` | map data of the centre and the scripts that make it |
| `landmarks/` | hand-built buildings and bridges |
| `look/` | ice, snow, light, facades, people |
| `audio/` | sound (computed in the browser) and spoken stories |

## In het Nederlands
Schaats over het bevroren diep en loop door de sneeuw in de binnenstad van Groningen. [Speel het hier](https://scheuvels.grunn.cc),
of draai het zelf met de stappen hierboven. Wil je meebouwen, bijvoorbeeld je stamkroeg nabouwen of helpen om naar de
Euroborg te schaatsen? Kijk in [docs/KLUSSEN.md](docs/KLUSSEN.md). Forken mag ook gewoon.

## License
- Code: [MIT](LICENSE).
- Own models, textures, texts and images: [CC BY 4.0](LICENSE-INHOUD.md).
- Map data and materials by others keep their own license, see [BRONNEN.md](BRONNEN.md). **© 3DBAG by tudelft3d and 3DGI.**
- Spoken stories: [separate terms](audio/verhalen/LICENSE.md).

Your own version: put your own address in `url` in `game/site.json`. The name is in that file, in
`game/public/manifest.webmanifest`, `game/index.html` and `game/src/ui/logo.ts`. Hosting: [game/README.md](game/README.md).

Much of the code was written with Claude (an AI assistant), directed by the maker.
