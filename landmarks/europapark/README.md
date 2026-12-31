# Europapark: the Euroborg, the two towers and the station

`index.ts` provides `landmarks` following the contract in `docs/ARCHITECTURE.md`. It uses the building kit of `../centrum/`.

| file | what |
|---|---|
| `stadion.ts` | The Euroborg: ribbed concrete facade with round windows, two rings of stands, roof, floodlights and pitch |
| `torens.ts` | The white concrete apartment towers De Stoker and De Brander: balconies on the water side, window strips on the square, blind ends with one column of slits |
| `omgeving.ts` | The concrete steps from the square down to the water (you can walk on them), the slanted light masts and the triangular building to the north |
| `leyhoeve.ts` | Woonlandschap de Leyhoeve (Helperpark 258): four stepped sand-brick residential wings linked around deep courtyards, warm glazed hospitality plinth, balconies and snow-covered flat roofs |
| `station.ts` | Station Groningen Europapark: three platforms with their long steel roofs, the sunken squares, the wide underpass, stairs and lifts, and a train in a made-up green |
| `spoor.ts` | The railway from the Hereweg to past the station: tracks, sleepers and overhead wires, in four pieces so that far ones are not drawn |
| `station-data.ts` | Ground heights around the station and the track lines, made by `data/scripts/station_europapark.py` |

You can walk in. The square around the stadium lies halfway up the stands, so its gates lead straight onto the concourse,
from where you look down on the pitch. A railing keeps you off the stands and the pitch.

## Measured and estimated
- Measured: outlines (BAG), height of the square, roof and pitch (AHN), roof opening, pitch and place of the floodlights (aerial photo).
- Drawn from photos: the ribbed concrete, the round windows, the seats and the towers. The windows on the west and south-west
  sides follow photos; on the other sides the pattern is a guess in the same style.
- Measured from the aerial photo: solar panels, steps and light masts. Estimated: the ground floor of the triangular building.
- Measured (Woonlandschap de Leyhoeve, `0014100022190967`): 64-vertex BAG footprint, ground level (`2.47 m` NAP), and stepped 3DBAG wing heights from tile `8_6.glb` (`~7.1 m` entrance canopy, `20.4 m` lower courtyard link, `24.0 m` east wing terraces and spine links, `28.1 m` west wing ridges, `30.3 m` end-cap pavilions). Estimated: facade bay rhythm, brick tones, lit-window ratio (~60% plinth, ~32% apartments), balcony placement, railings, and rooftop technical screens. No brand names or signage. Measured geometry: 24,682 triangles (high) / 12,924 triangles (low), 6 draw calls, 0 own textures.
- Inside, drawn from a photo: seats in sections with concrete stairs, white seats that spell a word, the green back wall with
  narrow windows, the roof trusses, dugouts and boards. The seats spell GRONINGEN and GRUNN instead of the club name, and the
  boards are plain colours. Which stand carries which word is a choice.
- Estimated: the number of rows, the gates, the kiosks and everything else on the concourse.
- Measured (station): platforms, roofs, stairs, lifts, underpass and tracks (BGT); height of the platforms (3.5 m NAP), roofs (7.9 m) and
  squares (down to -1.8 m) from AHN; the glazed strip and the overhead gantries near the station from the aerial photo.
- Estimated (station): thickness and underside of the roofs, the inside of the underpass (from a written description of the natural
  stone), benches, signs, bicycle shelter, and the gantries further away. The terraces with steps on the squares are plain snowy banks.
  No photo at eye level was available, so compare it with the real place. There is no operator's logo or house style.
- Weight (station, high): 17,400 triangles, 7 draw calls, one texture of 1024 x 128. The train: 1,800 and 5. Each piece of railway: at most 11,200 and 3.
- There is no club logo, sponsor name or advertising, and there should not be without permission.

## Sources
BAG and AHN via PDOK. The PDOK aerial photo and photos on Wikimedia Commons (search "Euroborg") were only looked at as
reference; nothing from them is in the repo. All models and textures are own work in code.
